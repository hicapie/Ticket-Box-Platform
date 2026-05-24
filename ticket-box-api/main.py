"""
main.py
───────
FastAPI application entry point.

Endpoints
---------
GET  /api/healthz         → Health check + active policy ID
GET  /api/policy-id       → Returns the minting policy ID (for frontend config)
GET  /api/verify-ticket   → Verifies an NFT unit against the minting policy
                            and checks on-chain existence via Blockfrost

Background task
---------------
vending_machine_loop() runs continuously from startup, polling Blockfrost
for incoming 2 ADA payments and auto-minting NFT tickets in response.

Usage
-----
    # Development (auto-reload):
    uvicorn main:app --reload --port 8000

    # Production:
    python main.py
"""
import asyncio
import logging

import uvicorn
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from blockfrost import BlockFrostApi, ApiError

from config import settings
from cardano_service import get_policy_id_hex, is_official_ticket, mint_and_send_ticket
from vending_machine import vending_machine_loop

# ── Logging ───────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  [%(levelname)-8s]  %(name)s — %(message)s",
)
log = logging.getLogger(__name__)

# ── FastAPI app ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="Ticket Box API",
    description=(
        "Vending-machine NFT ticketing backend. "
        "Monitors the admin wallet and auto-mints NFT tickets for 2 ADA payments."
    ),
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# Shared Blockfrost client for the verify endpoint (created on startup)
_bf_api: BlockFrostApi | None = None

# Background task handle — kept so we can cancel it cleanly on shutdown
_bg_task: asyncio.Task | None = None


# ── Lifecycle ─────────────────────────────────────────────────────────────────
@app.on_event("startup")
async def on_startup() -> None:
    global _bf_api, _bg_task

    _bf_api = BlockFrostApi(
        project_id=settings.BLOCKFROST_PROJECT_ID,
        base_url=settings.BLOCKFROST_BASE_URL,
    )

    # Eagerly load keys & derive policy ID so errors surface at startup
    try:
        pid = get_policy_id_hex()
        log.info("Active minting policy ID: %s", pid)
    except Exception as exc:
        log.error("Failed to load admin keys: %s", exc)
        # Server still starts; endpoints that need keys will fail gracefully

    _bg_task = asyncio.create_task(vending_machine_loop())
    log.info("Vending machine background task started.")


@app.on_event("shutdown")
async def on_shutdown() -> None:
    if _bg_task:
        _bg_task.cancel()
        try:
            await _bg_task
        except asyncio.CancelledError:
            pass
    log.info("Vending machine stopped.")


# ── Endpoints ─────────────────────────────────────────────────────────────────

@app.get("/api/healthz", tags=["System"])
async def healthz() -> dict:
    """Returns server status and the active minting policy ID."""
    return {"status": "ok", "policy_id": get_policy_id_hex()}


@app.get("/api/config", tags=["System"])
async def get_config() -> dict:
    """Returns runtime config consumed by the frontend (ticket price, policy ID)."""
    price_lovelace = settings.TICKET_PRICE_LOVELACE
    return {
        "ticket_price_lovelace": price_lovelace,
        "ticket_price_ada": price_lovelace / 1_000_000,
        "policy_id": get_policy_id_hex(),
    }


@app.get("/api/policy-id", tags=["System"])
async def policy_id() -> dict:
    """
    Returns the active minting policy ID.

    Paste this value into VITE_POLICY_ID in ticket-box-ui/.env.local
    so the frontend filters wallet assets to this event only.
    """
    return {"policy_id": get_policy_id_hex()}


@app.get("/api/verify-ticket", tags=["Tickets"])
async def verify_ticket(
    unit: str = Query(
        ...,
        min_length=56,
        description=(
            "Full Cardano asset unit: policyId (56 hex chars) + assetNameHex. "
            "Example: a0028f350aaa...486f6c6f"
        ),
        examples=["a0028f350aaabe0545fdcb56b039bfb08e4bb4d8c4d7c3c7d481c2345706f636853756d6d697454696b657430303031"],
    ),
) -> dict:
    """
    Verifies whether an NFT ticket is authentic and still exists on-chain.

    Checks:
    1. Policy ID prefix matches this event's minting policy (fast, local).
    2. On-chain existence via Blockfrost (asset has not been burned).

    Returns:
        { "valid": bool, "unit": str, "reason": str | null }
    """
    # ── Step 1: Policy ID check (no network call) ─────────────────────────
    if not is_official_ticket(unit):
        return {
            "valid": False,
            "unit": unit,
            "reason": "Policy ID does not match this event's minting policy.",
        }

    # ── Step 2: On-chain existence check via Blockfrost ───────────────────
    loop = asyncio.get_event_loop()
    try:
        asset_info = await loop.run_in_executor(None, lambda: _bf_api.asset(unit))  # type: ignore[union-attr]
        still_exists = int(asset_info.quantity) > 0
        return {
            "valid": still_exists,
            "unit": unit,
            "reason": None if still_exists else "NFT has been burned and is no longer valid.",
        }
    except ApiError as exc:
        if exc.status_code == 404:
            return {
                "valid": False,
                "unit": unit,
                "reason": "Asset not found on-chain.",
            }
        log.error("Blockfrost error verifying unit %s: %s", unit, exc)
        raise HTTPException(
            status_code=502,
            detail="Blockchain query failed. Please try again.",
        ) from exc


