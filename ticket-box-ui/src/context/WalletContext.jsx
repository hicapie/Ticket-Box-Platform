/**
 * WalletContext.jsx
 *
 * Provides CIP-30 wallet state globally throughout the app.
 * Wrap your application root with <WalletProvider> to use.
 *
 * Usage:
 *   const { isConnected, connectWallet, address } = useWallet()
 */

import { createContext, useContext } from 'react'
import { useCardanoWallet } from '../hooks/useCardanoWallet'

const WalletContext = createContext(null)

export function WalletProvider({ children }) {
  const wallet = useCardanoWallet()

  return (
    <WalletContext.Provider value={wallet}>
      {children}
    </WalletContext.Provider>
  )
}

export function useWallet() {
  const ctx = useContext(WalletContext)
  if (!ctx) throw new Error('useWallet must be used inside <WalletProvider>')
  return ctx
}
