/**
 * useCardanoWallet.js
 *
 * CIP-30 browser wallet hook targeting Eternl.
 * Uses @meshsdk/core (BrowserWallet + Transaction) for tx building.
 *
 * Exported state & actions
 * ─────────────────────────────────────────────────────────────────────────────
 *  isConnected    boolean            wallet is enabled & ready
 *  isConnecting   boolean            connection in progress
 *  walletApi      object|null        raw CIP-30 API (low-level, if needed)
 *  meshWallet     object|null        @meshsdk/core BrowserWallet instance
 *  address        string|null        Bech32 change address (CBOR hex from CIP-30)
 *  balance        string|null        CBOR-encoded Value from CIP-30 getBalance()
 *  error          string|null        last connection / tx error message
 *  connectWallet  () => Promise      CIP-30 enable + mesh init
 *  disconnectWallet () => void       reset all state
 *  buyTicket      (formData) => Promise<string>   submits 2 ADA → admin wallet, returns txHash
 *  fetchWalletNfts () => Promise<Array>            returns NFT array filtered by policy ID
 *  verifyTicket   (unit) => Promise<{valid, reason}> calls backend /api/verify-ticket
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * CIP-30 standard: https://cips.cardano.org/cip/CIP-0030
 * MeshSDK docs:    https://meshjs.dev
 */

import { useState, useCallback, useEffect } from 'react'
import { BrowserWallet, Transaction } from '@meshsdk/core'
import { WALLET_CONFIG } from '../data/eventConfig'

const DEFAULT_TICKET_PRICE_LOVELACE = 2_000_000 // 2 ADA fallback

const WALLET_NAME = 'eternl'

/**
 * Decodes a hex-encoded Cardano asset name to a UTF-8 string.
 * Returns an empty string on failure (caller should fall back to fingerprint).
 */
function decodeAssetName(hexName) {
  if (!hexName) return ''
  try {
    const bytes = new Uint8Array(
      (hexName.match(/../g) ?? []).map((h) => parseInt(h, 16))
    )
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return ''
  }
}