# ── Mint endpoint ───────────────────────────────────────────────────────────────

class MintRequest(BaseModel):
    payment_tx_hash: str   # payment tx submitted by the frontend
    buyer_address:   str   # buyer's bech32 address to receive the NFT
    attendee_name:   str = "Cardano Attendee"


# Track processed payment tx hashes to prevent double-minting via this endpoint
_api_minted: set[str] = set()


@app.post("/api/mint", tags=["Tickets"])
async def mint_ticket(req: MintRequest) -> dict:
    """
    Called by the frontend immediately after the payment transaction is submitted.

    Flow:
    1. Wait for the payment tx to be confirmed on-chain (retries up to ~90s).
    2. Guard against double-mint (same payment_tx_hash rejected twice).
    3. Mint one NFT ticket and send it to buyer_address.
    4. Return the mint transaction hash.
    """
    loop = asyncio.get_event_loop()

    # ── 1. Wait for payment tx confirmation on Blockfrost ─────────────────
    # submitTx() returns a hash as soon as the tx enters the mempool.
    # Blockfrost only indexes it after it lands in a block (~20-60s on Preview).
    # We retry up to MAX_RETRIES times before giving up.
    MAX_RETRIES  = 18   # 18 × 5s = 90 seconds max wait
    RETRY_DELAY  = 5    # seconds between attempts
    utxos = None

    log.info("[mint] Waiting for payment tx to be confirmed: %s", req.payment_tx_hash)
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            utxos = await loop.run_in_executor(
                None, lambda: _bf_api.transaction_utxos(req.payment_tx_hash)
            )
            log.info("[mint] Payment tx confirmed on attempt %d/%d.", attempt, MAX_RETRIES)
            break  # confirmed — exit the retry loop
        except ApiError as exc:
            if exc.status_code == 404:
                log.info(
                    "[mint] Attempt %d/%d — tx not on-chain yet, retrying in %ds…",
                    attempt, MAX_RETRIES, RETRY_DELAY,
                )
                await asyncio.sleep(RETRY_DELAY)
            else:
                log.error("[mint] Blockfrost error: %s", exc)
                raise HTTPException(status_code=502, detail="Blockchain query failed.") from exc

    if utxos is None:
        raise HTTPException(
            status_code=408,
            detail=(
                f"Payment tx {req.payment_tx_hash} was not confirmed on-chain "
                f"within {MAX_RETRIES * RETRY_DELAY}s. "
                "It may still confirm — retry this request later."
            ),
        )

    from cardano_service import get_admin_address
    admin_addr = get_admin_address()
    received_lovelace: int = sum(
        int(amt.quantity)
        for out in utxos.outputs
        if out.address == admin_addr
        for amt in out.amount
        if amt.unit == "lovelace"
    )
    log.info(
        "[mint] Payment tx %s — received %d lovelace (%.6f ADA), required >= %d",
        req.payment_tx_hash, received_lovelace, received_lovelace / 1_000_000,
        settings.TICKET_PRICE_LOVELACE,
    )
    if received_lovelace < settings.TICKET_PRICE_LOVELACE:
        raise HTTPException(
            status_code=402,
            detail=(
                f"Insufficient payment: received {received_lovelace} lovelace, "
                f"need >= {settings.TICKET_PRICE_LOVELACE}."
            ),
        )

    # ── 2. Double-mint guard ───────────────────────────────────────────────
    if req.payment_tx_hash in _api_minted:
        raise HTTPException(
            status_code=409,
            detail="NFT already minted for this payment transaction.",
        )
    _api_minted.add(req.payment_tx_hash)

    # ── 3. Mint and send ──────────────────────────────────────────────────
    log.info("[mint] Minting NFT for buyer %s...", req.buyer_address)
    from concurrent.futures import ThreadPoolExecutor
    _mint_executor = ThreadPoolExecutor(max_workers=1)
    try:
        mint_tx_hash: str = await loop.run_in_executor(
            _mint_executor,
            mint_and_send_ticket,
            req.buyer_address,
            req.attendee_name,
        )
    except Exception as exc:
        _api_minted.discard(req.payment_tx_hash)  # allow retry on failure
        log.exception("[mint] Minting failed: %s", exc)
        raise HTTPException(status_code=500, detail=f"Minting failed: {exc}") from exc

    log.info(
        "[mint] SUCCESS — payment_tx=%s  mint_tx=%s  buyer=%s",
        req.payment_tx_hash, mint_tx_hash, req.buyer_address,
    )
    return {"mint_tx_hash": mint_tx_hash, "buyer_address": req.buyer_address}


# ── Entry point ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=settings.SERVER_PORT,
        reload=True,
    )
