/**
 * VerificationModal.jsx
 *
 * Shown after clicking an NFT to verify it against the event contract.
 * Matches "Verification - Results" screen from Stitch design.
 *
 * @param {{ isValid: boolean, nft: object, onClose: () => void, onRetry: () => void }} props
 */
export default function VerificationModal({ isValid, nft, onClose, onRetry }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface/90 backdrop-blur-sm animate-fadeIn">
      {isValid ? (
        /* ── VALID ── */
        <div className="card max-w-sm w-full mx-4 p-8 text-center border-emerald-500/40 shadow-glow-green">
          {/* Icon */}
          <div className="flex justify-center mb-5">
            <div className="w-24 h-24 rounded-full bg-emerald-500/10 border-2 border-emerald-500/50 flex items-center justify-center">
              <svg className="w-12 h-12 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
          </div>

          <div className="inline-block bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-1 mb-3">
            <span className="text-2xl font-extrabold tracking-widest text-emerald-400 uppercase">
              VALID TICKET
            </span>
          </div>

          <p className="text-sm text-gray-400 mb-1">Verification Success</p>
          <p className="font-bold text-white mb-0.5">{nft?.event ?? 'Event'}</p>
          <p className="text-sm text-gray-400 mb-6">{nft?.seat ?? ''}</p>

          <button onClick={onClose} className="btn-primary bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Scan Next
          </button>
        </div>
      ) : (
        /* ── INVALID ── */
        <div className="card max-w-sm w-full mx-4 p-8 text-center border-red-500/40">
          {/* Icon */}
          <div className="flex justify-center mb-5">
            <div className="w-24 h-24 rounded-full bg-red-500/10 border-2 border-red-500/50 flex items-center justify-center">
              <svg className="w-12 h-12 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
          </div>

          <div className="inline-block bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-1 mb-3">
            <span className="text-2xl font-extrabold tracking-widest text-red-400 uppercase">
              INVALID TICKET
            </span>
          </div>

          <p className="text-sm font-semibold text-red-300 mb-2">Authentication Failed</p>
          <p className="text-sm text-gray-400 leading-relaxed mb-6">
            This ticket signature does not match the event contract on the Cardano network.
          </p>

          <div className="flex flex-col gap-3">
            <button onClick={onRetry} className="btn-primary bg-red-500 hover:bg-red-400 active:bg-red-600">
              Try again
            </button>
            <button onClick={onClose} className="btn-outline border-surface-border text-gray-400 hover:text-white hover:border-gray-400">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
