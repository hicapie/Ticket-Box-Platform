/**
 * BuyTicketTab.jsx
 *
 * Tab 1: Minting flow — attendee registration form + CIP-30 wallet interaction.
 * States: form → loading overlay → success modal
 * Matches "Event Page - Buy Ticket", "Minting - Loading State",
 * and "Minting - Success State" Stitch screens.
 */

import { useState } from 'react'
import { EVENT } from '../../data/eventConfig'
import LoadingOverlay from '../modals/LoadingOverlay'
import SuccessModal from '../modals/SuccessModal'
import { useWallet } from '../../context/WalletContext'

// REMOVED: MINT_DURATION_MS — delay is gone; we await the real transaction

export default function BuyTicketTab() {
  const { connectWallet, isConnecting, error: walletError, buyTicket, ticketPriceAda } = useWallet()

  const [form, setForm] = useState({ fullName: '', dob: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [mintState, setMintState] = useState('idle') // 'idle' | 'loading' | 'success'
  const [txHash, setTxHash] = useState(null)

  function validate() {
    const errs = {}
    if (!form.fullName.trim()) errs.fullName = 'Full name is required.'
    if (!form.dob) errs.dob = 'Date of birth is required.'
    return errs
  }

  async function handleBuyTicket(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setFieldErrors(errs)
      return
    }
    setFieldErrors({})

    // 1. Trigger CIP-30 wallet connection (prompts Eternl extension)
    const connectError = await connectWallet()
    if (connectError) return

    // 2. Show loading overlay while the transaction is being built & submitted
    setMintState('loading')
    try {
      // 3. Build and submit the 2 ADA payment tx via @meshsdk/core
      //    The backend vending machine detects it and mints the NFT back.
      const hash = await buyTicket(form)
      setTxHash(hash)
      setMintState('success')
    } catch (err) {
      setMintState('idle')
      setFieldErrors({ submit: err.message ?? 'Transaction failed. Please try again.' })
    }
  }

  function handleChange(e) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
    if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  const total = (ticketPriceAda + EVENT.networkFeeAda).toFixed(2)

  return (
    <>
      {/* Loading overlay */}
      {mintState === 'loading' && <LoadingOverlay />}

      {/* Success modal — passes real txHash for Cardanoscan link */}
      {mintState === 'success' && (
        <SuccessModal txHash={txHash} onClose={() => { setMintState('idle'); setTxHash(null) }} />
      )}

      <div className="px-4 md:px-8 pb-10">
        <div className="max-w-2xl mx-auto grid md:grid-cols-2 gap-5">

          {/* ── Attendee Details ── */}
          <div className="card p-6">
            <h2 className="text-base font-bold text-white mb-5 flex items-center gap-2">
              <svg className="w-4 h-4 text-brand-glow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              Attendee Details
            </h2>

            <form onSubmit={handleBuyTicket} noValidate className="flex flex-col gap-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  name="fullName"
                  value={form.fullName}
                  onChange={handleChange}
                  placeholder="e.g. Alice Cardano"
                  className={`input-field ${fieldErrors.fullName ? 'border-red-500 focus:ring-red-500/60' : ''}`}
                  autoComplete="name"
                />
                {fieldErrors.fullName && (
                  <p className="mt-1 text-xs text-red-400">{fieldErrors.fullName}</p>
                )}
              </div>

              {/* Date of Birth */}
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                  Date of Birth
                </label>
                <input
                  type="date"
                  name="dob"
                  value={form.dob}
                  onChange={handleChange}
                  className={`input-field ${fieldErrors.dob ? 'border-red-500 focus:ring-red-500/60' : ''}`}
                />
                {fieldErrors.dob && (
                  <p className="mt-1 text-xs text-red-400">{fieldErrors.dob}</p>
                )}
                <p className="mt-1.5 text-xs text-gray-600">Required for age-restricted access control.</p>
              </div>

              {/* Wallet error */}
              {walletError && (
                <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                  <svg className="w-4 h-4 text-red-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  </svg>
                  <p className="text-xs text-red-300">{walletError}</p>
                </div>
              )}

              {/* Transaction / submit error */}
              {fieldErrors.submit && (
                <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                  <svg className="w-4 h-4 text-red-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  </svg>
                  <p className="text-xs text-red-300">{fieldErrors.submit}</p>
                </div>
              )}

              {/* Buy Ticket button */}
              <button
                type="submit"
                disabled={isConnecting || mintState === 'loading'}
                className="btn-primary mt-1 py-4 text-base"
              >
                {isConnecting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Connecting wallet...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v2z" />
                    </svg>
                    Buy Ticket
                  </>
                )}
              </button>

              <p className="text-center text-xs text-gray-600 flex items-center justify-center gap-1">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                Secure transaction on Cardano
              </p>
            </form>
          </div>

          {/* ── Order Summary ── */}
          <div className="card p-6 h-fit">
            <h2 className="text-base font-bold text-white mb-5 flex items-center gap-2">
              <svg className="w-4 h-4 text-brand-glow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Order Summary
            </h2>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-gray-300">
                <span>{EVENT.ticketType}</span>
                <span className="font-mono">1 × {ticketPriceAda} ADA</span>
              </div>
              <div className="flex justify-between text-gray-500">
                <span>Network Fee</span>
                <span className="font-mono">~{EVENT.networkFeeAda} ADA</span>
              </div>
              <div className="border-t border-surface-border pt-3 flex justify-between text-white font-bold">
                <span>Total</span>
                <span className="font-mono text-brand-glow">{total} ADA</span>
              </div>
            </div>

            {/* Perks */}
            <div className="mt-5 space-y-2">
              {['Front Row Access', 'Exclusive Lounge', 'Collectible NFT Airdrop'].map((perk) => (
                <div key={perk} className="flex items-center gap-2 text-xs text-gray-400">
                  <svg className="w-3.5 h-3.5 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  {perk}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
