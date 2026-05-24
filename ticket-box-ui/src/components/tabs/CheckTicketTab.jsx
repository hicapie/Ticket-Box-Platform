/**
 * CheckTicketTab.jsx
 *
 * Tab 2: Check-in / Verification flow.
 * States:
 *   - initial  → "Show NFTs in wallet" CTA
 *   - loading  → spinner while fetching assets
 *   - grid     → NFT grid (click to verify)
 *   - verifying → per-NFT loading state
 *   - result   → VerificationModal (valid/invalid)
 *
 * Matches "Check Ticket - Initial State", "Check Ticket - NFT List",
 * and "Verification - Results" Stitch screens.
 */

import { useState } from 'react'
import { useWallet } from '../../context/WalletContext'
// MOCK_NFTS removed — real assets are fetched from the connected wallet
import NftCard from '../NftCard'
import VerificationModal from '../modals/VerificationModal'

// VERIFY_DURATION_MS removed — real API call replaces the setTimeout mock

export default function CheckTicketTab() {
  const { isConnected, isConnecting, connectWallet, error: walletError, fetchWalletNfts, verifyTicket } = useWallet()

  const [uiState, setUiState] = useState('initial') // 'initial' | 'fetching' | 'grid' | 'verifying' | 'result'
  const [nfts, setNfts] = useState([])
  const [selectedNft, setSelectedNft] = useState(null)
  const [isValid, setIsValid] = useState(null)

  async function handleShowNfts() {
    await connectWallet()
    if (walletError) return

    setUiState('fetching')
    try {
      // Fetch real NFT assets from the connected wallet via @meshsdk/core
      const tickets = await fetchWalletNfts()
      setNfts(tickets)
      setUiState('grid')
    } catch (err) {
      console.error('Failed to fetch NFTs:', err)
      setUiState('initial') // reset so the user can retry
    }
  }

  async function handleNftClick(nft) {
    setSelectedNft(nft)
    setUiState('verifying')
    try {
      // Call the backend /api/verify-ticket endpoint with the NFT's asset unit
      const result = await verifyTicket(nft.unit)
      setIsValid(result.valid)
      setUiState('result')
    } catch (err) {
      console.error('Verification failed:', err)
      setIsValid(false) // treat errors as invalid
      setUiState('result')
    }
  }

  function handleRetry() {
    setUiState('grid')
    setSelectedNft(null)
    setIsValid(null)
  }

  function handleCloseModal() {
    setUiState('grid')
    setSelectedNft(null)
    setIsValid(null)
  }

  return (
    <div className="px-4 md:px-8 pb-10">
      <div className="max-w-2xl mx-auto">

        {/* ── INITIAL STATE ── */}
        {uiState === 'initial' && (
          <div className="card p-10 flex flex-col items-center text-center gap-6">
            {/* Large wallet icon */}
            <div className="w-24 h-24 rounded-full bg-brand/10 border-2 border-brand/30 flex items-center justify-center">
              <svg className="w-12 h-12 text-brand-glow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18-3a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6m18 0V5.25A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25V6" />
              </svg>
            </div>

            <div>
              <h2 className="text-xl font-bold text-white mb-2">Connect Wallet</h2>
              <p className="text-sm text-gray-400 max-w-xs leading-relaxed">
                Connect your Cardano wallet to scan your held NFTs and verify your ticket ownership for this event.
              </p>
            </div>

            {walletError && (
              <div className="w-full flex items-start gap-2 bg-red-500/10 border border-red-500/20 rounded-xl p-3 text-left">
                <svg className="w-4 h-4 text-red-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                </svg>
                <p className="text-xs text-red-300">{walletError}</p>
              </div>
            )}

            <button
              onClick={handleShowNfts}
              disabled={isConnecting}
              className="btn-primary max-w-xs"
            >
              {isConnecting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9" />
                  </svg>
                  Show NFTs in wallet
                </>
              )}
            </button>

            <p className="text-xs text-gray-600 flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              Secure connection via Cardano Preprod
            </p>
          </div>
        )}

        {/* ── FETCHING NFTS ── */}
        {uiState === 'fetching' && (
          <div className="card p-10 flex flex-col items-center text-center gap-4">
            <div className="relative">
              <div className="w-12 h-12 rounded-full border-4 border-surface-border" />
              <div className="absolute inset-0 w-12 h-12 rounded-full border-4 border-brand border-t-transparent animate-spin" />
            </div>
            <p className="text-sm text-gray-400 animate-pulse">Fetching NFTs from your wallet...</p>
          </div>
        )}

        {/* ── NFT GRID ── */}
        {(uiState === 'grid' || uiState === 'verifying') && (
          <>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-white">My Tickets</h2>
                <p className="text-xs text-gray-500 mt-0.5">View and manage your verified NFT event passes.</p>
              </div>
              <span className="text-xs text-gray-500 border border-surface-border rounded-lg px-3 py-1.5">
                {nfts.length} NFT{nfts.length !== 1 ? 's' : ''}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {nfts.map((nft) => (
                <div key={nft.id} className="relative">
                  <NftCard nft={nft} onClick={handleNftClick} />
                  {/* Per-card verifying overlay */}
                  {uiState === 'verifying' && selectedNft?.id === nft.id && (
                    <div className="absolute inset-0 rounded-2xl bg-surface/80 backdrop-blur-sm flex items-center justify-center">
                      <div className="w-8 h-8 rounded-full border-4 border-brand border-t-transparent animate-spin" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── VERIFICATION MODAL ── */}
        {uiState === 'result' && selectedNft && (
          <VerificationModal
            isValid={isValid}
            nft={selectedNft}
            onClose={handleCloseModal}
            onRetry={handleRetry}
          />
        )}

      </div>
    </div>
  )
}
