/**
 * NftCard.jsx
 *
 * Responsive NFT card with hover glow effect.
 * Used in the Check Ticket NFT grid.
 */
export default function NftCard({ nft, onClick }) {
  return (
    <div
      className="nft-card group"
      onClick={() => onClick(nft)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick(nft)}
      aria-label={`Verify NFT: ${nft.name}`}
    >
      {/* Image */}
      <div className="relative aspect-square overflow-hidden">
        <img
          src={nft.imageUrl}
          alt={nft.altText}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        {/* Verified badge */}
        {nft.verified && (
          <div className="absolute top-2 right-2">
            <span className="badge-verified">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              verified
            </span>
          </div>
        )}
        {/* Hover overlay hint */}
        <div className="absolute inset-0 bg-brand/0 group-hover:bg-brand/10 transition-colors duration-300 flex items-center justify-center">
          <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 text-xs font-semibold text-white bg-brand/80 px-3 py-1 rounded-full">
            Click to verify
          </span>
        </div>
      </div>

      {/* Info */}
      <div className="p-3">
        <p className="font-semibold text-sm text-white truncate">{nft.name}</p>
        <p className="text-xs text-gray-500 font-mono mt-0.5">Token {nft.token}</p>
      </div>
    </div>
  )
}
