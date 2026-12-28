import { auth } from '../firebaseConfig';

/**
 * 🔒 Utilitários Centrais de Segurança do Frontend — Celebre
 */

/**
 * Retorna cabeçalhos HTTP autenticados com o Firebase ID Token do usuário logado.
 */
export const obterAuthHeaders = async (extras = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...extras
  };
  try {
    const user = auth?.currentUser;
    if (user && typeof user.getIdToken === 'function') {
      const token = await user.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
  } catch (err) {
    console.warn('[SecurityUtils] Aviso ao obter ID Token:', err?.message);
  }
  return headers;
};

/**
 * Escapa caracteres HTML para evitar injeção de markup/XSS em janelas de impressão e templates.
 */
export const escapeHtml = (valor) => {
  if (valor === null || valor === undefined) return '';
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

/**
 * Valida se uma URL usa apenas protocolos seguros (http:, https: ou data:image/).
 */
export const sanitizarUrlSegura = (url) => {
  if (!url || typeof url !== 'string') return '';
  const limpa = url.trim();
  if (/^data:image\/(png|jpeg|jpg|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(limpa)) {
    return limpa;
  }
  try {
    const parsed = new URL(limpa, typeof window !== 'undefined' ? window.location.origin : 'https://celebrefesta.com.br');
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch (_) {
    return '';
  }
  return '';
};

/**
 * Sanitiza fragmentos SVG antes de renderizar em elementos <g>, removendo scripts,
 * manipuladores de eventos (on*) e URIs perigosos (javascript:, data:).
 */
export const sanitizarSvg = (svgFragment) => {
  if (!svgFragment || typeof svgFragment !== 'string') return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return '';
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg">${svgFragment}</svg>`,
      'image/svg+xml'
    );
    if (doc.querySelector('parsererror')) {
      return '';
    }

    const tagsBloqueadas = new Set([
      'script', 'foreignobject', 'iframe', 'object', 'embed',
      'audio', 'video', 'link', 'meta', 'style', 'animate', 'set', 'handler'
    ]);

    const limparNo = (node) => {
      const filhos = Array.from(node.childNodes);
      for (const filho of filhos) {
        if (filho.nodeType === 1) {
          const tag = filho.localName ? filho.localName.toLowerCase() : filho.nodeName.toLowerCase();
          if (tagsBloqueadas.has(tag)) {
            node.removeChild(filho);
            continue;
          }
          const attrs = Array.from(filho.attributes || []);
          for (const attr of attrs) {
            const nome = attr.name.toLowerCase();
            const val = (attr.value || '').trim();
            if (nome.startsWith('on') || nome === 'style') {
              filho.removeAttribute(attr.name);
              continue;
            }
            if (nome === 'href' || nome === 'xlink:href' || nome === 'src') {
              if (!val.startsWith('#')) {
                filho.removeAttribute(attr.name);
              }
            }
          }
          limparNo(filho);
        } else if (filho.nodeType === 8) {
          node.removeChild(filho);
        }
      }
    };

    const root = doc.documentElement;
    limparNo(root);
    return root.innerHTML;
  } catch (_) {
    return '';
  }
};

/**
 * Neutraliza injeção de fórmulas em células CSV para Excel/Calc (CWE-1236)
 * e retorna a célula devidamente escapada entre aspas duplas.
 */
export const sanitizarCelulaCSV = (valor) => {
  if (valor === null || valor === undefined) return '""';
  let texto = String(valor);
  const semControlesIniciais = texto.replace(/^[\u0000-\u0020]+/, '');
  if (
    semControlesIniciais.startsWith('=') ||
    semControlesIniciais.startsWith('+') ||
    semControlesIniciais.startsWith('-') ||
    semControlesIniciais.startsWith('@') ||
    texto.startsWith('\t') ||
    texto.startsWith('\r')
  ) {
    texto = `'${texto}`;
  }
  return `"${texto.replace(/"/g, '""')}"`;
};

/**
 * Valida tipo MIME, extensão permitida e tamanho máximo antes de enviar ao Firebase Storage.
 */
export const validarArquivoUpload = (
  file,
  {
    tiposPermitidos = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'],
    extensoesPermitidas = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf'],
    tamanhoMaxMB = 10
  } = {}
) => {
  if (!file) return { valido: false, erro: 'Nenhum arquivo selecionado.' };
  const maxBytes = tamanhoMaxMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return { valido: false, erro: `O arquivo excede o limite máximo de ${tamanhoMaxMB} MB.` };
  }
  const ext = String(file.name || '').split('.').pop()?.toLowerCase() || '';
  const mime = String(file.type || '').toLowerCase();
  const mimeOk = !mime || tiposPermitidos.some((t) => (t.endsWith('/*') ? mime.startsWith(t.slice(0, -1)) : mime === t));
  const extOk = extensoesPermitidas.includes(ext);
  if (!mimeOk || !extOk) {
    return { valido: false, erro: 'Tipo de arquivo não permitido por política de segurança.' };
  }
  return { valido: true, extensao: ext };
};

/**
 * Gera um nome de arquivo seguro sem separadores de caminho ou caracteres especiais.
 */
export const gerarNomeArquivoSeguro = (nomeOriginal, extensaoFallback = 'bin') => {
  const partes = String(nomeOriginal || '').split('.');
  const extBruta = partes.length > 1 ? partes.pop() : extensaoFallback;
  const extLimpa = String(extBruta || extensaoFallback).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || extensaoFallback;
  const randArr = new Uint32Array(2);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(randArr);
  } else {
    randArr[0] = Date.now() >>> 0;
    randArr[1] = 0x5a5a5a5a;
  }
  const sufixo = `${randArr[0].toString(16)}${randArr[1].toString(16)}`;
  return `${Date.now()}_${sufixo}.${extLimpa}`;
};
