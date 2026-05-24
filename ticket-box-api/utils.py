"""
utils.py
────────
Shared helpers:
  - Persistent ticket counter (file-backed, single-process safe)
  - Lovelace / ADA conversion
  - IPFS → HTTP gateway URL rewriting
"""
import json
from pathlib import Path

# ── Ticket counter ────────────────────────────────────────────────────────────

_COUNTER_FILE = Path("./ticket_counter.json")


def get_next_ticket_number() -> int:
    """
    Reads, increments, and persists the ticket counter.

    Stored in ticket_counter.json next to main.py.
    Thread-safe for single-process use (sufficient for this demo).
    For multi-process deployments, replace with a database sequence.
    """
    count = 1
    if _COUNTER_FILE.exists():
        try:
            data = json.loads(_COUNTER_FILE.read_text(encoding="utf-8"))
            count = int(data.get("count", 0)) + 1
        except (json.JSONDecodeError, ValueError, KeyError):
            count = 1
    _COUNTER_FILE.write_text(
        json.dumps({"count": count}), encoding="utf-8"
    )
    return count


# ── Unit conversions ──────────────────────────────────────────────────────────

def lovelace_to_ada(lovelace: int) -> float:
    return lovelace / 1_000_000


def ada_to_lovelace(ada: float) -> int:
    return int(ada * 1_000_000)


# ── IPFS helpers ──────────────────────────────────────────────────────────────

def ipfs_to_http_gateway(
    ipfs_uri: str,
    gateway: str = "https://ipfs.io",
) -> str:
    """
    Converts  ipfs://QmXxx...  →  https://ipfs.io/ipfs/QmXxx...

    Returns the original string unchanged if it is not an IPFS URI.
    """
    if ipfs_uri.startswith("ipfs://"):
        cid = ipfs_uri[len("ipfs://"):]
        return f"{gateway}/ipfs/{cid}"
    return ipfs_uri
