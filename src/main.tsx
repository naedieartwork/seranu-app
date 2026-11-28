import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register SERANU PWA Service Worker (enables offline caching & background Adzan local push)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration?.active) {
          registration.active.postMessage({ type: 'CHECK_DUE_PRAYERS_NOW' });
        }
      }
    });
  } catch {
    // Gracefully ignore in restricted preview environments
  }
}

createRoot(document.getElementById('root')!).render(<App />);
