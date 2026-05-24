/**
 * eventConfig.js
 *
 * Central configuration for the event.
 * Replace these values and the banner image URL for a real deployment.
 */

export const EVENT = {
  name: 'Epoch Summit 2026',
  subtitle: 'Secure Your Spot in the Future',
  date: 'Oct 12, 2026',
  time: '10:00 AM',
  location: 'Cardano Virtual Hall',
  ticketType: 'General Admission',
  priceAda: 3,
  networkFeeAda: 0.17,
  // Banner — Stitch design reference (replace with your own hosted asset for production)
  bannerUrl: 'https://images.unsplash.com/photo-1639762681057-408e52192e55?w=1400&auto=format&fit=crop&q=80',
}

/**
 * Web3 / backend configuration.
 *
 * Values are read from Vite env vars (prefix VITE_) so they can differ
 * between dev and production without changing source code.
 *
 * Create ticket-box-ui/.env.local and set:
 *   VITE_SERVER_WALLET_ADDRESS=addr_test1...   ← from `python -c "from cardano_service import get_admin_address; print(get_admin_address())"`
 *   VITE_API_BASE_URL=http://localhost:8000
 *   VITE_POLICY_ID=                            ← from GET /api/policy-id after backend starts
 */
export const WALLET_CONFIG = {
  /** Bech32 address of the admin (server) wallet — receives the 2 ADA payment. */
  serverWalletAddress:
    import.meta.env.VITE_SERVER_WALLET_ADDRESS ?? 'addr_test1REPLACE_WITH_REAL_ADDRESS',

  /** Base URL of the ticket-box-api FastAPI backend. */
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000',

  /**
   * Minting policy ID (56-char hex).
   * When set, wallet NFT fetching is filtered to only show tickets from
   * this event. Leave empty during development to show all NFTs.
   */
  policyId: import.meta.env.VITE_POLICY_ID ?? '',

  /** Ticket price in lovelace (must match TICKET_PRICE_LOVELACE in .env). */
  ticketPriceLovelace: 2_000_000,
}

/**
 * Mock NFT assets returned after connecting the wallet.
 * In production, fetch these via CIP-30 `api.getAssets()` or an indexer.
 */
export const MOCK_NFTS = [
  {
    id: 'nft-001',
    name: 'Cardano Summit VIP',
    token: '#0042',
    event: 'Cardano Summit 2026',
    seat: 'VIP - Block A, Row 4',
    verified: true,
    imageUrl: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=600&auto=format&fit=crop&q=80',
    altText: 'Live concert stage',
  },
  {
    id: 'nft-002',
    name: 'Neon Nights Fest',
    token: '#1098',
    event: 'Neon Synthesis Tour',
    seat: 'VIP - Block A, Row 4',
    verified: true,
    imageUrl: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600&auto=format&fit=crop&q=80',
    altText: 'Abstract digital network',
  },
  {
    id: 'nft-003',
    name: 'Web3 Builders Expo',
    token: '#0815',
    event: 'Web3 Builders Expo 2026',
    seat: 'General Admission',
    verified: false,
    imageUrl: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&auto=format&fit=crop&q=80',
    altText: 'Geometric light installation',
  },
]
