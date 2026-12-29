// Registro Automático do Service Worker PWA (Apenas em Produção - CSP-safe)
if ('serviceWorker' in navigator) {
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    navigator.serviceWorker.getRegistrations().then(function (registrations) {
      for (var i = 0; i < registrations.length; i++) {
        registrations[i].unregister();
      }
    });
    if ('caches' in window) {
      caches.keys().then(function (names) {
        for (var j = 0; j < names.length; j++) {
          caches.delete(names[j]);
        }
      });
    }
  } else {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js')
        .then(function (reg) {
          console.log('✅ Celebre Service Worker registrado com sucesso:', reg.scope);
        })
        .catch(function (err) {
          console.warn('Service Worker não pôde ser registrado:', err);
        });
    });
  }
}
