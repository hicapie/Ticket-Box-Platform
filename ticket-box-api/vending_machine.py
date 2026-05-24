"""
vending_machine.py
──────────────────
Async background poller — the "vending machine" core loop.

Algorithm
---------
1. On startup, snapshot all current confirmed transactions to the admin
   address (these existed before the server started and MUST NOT trigger
   minting — avoids double-minting on restart).

2. Every POLL_INTERVAL_SECONDS, query the 20 most recent transactions
   sent to the admin address via Blockfrost.

3. For each genuinely NEW transaction hash:
   a. Fetch the transaction UTxOs.
   b. Sum lovelace received in outputs addressed to the admin wallet.
   c. If the total == TICKET_PRICE_LOVELACE (exactly 2 ADA):
        - Determine the buyer address from the first input.
        - Call mint_and_send_ticket() in a thread-pool executor
          (pycardano is synchronous — never run it on the event loop).

4. Track all processed tx hashes in an in-memory set to guarantee
   exactly-once processing within a single server session.

Production note
---------------
Replace the in-memory set with a persistent database table so the
processed-tx state survives server restarts.
"""
from __future__ import annotations

import asyncio
import logging
from concurrent.futures import ThreadPoolExecutor

from blockfrost import BlockFrostApi, ApiUrls, ApiError

from config import settings
from cardano_service import mint_and_send_ticket, get_admin_address

log = logging.getLogger(__name__)

# Dedicated executor so blocking pycardano calls don't stall the event loop
_executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="minter")

# In-memory processed-tx registry (see Production note above)
_processed: set[str] = set()


# ── Internal helpers ──────────────────────────────────────────────────────────

def _make_api() -> BlockFrostApi:
    return BlockFrostApi(
        project_id=settings.BLOCKFROST_PROJECT_ID,
        base_url=settings.BLOCKFROST_BASE_URL,
    )


async def _snapshot_existing_txs(api: BlockFrostApi) -> None:
    """
    Pre-populate _processed with every transaction already on-chain
    for the admin address so they are never reprocessed after a restart.
    """
    loop = asyncio.get_event_loop()
    try:
        addr = get_admin_address()
        pages = await loop.run_in_executor(
            None, lambda: api.address_transactions(addr, count=100, order="desc")
        )
        for tx in pages:
            _processed.add(tx.tx_hash)
        log.info("Snapshot complete — %d existing txs marked as processed.", len(_processed))
        log.warning(
            "NOTE: Any payment made BEFORE this server started is snapshotted "
            "and will NOT trigger minting. Re-send the payment if needed."
        )
    except ApiError as exc:
        log.warning("Could not snapshot existing transactions: %s", exc)


async def _handle_new_tx(api: BlockFrostApi, tx_hash: str) -> None:
    """Inspect one transaction and mint a ticket if it is a valid purchase."""
    loop = asyncio.get_event_loop()
    try:
        utxos = await loop.run_in_executor(None, lambda: api.transaction_utxos(tx_hash))
    except ApiError as exc:
        log.error("Failed to fetch UTxOs for tx %s: %s", tx_hash, exc)
        return

    # ── Check received ADA ────────────────────────────────────────────────
    received_lovelace: int = sum(
        int(amount.quantity)
        for output in utxos.outputs
        if output.address == get_admin_address()
        for amount in output.amount
        if amount.unit == "lovelace"
    )

    log.info(
        "tx %s — received %d lovelace (%.6f ADA), expected >= %d (%.6f ADA).",
        tx_hash,
        received_lovelace,
        received_lovelace / 1_000_000,
        settings.TICKET_PRICE_LOVELACE,
        settings.TICKET_PRICE_LOVELACE / 1_000_000,
    )

    if received_lovelace < settings.TICKET_PRICE_LOVELACE:
        log.warning(
            "tx %s — SKIPPED: received %d lovelace but need >= %d. "
            "(Under-payment or unrelated tx.)",
            tx_hash,
            received_lovelace,
            settings.TICKET_PRICE_LOVELACE,
        )
        return

    # ── Identify buyer ────────────────────────────────────────────────────
    if not utxos.inputs:
        log.warning("tx %s — no inputs found, cannot determine buyer.", tx_hash)
        return

    buyer_address: str = utxos.inputs[0].address
    log.info(
        "Ticket purchase detected! tx=%s  buyer=…%s",
        tx_hash,
        buyer_address[-12:],
    )

    # ── Mint + send (synchronous pycardano → thread executor) ─────────────
    log.info(
        "Minting NFT ticket...\n"
        "  Purchase tx : %s\n"
        "  Buyer       : %s",
        tx_hash,
        buyer_address,
    )
    loop = asyncio.get_event_loop()
    try:
        mint_tx_hash: str = await loop.run_in_executor(
            _executor,
            mint_and_send_ticket,
            buyer_address,
            "Cardano Attendee",  # attendee name placeholder
        )
        log.info(
            "NFT mint SUCCESS\n"
            "  Purchase tx : %s\n"
            "  Mint tx     : %s\n"
            "  Buyer       : %s",
            tx_hash,
            mint_tx_hash,
            buyer_address,
        )
    except Exception as exc:  # noqa: BLE001
        log.exception(
            "Minting FAILED for buyer …%s (purchase tx %s): %s",
            buyer_address[-12:],
            tx_hash,
            exc,
        )


