/**
 * LoadingOverlay.jsx
 *
 * Full-screen semi-transparent overlay shown during Cardano network tx processing.
 * Matches "Minting - Loading State" screen from Stitch design.
 */
export default function LoadingOverlay() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface/90 backdrop-blur-sm animate-fadeIn">
      <div className="card max-w-sm w-full mx-4 p-8 text-center border-brand/30">
        {/* Spinner */}
        <div className="flex justify-center mb-6">
          <div className="relative">
            <div className="w-16 h-16 rounded-full border-4 border-surface-border" />
            <div className="absolute inset-0 w-16 h-16 rounded-full border-4 border-brand border-t-transparent animate-spin" />
          </div>
        </div>

        {/* Title */}
        <h2 className="text-xl font-bold text-white mb-2">Minting your ticket</h2>
        <p className="text-sm text-gray-400 mb-4">
          Transaction is currently processing on the Cardano network.
        </p>

        {/* Info box */}
        <div className="flex items-start gap-3 bg-brand/10 border border-brand/20 rounded-xl p-4 text-left">
          <svg className="w-5 h-5 shrink-0 text-brand-glow mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <p className="text-sm text-gray-300 leading-relaxed">
            Minting ticket on the Cardano network...{' '}
            <span className="font-semibold text-white">
              Please do not close your browser or navigate away.
            </span>
          </p>
        </div>
      </div>
    </div>
  )
}
