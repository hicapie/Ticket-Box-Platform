"""
cardano_service.py
──────────────────
Core PyCardano minting service — mnemonic-based wallet (BIP-39 / CIP-1852).

Responsibilities
----------------
1. Derive the admin payment key from ADMIN_MNEMONIC (CIP-1852 path m/1852'/1815'/0'/0/0).
2. Build the NativeScript minting policy (ScriptPubkey bound to admin vkey).
3. Build, sign, and submit a "mint + send" transaction:
     • Mint 1 Native Token (NFT Ticket) with CIP-25 metadata.
     • Send the NFT to the buyer address (with minimum ADA).
     • Keep the 2 ADA ticket revenue in the admin wallet (change output).
4. Expose helpers used by the FastAPI endpoints:
     • get_policy_id_hex() — policy ID as hex string
     • get_admin_address()  — derived Bech32 address (or env override)
     • is_official_ticket() — fast policy-ID prefix check

Key design choices
------------------
- BIP-39 mnemonic → ed25519 extended key via pycardano's HDWallet (Icarus/Shelley method).
- CIP-1852 derivation path: m/1852'/1815'/0'/0/0  (account 0, external chain, index 0).
- Enterprise address (payment key only, no staking part) — simplest for a server wallet.
- Minting policy: ScriptPubkey bound to the admin verification key.
  Policy ID = Blake2b-224 hash of the serialised NativeScript.
- Min ADA for NFT output: 2 ADA (safe for a single-asset output at current params).
- pycardano is synchronous — always call via loop.run_in_executor() from async code.
"""
from __future__ import annotations

import logging
from functools import lru_cache

from blockfrost import ApiUrls
from pycardano import (
    Address,
    AlonzoMetadata,
    AssetName,
    AuxiliaryData,
    BlockFrostChainContext,
    Metadata,
    MultiAsset,
    Asset,
    Network,
    PaymentExtendedSigningKey,
    PaymentExtendedVerificationKey,
    ScriptPubkey,
    TransactionBuilder,
    TransactionOutput,
    Value,
    min_lovelace,
)
from pycardano.crypto.bip32 import HDWallet

from config import settings
from utils import get_next_ticket_number

log = logging.getLogger(__name__)

# 2 ADA is the safe minimum lovelace for any UTxO that carries a native token.
_MIN_LOVELACE_WITH_NFT = 2_000_000


# ── Key derivation from mnemonic (cached for the process lifetime) ────────────

@lru_cache(maxsize=1)
def _derive_keys() -> tuple[PaymentExtendedSigningKey, PaymentExtendedVerificationKey]:
    """
    Derives the admin payment signing/verification key pair from the
    24-word BIP-39 mnemonic stored in ADMIN_MNEMONIC.

    CIP-1852 derivation path: m/1852'/1815'/0'/0/0
      1852' = purpose (Shelley)
      1815' = coin type (ADA)
      0'    = account index 0
      0     = external chain (receiving addresses)
      0     = address index 0
    """
    mnemonic = settings.ADMIN_MNEMONIC.strip()
    word_count = len(mnemonic.split())
    if word_count not in (12, 15, 18, 21, 24):
        raise ValueError(
            f"ADMIN_MNEMONIC has {word_count} words; expected 12, 15, 18, 21, or 24."
        )

    hdwallet = HDWallet.from_mnemonic(mnemonic)
    child    = hdwallet.derive_from_path("m/1852'/1815'/0'/0/0")

    # from_hdwallet builds the required 128-byte payload:
    # xprivate_key(64) + public_key(32) + chain_code(32)
    # Using from_primitive(xprivate_key) only stores 64 bytes, making
    # to_verification_key() return empty bytes (pycardano 0.12 bug).
    skey = PaymentExtendedSigningKey.from_hdwallet(child)
    vkey = PaymentExtendedVerificationKey.from_signing_key(skey)
    return skey, vkey


@lru_cache(maxsize=1)
def get_policy() -> ScriptPubkey:
    """Returns the NativeScript minting policy tied to the admin vkey."""
    _, vkey = _derive_keys()
    return ScriptPubkey(vkey.hash())


@lru_cache(maxsize=1)
def get_admin_address() -> str:
    """
    Returns the Bech32 admin address.

    Uses ADMIN_ADDRESS from .env if provided (e.g. a full base address with
    staking key). Falls back to deriving an enterprise address from the mnemonic.

    Run this to display the address and fund it on Preprod faucet:
        python -c "from cardano_service import get_admin_address; print(get_admin_address())"
    """
    if settings.ADMIN_ADDRESS:
        return settings.ADMIN_ADDRESS
    # Derive an enterprise address (payment key only) from the mnemonic
    _, vkey = _derive_keys()
    addr = Address(payment_part=vkey.hash(), network=Network.TESTNET)
    return str(addr)


@lru_cache(maxsize=1)
def get_policy_id_hex() -> str:
    """Returns the policy ID as a lowercase hex string (56 characters)."""
    return get_policy().hash().payload.hex()


