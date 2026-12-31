import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './gaming.css'
import './theme'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Installable app + push notifications. Dev builds skip the service
// worker so hot reload keeps working.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
