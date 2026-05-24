# Ticket Box — NFT Ticketing on Cardano

A full-stack decentralised ticketing application built on the **Cardano Preview testnet**.  
Attendees pay in ADA from their browser wallet and receive a unique **CIP-25 NFT ticket** minted directly to their address — no custodian, no intermediary.

---

## Features

- **Buy a ticket** — connect an Eternl wallet, pay 3 ADA, and receive a minted NFT in the same transaction flow
- **Verify a ticket** — paste any Cardano asset unit to confirm it belongs to this event's minting policy
- **On-chain metadata** — every ticket carries CIP-25 metadata (name, image, event, venue, attendee)
- **Dynamic price** — ticket price is served from the backend API and reflected in the UI automatically
- **Dual mint triggers** — a direct REST endpoint (`POST /api/mint`) for the UI flow *plus* an automated vending-machine poller as a fallback

---

## Architecture

```
┌─────────────────────────────────────────┐
│             Browser (Vite + React)      │
│                                         │
│  ① User connects Eternl (CIP-30)        │
│  ② MeshSDK builds payment tx           │
│     (buyer → admin wallet, 3 ADA)       │
│  ③ tx submitted; txHash returned        │
│  ④ POST /api/mint {txHash, address}     │
│     ← mint_tx_hash returned             │
│  ⑤ SuccessModal shown with scan link   │
└────────────────┬────────────────────────┘
                 │ HTTP / JSON
┌────────────────▼────────────────────────┐
│          FastAPI (Python 3.12)          │
│                                         │
│  GET  /api/healthz                      │
│  GET  /api/config   → price, policy_id  │
│  GET  /api/policy-id                    │
│  GET  /api/verify-ticket?unit=…         │
│  POST /api/mint                         │
│    • polls Blockfrost until tx confirmed│
│    • verifies payment ≥ ticket price    │
│    • calls cardano_service.mint()       │
│                                         │
│  Background: vending_machine_loop()     │
│    • polls admin address every 20 s     │
│    • auto-mints on new payments         │
└────────────────┬────────────────────────┘
                 │ pycardano + Blockfrost API
┌────────────────▼────────────────────────┐
│        Cardano Preview Testnet          │
│                                         │
│  Admin wallet (mnemonic, CIP-1852)      │
│  NativeScript policy (ScriptPubkey)     │
│  Blockfrost project: preview…           │
└─────────────────────────────────────────┘
```

### Key flows

| Flow | Steps |
|------|-------|
| **Buy** | Connect wallet → build 3 ADA payment tx → submit → call POST /api/mint → backend waits for confirmation → mints NFT → sends to buyer |
| **Verify** | Paste asset unit → GET /api/verify-ticket → check policy prefix → Blockfrost confirms token exists on-chain |
| **Vending machine** | Backend polls admin address every 20 s → detects new payment → mints NFT (fallback path) |

---

## Tech Stack

### Frontend — `ticket-box-ui/`

| Technology | Role |
|------------|------|
| React 18 | UI framework |
| Vite 5 | Dev server & bundler |
| Tailwind CSS 3 | Styling |
| **@meshsdk/core 1.x** | Cardano wallet integration (CIP-30 + tx builder) |
| vite-plugin-wasm | WASM support required by MeshSDK |
| vite-plugin-node-polyfills | Node.js polyfills for browser CBOR/crypto |

### Backend — `ticket-box-api/`

| Technology | Role |
|------------|------|
| Python 3.12 | Runtime |
| **FastAPI** | REST API framework |
| **pycardano 0.12.0** | Cardano transaction building & signing |
| **blockfrost-python** | Chain queries & tx submission |
| python-dotenv | Environment configuration |
| uvicorn | ASGI server |

### Cardano

| Component | Detail |
|-----------|--------|
| Network | Preview testnet |
| Key derivation | BIP-39 mnemonic → CIP-1852 path `m/1852'/1815'/0'/0/0` |
| Signing key type | `PaymentExtendedSigningKey` (ed25519-bip32, 128-byte payload) |
| Minting policy | `ScriptPubkey` bound to admin verification key hash |
| Metadata standard | CIP-25 (label 721) wrapped in `AlonzoMetadata` |
| Min ADA (NFT UTxO) | Computed dynamically via `min_lovelace()` (~1.22 ADA) |

---

## Project Structure

```
ticket-box/
├── start.ps1                  ← launch both servers with one command
│
├── ticket-box-api/            ← Python / FastAPI backend
│   ├── main.py                ← FastAPI app, all endpoints
│   ├── cardano_service.py     ← key derivation, policy, mint logic
│   ├── vending_machine.py     ← background payment poller
│   ├── config.py              ← pydantic settings from .env
│   ├── utils.py               ← ticket counter helper
│   ├── requirements.txt
│   ├── .env                   ← secrets (gitignored)
│   └── .env.template          ← safe template to commit
│
└── ticket-box-ui/             ← React / Vite frontend
    ├── src/
    │   ├── App.jsx
    │   ├── hooks/
    │   │   └── useCardanoWallet.js   ← wallet + buyTicket logic
    │   ├── context/
    │   │   └── WalletContext.jsx
    │   ├── components/
    │   │   ├── tabs/
    │   │   │   ├── BuyTicketTab.jsx
    │   │   │   └── CheckTicketTab.jsx
    │   │   └── modals/
    │   │       ├── SuccessModal.jsx
    │   │       └── LoadingOverlay.jsx
    │   └── data/
    │       └── eventConfig.js        ← event metadata & fallback config
    ├── .env.local                    ← wallet address, policy ID (gitignored)
    └── vite.config.js
```

---

## Setup & Installation

### Prerequisites

