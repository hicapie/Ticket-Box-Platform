/**
 * SuccessModal.jsx
 *
 * Shown after a successful NFT mint payment.
 * Accepts an optional `txHash` prop to link to Cardanoscan Preprod.
 */
export default function SuccessModal({ onClose, txHash }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface/90 backdrop-blur-sm animate-fadeIn">
      <div className="card max-w-sm w-full mx-4 p-8 text-center border-emerald-500/30 shadow-glow-green">
        {/* Green check icon */}
        <div className="flex justify-center mb-5">
          <div className="w-20 h-20 rounded-full bg-emerald-500/10 border-2 border-emerald-500/40 flex items-center justify-center">
            <svg className="w-10 h-10 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
        </div>

        {/* Message */}
        <h2 className="text-2xl font-extrabold text-white mb-3">Congratulations!</h2>
        <p className="text-gray-300 text-sm leading-relaxed mb-4">
          Your NFT Ticket has been minted and sent to your wallet successfully.
        </p>

        {/* Tx hash link — shown only when a real hash is available */}
        {txHash && (
          <div className="mb-5 px-3 py-2.5 bg-surface-border/20 rounded-xl">
            <p className="text-xs text-gray-500 mb-1">Transaction</p>
            <a
              href={`https://preview.cardanoscan.io/transaction/${txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono text-brand-glow hover:underline break-all"
            >
              {txHash.slice(0, 20)}…{txHash.slice(-10)} ↗
            </a>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-3">
          <button
            onClick={onClose}
            className="btn-primary bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
            View Ticket Details
          </button>
          <button
            onClick={onClose}
            className="btn-outline border-surface-border text-gray-400 hover:text-white hover:border-gray-400"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