# ── Public entry point ────────────────────────────────────────────────────────

async def vending_machine_loop() -> None:
    """
    Infinite async loop — launch with asyncio.create_task() on startup.

    Polls Blockfrost every POLL_INTERVAL_SECONDS seconds.
    Handles all exceptions internally; a transient Blockfrost outage will
    be logged and retried on the next iteration.
    """
    # ── Startup sanity check ───────────────────────────────────────────────
    # Minting sends 2 ADA (min UTxO) back to buyer + pays tx fees (~0.2 ADA).
    # The admin wallet must have extra ADA beyond the ticket payment itself.
    # Warn if ticket price <= min UTxO amount so fees won't cause failures.
    from cardano_service import _MIN_LOVELACE_WITH_NFT  # avoid circular at module level
    if settings.TICKET_PRICE_LOVELACE <= _MIN_LOVELACE_WITH_NFT:
        log.warning(
            "WALLET FUNDING WARNING: ticket price (%d lovelace) <= NFT min UTxO (%d lovelace). "
            "The admin wallet MUST have pre-existing ADA to cover tx fees (~0.2 ADA). "
            "Ensure the admin wallet is funded before minting or mints will FAIL.",
            settings.TICKET_PRICE_LOVELACE,
            _MIN_LOVELACE_WITH_NFT,
        )

    api = _make_api()

    log.info("Vending machine: snapshotting existing transactions…")
    await _snapshot_existing_txs(api)

    log.info(
        "Vending machine active. Polling every %ds for payments to …%s",
        settings.POLL_INTERVAL_SECONDS,
        get_admin_address()[-12:],
    )

    _poll_count = 0

    while True:
        _poll_count += 1
        try:
            loop = asyncio.get_event_loop()
            addr = get_admin_address()
            recent = await loop.run_in_executor(
                None, lambda: api.address_transactions(addr, count=20, order="desc")
            )
            new_txs = [tx for tx in recent if tx.tx_hash not in _processed]

            log.info(
                "Poll #%d — %d recent tx(s) found, %d new (unprocessed).",
                _poll_count,
                len(recent),
                len(new_txs),
            )

            if not new_txs:
                log.info("Poll #%d — No new transactions. Waiting %ds…", _poll_count, settings.POLL_INTERVAL_SECONDS)
            else:
                for tx in new_txs:
                    log.info("Poll #%d — New tx detected: %s", _poll_count, tx.tx_hash)
                    _processed.add(tx.tx_hash)       # mark before processing
                    await _handle_new_tx(api, tx.tx_hash)

        except ApiError as exc:
            log.error("Blockfrost API error during poll #%d: %s", _poll_count, exc)
        except Exception as exc:  # noqa: BLE001
            log.exception("Unexpected error in vending machine loop (poll #%d): %s", _poll_count, exc)

        await asyncio.sleep(settings.POLL_INTERVAL_SECONDS)
