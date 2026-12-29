import { describe, it, expect, vi } from 'vitest';

vi.mock('../../src/firebaseConfig', () => ({
  auth: { currentUser: null }
}));

import {
  escapeHtml,
  sanitizarUrlSegura,
  sanitizarSvg,
  sanitizarCelulaCSV,
  validarArquivoUpload,
  gerarNomeArquivoSeguro
} from '../../src/utils/securityUtils';

describe('securityUtils — Blindagem XSS, CSV, SVG e Uploads', () => {
  describe('escapeHtml', () => {
    it('escapa tags HTML, scripts e aspas perigosas', () => {
      const ataque = `<script>alert("xss" & 'roubo')</script>`;
      expect(escapeHtml(ataque)).toBe(
        '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;roubo&#39;)&lt;/script&gt;'
      );
    });

    it('retorna string vazia para null ou undefined', () => {
      expect(escapeHtml(null)).toBe('');
      expect(escapeHtml(undefined)).toBe('');
    });
  });

  describe('sanitizarUrlSegura', () => {
    it('permite URLs https, http e data:image base64 válidas', () => {
      expect(sanitizarUrlSegura('https://celebrefesta.com.br/catalogo')).toBe(
        'https://celebrefesta.com.br/catalogo'
      );
      expect(sanitizarUrlSegura('http://localhost:5173/teste')).toBe(
        'http://localhost:5173/teste'
      );
      const imgData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA';
      expect(sanitizarUrlSegura(imgData)).toBe(imgData);
    });

    it('bloqueia protocolos maliciosos (javascript:, vbscript:, data:text/html, data:image/svg+xml)', () => {
      expect(sanitizarUrlSegura('javascript:alert(1)')).toBe('');
      expect(sanitizarUrlSegura('  JAVASCRIPT:alert(document.cookie)')).toBe('');
      expect(sanitizarUrlSegura('vbscript:msgbox(1)')).toBe('');
      expect(sanitizarUrlSegura('data:text/html,<script>alert(1)</script>')).toBe('');
      expect(sanitizarUrlSegura('data:image/svg+xml;base64,PHN2Zz4=')).toBe('');
      expect(sanitizarUrlSegura(null)).toBe('');
    });
  });

  describe('sanitizarSvg', () => {
    it('remove tags perigosas e atributos on*/style/href externos mantendo geometria segura', () => {
      const svgSujo = `
        <g onclick="alert(1)" style="fill:red">
          <script>alert('xss')</script>
          <foreignObject><div>ataque</div></foreignObject>
          <path d="M0 0 L10 10" fill="#c5a059" onmouseover="steal()" />
          <a href="javascript:alert(1)"><circle cx="5" cy="5" r="5" /></a>
          <use href="#iconeLocal" />
        </g>
      `;
      const limpo = sanitizarSvg(svgSujo);
      expect(limpo).not.toMatch(/<script/i);
      expect(limpo).not.toMatch(/foreignObject/i);
      expect(limpo).not.toMatch(/onclick|onmouseover/i);
      expect(limpo).not.toMatch(/javascript:/i);
      expect(limpo).not.toMatch(/style=/i);
      expect(limpo).toContain('<path');
      expect(limpo).toContain('<circle');
      expect(limpo).toContain('href="#iconeLocal"');
    });

    it('retorna string vazia para entradas inválidas ou XML corrompido', () => {
      expect(sanitizarSvg('')).toBe('');
      expect(sanitizarSvg(null)).toBe('');
    });
  });

  describe('sanitizarCelulaCSV (CWE-1236 Formula Injection)', () => {
    it('neutraliza fórmulas iniciadas com =, +, -, @, tab e CR', () => {
      expect(sanitizarCelulaCSV('=CMD|" /C calc"!A0')).toBe('"\'=CMD|"" /C calc""!A0"');
      expect(sanitizarCelulaCSV('+2+5')).toBe('"\'+2+5"');
      expect(sanitizarCelulaCSV('-10')).toBe('"\'-10"');
      expect(sanitizarCelulaCSV('@SUM(A1:A10)')).toBe('"\'@SUM(A1:A10)"');
      expect(sanitizarCelulaCSV('   =HYPERLINK("http://evil")')).toBe(
        '"\'   =HYPERLINK(""http://evil"")"'
      );
      expect(sanitizarCelulaCSV('\t=1+1')).toBe('"\'\t=1+1"');
    });

    it('preserva texto comum escapando aspas duplas corretamente', () => {
      expect(sanitizarCelulaCSV('Mesa "Império" Dourada')).toBe('"Mesa ""Império"" Dourada"');
      expect(sanitizarCelulaCSV(null)).toBe('""');
    });
  });

  describe('validarArquivoUpload', () => {
    it('aceita imagem válida e PDF dentro do limite de 10 MB', () => {
      expect(
        validarArquivoUpload({ name: 'foto.jpg', type: 'image/jpeg', size: 500_000 })
      ).toEqual({ valido: true, extensao: 'jpg' });

      expect(
        validarArquivoUpload({ name: 'comprovante.pdf', type: 'application/pdf', size: 2_000_000 })
      ).toEqual({ valido: true, extensao: 'pdf' });
    });

    it('rejeita arquivos acima do limite, executáveis, HTML e SVG', () => {
      expect(
        validarArquivoUpload({ name: 'enorme.png', type: 'image/png', size: 11 * 1024 * 1024 }).valido
      ).toBe(false);
      expect(
        validarArquivoUpload({ name: 'trojan.exe', type: 'application/octet-stream', size: 1024 }).valido
      ).toBe(false);
      expect(
        validarArquivoUpload({ name: 'xss.svg', type: 'image/svg+xml', size: 1024 }).valido
      ).toBe(false);
      expect(
        validarArquivoUpload({ name: 'pagina.html', type: 'text/html', size: 512 }).valido
      ).toBe(false);
      expect(validarArquivoUpload(null).valido).toBe(false);
    });
  });

  describe('gerarNomeArquivoSeguro', () => {
    it('remove path traversal e gera nome seguro com extensão sanitizada', () => {
      const nome = gerarNomeArquivoSeguro('../../etc/passwd.PNG');
      expect(nome).toMatch(/^\d+_[0-9a-f]+\.png$/);
      expect(nome).not.toContain('..');
      expect(nome).not.toContain('/');
    });
  });
});
