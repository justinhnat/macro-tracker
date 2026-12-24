import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { applyTheme, getTheme } from './lib/theme'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 7 * 24 * 60 * 60_000,
      refetchOnWindowFocus: true,
      networkMode: 'offlineFirst', // show the last data you saw, even offline
      retry: 2,
    },
    mutations: { networkMode: 'online', retry: 3 }, // offline edits wait and send when you're back online
  },
})

// Keeps your last-seen data on the device so reopening the app is instant.
const persister = createSyncStoragePersister({ storage: window.localStorage, key: 'macros-cache-v1' })

applyTheme(getTheme())
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 7 * 24 * 60 * 60_000 }}>
      <App />
    </PersistQueryClientProvider>
  </StrictMode>,
)
