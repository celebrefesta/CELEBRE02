import * as Sentry from '@sentry/react';

const isProdDomain =
  import.meta.env.PROD &&
  typeof window !== 'undefined' &&
  (window.location.hostname === 'celebrefesta.com.br' ||
    window.location.hostname === 'www.celebrefesta.com.br');

function sanitizarTextoLGPD(valor) {
  if (typeof valor !== 'string') return valor;
  return valor
    .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[CPF_OCULTO]')
    .replace(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, '[CNPJ_OCULTO]')
    .replace(/\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\b(re_[A-Za-z0-9]{16,}|APP_USR-[A-Za-z0-9\-]{16,})\b/g, '[SECRET_REDACTED]');
}

if (isProdDomain) {
  Sentry.init({
    dsn: 'https://9e226f063cffe0350bdae7b08c227d96@o4512685379682304.ingest.us.sentry.io/4512685392068608',
    environment: 'production',
    sendDefaultPii: false,
    integrations: [
      Sentry.browserTracingIntegration(),
    ],
    // 20% de amostragem de tracing em produção (leve para PageSpeed e econômico na cota grátis)
    tracesSampleRate: 0.2,
    tracePropagationTargets: [/^https:\/\/celebrefesta\.com\.br\/api\//],
    ignoreErrors: [
      'ResizeObserver loop limit exceeded',
      'ResizeObserver loop completed with undelivered notifications.',
      'Failed to fetch dynamically imported module',
      'Importing a module script failed',
      'Non-Error promise rejection captured',
    ],
    beforeSend(event) {
      // 🛡️ Remoção estrita de cabeçalhos sensíveis e PII (LGPD)
      if (event.request && event.request.headers) {
        delete event.request.headers.Authorization;
        delete event.request.headers.authorization;
        delete event.request.headers.Cookie;
        delete event.request.headers.cookie;
      }
      if (event.user) {
        delete event.user.email;
        delete event.user.ip_address;
        delete event.user.username;
      }
      if (event.message) {
        event.message = sanitizarTextoLGPD(event.message);
      }
      if (Array.isArray(event.breadcrumbs)) {
        event.breadcrumbs = event.breadcrumbs.map((b) => ({
          ...b,
          message: sanitizarTextoLGPD(b.message),
        }));
      }
      return event;
    },
  });
}
