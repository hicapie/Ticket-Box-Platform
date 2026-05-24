import { EVENT } from '../data/eventConfig'
import { useWallet } from '../context/WalletContext'

// Icon components (inline SVG for zero-dependency icons)
const CalendarIcon = () => (
  <svg className="w-4 h-4 shrink-0 text-brand-glow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
)

const LocationIcon = () => (
  <svg className="w-4 h-4 shrink-0 text-brand-glow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
)

const TicketIcon = () => (
  <svg className="w-4 h-4 shrink-0 text-brand-glow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v2z" />
  </svg>
)

export default function Header() {
  const { ticketPriceAda } = useWallet()
  return (
    <header className="relative w-full">
      {/* Banner image */}
      <div className="relative h-48 md:h-64 w-full overflow-hidden">
        <img
          src={EVENT.bannerUrl}
          alt={`${EVENT.name} banner`}
          className="w-full h-full object-cover"
        />
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-surface/40 to-surface" />

        {/* Verified badge */}
        <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-brand/20 border border-brand/40 backdrop-blur-sm px-3 py-1.5 rounded-full text-xs font-semibold text-brand-glow">
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          Verified Cardano Event
        </div>
      </div>

      {/* Event info bar */}
      <div className="px-4 md:px-8 pb-6 -mt-4 relative z-10">
        <div className="max-w-2xl mx-auto">
          {/* Event name */}
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-1">
            {EVENT.name}
          </h1>
          <p className="text-gray-400 text-sm mb-4 font-medium">{EVENT.subtitle}</p>

          {/* Meta row */}
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-300">
            <span className="flex items-center gap-1.5">
              <CalendarIcon />
              {EVENT.date} &middot; {EVENT.time}
            </span>
            <span className="flex items-center gap-1.5">
              <LocationIcon />
              {EVENT.location}
            </span>
            <span className="flex items-center gap-1.5">
              <TicketIcon />
              <span className="text-white font-semibold">{ticketPriceAda ?? EVENT.priceAda} ADA</span>
              <span className="text-gray-500">&middot; {EVENT.ticketType}</span>
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}
