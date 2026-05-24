import { useState } from 'react'
import { WalletProvider } from './context/WalletContext'
import Header from './components/Header'
import TabNav from './components/TabNav'
import Footer from './components/Footer'
import BuyTicketTab from './components/tabs/BuyTicketTab'
import CheckTicketTab from './components/tabs/CheckTicketTab'

export default function App() {
  const [activeTab, setActiveTab] = useState('buy')

  return (
    <WalletProvider>
      <div className="min-h-screen flex flex-col bg-surface">
        {/* Fixed header area */}
        <Header />

        {/* Tab navigation */}
        <TabNav activeTab={activeTab} onTabChange={setActiveTab} />

        {/* Main content */}
        <main className="flex-1">
          {activeTab === 'buy' ? <BuyTicketTab /> : <CheckTicketTab />}
        </main>

        {/* Footer */}
        <Footer />
      </div>
    </WalletProvider>
  )
}
