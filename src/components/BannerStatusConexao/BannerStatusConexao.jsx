import React, { useState, useEffect, useRef } from 'react';
import './BannerStatusConexao.css';

/**
 * 📡 Banner Inteligente de Conexão (Offline / Reconectado)
 * Essencial para uso em galpão e aplicativo Android (TWA) quando o sinal 4G/Wi-Fi oscila.
 */
const BannerStatusConexao = () => {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [mostrarReconectado, setMostrarReconectado] = useState(false);
  const esteveOfflineRef = useRef(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const timerRef = useRef(null);

  useEffect(() => {
    const handleOffline = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      esteveOfflineRef.current = true;
      setMostrarReconectado(false);
      setOnline(false);
    };

    const handleOnline = () => {
      setOnline(true);
      if (esteveOfflineRef.current) {
        esteveOfflineRef.current = false;
        setMostrarReconectado(true);
        timerRef.current = setTimeout(() => {
          setMostrarReconectado(false);
        }, 4000);
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (online && !mostrarReconectado) return null;

  return (
    <div
      className={`celebre-conn-banner ${online ? 'is-online' : 'is-offline'}`}
      role="status"
      aria-live="polite"
    >
      <div className="celebre-conn-banner-inner">
        <span className="celebre-conn-dot" aria-hidden="true"></span>
        <span className="celebre-conn-text">
          {online
            ? 'Conexão restabelecida! Seus dados estão sincronizados.'
            : 'Sem conexão com a internet — reconectando automaticamente...'}
        </span>
        {!online && (
          <button
            type="button"
            className="celebre-conn-retry"
            onClick={() => window.location.reload()}
          >
            Tentar novamente
          </button>
        )}
      </div>
    </div>
  );
};

export default BannerStatusConexao;
