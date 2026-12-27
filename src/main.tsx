import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'
import { registrarServiceWorker } from './lib/actualizar'

if (import.meta.env.PROD && 'serviceWorker' in navigator)
  registrarServiceWorker().catch((e: unknown) => console.error(e))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
