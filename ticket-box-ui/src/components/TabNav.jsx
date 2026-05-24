export default function TabNav({ activeTab, onTabChange }) {
  return (
    <div className="px-4 md:px-8 mb-6">
      <div className="max-w-2xl mx-auto">
        <div className="flex gap-2 p-1 bg-surface-card border border-surface-border rounded-2xl">
          <button
            onClick={() => onTabChange('buy')}
            className={`tab-btn ${activeTab === 'buy' ? 'tab-btn-active' : 'tab-btn-inactive'}`}
          >
            <span className="flex items-center justify-center gap-2">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v2z" />
              </svg>
              Buy Ticket
            </span>
          </button>
          <button
            onClick={() => onTabChange('check')}
            className={`tab-btn ${activeTab === 'check' ? 'tab-btn-active' : 'tab-btn-inactive'}`}
          >
            <span className="flex items-center justify-center gap-2">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Check Ticket
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