def _get_chain_context() -> BlockFrostChainContext:
    """Creates a fresh chain context for each call so UTxOs are never stale."""
    return BlockFrostChainContext(
        project_id=settings.BLOCKFROST_PROJECT_ID,
        network=Network.TESTNET,   # Preview is also a testnet
        base_url=ApiUrls.preview.value,
    )


# ── Core minting function ─────────────────────────────────────────────────────

def mint_and_send_ticket(
    buyer_bech32: str,
    attendee_name: str = "Cardano Attendee",
) -> str:
    """
    Mints one NFT ticket and sends it to *buyer_bech32*.

    The 2 ADA ticket price stays in the admin wallet as revenue
    (it arrives as the UTxO that funds this transaction; the change
    — ticket price minus fees minus 2 ADA for the NFT output — returns
    to the admin address automatically via pycardano's change logic).

    Parameters
    ----------
    buyer_bech32 : Bech32 address of the ticket buyer.
    attendee_name : Stored inside the CIP-25 on-chain metadata.

    Returns
    -------
    The submitted transaction hash as a lowercase hex string.

    Raises
    ------
    Any exception is propagated to the caller for logging / retry logic.
    """
    skey, _ = _derive_keys()
    policy     = get_policy()
    policy_id  = policy.hash()
    policy_hex = policy_id.payload.hex()

    context = _get_chain_context()

    # Unique, zero-padded ticket name — e.g. EpochSummitTicket0001
    ticket_num = get_next_ticket_number()
    raw_name   = f"{settings.TICKET_NAME_PREFIX}{ticket_num:04d}"
    asset_name = AssetName(raw_name.encode("utf-8"))

    # Parse addresses
    admin_address = Address.decode(get_admin_address())
    buyer_address = Address.decode(buyer_bech32)

    # Mint value: 1 token under our native-script policy
    mint_asset = Asset({asset_name: 1})
    mint_ma    = MultiAsset({policy_id: mint_asset})

    # ── CIP-25 NFT Metadata ────────────────────────────────────────────────
    # Standard: https://cips.cardano.org/cip/CIP-0025
    # Outer key MUST be the integer 721.
    nft_metadata: dict = {
        721: {
            policy_hex: {
                raw_name: {
                    "name":        f"Epoch Summit Ticket #{ticket_num:04d}",
                    "image":       settings.NFT_IMAGE_URI,
                    "mediaType":   "image/png",
                    "description": "Official NFT Ticket — Epoch Summit 2024",
                    "event":       "Epoch Summit 2024",
                    "date":        "Oct 12, 2024",
                    "venue":       "Cardano Virtual Hall",
                    "ticketType":  "General Admission",
                    "attendee":    attendee_name,
                    "version":     "1.0",
                }
            }
        }
    }

    # ── Build transaction ──────────────────────────────────────────────────
    log.info(
        "Building transaction...\n"
        "  Asset       : %s\n"
        "  Policy ID   : %s\n"
        "  Buyer       : %s",
        raw_name,
        policy_hex,
        buyer_bech32,
    )
    builder = TransactionBuilder(context)

    # pycardano selects UTxOs from this address to cover fees + outputs
    builder.add_input_address(admin_address)

    # Mint declaration
    builder.mint           = mint_ma
    builder.native_scripts = [policy]

    # Attach CIP-25 metadata — must use AlonzoMetadata wrapper
    builder.auxiliary_data = AuxiliaryData(AlonzoMetadata(metadata=Metadata(nft_metadata)))

    # NFT output: compute minimum ADA dynamically (varies with asset count/name length)
    min_ada = min_lovelace(
        context,
        output=TransactionOutput(buyer_address, Value(0, mint_ma)),
    )
    log.info("Minimum ADA for NFT output: %d lovelace (%.6f ADA)", min_ada, min_ada / 1_000_000)
    builder.add_output(
        TransactionOutput(
            buyer_address,
            Value(min_ada, mint_ma),
        )
    )

    # Build & sign — pycardano computes change back to admin_address
    tx = builder.build_and_sign(
        signing_keys=[skey],
        change_address=admin_address,
    )

    tx_hash = tx.id.payload.hex()
    log.info("Submitting transaction... tx=%s", tx_hash)

    # Submit via Blockfrost
    context.submit_tx(tx)
    log.info(
        "NFT minted and sent to customer wallet\n"
        "  Asset       : %s\n"
        "  Policy ID   : %s\n"
        "  Mint tx     : %s\n"
        "  Buyer       : %s",
        raw_name,
        policy_hex,
        tx_hash,
        buyer_bech32,
    )
    return tx_hash


# ── Verification helper ────────────────────────────────────────────────────────

def is_official_ticket(unit: str) -> bool:
    """
    Fast local check: returns True if the 56-char policy ID prefix of
    *unit* matches this event's minting policy.

    The caller should additionally verify on-chain (Blockfrost asset query)
    to confirm the token has not been burned.
    """
    if len(unit) < 56:
        return False
    return unit[:56].lower() == get_policy_id_hex()
