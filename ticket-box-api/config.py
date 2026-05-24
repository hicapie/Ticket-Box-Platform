"""
config.py
─────────
Central settings loaded from .env via python-dotenv.
All other modules import the `settings` singleton from here.
"""
import os
from dotenv import load_dotenv

load_dotenv()


def _require(key: str) -> str:
    """Read a required env var; raise clearly if it is missing."""
    value = os.getenv(key)
    if not value:
        raise EnvironmentError(
            f"Required environment variable '{key}' is not set. "
            "Copy .env.template → .env and fill in your values."
        )
    return value


class Settings:
    # Blockfrost
    BLOCKFROST_PROJECT_ID: str = _require("BLOCKFROST_PROJECT_ID")
    BLOCKFROST_BASE_URL: str = "https://cardano-preview.blockfrost.io/api"

    # Admin wallet — mnemonic-based (BIP-39 / CIP-1852)
    # Keep this secret: anyone who has the mnemonic controls the wallet.
    ADMIN_MNEMONIC: str = _require("ADMIN_MNEMONIC")

    # Bech32 admin address — auto-derived from mnemonic if left blank.
    # Run `python -c "from cardano_service import get_admin_address; print(get_admin_address())"`
    # to display the derived address and then fund it on Preprod.
    ADMIN_ADDRESS: str | None = os.getenv("ADMIN_ADDRESS") or None

    # Vending machine
    TICKET_PRICE_LOVELACE: int = int(os.getenv("TICKET_PRICE_LOVELACE", "50000000"))
    TICKET_NAME_PREFIX: str = os.getenv("TICKET_NAME_PREFIX", "EpochSummitTicket")
    NFT_IMAGE_URI: str = os.getenv("NFT_IMAGE_URI", "ipfs://QmPlaceholder")
    POLL_INTERVAL_SECONDS: int = int(os.getenv("POLL_INTERVAL_SECONDS", "20"))

    # Server
    SERVER_PORT: int = int(os.getenv("SERVER_PORT", "8000"))
    CORS_ORIGINS: list[str] = (
        os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    )


settings = Settings()
