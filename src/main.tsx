import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const worker = new URL(`${import.meta.env.BASE_URL}sw.js`, document.baseURI)
  navigator.serviceWorker.register(worker).catch((error: unknown) => {
    console.warn('オフライン用の準備に失敗しました。', error)
  })
}