export function useCardanoWallet() {
  const [isConnected,       setIsConnected]       = useState(false)
  const [isConnecting,      setIsConnecting]      = useState(false)
  const [walletApi,         setWalletApi]         = useState(null)
  const [meshWallet,        setMeshWallet]        = useState(null)
  const [address,           setAddress]           = useState(null)
  const [balance,           setBalance]           = useState(null)
  const [error,             setError]             = useState(null)
  const [ticketPriceLovelace, setTicketPriceLovelace] = useState(DEFAULT_TICKET_PRICE_LOVELACE)

  // Fetch ticket price from backend on mount; fall back to DEFAULT if API is unreachable
  useEffect(() => {
    fetch(`${WALLET_CONFIG.apiBaseUrl}/api/config`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.ticket_price_lovelace) {
          setTicketPriceLovelace(data.ticket_price_lovelace)
        }
      })
      .catch(() => { /* silently use default */ })
  }, [])

  // ── connectWallet ──────────────────────────────────────────────────────────
  const connectWallet = useCallback(async () => {
    setError(null)
    setIsConnecting(true)
    try {
      if (!window.cardano?.[WALLET_NAME]) {
        throw new Error(
          'Eternl wallet not found. Please install the Eternl browser extension.'
        )
      }

      // CIP-30: request wallet enable — prompts the user in Eternl
      const api = await window.cardano[WALLET_NAME].enable()

      // Mesh BrowserWallet re-uses the same CIP-30 session (no second prompt)
      const mesh = await BrowserWallet.enable(WALLET_NAME)

      // Use MeshSDK to get bech32 address (CIP-30 api returns CBOR hex)
      const bech32Address = await mesh.getChangeAddress()
      const rawBalance    = await api.getBalance()

      setWalletApi(api)
      setMeshWallet(mesh)
      setAddress(bech32Address)
      setBalance(rawBalance)
      setIsConnected(true)
      return null  // no error
    } catch (err) {
      const msg = err.message ?? 'Failed to connect wallet.'
      setError(msg)
      return msg  // return error so callers can check without relying on stale state
    } finally {
      setIsConnecting(false)
    }
  }, [])

  // ── disconnectWallet ───────────────────────────────────────────────────────
  const disconnectWallet = useCallback(() => {
    setWalletApi(null)
    setMeshWallet(null)
    setAddress(null)
    setBalance(null)
    setIsConnected(false)
    setError(null)
  }, [])

  // ── buyTicket ──────────────────────────────────────────────────────────────
  /**
   * Builds and submits a transaction that sends exactly TICKET_PRICE_LOVELACE
   * lovelace (2 ADA) to the admin (server) wallet address.
   *
   * The backend vending machine detects this payment and mints + sends the
   * NFT ticket back to the buyer's wallet automatically.
   *
   * @param {object} formData  - { fullName: string, dob: string } (not sent on-chain
   *                             in this tx; name is embedded in NFT metadata by the backend)
   * @returns {Promise<string>} Transaction hash (hex)
   */
  const buyTicket = useCallback(
    async (formData) => {
      if (!meshWallet) throw new Error('Wallet not connected.')

      // 1. Build & submit the payment tx (2 ADA → admin wallet)
      const tx = new Transaction({ initiator: meshWallet }).sendLovelace(
        WALLET_CONFIG.serverWalletAddress,
        String(ticketPriceLovelace)
      )

      const unsignedTx    = await tx.build()
      const signedTx      = await meshWallet.signTx(unsignedTx)
      const paymentTxHash = await meshWallet.submitTx(signedTx)

      // Get bech32 buyer address fresh (don't rely on stale `address` state)
      const buyerAddress = await meshWallet.getChangeAddress()

      // 2. Call backend to mint & send the NFT
      // The backend waits up to ~90s for the tx to confirm on-chain before minting.
      const res = await fetch(`${WALLET_CONFIG.apiBaseUrl}/api/mint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payment_tx_hash: paymentTxHash,
          buyer_address:   buyerAddress,
          attendee_name:   formData?.fullName || 'Cardano Attendee',
        }),
        signal: AbortSignal.timeout(120_000), // 120s — backend waits up to 90s
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail ?? `Mint request failed (HTTP ${res.status})`)
      }

      const { mint_tx_hash } = await res.json()
      return mint_tx_hash
    },
    [meshWallet, ticketPriceLovelace, address]
  )

  // ── fetchWalletNfts ────────────────────────────────────────────────────────
  /**
   * Returns all NFT assets in the connected wallet, shaped for NftCard.
   *
   * If VITE_POLICY_ID is set in .env.local, only tokens from that policy
   * are returned (i.e. tickets minted by this event's backend).
   * Otherwise all single-quantity tokens are returned (useful during dev).
   *
   * @returns {Promise<Array<{id, name, token, event, seat, verified,
   *                          imageUrl, altText, unit, policyId, assetName}>>}
   */
  const fetchWalletNfts = useCallback(async () => {
    if (!meshWallet) throw new Error('Wallet not connected.')

    const allAssets = await meshWallet.getAssets()

    const tickets = WALLET_CONFIG.policyId
      ? allAssets.filter((a) => a.policyId === WALLET_CONFIG.policyId)
      : allAssets.filter((a) => a.quantity === '1') // NFTs only

    return tickets.map((asset) => {
      const decodedName = decodeAssetName(asset.assetName) || asset.fingerprint
      return {
        // NftCard required fields
        id:       asset.unit,
        name:     decodedName,
        token:    '#' + asset.unit.slice(-4).toUpperCase(),
        event:    'Epoch Summit 2024',
        seat:     'General Admission',
        verified: false,           // updated after verifyTicket() call
        imageUrl: 'https://images.unsplash.com/photo-1639762681057-408e52192e55?w=600&auto=format&fit=crop&q=80',
        altText:  `NFT Ticket: ${decodedName}`,
        // Identifiers passed to verifyTicket()
        unit:         asset.unit,
        policyId:     asset.policyId,
        assetName:    asset.assetName,
      }
    })
  }, [meshWallet])

  // ── verifyTicket ───────────────────────────────────────────────────────────
  /**
   * Calls GET /api/verify-ticket on the backend to check whether the NFT
   * unit belongs to this event's minting policy and still exists on-chain.
   *
   * @param {string} unit  Full asset unit (policyId hex + assetName hex)
   * @returns {Promise<{ valid: boolean, reason: string|null }>}
   */
  const verifyTicket = useCallback(async (unit) => {
    const url = `${WALLET_CONFIG.apiBaseUrl}/api/verify-ticket?unit=${encodeURIComponent(unit)}`
    const res  = await fetch(url)
    if (!res.ok) throw new Error(`Verification request failed (HTTP ${res.status})`)
    const data = await res.json()
    return { valid: !!data.valid, reason: data.reason ?? null }
  }, [])

  // ── Return ─────────────────────────────────────────────────────────────────
  const ticketPriceAda = ticketPriceLovelace / 1_000_000

  return {
    isConnected,
    isConnecting,
    walletApi,
    meshWallet,
    address,
    balance,
    error,
    ticketPriceLovelace,
    ticketPriceAda,
    connectWallet,
    disconnectWallet,
    buyTicket,
    fetchWalletNfts,
    verifyTicket,
  }
}