- Python 3.12+
- Node.js 18+
- [Eternl wallet](https://eternl.io) browser extension (connected to **Preview** testnet)
- A [Blockfrost](https://blockfrost.io) account — create a **Preview** project and copy the API key

---

### 1. Clone the repository

```bash
git clone <repo-url>
cd ticket-box
```

---

### 2. Backend setup

```bash
cd ticket-box-api

# Create virtual environment
python -m venv venv

# Activate (Windows PowerShell)
.\venv\Scripts\Activate.ps1
# Activate (macOS / Linux)
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

#### Configure the backend

```bash
# Copy the template
cp .env.template .env
```

Edit `.env` and fill in your values:

```env
BLOCKFROST_PROJECT_ID=previewXXXXXXXXXXXXXXXXXXXXXXXX
ADMIN_MNEMONIC=word1 word2 ... word24
ADMIN_ADDRESS=                        # leave blank — auto-derived on startup
TICKET_PRICE_LOVELACE=3000000         # 3 ADA minimum (see note below)
TICKET_NAME_PREFIX=EpochSummitTicket
NFT_IMAGE_URI=ipfs://Qm...            # upload your image to nft.storage first
POLL_INTERVAL_SECONDS=20
SERVER_PORT=8000
CORS_ORIGINS=http://localhost:5173
```

#### Derive your admin address and policy ID

Start the backend once to print the derived values:

```bash
uvicorn main:app --port 8000
```

Then call:

```
GET http://localhost:8000/api/config
```

Note the returned `policy_id` and the admin address logged on startup.

#### Fund the admin wallet

Send at least **5 ADA** to your admin address from the [Preview Faucet](https://docs.cardano.org/cardano-testnets/tools/faucet/).  
This float ensures the mint transaction always has enough ADA to cover the NFT output (~1.22 ADA), network fee (~0.19 ADA), and change output (≥ 1 ADA minimum UTxO).

> **Why 3 ADA minimum ticket price?**  
> Each mint spends ~1.22 ADA (NFT min output) + ~0.19 ADA (fee).  
> The remaining change to the admin must exceed the minimum UTxO (~0.97 ADA on Preview).  
> At 2 ADA the change is only ~0.59 ADA — below the minimum, so the transaction fails.  
> At 3 ADA the change is ~1.59 ADA — safely above it.

---

### 3. Frontend setup

```bash
cd ticket-box-ui

npm install
```

#### Configure the frontend

Create `ticket-box-ui/.env.local`:

```env
VITE_SERVER_WALLET_ADDRESS=addr_test1v...   # admin address from step above
VITE_API_BASE_URL=http://localhost:8000
VITE_POLICY_ID=0855bd27...                  # from GET /api/config
```

---

### 4. Run both servers

From the project root (Windows PowerShell):

```powershell
.\start.ps1
```

This opens two terminal windows:
- **Backend**: `uvicorn main:app --reload --port 8000`
- **Frontend**: `npm run dev` at `http://localhost:5173`

To start manually in separate terminals:

```bash
# terminal 1 — backend
cd ticket-box-api
uvicorn main:app --reload --port 8000

# terminal 2 — frontend
cd ticket-box-ui
npm run dev
```

---

## Usage

1. Open `http://localhost:5173` in a browser with the Eternl extension installed
2. Switch Eternl to **Preview** testnet and ensure you have Preview tADA
3. Click **Buy Ticket**, fill in your name, and confirm the payment in Eternl
4. The loading overlay stays open while the backend confirms the payment and mints the NFT (~30–60 s)
5. A success screen appears with a link to the mint transaction on [CardanoScan Preview](https://preview.cardanoscan.io)
6. Switch to the **Check Ticket** tab and paste your asset unit (`<policy_id><hex_asset_name>`) to verify ownership

---

## API Reference

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/healthz` | Health check, returns active policy ID |
| `GET` | `/api/config` | Ticket price (lovelace + ADA) and policy ID |
| `GET` | `/api/policy-id` | Policy ID only |
| `GET` | `/api/verify-ticket?unit=<unit>` | Verify an asset belongs to this event |
| `POST` | `/api/mint` | Trigger NFT mint after payment is confirmed |

### POST /api/mint — request body

```json
{
  "payment_tx_hash": "abc123...",
  "buyer_address":   "addr_test1q...",
  "attendee_name":   "Alice"
}
```

### POST /api/mint — response

```json
{
  "mint_tx_hash": "def456...",
  "buyer_address": "addr_test1q..."
}
```

---

## Environment Variables Reference

### Backend (`.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `BLOCKFROST_PROJECT_ID` | ✅ | Blockfrost Preview project key |
| `ADMIN_MNEMONIC` | ✅ | 24-word BIP-39 mnemonic for the admin/server wallet |
| `ADMIN_ADDRESS` | Optional | Override derived bech32 address |
| `TICKET_PRICE_LOVELACE` | ✅ | Price in lovelace (minimum 3 000 000) |
| `TICKET_NAME_PREFIX` | ✅ | Asset name prefix, e.g. `EpochSummitTicket` |
| `NFT_IMAGE_URI` | ✅ | IPFS URI for the ticket image |
| `POLL_INTERVAL_SECONDS` | ✅ | Vending machine polling frequency |
| `SERVER_PORT` | ✅ | uvicorn port (default 8000) |
| `CORS_ORIGINS` | ✅ | Allowed frontend origins |

### Frontend (`.env.local`)

| Variable | Description |
|----------|-------------|
| `VITE_SERVER_WALLET_ADDRESS` | Admin wallet bech32 address (payment destination) |
| `VITE_API_BASE_URL` | Backend base URL |
| `VITE_POLICY_ID` | Minting policy ID for ticket verification |
