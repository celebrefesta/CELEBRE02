// 🔒 Canonicalização de Domínio + Sincronização Imediata de Tema (CSP-safe, sem inline)
(function () {
  try {
    var hostname = window.location.hostname;
    var allowedDomains = ['celebrefesta.com.br', 'www.celebrefesta.com.br', 'localhost', '127.0.0.1'];
    var isAllowed = allowedDomains.some(function (d) {
      return hostname === d || hostname.endsWith('.' + d);
    });
    if (!isAllowed) {
      var path = window.location.pathname || '';
      var search = window.location.search || '';
      var hash = window.location.hash || '';
      window.location.replace('https://celebrefesta.com.br' + path + search + hash);
      return;
    }
  } catch (e) {}

  try {
    var pathname = window.location.pathname || '';
    var isLanding = pathname === '/' || pathname === '';
    var tenantId = localStorage.getItem('tenantId');

    // ⚡ Preload da imagem hero apenas na Landing Page (evita warnings de preload não usado nas rotas logadas)
    if (isLanding && document.head) {
      var heroPreload = document.createElement('link');
      heroPreload.rel = 'preload';
      heroPreload.as = 'image';
      heroPreload.href = '/landingpage-hero.jpg';
      heroPreload.setAttribute('fetchpriority', 'high');
      document.head.appendChild(heroPreload);
    }

    // 🔒 Landing Page ou visitante sem tenant logado sempre usa Dourado Celebre padrão (#c5a059)
    var rawAccent = (!isLanding && tenantId) ? (localStorage.getItem('accentColor') || '#c5a059') : '#c5a059';
    var savedAccent = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(rawAccent) ? rawAccent : '#c5a059';
    var savedTheme = (!isLanding && tenantId) ? (localStorage.getItem('theme') || 'light') : 'light';
    var savedDarkStyle = (!isLanding && tenantId) ? (localStorage.getItem('darkStyle') || 'gray') : 'none';
    var isDark = savedTheme.indexOf('dark') !== -1;

    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-dark-style', isDark ? savedDarkStyle : 'none');

    var escurecerHex = function (hex, percent) {
      try {
        var c = hex.replace('#', '');
        if (c.length === 3) c = c.split('').map(function (x) { return x + x; }).join('');
        var num = parseInt(c, 16);
        var p = percent || 18;
        var r = Math.max(0, (num >> 16) - Math.round(255 * (p / 100)));
        var g = Math.max(0, ((num >> 8) & 0x00FF) - Math.round(255 * (p / 100)));
        var b = Math.max(0, (num & 0x0000FF) - Math.round(255 * (p / 100)));
        return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
      } catch (e) {
        return hex;
      }
    };

    var darkerAccent = escurecerHex(savedAccent, 18);
    document.documentElement.style.setProperty('--dourado', savedAccent, 'important');
    document.documentElement.style.setProperty('--cor-destaque', savedAccent, 'important');
    document.documentElement.style.setProperty('--primary-color', savedAccent, 'important');
    document.documentElement.style.setProperty('--gold-primary', savedAccent, 'important');
    document.documentElement.style.setProperty('--gold-dark', darkerAccent, 'important');

    var styleTag = document.getElementById('celebre-dynamic-theme-style');
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = 'celebre-dynamic-theme-style';
      document.head.appendChild(styleTag);
    }
    styleTag.textContent =
      ':root { --dourado: ' + savedAccent + ' !important; --cor-destaque: ' + savedAccent +
      ' !important; --primary-color: ' + savedAccent + ' !important; --gold-primary: ' + savedAccent +
      ' !important; --gold-dark: ' + darkerAccent + ' !important; }';
  } catch (e) {}

  // ⚡ Ativação não-bloqueante de folhas de estilo externas (Google Fonts / Font Awesome - 100% CSP A+)
  try {
    var ativarEstilosAsync = function () {
      var links = document.querySelectorAll('link[data-async-style="true"]');
      for (var i = 0; i < links.length; i++) {
        (function (link) {
          if (link.media === 'all') return;
          if (link.sheet) {
            link.media = 'all';
          } else {
            link.addEventListener('load', function () { link.media = 'all'; }, { once: true });
            setTimeout(function () { link.media = 'all'; }, 1500);
          }
        })(links[i]);
      }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', ativarEstilosAsync, { once: true });
    } else {
      ativarEstilosAsync();
    }
  } catch (e) {}
})();
