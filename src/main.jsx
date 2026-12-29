import './instrument';
import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Sentry from '@sentry/react';
import App from './App.jsx';
import './index.css';

// 🔄 Auto-recuperação quando uma nova versão do app for publicada
window.addEventListener('vite:preloadError', () => {
  window.location.reload();
});

window.addEventListener('error', (event) => {
  const msg = event?.message || '';
  if (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('Expected a JavaScript-or-Wasm module script')
  ) {
    const jaRecarregou = sessionStorage.getItem('celebre_chunk_reload');
    if (!jaRecarregou) {
      sessionStorage.setItem('celebre_chunk_reload', 'true');
      window.location.reload();
    }
  }
});

window.addEventListener('load', () => {
  setTimeout(() => {
    sessionStorage.removeItem('celebre_chunk_reload');
  }, 2000);
});

const TelaErroFallback = () => (
  <div
    style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#0f172a',
      color: '#f8fafc',
      padding: '24px',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
    }}
  >
    <div
      style={{
        maxWidth: '420px',
        width: '100%',
        background: '#1e293b',
        border: '1px solid rgba(197, 160, 89, 0.45)',
        borderRadius: '16px',
        padding: '32px 24px',
        textAlign: 'center',
        boxShadow: '0 20px 45px rgba(0,0,0,0.4)',
      }}
    >
      <div style={{ fontSize: '2.2rem', marginBottom: '12px' }}>🛡️</div>
      <h2 style={{ margin: '0 0 10px 0', fontSize: '1.25rem', color: '#ffffff' }}>
        Ops! Algo inesperado aconteceu
      </h2>
      <p style={{ margin: '0 0 22px 0', fontSize: '0.92rem', color: '#cbd5e1', lineHeight: 1.5 }}>
        Nossa equipe técnica já foi notificada automaticamente. Recarregue a página para continuar de onde parou.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        style={{
          background: '#c5a059',
          color: '#0f172a',
          border: 'none',
          borderRadius: '10px',
          padding: '12px 24px',
          fontWeight: 800,
          fontSize: '0.95rem',
          cursor: 'pointer',
        }}
      >
        Recarregar Sistema
      </button>
    </div>
  </div>
);

const rootElement = document.getElementById('root');
ReactDOM.createRoot(rootElement, {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
}).render(
  <React.StrictMode>
    <Sentry.ErrorBoundary fallback={<TelaErroFallback />}>
      <App />
    </Sentry.ErrorBoundary>
  </React.StrictMode>,
);
