import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { db } from '../../firebaseConfig';
import { collection, getDocs, doc, getDoc, updateDoc, deleteDoc, setDoc, addDoc, query, where, serverTimestamp } from 'firebase/firestore';
import { getAuth, sendPasswordResetEmail } from 'firebase/auth';
import { ORNAMENTOS_FESTA } from '../Moodboard/Moodboard';
import { 
  calcularPeriodoTeste, 
  verificarAssinaturaAtiva, 
  verificarSeEhCortesia,
  parseDataGenerica, 
  formatarDataExibicao, 
  formatarDataParaInput, 
  calcularSeEhNovo 
} from '../../utils/periodoTesteUtils';
import { enviarAvisoInatividadeEmail } from '../../utils/emailInatividadeService';
import { enviarConfirmacaoReativacaoEmail } from '../../utils/emailReativacaoService';
import { obterAuthHeaders, sanitizarSvg } from '../../utils/securityUtils';
import AbaFaturamentoAdmin from './AbaFaturamentoAdmin';
import './ControleGeral.css';

// 🌿 Função auxiliar para renderizar SVG com cor dourada nos cards de admin
const renderAdminSvgWithFill = (element, fill) => {
  if (!element || !React.isValidElement(element)) return element;
  const props = { ...element.props };
  if (props.fill === 'currentColor' || !props.fill) {
    if (props.fill !== 'none') props.fill = fill;
  }
  if (props.stroke === 'currentColor') {
    props.stroke = fill;
  }
  if (props.children) {
    props.children = React.Children.map(props.children, child => renderAdminSvgWithFill(child, fill));
  }
  return React.cloneElement(element, props);
};

const GRUPOS_CORES = [
  { id: 'todos', label: 'Todas' },
  { id: 'metalicos', label: '🌟 Metálicos & Cromados' },
  { id: 'especiais', label: '✨ Holográfico & Neon' },
  { id: 'neutros', label: '⚪ Neutros & Terrosos' },
  { id: 'azuis', label: '🔵 Azuis' },
  { id: 'rosas', label: '🌸 Rosas & Vinho' },
  { id: 'verdes', label: '🌿 Verdes' },
  { id: 'amarelos', label: '☀️ Amarelos & Laranjas' },
  { id: 'roxos', label: '💜 Roxos & Lilases' }
];

const PALETA_CORES_MOODBOARD = [
  { id: 'todas', label: 'Todas as Cores', grupo: 'todos', cor: 'linear-gradient(135deg, #ef4444, #3b82f6, #10b981, #f59e0b)' },
  
  // ✨ Efeitos Especiais, Holográficos & Neon
  { id: 'holografico', label: 'Holográfico / Furta-cor / Perolado', grupo: 'especiais', cor: 'linear-gradient(135deg, #a5f3fc 0%, #fbcfe8 35%, #fef08a 70%, #c084fc 100%)' },
  { id: 'neon', label: 'Neon / Fluorescente', grupo: 'especiais', cor: 'linear-gradient(135deg, #22c55e 0%, #38bdf8 33%, #ec4899 66%, #eab308 100%)' },

  // 🌟 Metálicos & Cromados
  { id: 'dourado', label: 'Dourado / Ouro', grupo: 'metalicos', cor: '#eab308' },
  { id: 'rose_gold', label: 'Rose Gold', grupo: 'metalicos', cor: '#e0a899' },
  { id: 'prata', label: 'Prata / Cromado', grupo: 'metalicos', cor: '#94a3b8' },
  { id: 'cobre', label: 'Cobre / Bronze', grupo: 'metalicos', cor: '#b45309' },

  // ⚪ Neutros & Terrosos
  { id: 'branco', label: 'Branco / Off-White', grupo: 'neutros', cor: '#ffffff', borda: '#cbd5e1' },
  { id: 'cinza_grafite', label: 'Cinza / Grafite / Prata Fosco', grupo: 'neutros', cor: '#64748b' },
  { id: 'preto', label: 'Preto', grupo: 'neutros', cor: '#0f172a' },
  { id: 'nude', label: 'Nude / Bege / Areia', grupo: 'neutros', cor: '#d7b899' },
  { id: 'marrom', label: 'Marrom / Chocolate', grupo: 'neutros', cor: '#78350f' },
  { id: 'terracota', label: 'Terracota / Telha', grupo: 'neutros', cor: '#c2410c' },

  // 🔵 Azuis
  { id: 'azul_bebe', label: 'Azul Bebê / Pastel', grupo: 'azuis', cor: '#93c5fd' },
  { id: 'azul_royal', label: 'Azul Royal', grupo: 'azuis', cor: '#2563eb' },
  { id: 'azul_marinho', label: 'Azul Marinho', grupo: 'azuis', cor: '#1e3a8a' },
  { id: 'azul_tiffany', label: 'Azul Tiffany / Turquesa', grupo: 'azuis', cor: '#2dd4bf' },

  // 🌸 Rosas & Vermelhos
  { id: 'rosa_bebe', label: 'Rosa Claro / Bebê', grupo: 'rosas', cor: '#fbcfe8' },
  { id: 'rosa_pink', label: 'Rosa Pink / Chiclete', grupo: 'rosas', cor: '#ec4899' },
  { id: 'vermelho', label: 'Vermelho Vivo', grupo: 'rosas', cor: '#ef4444' },
  { id: 'vinho', label: 'Vinho / Marsala / Bordô', grupo: 'rosas', cor: '#881337' },

  // 🌿 Verdes
  { id: 'verde_safari', label: 'Verde Safari / Folhagem', grupo: 'verdes', cor: '#15803d' },
  { id: 'verde_oliva', label: 'Verde Oliva / Militar', grupo: 'verdes', cor: '#4d7c0f' },
  { id: 'verde_menta', label: 'Verde Menta / Eucalipto', grupo: 'verdes', cor: '#6ee7b7' },
  { id: 'verde_lima', label: 'Verde Lima / Limão', grupo: 'verdes', cor: '#84cc16' },

  // ☀️ Amarelos & Laranjas
  { id: 'mostarda', label: 'Mostarda / Ocre', grupo: 'amarelos', cor: '#ca8a04' },
  { id: 'amarelo_bebe', label: 'Amarelo Bebê / Pastel', grupo: 'amarelos', cor: '#fef08a' },
  { id: 'amarelo', label: 'Amarelo Ouro / Canário', grupo: 'amarelos', cor: '#facc15' },
  { id: 'laranja', label: 'Laranja / Cenoura', grupo: 'amarelos', cor: '#f97316' },
  { id: 'salmao', label: 'Salmão / Pêssego', grupo: 'amarelos', cor: '#fb923c' },

  // 💜 Roxos & Lilases
  { id: 'lilas', label: 'Lilás / Lavanda', grupo: 'roxos', cor: '#c084fc' },
  { id: 'roxo', label: 'Roxo / Uva', grupo: 'roxos', cor: '#7e22ce' },
];

const STATUS_MOODBOARD_FILTROS = [
  { id: 'todos', label: 'Todos os Itens', shortLabel: 'Todos', icon: 'fas fa-border-all' },
  { id: 'globais', label: 'Oficiais Globais', shortLabel: 'Oficiais', icon: 'fas fa-crown' },
  { id: 'sugestoes', label: 'Sugestões de Clientes', shortLabel: 'Sugestões', icon: 'fas fa-star' }
];

export const CATEGORIAS_MOODBOARD_PADRAO = [
  { id: 'Flores', nome: 'Flores & Folhagens', icone: '🌸' },
  { id: 'Moveis', nome: 'Móveis & Mesas', icone: '🛋️' },
  { id: 'Pelucias', nome: 'Pelúcias & Bonecos', icone: '🧸' },
  { id: 'Loucas', nome: 'Louças & Bandejas', icone: '🍽️' },
  { id: 'Personagens', nome: 'Personagens & Temas', icone: '🦸' },
  { id: 'Baloes', nome: 'Balões & Arcos', icone: '🎈' },
  { id: 'Paineis', nome: 'Painéis & Estruturas', icone: '🏛️' },
  { id: 'Letreiros', nome: 'LED & Letreiros', icone: '✨' },
  { id: 'Doces', nome: 'Doces & Bolos Fake', icone: '🧁' },
  { id: 'Lustres', nome: 'Lustres & Velas', icone: '🕯️' },
  { id: 'Outros', nome: 'Outros Acessórios', icone: '📦' }
];

const CATEGORIAS_CENOGRAFIA = [
  { id: 'todas', label: '📁 Todas as Categorias' },
  { id: 'Parede', label: '🧱 Paredes' },
  { id: 'Piso', label: '🪵 Pisos & Tablados' },
  { id: 'Ambiente', label: '🏞️ Ambientes Inteiros / Salões' },
  ...CATEGORIAS_MOODBOARD_PADRAO.map(c => ({ id: c.id, label: `${c.icone} ${c.nome}` }))
];

// 🏷️ SUBTIPOS RÁPIDOS POR CATEGORIA
const SUBTIPOS_PAREDE = [
  { label: '🎨 Cor Lisa', tag: 'Cor Lisa' },
  { label: '🪵 Textura / Ripado', tag: 'Ripado' },
  { label: '🧱 Tijolo / Rústico', tag: 'Tijolinho' },
  { label: '🖼️ Parede com Janela', tag: 'Janela' },
  { label: '🏛️ Boiserie / Moldura', tag: 'Boiserie' },
  { label: '🌿 Parede Viva / Folhagens', tag: 'Folhagem' },
  { label: '🌫️ Cimento Queimado', tag: 'Cimento' },
  { label: '☀️ Ao Ar Livre', tag: 'Ar Livre' },
  { label: '✨ Cortina / Tecido', tag: 'Cortina' }
];

const SUBTIPOS_PISO = [
  { label: '🪵 Madeira / Tablado', tag: 'Madeira' },
  { label: '✨ Piso / Porcelanato', tag: 'Piso' },
  { label: '🌫️ Concreto / Cimento', tag: 'Concreto' },
  { label: '🌱 Grama / Jardim', tag: 'Grama' },
  { label: '🏛️ Mármore / Granito', tag: 'Mármore' },
  { label: '🎉 Salão de Festa', tag: 'Salão' },
  { label: '🧶 Carpete / Tapete', tag: 'Carpete' }
];

const SUBTIPOS_AMBIENTE = [
  { label: '🎉 Salão de Festa / Buffet', tag: 'Salão de Festa' },
  { label: '🌳 Ao Ar Livre / Jardim', tag: 'Ar Livre' },
  { label: '🏖️ Praia / Campo', tag: 'Praia Campo' },
  { label: '🛖 Espaço Rústico', tag: 'Rústico' },
  { label: '📸 Estúdio Fotográfico', tag: 'Estúdio' },
  { label: '⛪ Igreja / Templo', tag: 'Igreja' }
];

const TAGS_RAPIDAS_DECORACAO = [
  'Clássico', 'Luxo', 'Infantil', 'Boho', 'Minimalista',
  'Floral', 'Orgânico', 'Safari', 'Jardim', 'Casamento',
  '15 Anos', 'Chá Revelação', 'Batizado', 'Rústico'
];

const CORES_ACESSO_RAPIDO = [
  'branco', 'nude', 'dourado', 'preto', 'rosa_bebe',
  'azul_bebe', 'verde_safari', 'terracota', 'vermelho', 'lilas'
];

// 🎨 Extrator nativo de cores predominantes da imagem PNG/JPG via Canvas (100% local)
const hexParaRgb = (hex) => {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#') || hex.length < 7) return null;
  const n = parseInt(hex.slice(1, 7), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
};

const PALETA_RGB_MATCH = PALETA_CORES_MOODBOARD
  .filter(c => c.id !== 'todas' && typeof c.cor === 'string' && c.cor.startsWith('#'))
  .map(c => ({ id: c.id, ...hexParaRgb(c.cor) }))
  .filter(c => typeof c.r === 'number');

// 🪄 Motor preguiçoso de Remoção de Fundo com IA (mesmo motor WASM do Moodboard — 0 impacto no bundle inicial)
let cgBgRemovalLib = null;
const carregarBgRemovalAdmin = async () => {
  if (!cgBgRemovalLib) {
    cgBgRemovalLib = await import('@imgly/background-removal');
  }
  return cgBgRemovalLib;
};

// 🧹 Limpa nomes crus de arquivo (ex: "poltrona_bege-luxo.png" -> "Poltrona Bege Luxo") sem regex vulnerável
const limparNomeArquivoParaTitulo = (filename = '') => {
  const semExt = filename.includes('.') ? filename.slice(0, filename.lastIndexOf('.')) : filename;
  const semResize = semExt.includes('@') ? semExt.slice(0, semExt.indexOf('@')) : semExt;
  const partes = semResize
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (partes.length === 0) return 'Novo Elemento';
  return partes
    .map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(' ')
    .slice(0, 80);
};

// 🗜️ Otimiza imagem (PNG mantendo transparência) para nunca estourar o limite de 1MB do Firestore
const otimizarImagemParaFirestore = (dataUrl, maxDim = 1100) => new Promise((resolve) => {
  if (!dataUrl || (dataUrl.length < 520000 && !dataUrl.startsWith('blob:'))) {
    return resolve(dataUrl);
  }
  const img = new Image();
  img.onload = () => {
    try {
      let { naturalWidth: w, naturalHeight: h } = img;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.max(1, Math.round(w * ratio));
        h = Math.max(1, Math.round(h * ratio));
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const pngUrl = canvas.toDataURL('image/png');
      if (pngUrl.length <= 820000) return resolve(pngUrl);
      // Fallback WebP transparente de alta qualidade se PNG ainda passar de 820KB
      const webpUrl = canvas.toDataURL('image/webp', 0.88);
      resolve(webpUrl.length < pngUrl.length ? webpUrl : pngUrl);
    } catch (_) {
      resolve(dataUrl);
    }
  };
  img.onerror = () => resolve(dataUrl);
  img.src = dataUrl;
});

// 🔍 Auditoria automática de Curadoria: detecta peças sem cor, em "Outros" ou com nome cru de arquivo
const verificarMotivosCuradoria = (item) => {
  if (!item) return [];
  const motivos = [];
  const cat = (item.categoria || '').trim();
  const isFundo = ['Parede', 'Piso', 'Ambiente'].includes(cat);
  if (!cat || cat === 'Outros') {
    motivos.push('Outros');
  }
  if (!isFundo && (!Array.isArray(item.cores) || item.cores.length === 0)) {
    motivos.push('Sem cor');
  }
  const nomeLower = (item.nome || '').trim().toLowerCase();
  if (
    !nomeLower ||
    nomeLower.includes('@resize') ||
    nomeLower.startsWith('br-') ||
    nomeLower.endsWith('.png') ||
    nomeLower.endsWith('.jpg') ||
    nomeLower.endsWith('.jpeg') ||
    nomeLower.endsWith('.webp')
  ) {
    motivos.push('Nome cru');
  }
  return motivos;
};

const detectarCoresImagemUrl = (imgUrl) => new Promise((resolve) => {
  if (!imgUrl) return resolve({ cores: [], erro: 'vazio' });
  const img = new Image();
  if (!imgUrl.startsWith('data:')) {
    img.crossOrigin = 'anonymous';
  }
  img.onload = () => {
    try {
      const size = 48;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;

      const votos = {};
      let totalPeso = 0;

      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 120) continue; // ignora transparência do PNG
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        let melhorId = null;
        let menorDist = Infinity;
        for (const p of PALETA_RGB_MATCH) {
          const dr = r - p.r;
          const dg = g - p.g;
          const db = b - p.b;
          const dist = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
          if (dist < menorDist) {
            menorDist = dist;
            melhorId = p.id;
          }
        }
        if (melhorId) {
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const sat = maxC === 0 ? 0 : (maxC - minC) / maxC;
          const peso = 0.65 + sat * 1.1;
          votos[melhorId] = (votos[melhorId] || 0) + peso;
          totalPeso += peso;
        }
      }

      if (totalPeso <= 0) return resolve({ cores: [], erro: 'vazio' });

      const ordenadas = Object.entries(votos)
        .sort((a, b) => b[1] - a[1])
        .filter(([, p], idx) => idx === 0 || p / totalPeso >= 0.12)
        .slice(0, 3)
        .map(([id]) => id);

      resolve({ cores: ordenadas, erro: null });
    } catch (_) {
      resolve({ cores: [], erro: 'cors' });
    }
  };
  img.onerror = () => resolve({ cores: [], erro: 'cors' });
  img.src = imgUrl;
});

// 🎨 COMPONENTE: SELETOR DE CORES COM BUSCA, ACESSO RÁPIDO E FAMÍLIAS (PARA PEÇAS PNG)
const SeletorCoresModal = ({
  coresSelecionadas = [],
  onToggleCor,
  onLimpar,
  onDetectarCores,
  detectandoCores = false,
  erroDeteccaoCor = ''
}) => {
  const [aberto, setAberto] = useState(false);
  const [grupoAtivo, setGrupoAtivo] = useState('todos');
  const [buscaCor, setBuscaCor] = useState('');

  const coresFiltradas = PALETA_CORES_MOODBOARD.filter(c => c.id !== 'todas').filter(c => {
    if (grupoAtivo !== 'todos' && c.grupo !== grupoAtivo) return false;
    if (buscaCor && !c.label.toLowerCase().includes(buscaCor.toLowerCase())) return false;
    return true;
  });

  const coresRapidas = CORES_ACESSO_RAPIDO
    .map(id => PALETA_CORES_MOODBOARD.find(c => c.id === id))
    .filter(Boolean);

  return (
    <div className="cg-color-selector-wrapper">
      <div className="cg-color-selector-header">
        <label className="cg-form-label" style={{ marginBottom: 0 }}>
          <i className="fas fa-palette"></i> Paleta de Cores
        </label>
        <div className="cg-color-header-actions">
          {onDetectarCores && (
            <button
              type="button"
              className="cg-btn-auto-detect-color"
              onClick={onDetectarCores}
              disabled={detectandoCores}
              title="Analisa a imagem automaticamente e marca as cores dominantes"
            >
              {detectandoCores ? (
                <><i className="fas fa-spinner fa-spin"></i> Lendo...</>
              ) : (
                <><i className="fas fa-magic"></i> Detectar da Foto</>
              )}
            </button>
          )}
          <button 
            type="button" 
            className={`cg-btn-toggle-drawer ${aberto ? 'active' : ''}`}
            onClick={() => setAberto(!aberto)}
          >
            {aberto ? (
              <><i className="fas fa-chevron-up"></i> Recolher</>
            ) : (
              <><i className="fas fa-sliders-h"></i> Todas ({PALETA_CORES_MOODBOARD.length - 1})</>
            )}
          </button>
        </div>
      </div>

      {/* Acesso Rápido em 1 Clique (10 cores mais usadas) */}
      <div className="cg-quick-swatches-row">
        <span className="cg-quick-swatches-label">Rápidas:</span>
        <div className="cg-quick-swatches-dots">
          {coresRapidas.map(c => {
            const ativa = coresSelecionadas.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                className={`cg-quick-swatch-dot ${ativa ? 'active' : ''}`}
                style={{ background: c.cor, borderColor: c.borda || 'rgba(15, 23, 42, 0.14)' }}
                onClick={() => onToggleCor(c.id)}
                title={c.label}
              >
                {ativa && <i className="fas fa-check" style={{ color: ['branco', 'nude', 'rosa_bebe', 'azul_bebe', 'amarelo_bebe'].includes(c.id) ? '#0f172a' : '#ffffff' }}></i>}
              </button>
            );
          })}
        </div>
      </div>

      {erroDeteccaoCor && (
        <div className="cg-color-detect-notice">
          <i className="fas fa-info-circle"></i> {erroDeteccaoCor}
        </div>
      )}

      {/* Barra de Cores Selecionadas */}
      <div className="cg-color-selected-chips-bar">
        {coresSelecionadas.length === 0 ? (
          <span className="cg-no-colors-txt" onClick={() => setAberto(true)}>
            Nenhuma cor marcada. Use as bolinhas acima ou <span style={{ textDecoration: 'underline', cursor: 'pointer', fontWeight: '700' }}>abra todas as cores</span>.
          </span>
        ) : (
          coresSelecionadas.map(corId => {
            const cObj = PALETA_CORES_MOODBOARD.find(c => c.id === corId) || { label: corId, cor: '#cbd5e1' };
            return (
              <span key={corId} className="cg-chip-selected-tag">
                <span className="cg-dot-small" style={{ background: cObj.cor, border: cObj.borda ? `1px solid ${cObj.borda}` : 'none' }}></span>
                {cObj.label}
                <button type="button" onClick={() => onToggleCor(corId)} title="Remover cor">✕</button>
              </span>
            );
          })
        )}
        {coresSelecionadas.length > 0 && (
          <button type="button" className="cg-btn-clear-tags" onClick={onLimpar}>Limpar</button>
        )}
      </div>

      {/* Painel Expansível */}
      {aberto && (
        <div className="cg-color-drawer-panel">
          <div className="cg-drawer-filter-bar">
            <div className="cg-drawer-search">
              <i className="fas fa-search"></i>
              <input 
                type="text" 
                placeholder="Filtrar cor (ex: rosa, safari, ouro...)" 
                value={buscaCor} 
                onChange={e => setBuscaCor(e.target.value)} 
              />
              {buscaCor && <button type="button" className="cg-search-clear-mini" onClick={() => setBuscaCor('')}>✕</button>}
            </div>

            <div className="cg-drawer-group-tabs">
              {GRUPOS_CORES.map(g => (
                <button
                  key={g.id}
                  type="button"
                  className={`cg-drawer-tab ${grupoAtivo === g.id ? 'active' : ''}`}
                  onClick={() => setGrupoAtivo(g.id)}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="cg-drawer-grid">
            {coresFiltradas.length === 0 ? (
              <div className="cg-drawer-empty">Nenhuma cor encontrada com "{buscaCor}".</div>
            ) : (
              coresFiltradas.map(c => {
                const selecionada = coresSelecionadas.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`cg-color-grid-btn ${selecionada ? 'active' : ''}`}
                    onClick={() => onToggleCor(c.id)}
                  >
                    <span className="cg-color-bubble" style={{ background: c.cor, border: c.borda ? `1px solid ${c.borda}` : 'none' }}>
                      {selecionada && <i className="fas fa-check" style={{ color: c.id === 'branco' ? '#000' : '#fff' }}></i>}
                    </span>
                    <span className="cg-color-grid-name">{c.label}</span>
                  </button>
                );
              })
            )}
          </div>

          <div className="cg-drawer-footer">
            <small>{coresSelecionadas.length} de {PALETA_CORES_MOODBOARD.length - 1} cores selecionadas</small>
            <button type="button" className="cg-btn-drawer-done" onClick={() => setAberto(false)}>
              ✓ Concluir Seleção
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const ControleGeral = () => {
  const [abaPrincipal, setAbaPrincipal] = useState('clientes'); // 'clientes' | 'moodboard'
  const [clientes, setClientes] = useState([]);
  const [planos, setPlanos] = useState({});
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState('todos');

  // 📊 Controle de Exibição / Alternância dos Cards KPI (Recolher / Expandir)
  const [mostrarKpi, setMostrarKpi] = useState(() => {
    try {
      const salvo = localStorage.getItem('celebre_cg_show_kpi');
      return salvo !== null ? JSON.parse(salvo) : true;
    } catch {
      return true;
    }
  });

  const toggleKpi = () => {
    setMostrarKpi(prev => {
      const next = !prev;
      try {
        localStorage.setItem('celebre_cg_show_kpi', JSON.stringify(next));
      } catch (e) {
        console.error(e);
      }
      return next;
    });
  };

  // 🎨 Controle do Acervo Global do Moodboard
  const [itensMoodboard, setItensMoodboard] = useState([]);
  const [loadingMoodboard, setLoadingMoodboard] = useState(false);
  const [filtroStatusMoodboard, setFiltroStatusMoodboard] = useState('todos'); // 'todos' | 'globais' | 'sugestoes'
  const [filtroCatMoodboard, setFiltroCatMoodboard] = useState('todas'); // 'todas' | 'Parede' | 'Piso' | 'Ambiente' | ...
  const [filtroSubtipoMoodboard, setFiltroSubtipoMoodboard] = useState('todos');
  const [filtroCorMoodboard, setFiltroCorMoodboard] = useState('todas');
  const [buscaMoodboard, setBuscaMoodboard] = useState('');
  const [ordenacaoMoodboard, setOrdenacaoMoodboard] = useState('recentes'); // 'recentes' | 'nome' | 'antigos'
  const [paletaPopoverAberto, setPaletaPopoverAberto] = useState(false);

  // 🌟 Modais de Elementos
  const [modalNovoItemAberto, setModalNovoItemAberto] = useState(false);
  const [novoItemForm, setNovoItemForm] = useState({ nome: '', categoria: 'Parede', imagemUrl: '', tag: 'Ripado', cores: [] });
  const [salvandoItemMoodboard, setSalvandoItemMoodboard] = useState(false);

  // ✏️ Quick Edit de Elemento do Moodboard (Estúdio)
  const [modalEdicaoItemAberto, setModalEdicaoItemAberto] = useState(false);
  const [itemEmEdicao, setItemEmEdicao] = useState(null);
  const [salvandoEdicaoItem, setSalvandoEdicaoItem] = useState(false);
  const [fundoPreviewEdicao, setFundoPreviewEdicao] = useState('checker'); // 'checker' | 'light' | 'dark'
  const [dimensoesPreviewEdicao, setDimensoesPreviewEdicao] = useState(null);
  const [detectandoCoresEdicao, setDetectandoCoresEdicao] = useState(false);
  const [erroDeteccaoCorEdicao, setErroDeteccaoCorEdicao] = useState('');
  const [removendoFundoEdicao, setRemovendoFundoEdicao] = useState(false);
  const [imagemAntesRecorteEdicao, setImagemAntesRecorteEdicao] = useState('');
  const [toastMoodboard, setToastMoodboard] = useState('');

  // ✅ Seleção e Ações em Lote na Galeria do Moodboard
  const [selecionadosMoodboard, setSelecionadosMoodboard] = useState([]);
  const [categoriaLoteAlvo, setCategoriaLoteAlvo] = useState('');
  const [executandoAcaoLote, setExecutandoAcaoLote] = useState(false);

  // 📦 Upload em Lote (Multi-PNG)
  const [modalLoteMoodboardAberto, setModalLoteMoodboardAberto] = useState(false);
  const [arquivosLoteMoodboard, setArquivosLoteMoodboard] = useState([]);
  const [categoriaPadraoLote, setCategoriaPadraoLote] = useState('Baloes');
  const [tagPadraoLote, setTagPadraoLote] = useState('Oficial');
  const [publicarLoteGlobal, setPublicarLoteGlobal] = useState(true);
  const [arrastandoLote, setArrastandoLote] = useState(false);
  const [processandoLoteUpload, setProcessandoLoteUpload] = useState(false);
  const [progressoLoteUpload, setProgressoLoteUpload] = useState({ atual: 0, total: 0 });

  const mostrarToastMoodboard = (msg) => {
    setToastMoodboard(msg);
    setTimeout(() => {
      setToastMoodboard(prev => (prev === msg ? '' : prev));
    }, 3000);
  };

  // 🏷️ Gestão de Categorias Dinâmicas do Moodboard (Super Admin)
  const [categoriasMoodboard, setCategoriasMoodboard] = useState(CATEGORIAS_MOODBOARD_PADRAO);
  const [modalCategoriasAberto, setModalCategoriasAberto] = useState(false);
  const [salvandoCategorias, setSalvandoCategorias] = useState(false);
  const [novaCatForm, setNovaCatForm] = useState({ nome: '', icone: '🌸' });
  const [catEditandoId, setCatEditandoId] = useState(null);
  const [catEditandoForm, setCatEditandoForm] = useState({ nome: '', icone: '' });

  // 🌿 Gestão de Ícones & Apliques Vetoriais do Moodboard (Super Admin)
  const [subAbaMoodboard, setSubAbaMoodboard] = useState('cenarios'); // 'cenarios' | 'ornamentos'
  const [ornamentosCustom, setOrnamentosCustom] = useState({});
  const [modalNovoOrnamentoAberto, setModalNovoOrnamentoAberto] = useState(false);
  const [novoOrnamentoForm, setNovoOrnamentoForm] = useState({
    nome: '',
    emoji: '✨',
    viewBox: '0 0 100 100',
    d: '',
    svgContent: ''
  });
  const [salvandoOrnamento, setSalvandoOrnamento] = useState(false);
  const [buscaOrnamento, setBuscaOrnamento] = useState('');

  const [membroEdicao, setMembroEdicao] = useState(null);
  const [modalAberto, setModalAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [enviandoEmailSenha, setEnviandoEmailSenha] = useState(false);
  const [enviandoAvisoInatividade, setEnviandoAvisoInatividade] = useState(false);
  const [mostrarControlesAvancadosAssinatura, setMostrarControlesAvancadosAssinatura] = useState(false);
  const [mostrarDadosCadastraisEdicao, setMostrarDadosCadastraisEdicao] = useState(false);
  const [gerandoLinkPagamento, setGerandoLinkPagamento] = useState(false);
  const [linkPagamentoGerado, setLinkPagamentoGerado] = useState(null); // { link, planoNome, valor, expiraEm }
  const [linkPagamentoCopiado, setLinkPagamentoCopiado] = useState(false);
  const [unificando, setUnificando] = useState(false);
  const [duplicatasDetectadas, setDuplicatasDetectadas] = useState([]);

  // Controle do Visualizador de Suporte
  const [membroSuporte, setMembroSuporte] = useState(null);
  const [modalSuporteAberto, setModalSuporteAberto] = useState(false);
  const [tabSuporteActive, setTabSuporteActive] = useState('resumo');
  const [loadingSuporte, setLoadingSuporte] = useState(false);
  const [dadosSuporte, setDadosSuporte] = useState({ estoque: [], locacoes: [], clientes: [] });
  const supportTabsRef = React.useRef(null);
  const [canScrollTabsLeft, setCanScrollTabsLeft] = useState(false);
  const [canScrollTabsRight, setCanScrollTabsRight] = useState(true);

  const checkSupportTabsScroll = () => {
    if (supportTabsRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = supportTabsRef.current;
      setCanScrollTabsLeft(scrollLeft > 6);
      setCanScrollTabsRight(scrollLeft < scrollWidth - clientWidth - 6);
    }
  };

  const scrollSupportTabs = (direction) => {
    if (supportTabsRef.current) {
      const scrollAmount = direction === 'left' ? -140 : 140;
      supportTabsRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
      setTimeout(checkSupportTabsScroll, 250);
    }
  };

  useEffect(() => {
    if (modalSuporteAberto) {
      const timer = setTimeout(() => {
        checkSupportTabsScroll();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [modalSuporteAberto, tabSuporteActive]);

  const navigate = useNavigate();
  const auth = getAuth();
  const usuarioLogado = auth.currentUser;

  // 🚀 MODO SUPORTE: Entrar na loja do cliente com livre acesso irrestrito
  const entrarModoSuporte = async (cliente) => {
    if (!cliente || !cliente.uid) return;
    const emailCliente = (cliente.email || '').toLowerCase().trim();
    let targetTenantId = cliente.tenantId || cliente.uid;
    let nomeCliente = cliente.nomeExibicao || cliente.nomeCompleto || cliente.nomeEmpresa || cliente.nome || 'Cliente';
    let roleCliente = cliente.role || 'owner';

    const allUidsSet = new Set([cliente.uid]);
    if (cliente.tenantId) allUidsSet.add(cliente.tenantId);

    // Se houver contas vinculadas/duplicadas com o mesmo e-mail, mapeia todos os UIDs
    if (emailCliente) {
      try {
        const snapAll = await getDocs(collection(db, "usuarios"));
        snapAll.docs.forEach(dSnap => {
          const d = dSnap.data();
          const dEmail = (d.email || '').toLowerCase().trim();
          if (
            dEmail === emailCliente ||
            dSnap.id === cliente.uid ||
            d.tenantId === cliente.uid ||
            (cliente.tenantId && d.tenantId === cliente.tenantId) ||
            d.contaVinculadaDe === cliente.uid
          ) {
            allUidsSet.add(dSnap.id);
            if (d.tenantId) allUidsSet.add(d.tenantId);
            if (d.contaVinculadaDe) allUidsSet.add(d.contaVinculadaDe);
            if (d.nomeExibicao || d.nomeCompleto) {
              nomeCliente = d.nomeExibicao || d.nomeCompleto;
            }
          }
        });
      } catch (e) {
        console.warn("Aviso ao mapear contas para modo suporte:", e);
      }
    }

    // 🔍 Prioriza o UID que de fato possui dados (clientes ou estoque cadastrados)
    for (const uId of allUidsSet) {
      try {
        const snapCli = await getDocs(query(collection(db, "clientes"), where("userId", "==", uId)));
        if (!snapCli.empty) {
          targetTenantId = uId;
          break;
        }
      } catch (eCli) {}
    }

    const allUidsList = Array.from(allUidsSet);

    localStorage.setItem('impersonatingTenant', JSON.stringify({
      uid: targetTenantId,
      originalUid: cliente.uid,
      allUids: allUidsList,
      nome: nomeCliente,
      email: emailCliente,
      role: roleCliente,
      dataFimTeste: cliente.dataFimTeste || null,
      plano: cliente.plano || '',
      planoId: cliente.planoId || ''
    }));
    localStorage.setItem('tenantId', targetTenantId);
    localStorage.setItem('funcName', nomeCliente);
    localStorage.setItem('userRole', roleCliente);

    window.dispatchEvent(new Event('storage'));
    window.location.href = '/dashboard';
  };

  // 🔑 REDEFINIÇÃO DE SENHA DIRETA VIA EMAIL
  const handleEnviarRedefinicaoSenha = async (emailCliente) => {
    if (!emailCliente || !emailCliente.includes('@')) {
      alert("Este cliente não possui um e-mail válido cadastrado.");
      return;
    }
    if (!window.confirm(`Deseja enviar um e-mail oficial de redefinição de senha para "${emailCliente}"?`)) {
      return;
    }
    setEnviandoEmailSenha(true);
    try {
      await sendPasswordResetEmail(auth, emailCliente);
      alert(`✅ E-mail de redefinição de senha enviado com sucesso para ${emailCliente}!\nO cliente receberá as instruções em sua caixa de entrada.`);
    } catch (err) {
      console.error("Erro ao enviar redefinição de senha:", err);
      alert(`Não foi possível enviar o e-mail: ${err.message || 'Erro no serviço de autenticação'}`);
    } finally {
      setEnviandoEmailSenha(false);
    }
  };

  // 📱 CHAMAR NO WHATSAPP COM INTELIGÊNCIA ANTI-CHURN E SAUDAÇÃO PERSONALIZADA
  const handleChamarWhatsApp = (cliente) => {
    const tel = (cliente?.telefone || '').replace(/\D/g, '');
    if (!tel) {
      alert("Este cliente ainda não tem um telefone/WhatsApp cadastrado.");
      return;
    }
    const nome = cliente.nomeExibicao || cliente.nomeCompleto || 'Cliente';
    const diasInativo = typeof cliente.diasSemAtividade === 'number' ? cliente.diasSemAtividade : (cliente.diasTeste || 0);
    const isTrialVencendo = cliente.status === 'teste' && cliente.diasRestantes <= 2;

    let msg = '';
    if (isTrialVencendo) {
      const diasTxt = cliente.diasRestantes <= 1 ? 'nas próximas horas' : `em ${cliente.diasRestantes} dias`;
      msg = `Olá ${nome}, tudo bem? Aqui é a Camila do Suporte Celebre Festa! 🌟\n\nNotei que seu período de teste do sistema está terminando ${diasTxt}. Você conseguiu explorar o catálogo boutique, montar contratos e cadastrar seu acervo?\n\nPosso te ajudar com alguma dúvida técnica ou liberar uma condição especial para você continuar usando sem interrupções?`;
    } else if (diasInativo >= 15) {
      msg = `Olá ${nome}, tudo bem? Sentimos sua falta no Celebre Festa! 💎\n\nSeus dados e acervo continuam guardados em segurança. Gostaríamos de te convidar para reativar seu acesso com uma condição exclusiva de retorno.\n\nComo estão os preparativos dos seus eventos? Estamos à disposição!`;
    } else if (diasInativo >= 7) {
      msg = `Olá ${nome}, tudo bem? Aqui é a Camila do Suporte Celebre Festa! 🌸\n\nPercebemos que você não acessou a plataforma nos últimos dias e queríamos saber se surgiu alguma dúvida ou se gostaria de uma demonstração rápida de alguma ferramenta para facilitar sua rotina?`;
    } else {
      msg = `Olá ${nome}, tudo bem? Aqui é a Camila do Suporte Celebre Festa! Estou acompanhando sua conta no sistema e gostaria de saber se precisa de alguma ajuda com seu acervo ou configurações. Conte sempre conosco!`;
    }

    window.open(`https://wa.me/55${tel}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  // ⏳ PRORROGAÇÃO RÁPIDA DE DIAS DE TESTE (HORÁRIO EXATO GARANTIDO)
  const prorrogarTesteDias = (diasAdicionais) => {
    if (!membroEdicao) return;
    const agora = new Date();

    let baseDate = agora;
    if (membroEdicao.dataFimTeste) {
      const dt = parseDataGenerica(membroEdicao.dataFimTeste);
      if (dt && !isNaN(dt.getTime()) && dt.getTime() > agora.getTime()) {
        baseDate = dt;
      }
    }

    const novaData = new Date(baseDate.getTime() + diasAdicionais * 24 * 60 * 60 * 1000);

    setMembroEdicao({
      ...membroEdicao,
      dataFimTeste: novaData.toISOString(),
      assinaturaAtiva: false,
      statusAssinatura: 'inativa'
    });
  };

  // ⏳ RESETAR TESTE A PARTIR DE HOJE (7 DIAS - HORÁRIO EXATO GARANTIDO)
  const resetarTesteHoje = () => {
    if (!membroEdicao) return;
    const agora = new Date();
    const novaData = new Date(agora.getTime() + 7 * 24 * 60 * 60 * 1000);

    setMembroEdicao({
      ...membroEdicao,
      dataFimTeste: novaData.toISOString(),
      assinaturaAtiva: false,
      statusAssinatura: 'inativa'
    });
  };

  // 📋 Opções oficiais de planos (lidas do Firestore com fallback canônico)
  const opcoesPlanosAdmin = useMemo(() => {
    const padrao = [
      { id: 'plano_basico', nome: 'Plano Básico', preco: '49,90', ordem: 1 },
      { id: 'plano_premium', nome: 'Plano Premium', preco: '99,90', ordem: 2 },
      { id: 'plano_plus', nome: 'Plano Plus', preco: '159,90', ordem: 3 }
    ];
    const entries = Object.entries(planos || {});
    if (entries.length === 0) return padrao;
    return entries
      .map(([id, p]) => {
        const low = `${id} ${p?.nome || ''}`.toLowerCase();
        const ordem = (low.includes('basico') || low.includes('básico')) ? 1 : low.includes('premium') ? 2 : (low.includes('plus') || low.includes('pro')) ? 3 : 4;
        const precoRaw = p?.preco ?? p?.precoMensal ?? '';
        const precoFmt = precoRaw !== '' ? String(precoRaw).replace('.', ',') : '';
        return { id, nome: p?.nome || id, preco: precoFmt, ordem };
      })
      .sort((a, b) => a.ordem - b.ordem);
  }, [planos]);

  const resolverPlanoOption = (rawPlanoId) => {
    if (!rawPlanoId) return null;
    const exato = opcoesPlanosAdmin.find(p => p.id === rawPlanoId);
    if (exato) return exato;
    const low = String(rawPlanoId).toLowerCase();
    if (low.includes('basico') || low.includes('básico')) {
      return opcoesPlanosAdmin.find(p => p.id.toLowerCase().includes('basico') || p.nome.toLowerCase().includes('básico') || p.nome.toLowerCase().includes('basico')) || null;
    }
    if (low.includes('plus') || low.includes('pro')) {
      return opcoesPlanosAdmin.find(p => p.id.toLowerCase().includes('plus') || p.id.toLowerCase().includes('pro') || p.nome.toLowerCase().includes('plus') || p.nome.toLowerCase().includes('pro')) || null;
    }
    if (low.includes('premium')) {
      return opcoesPlanosAdmin.find(p => p.id.toLowerCase().includes('premium') || p.nome.toLowerCase().includes('premium')) || null;
    }
    return null;
  };

  // 🌟 MODOS DE ACESSO EM 1 CLIQUE (CORTESIA VIP · PAGANTE REAL · TESTE · BLOQUEADO)
  const aplicarPresetVip = () => {
    const agora = new Date();
    const existenteFutura = membroEdicao?.dataProximaCobranca ? parseDataGenerica(membroEdicao.dataProximaCobranca) : null;
    const prox = (existenteFutura && existenteFutura.getTime() > agora.getTime())
      ? existenteFutura
      : new Date(agora.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Mantém o plano anterior do cliente se houver; caso não tenha, deixa vazio para o Admin escolher explicitamente
    const planoResolvido = resolverPlanoOption(membroEdicao?.planoId || membroEdicao?.planoAnteriorId);

    setMembroEdicao({
      ...membroEdicao,
      assinaturaAtiva: true,
      isCortesia: true,
      origemAssinatura: 'cortesia_admin',
      metodoPagamento: 'Cortesia',
      valorAssinatura: 0,
      plano: 'cortesia',
      statusAssinatura: 'ativa',
      statusPagamentoVulso: 'cortesia',
      statusConta: 'ativo',
      idPagamento: null,
      subscriptionId: null,
      dataPagamento: null,
      dataProximaCobranca: prox.toISOString(),
      planoId: planoResolvido ? planoResolvido.id : ''
    });
  };

  const aplicarDuracaoCortesia = (dias) => {
    const novaData = new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
    setMembroEdicao(prev => ({
      ...prev,
      dataProximaCobranca: novaData.toISOString()
    }));
  };

  const aplicarPresetPago = () => {
    const agora = new Date();
    const existenteFutura = membroEdicao?.dataProximaCobranca ? parseDataGenerica(membroEdicao.dataProximaCobranca) : null;
    const prox = (existenteFutura && existenteFutura.getTime() > agora.getTime())
      ? existenteFutura
      : new Date(agora.getTime() + 30 * 24 * 60 * 60 * 1000);

    const planoResolvido = resolverPlanoOption(membroEdicao?.planoId || membroEdicao?.planoAnteriorId) || opcoesPlanosAdmin[0];
    const precoNumerico = planoResolvido?.preco ? Number(String(planoResolvido.preco).replace(',', '.')) || 49.9 : 49.9;
    const metodoAtual = (membroEdicao?.metodoPagamento && membroEdicao.metodoPagamento !== 'Cortesia')
      ? membroEdicao.metodoPagamento
      : 'PIX';

    setMembroEdicao({
      ...membroEdicao,
      assinaturaAtiva: true,
      isCortesia: false,
      origemAssinatura: 'pagamento_manual_confirmado',
      plano: 'pago',
      planoId: planoResolvido ? planoResolvido.id : 'plano_basico',
      statusAssinatura: 'ativa',
      statusPagamentoVulso: 'aprovado',
      statusConta: 'ativo',
      metodoPagamento: metodoAtual,
      valorAssinatura: membroEdicao?.valorAssinatura > 0 ? membroEdicao.valorAssinatura : precoNumerico,
      dataPagamento: membroEdicao?.dataPagamento || agora.toISOString(),
      dataProximaCobranca: prox.toISOString()
    });
  };

  const aplicarPresetTeste = () => {
    const agora = new Date();
    const novaData = new Date(agora.getTime() + 7 * 24 * 60 * 60 * 1000);

    setMembroEdicao({
      ...membroEdicao,
      assinaturaAtiva: false,
      isCortesia: false,
      origemAssinatura: '',
      plano: '',
      statusAssinatura: 'inativa',
      statusPagamentoVulso: '',
      statusConta: 'ativo',
      metodoPagamento: '',
      valorAssinatura: 0,
      idPagamento: null,
      subscriptionId: null,
      dataPagamento: null,
      dataProximaCobranca: null,
      dataFimTeste: novaData.toISOString()
    });
  };

  const aplicarPresetBloquear = () => {
    setMembroEdicao({
      ...membroEdicao,
      assinaturaAtiva: false,
      isCortesia: false,
      origemAssinatura: '',
      plano: '',
      statusAssinatura: 'cancelada',
      statusPagamentoVulso: '',
      statusConta: 'bloqueado',
      metodoPagamento: '',
      valorAssinatura: 0,
      idPagamento: null,
      subscriptionId: null,
      dataPagamento: null,
      dataProximaCobranca: null,
      dataFimTeste: ''
    });
  };

  const [sincronizando, setSincronizando] = useState(false);

  const sincronizarContas = async () => {
    setSincronizando(true);
    try {
      const headers = await obterAuthHeaders();
      const resp = await fetch('https://us-central1-celebre-9f5c9.cloudfunctions.net/sincronizarContasAuth', {
        method: 'POST',
        headers
      });
      const dados = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(dados.error || dados.details || `Erro HTTP ${resp.status}`);
      }
      const cloudMsg = [
        `• Contas no Firebase Auth: ${dados.totalAuthUsers || 0}`,
        `• Novas contas adicionadas: ${dados.sincronizados || 0}`,
        `• Contas atualizadas: ${dados.atualizados || 0}`,
        `• Datas de cadastro restauradas: ${dados.datasRestauradas || 0}`
      ].join('\n');
      alert(`✅ Sincronização de contas do Google/Auth concluída com sucesso!\n\n${cloudMsg}\n\nTodas as contas foram atualizadas na tabela.`);
      await carregarDados();
    } catch (err) {
      console.error("Erro ao sincronizar contas:", err);
      alert(`❌ Erro ao sincronizar contas: ${err.message}`);
    } finally {
      setSincronizando(false);
    }
  };

  useEffect(() => {
    if (!usuarioLogado || usuarioLogado.email !== "celebrefesta25@gmail.com") {
      navigate('/dashboard');
      return;
    }
    carregarDados();
  }, [usuarioLogado]);

  const carregarDados = async () => {
    setLoading(true);
    try {
      // 1. Carregar Planos
      const planosSnap = await getDocs(collection(db, "planos"));
      const planosMap = {};
      planosSnap.docs.forEach(docSnap => {
        planosMap[docSnap.id] = { id: docSnap.id, ...docSnap.data() };
      });
      setPlanos(planosMap);

      // 2. Carregar Usuários e Equipe simultaneamente
      let [usersSnap, equipeSnap] = await Promise.all([
        getDocs(collection(db, "usuarios")),
        getDocs(collection(db, "equipe"))
      ]);

      const hoje = new Date();

      const equipeMap = {};
      equipeSnap.docs.forEach(docSnap => {
        const d = docSnap.data();
        if (d.email) {
          equipeMap[d.email.toLowerCase().trim()] = d;
        }
      });

      const userDocsMap = {};
      usersSnap.docs.forEach(docSnap => {
        userDocsMap[docSnap.id] = docSnap.data();
      });

      // 📅 Data mais antiga entre funcionários vinculados de cada empresa (a empresa nunca nasceu DEPOIS de seus funcionários)
      const earliestEmployeeDateByCompany = {};
      const registrarDataMaisAntigaEmpresa = (companyId, rawVal) => {
        if (!companyId || !rawVal) return;
        const dt = parseDataGenerica(rawVal);
        if (!dt || isNaN(dt.getTime())) return;
        const atual = earliestEmployeeDateByCompany[companyId];
        if (!atual || dt.getTime() < atual.dt.getTime()) {
          earliestEmployeeDateByCompany[companyId] = { raw: rawVal, dt };
        }
      };

      usersSnap.docs.forEach(docSnap => {
        const d = docSnap.data();
        const uidDoc = docSnap.id;
        const regEq = equipeMap[d.email ? d.email.toLowerCase().trim() : ''];
        const empId = (d.role && d.role !== 'owner' && d.tenantId && d.tenantId !== uidDoc)
          ? d.tenantId
          : (regEq ? regEq.empresaId : null);
        if (empId && empId !== uidDoc) {
          registrarDataMaisAntigaEmpresa(empId, d.dataCadastro);
          registrarDataMaisAntigaEmpresa(empId, d.criadoEm);
          registrarDataMaisAntigaEmpresa(empId, d.createdAt);
        }
      });

      equipeSnap.docs.forEach(docSnap => {
        const eq = docSnap.data();
        if (eq.empresaId) {
          registrarDataMaisAntigaEmpresa(eq.empresaId, eq.criadoEm);
          registrarDataMaisAntigaEmpresa(eq.empresaId, eq.dataCadastro);
        }
      });

      // 🔍 Mapeamento de contagem de e-mails para identificar duplicidades
      const emailCountMap = {};
      usersSnap.docs.forEach(docSnap => {
        const d = docSnap.data();
        if (d.isAlias) return; // Alias não conta como duplicata na listagem de empresas
        const em = (d.email || '').toLowerCase().trim();
        if (em) {
          emailCountMap[em] = (emailCountMap[em] || 0) + 1;
        }
      });

      const dups = Object.keys(emailCountMap).filter(em => emailCountMap[em] > 1);
      setDuplicatasDetectadas(dups);

      const listaClientes = usersSnap.docs
        .filter(docSnap => {
          const d = docSnap.data();
          // Não lista como empresa separada os logins secundários que são alias
          return !d.isAlias;
        })
        .map(docSnap => {
          const data = docSnap.data();
          const uid = docSnap.id;
          const emailNorm = (data.email || '').toLowerCase().trim();
          const isDuplicado = Boolean(emailNorm && emailCountMap[emailNorm] > 1);

          const regEquipe = equipeMap[data.email ? data.email.toLowerCase().trim() : ''];
          const idEmpresaPatrao = (data.role && data.role !== 'owner' && data.tenantId && data.tenantId !== uid) 
            ? data.tenantId 
            : (regEquipe ? regEquipe.empresaId : null);

          const isFuncionarioVinculado = Boolean(idEmpresaPatrao && idEmpresaPatrao !== uid && userDocsMap[idEmpresaPatrao]);
          const dadosTarget = isFuncionarioVinculado ? userDocsMap[idEmpresaPatrao] : data;

          const infoTeste = calcularPeriodoTeste(dadosTarget);
          const infoAssinatura = verificarAssinaturaAtiva(dadosTarget);

        // 🔍 Cálculo da data de última atividade real da conta:
        // Considera dataPagamento, dataProximaCobranca, dataFimTeste, ultimoAcesso ou dataCadastro
        const datasAtividade = [
          parseDataGenerica(dadosTarget.dataPagamento),
          parseDataGenerica(dadosTarget.dataProximaCobranca),
          parseDataGenerica(dadosTarget.dataFimTeste),
          parseDataGenerica(dadosTarget.ultimoAcesso),
          parseDataGenerica(dadosTarget.dataCadastro || data.dataCadastro)
        ].filter(Boolean);

        const timestampMaisRecente = datasAtividade.length > 0 
          ? Math.max(...datasAtividade.map(d => d.getTime()))
          : 0;

        const diasSemAtividade = timestampMaisRecente > 0
          ? Math.max(0, Math.round((Date.now() - timestampMaisRecente) / (1000 * 60 * 60 * 24)))
          : infoTeste.diasTranscorridos;

        // Uma conta só é considerada suspensa por inatividade se estiver explicitamente marcada como 'suspenso'
        // no banco OU se não tiver assinatura ativa e NENHUMA atividade nos últimos 180 dias.
        // Se ela teve cortesia ou pagamento recente, ela é apenas BLOQUEADA (vencida), NUNCA suspensa por inatividade!
        const isSuspenso = dadosTarget.statusConta === 'suspenso' || 
                           dadosTarget.status === 'suspenso' || 
                           data.statusConta === 'suspenso' || 
                           dadosTarget.statusConta === 'excluido' ||
                           (!infoAssinatura.ativa && diasSemAtividade > 180);

        const pagou = !isSuspenso && infoAssinatura.ativa;
        const isCortesia = pagou && verificarSeEhCortesia(dadosTarget);
        const isPaganteReal = pagou && !isCortesia;

        let status = 'bloqueado';
        let diasRestantes = 0;
        let diasTeste = 0;

        if (isSuspenso) {
          status = 'suspenso';
          diasRestantes = 0;
          diasTeste = infoTeste.diasTranscorridos;
        } else if (isCortesia) {
          status = 'cortesia';
        } else if (isPaganteReal) {
          status = 'ativo';
        } else if (infoTeste.emTeste && dadosTarget.statusConta !== 'bloqueado') {
          status = 'teste';
          diasRestantes = infoTeste.diasRestantes;
          diasTeste = infoTeste.diasTranscorridos;
        } else {
          status = 'bloqueado';
          diasRestantes = 0;
        }

        if (data.email === "celebrefesta25@gmail.com") {
          status = 'admin';
        }

        let nomePlano = 'Sem plano';
        let nomePlanoCurto = 'Sem plano';
        let nomeEmpresaEquipe = '';
        if (status === 'suspenso') {
          nomePlano = 'Suspenso (Inatividade)';
          nomePlanoCurto = 'Suspenso';
        } else if (isCortesia) {
          const basePlano = (dadosTarget.planoId && planosMap[dadosTarget.planoId])
            ? planosMap[dadosTarget.planoId].nome
            : 'Acesso VIP';
          nomePlano = `🎁 Cortesia VIP (${basePlano})`;
          nomePlanoCurto = `🎁 Cortesia · ${basePlano}`;
        } else if (dadosTarget.planoId && planosMap[dadosTarget.planoId]) {
          nomePlano = planosMap[dadosTarget.planoId].nome;
          nomePlanoCurto = nomePlano;
          if (status === 'teste') {
            nomePlano = `${nomePlano} (Teste)`;
            nomePlanoCurto = `${nomePlanoCurto} (Teste)`;
          }
        } else if (isPaganteReal) {
          nomePlano = 'Plano Pago';
          nomePlanoCurto = 'Plano Pago';
        } else if (status === 'teste') {
          nomePlano = `Teste VIP (${infoTeste.totalDiasTeste || 7} dias)`;
          nomePlanoCurto = `Teste VIP (${infoTeste.totalDiasTeste || 7}d)`;
        }

        if (isFuncionarioVinculado) {
          const nomePatrao = dadosTarget.nomeExibicao || dadosTarget.nomeCompleto || 'Empresa';
          nomeEmpresaEquipe = nomePatrao;
          nomePlano = `${nomePlano} (Equipe ${nomePatrao})`;
        }

        // 📅 Data real de criação da PRÓPRIA conta: escolhe sempre a data MAIS ANTIGA válida
        // (considera também funcionários vinculados à própria empresa, pois uma empresa nunca nasceu depois da equipe)
        const candidatasProprias = [
          data.dataCadastro,
          data.criadoEm,
          data.createdAt,
          !isFuncionarioVinculado ? earliestEmployeeDateByCompany[uid]?.raw : null
        ]
          .map(v => ({ raw: v, dt: parseDataGenerica(v) }))
          .filter(item => item.dt && !isNaN(item.dt.getTime()))
          .sort((a, b) => a.dt.getTime() - b.dt.getTime());

        const candidatasFallback = candidatasProprias.length > 0
          ? candidatasProprias
          : [dadosTarget.dataCadastro, dadosTarget.criadoEm, dadosTarget.createdAt]
              .map(v => ({ raw: v, dt: parseDataGenerica(v) }))
              .filter(item => item.dt && !isNaN(item.dt.getTime()))
              .sort((a, b) => a.dt.getTime() - b.dt.getTime());

        const rawDateCriacaoPropria = candidatasFallback[0]?.raw || null;
        const dataCadastroFormatada = formatarDataExibicao(rawDateCriacaoPropria);
        const infoNovoBruto = calcularSeEhNovo(rawDateCriacaoPropria);
        // Funcionários vinculados à equipe de uma empresa existente, Admin ou contas suspensas NUNCA são "Novo Cliente"
        const isNovoReal = infoNovoBruto.isNovo && !isFuncionarioVinculado && status !== 'admin' && !isSuspenso;
        const infoNovo = isNovoReal
          ? infoNovoBruto
          : { isNovo: false, rotulo: '', diffDias: infoNovoBruto.diffDias };

        const isAssinantePago = isPaganteReal;

        // 🛡️ Se a assinatura ou cortesia VIP expirou no horário programado, sincroniza o banco
        if (dadosTarget.assinaturaAtiva === true && infoAssinatura.expirada && !isFuncionarioVinculado) {
          updateDoc(doc(db, 'usuarios', uid), {
            assinaturaAtiva: false,
            statusAssinatura: 'vencida'
          }).catch(e => console.warn("Aviso ao sincronizar expiração de assinatura:", e));
        }

        const rawExib = String(data.nomeExibicao || '').trim();
        const rawComp = String(data.nomeCompleto || data.displayName || '').trim();
        const nomeExibicaoLimpo = (rawExib && !rawExib.includes('@'))
          ? rawExib
          : (rawComp && !rawComp.includes('@') ? rawComp : (rawExib || rawComp || '—'));
        const nomeCompletoLimpo = (rawComp && !rawComp.includes('@'))
          ? rawComp
          : (rawExib && !rawExib.includes('@') ? rawExib : (rawComp || rawExib || '—'));
        const docLimpoExib = data.documento || data.cpf || data.cnpj || dadosTarget.documento || dadosTarget.cpf || dadosTarget.cnpj || '—';

        return {
          uid,
          tenantId: data.tenantId || uid,
          rawUserData: data,
          isAssinantePago,
          isCortesia,
          nomeCompleto: nomeCompletoLimpo,
          nomeExibicao: nomeExibicaoLimpo,
          email: data.email || '—',
          telefone: data.telefone || dadosTarget.telefone || '',
          documento: docLimpoExib,
          tipoPessoa: data.tipoPessoa || '—',
          dataCadastro: rawDateCriacaoPropria ? (rawDateCriacaoPropria.toDate ? rawDateCriacaoPropria.toDate().toISOString() : String(rawDateCriacaoPropria)) : null,
          dataCadastroExibida: dataCadastroFormatada,
          isNovo: infoNovo.isNovo,
          rotuloNovo: infoNovo.rotulo,
          diffDiasCadastro: infoNovo.diffDias,
          dataFimTeste: infoTeste.dataFimDate ? infoTeste.dataFimDate.toISOString() : (data.dataFimTeste ? String(data.dataFimTeste) : ''),
          status,
          diasRestantes: status === 'teste' ? diasRestantes : 0,
          diasTeste,
          nomePlano,
          nomePlanoCurto,
          nomeEmpresaEquipe,
          planoId: data.planoId || dadosTarget.planoId || (isAssinantePago ? 'plano_basico' : ''),
          role: data.role || (isFuncionarioVinculado ? 'funcionario' : 'owner'),
          isFuncionarioVinculado,
          idEmpresaPatrao,
          assinaturaAtiva: pagou,
          statusPagamentoVulso: isSuspenso ? '' : (isCortesia ? 'cortesia' : (isAssinantePago ? (dadosTarget.statusPagamentoVulso || 'aprovado') : '')),
          plano: isSuspenso ? '' : (isCortesia ? 'cortesia' : (isAssinantePago ? (dadosTarget.plano || 'pago') : '')),
          statusAssinatura: isSuspenso ? 'inativa' : (pagou ? (dadosTarget.statusAssinatura || 'ativa') : (infoAssinatura.expirada ? 'vencida' : 'inativa')),
          totalDiasTeste: infoTeste.totalDiasTeste || 7,
          isDuplicado,
          diasSemAtividade,
          timestampMaisRecente: timestampMaisRecente > 0 ? timestampMaisRecente : null,
          ultimoAcesso: dadosTarget.ultimoAcesso || data.ultimoAcesso || null,
          dataPagamento: isCortesia ? null : (dadosTarget.dataPagamento || data.dataPagamento || null),
          dataProximaCobranca: dadosTarget.dataProximaCobranca || data.dataProximaCobranca || null,
          metodoPagamento: isCortesia ? 'Cortesia' : (dadosTarget.metodoPagamento || data.metodoPagamento || 'PIX'),
          valorAssinatura: isCortesia ? 0 : (dadosTarget.valorAssinatura || data.valorAssinatura || 49.90)
        };
      });

      const ordemStatus = { admin: 0, teste: 1, ativo: 2, cortesia: 3, bloqueado: 4, suspenso: 5, excluido: 5 };
      listaClientes.sort((a, b) => (ordemStatus[a.status] || 5) - (ordemStatus[b.status] || 5));

      setClientes(listaClientes);
    } catch (error) {
      console.error("Erro ao carregar dados do Controle Geral:", error);
    } finally {
      setLoading(false);
    }
  };

  const abrirEdicao = (cliente) => {
    const planoOpt = resolverPlanoOption(cliente.planoId);
    setMembroEdicao({ 
      ...cliente,
      planoId: planoOpt ? planoOpt.id : (cliente.planoId || ''),
      planoAnteriorId: planoOpt ? planoOpt.id : '',
      planoAnteriorNome: planoOpt ? planoOpt.nome : '',
      planoAnteriorEraPago: Boolean(cliente.isAssinantePago && !cliente.isCortesia),
      observacaoAdmin: cliente.rawUserData?.observacaoAdmin || '',
      telefone: cliente.telefone || ''
    });
    setMostrarControlesAvancadosAssinatura(false);
    setMostrarDadosCadastraisEdicao(false);
    setLinkPagamentoGerado(null);
    setLinkPagamentoCopiado(false);
    setModalAberto(true);
  };

  // 🔗 GERAR LINK DE PAGAMENTO OFICIAL MERCADO PAGO (CHECKOUT PRO — PIX, CARTÃO E BOLETO)
  const handleGerarLinkPagamentoCliente = async () => {
    if (!membroEdicao?.uid) return;
    if (!membroEdicao.planoId) {
      alert("Selecione qual plano deseja cobrar (Básico, Premium ou Plus) antes de gerar o link.");
      return;
    }
    setGerandoLinkPagamento(true);
    setLinkPagamentoCopiado(false);
    try {
      const headers = await obterAuthHeaders();
      const resp = await fetch('https://gerarlinkpagamentoadmin-yfhz7t44jq-uc.a.run.app', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          userId: membroEdicao.uid,
          planoId: membroEdicao.planoId
        })
      });
      const dados = await resp.json().catch(() => ({}));
      if (!resp.ok || !dados.link) {
        const detalhe = dados.details ? ` (${dados.details})` : '';
        throw new Error(`${dados.error || `Erro HTTP ${resp.status}`}${detalhe}`);
      }
      setLinkPagamentoGerado({
        link: dados.link,
        planoNome: dados.planoNome || resolverPlanoOption(membroEdicao.planoId)?.nome || membroEdicao.planoId,
        valor: dados.valor,
        expiraEm: dados.expiraEm
      });
    } catch (err) {
      console.error("Erro ao gerar link de pagamento:", err);
      alert(`Não foi possível gerar o link de pagamento: ${err.message}`);
    } finally {
      setGerandoLinkPagamento(false);
    }
  };

  const handleCopiarLinkPagamento = () => {
    if (!linkPagamentoGerado?.link) return;
    navigator.clipboard.writeText(linkPagamentoGerado.link).then(() => {
      setLinkPagamentoCopiado(true);
      setTimeout(() => setLinkPagamentoCopiado(false), 2600);
    }).catch(() => {});
  };

  const handleEnviarLinkPagamentoWhatsApp = () => {
    if (!linkPagamentoGerado?.link || !membroEdicao) return;
    const nome = membroEdicao.nomeExibicao || membroEdicao.nomeCompleto || 'Cliente';
    const valorFmt = Number(linkPagamentoGerado.valor || 0).toFixed(2).replace('.', ',');
    const msg = `Olá ${nome}, tudo bem? Segue o link oficial e seguro do Mercado Pago para ativar sua assinatura do *Celebre Festa* (${linkPagamentoGerado.planoNome} · R$ ${valorFmt}):\n\n${linkPagamentoGerado.link}\n\nVocê pode pagar via *PIX*, *Cartão de Crédito* ou *Boleto*. Assim que o pagamento for confirmado, seu acesso é liberado automaticamente! ✨`;
    const tel = String(membroEdicao.telefone || '').replace(/\D/g, '');
    const urlZap = tel
      ? `https://wa.me/55${tel}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(urlZap, '_blank', 'noopener,noreferrer');
  };

  // 🔄 SINCRONIZAR ACESSO: Propaga dados financeiros para TODOS os documentos do mesmo e-mail
  const handleSincronizarAcesso = async () => {
    if (!membroEdicao || !membroEdicao.email) return;
    const nomeAlvo = membroEdicao.nomeExibicao || membroEdicao.nomeCompleto || membroEdicao.email;
    if (!window.confirm(`Sincronizar acesso de "${nomeAlvo}"?\n\nEsta ação vai propagar o status atual de teste/assinatura para TODOS os documentos associados ao e-mail ${membroEdicao.email}.\n\nIsso resolve o problema de login misto (Google + e-mail) imediatamente.`)) return;

    setSalvando(true);
    try {
      const userRef = doc(db, 'usuarios', membroEdicao.uid);
      const snapDoc = await getDoc(userRef);
      if (!snapDoc.exists()) {
        alert('Documento principal não encontrado.');
        return;
      }
      const dadosMestre = snapDoc.data();

      const emailBusca = membroEdicao.email.toLowerCase().trim();
      const qDuplicados = query(collection(db, 'usuarios'), where('email', '==', emailBusca));
      const snapDuplicados = await getDocs(qDuplicados);

      let qtdSincronizados = 0;
      const payloadSync = {
        dataFimTeste: dadosMestre.dataFimTeste || null,
        dataCadastro: dadosMestre.dataCadastro || null,
        statusConta: dadosMestre.statusConta || 'ativo',
        assinaturaAtiva: dadosMestre.assinaturaAtiva || false,
        planoId: dadosMestre.planoId || 'plano_basico',
        plano: dadosMestre.plano || '',
        statusAssinatura: dadosMestre.statusAssinatura || '',
        statusPagamentoVulso: dadosMestre.statusPagamentoVulso || '',
        dataPagamento: dadosMestre.dataPagamento || null,
        dataProximaCobranca: dadosMestre.dataProximaCobranca || null,
        tenantId: membroEdicao.uid
      };

      for (const docDup of snapDuplicados.docs) {
        if (docDup.id !== membroEdicao.uid) {
          await updateDoc(doc(db, 'usuarios', docDup.id), payloadSync).catch(() => {});
          qtdSincronizados++;
        }
      }

      alert(`✅ Acesso sincronizado com sucesso!\n${qtdSincronizados > 0 ? `${qtdSincronizados} conta(s) vinculada(s) atualizada(s).` : 'Nenhuma conta duplicada encontrada — apenas a conta principal existe.'}`);
      carregarDados();
    } catch (err) {
      console.error('Erro ao sincronizar acesso:', err);
      alert('Falha ao sincronizar. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  };

  const salvarEdicao = async (e) => {
    e.preventDefault();
    const isCortesiaCheck = Boolean(
      membroEdicao.isCortesia === true ||
      membroEdicao.plano === 'cortesia' ||
      membroEdicao.statusPagamentoVulso === 'cortesia' ||
      String(membroEdicao.metodoPagamento || '').toLowerCase().includes('cortesia')
    );
    const isPagoOuVipCheck = Boolean(
      membroEdicao.assinaturaAtiva === true ||
      membroEdicao.assinaturaAtiva === 'true' ||
      membroEdicao.plano === 'pago' ||
      membroEdicao.plano === 'cortesia'
    );
    if (isPagoOuVipCheck && !membroEdicao.planoId) {
      alert(
        isCortesiaCheck
          ? 'Por favor, escolha qual plano será liberado na Cortesia VIP (ex: Plano Básico, Premium ou Plus) antes de salvar.'
          : 'Por favor, selecione qual plano está contratado antes de salvar.'
      );
      return;
    }

    setSalvando(true);
    try {
      const userRef = doc(db, 'usuarios', membroEdicao.uid);
      const isCortesiaManual = Boolean(
        membroEdicao.isCortesia === true ||
        membroEdicao.plano === 'cortesia' ||
        membroEdicao.statusPagamentoVulso === 'cortesia' ||
        String(membroEdicao.metodoPagamento || '').toLowerCase().includes('cortesia')
      );
      const isPagoOuVip = Boolean(
        membroEdicao.assinaturaAtiva === true || 
        membroEdicao.assinaturaAtiva === 'true' ||
        membroEdicao.plano === 'pago' ||
        membroEdicao.plano === 'cortesia' ||
        membroEdicao.statusAssinatura === 'ativa' ||
        membroEdicao.statusPagamentoVulso === 'aprovado' ||
        membroEdicao.statusPagamentoVulso === 'pago' ||
        membroEdicao.statusPagamentoVulso === 'cortesia'
      );

      let dataFimIso = null;
      if (membroEdicao.dataFimTeste) {
        const strFim = String(membroEdicao.dataFimTeste).trim();
        if (strFim.includes('T')) {
          dataFimIso = new Date(strFim).toISOString();
        } else {
          const partes = strFim.split('-');
          if (partes.length === 3) {
            const dRef = parseDataGenerica(membroEdicao.dataCadastro) || new Date();
            const d = new Date(parseInt(partes[0], 10), parseInt(partes[1], 10) - 1, parseInt(partes[2], 10), dRef.getHours(), dRef.getMinutes(), dRef.getSeconds());
            dataFimIso = d.toISOString();
          } else {
            dataFimIso = new Date(strFim).toISOString();
          }
        }
      }

      let dataCadastroIso = null;
      if (membroEdicao.dataCadastro) {
        const partesCad = String(membroEdicao.dataCadastro).split('-');
        if (partesCad.length === 3 && !String(membroEdicao.dataCadastro).includes('T')) {
          const dCad = new Date(parseInt(partesCad[0], 10), parseInt(partesCad[1], 10) - 1, parseInt(partesCad[2], 10), 12, 0, 0);
          dataCadastroIso = dCad.toISOString();
        } else {
          dataCadastroIso = new Date(membroEdicao.dataCadastro).toISOString();
        }
      }

      const agoraIso = new Date().toISOString();
      const proxMesIso = new Date(Date.now() + 30*24*60*60*1000).toISOString();

      let dataProxIso = null;
      if (membroEdicao.dataProximaCobranca) {
        const strProx = String(membroEdicao.dataProximaCobranca).trim();
        if (strProx.includes('T')) {
          dataProxIso = new Date(strProx).toISOString();
        } else {
          const partesProx = strProx.split('-');
          if (partesProx.length === 3) {
            const dRef = parseDataGenerica(membroEdicao.dataPagamento || membroEdicao.dataCadastro) || new Date();
            const d = new Date(parseInt(partesProx[0], 10), parseInt(partesProx[1], 10) - 1, parseInt(partesProx[2], 10), dRef.getHours(), dRef.getMinutes(), dRef.getSeconds());
            dataProxIso = d.toISOString();
          } else {
            dataProxIso = new Date(strProx).toISOString();
          }
        }
      } else if (isPagoOuVip) {
        dataProxIso = proxMesIso;
      }

      const payload = {
        nomeExibicao: membroEdicao.nomeExibicao || '',
        nomeCompleto: membroEdicao.nomeCompleto || '',
        email: membroEdicao.email || '',
        telefone: membroEdicao.telefone || '',
        documento: membroEdicao.documento || '',
        planoId: isPagoOuVip ? (membroEdicao.planoId || 'plano_basico') : (membroEdicao.planoId || ''),
        plano: isPagoOuVip ? (isCortesiaManual ? 'cortesia' : 'pago') : '',
        statusPagamentoVulso: isPagoOuVip ? (isCortesiaManual ? 'cortesia' : (membroEdicao.statusPagamentoVulso || 'aprovado')) : '',
        assinaturaAtiva: isPagoOuVip,
        isCortesia: isPagoOuVip ? isCortesiaManual : false,
        origemAssinatura: isPagoOuVip ? (isCortesiaManual ? 'cortesia_admin' : 'pagamento_manual_confirmado') : '',
        metodoPagamento: isPagoOuVip ? (isCortesiaManual ? 'Cortesia' : (membroEdicao.metodoPagamento && membroEdicao.metodoPagamento !== 'Cortesia' ? membroEdicao.metodoPagamento : 'PIX')) : '',
        valorAssinatura: isPagoOuVip && isCortesiaManual ? 0 : (membroEdicao.valorAssinatura || 0),
        ...(isCortesiaManual ? { idPagamento: null, subscriptionId: null, dataAtivacaoVip: membroEdicao.dataAtivacaoVip || agoraIso } : {}),
        statusAssinatura: isPagoOuVip ? (membroEdicao.statusAssinatura || 'ativa') : (membroEdicao.statusAssinatura || 'inativa'),
        statusConta: isPagoOuVip ? 'ativo' : (membroEdicao.statusConta || 'ativo'),
        dataCadastro: dataCadastroIso,
        ...(dataCadastroIso ? { criadoEm: dataCadastroIso } : {}),
        dataFimTeste: dataFimIso,
        dataPagamento: isCortesiaManual ? null : (membroEdicao.dataPagamento || (isPagoOuVip ? agoraIso : null)),
        dataProximaCobranca: dataProxIso,
        observacaoAdmin: (membroEdicao.observacaoAdmin || '').trim()
      };

      await updateDoc(userRef, payload);

      // 🔥 SINCRONIA 100% GARANTIDA:
      // Se houver qualquer outra conta com o mesmo e-mail (ex: login Google e login por senha)
      // propaga imediatamente os dias de teste, plano e status para que ambos fiquem idênticos!
      if (membroEdicao.email) {
        try {
          const qEmail = query(collection(db, "usuarios"), where("email", "==", membroEdicao.email.toLowerCase().trim()));
          const snapEmail = await getDocs(qEmail);
          for (const docSnap of snapEmail.docs) {
            if (docSnap.id !== membroEdicao.uid) {
              await updateDoc(doc(db, "usuarios", docSnap.id), {
                dataCadastro: dataCadastroIso,
                dataFimTeste: dataFimIso,
                planoId: payload.planoId,
                plano: payload.plano,
                statusPagamentoVulso: payload.statusPagamentoVulso,
                assinaturaAtiva: payload.assinaturaAtiva,
                isCortesia: payload.isCortesia,
                origemAssinatura: payload.origemAssinatura,
                metodoPagamento: payload.metodoPagamento,
                valorAssinatura: payload.valorAssinatura,
                ...(isCortesiaManual ? { idPagamento: null, subscriptionId: null, dataAtivacaoVip: membroEdicao.dataAtivacaoVip || agoraIso } : {}),
                statusAssinatura: payload.statusAssinatura,
                statusConta: payload.statusConta,
                dataPagamento: payload.dataPagamento,
                dataProximaCobranca: payload.dataProximaCobranca
              });
            }
          }
        } catch (eSyncEmail) {
          console.warn("Aviso ao propagar edições para contas vinculadas por e-mail:", eSyncEmail);
        }
      }

      const configRef = doc(db, 'configuracoes_empresa', membroEdicao.uid);
      await updateDoc(configRef, {
        nomeEmpresa: membroEdicao.nomeExibicao,
        emailContato: membroEdicao.email,
        documentoEmpresa: membroEdicao.documento,
        telefoneEmpresa: membroEdicao.telefone || ''
      }).catch(() => {});

      if (membroEdicao.documento) {
        const docLimpo = membroEdicao.documento.replace(/\D/g, '');
        if (docLimpo) {
          await setDoc(doc(db, 'registros_documentos', docLimpo), {
            ownerUid: membroEdicao.uid,
            atualizadoEm: new Date().toISOString()
          }, { merge: true }).catch(() => {});
        }
      }

      alert("Cadastro atualizado com sucesso!");
      setModalAberto(false);
      carregarDados();
    } catch (err) {
      console.error("Erro ao salvar cadastro:", err);
      alert("Erro ao salvar dados do cliente.");
    } finally {
      setSalvando(false);
    }
  };

  const confirmarExclusao = (uid, nome) => {
    if (window.confirm(`⚠️ ATENÇÃO: Tem certeza que deseja EXCLUIR permanentemente a empresa "${nome}" do sistema?\n\nEsta ação apagará o cadastro do usuário e não poderá ser desfeita.`)) {
      executarExclusao(uid);
    }
  };

  const executarExclusao = async (uid) => {
    try {
      try {
        const headers = await obterAuthHeaders();
        const response = await fetch('https://us-central1-celebre-9f5c9.cloudfunctions.net/excluirUsuarioAuth', {
          method: 'POST',
          headers,
          body: JSON.stringify({ uid })
        });
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          console.warn("Aviso ao remover da autenticação:", errData);
        }
      } catch (errAuth) {
        console.error("Falha na chamada da exclusão de autenticação:", errAuth);
      }

      const userRef = doc(db, 'usuarios', uid);
      // 🔒 Anti-burla: NÃO apagamos registros_documentos nem registros_emails na exclusão,
      // garantindo que o mesmo CPF/CNPJ ou E-mail nunca consiga reiniciar o teste grátis de 7 dias.
      await deleteDoc(userRef);
      await deleteDoc(doc(db, 'configuracoes_empresa', uid)).catch(() => {});

      alert("Empresa excluída com sucesso por completo!");
      carregarDados();
    } catch (err) {
      console.error("Erro ao excluir usuário:", err);
      alert("Erro ao excluir usuário.");
    }
  };

  // 🚀 REATIVAR CONTA SUSPENSA COM +7 DIAS DE TESTE
  const handleReativarContaSuspensa = async () => {
    if (!membroEdicao || !membroEdicao.uid) return;
    
    const nomeAlvo = membroEdicao.nomeExibicao || membroEdicao.nomeCompleto || membroEdicao.email;
    if (!window.confirm(`Deseja reativar o acesso de "${nomeAlvo}"?\n\nA suspensão por inatividade será removida e a empresa receberá +7 dias de degustação a partir de hoje.`)) {
      return;
    }

    setSalvando(true);
    try {
      const hoje = new Date();
      const fimTeste = new Date(hoje.getTime() + 7 * 24 * 60 * 60 * 1000);
      const dataFimStr = fimTeste.toISOString();

      const userRef = doc(db, 'usuarios', membroEdicao.uid);
      // 🔒 Preserva dataCadastro original da conta; renova apenas dataInicioTeste e dataFimTeste
      const updatePayload = {
        statusConta: 'ativo',
        dataInicioTeste: hoje.toISOString(),
        dataFimTeste: fimTeste.toISOString(),
        assinaturaAtiva: false,
        statusAssinatura: 'inativa'
      };

      await updateDoc(userRef, updatePayload);

      // Sincroniza contas duplicadas com o mesmo e-mail caso existam
      if (membroEdicao.email) {
        try {
          const emailBusca = membroEdicao.email.toLowerCase().trim();
          const qDuplicados = query(collection(db, 'usuarios'), where('email', '==', emailBusca));
          const snapDuplicados = await getDocs(qDuplicados);
          for (const docDup of snapDuplicados.docs) {
            if (docDup.id !== membroEdicao.uid) {
              await updateDoc(doc(db, 'usuarios', docDup.id), {
                statusConta: 'ativo',
                dataInicioTeste: hoje.toISOString(),
                dataFimTeste: fimTeste.toISOString(),
                assinaturaAtiva: false,
                statusAssinatura: 'inativa'
              }).catch(() => {});
            }
          }
        } catch (errSync) {
          console.warn("Aviso na sincronia de duplicatas:", errSync);
        }
      }

      setMembroEdicao(prev => ({
        ...prev,
        status: 'teste',
        statusConta: 'ativo',
        dataFimTeste: dataFimStr,
        assinaturaAtiva: false,
        statusAssinatura: 'inativa'
      }));

      // Dispara o e-mail oficial de reativação para o cliente
      if (membroEdicao.email) {
        enviarConfirmacaoReativacaoEmail({
          email: membroEdicao.email,
          nome: nomeAlvo,
          nomePlano: 'Cortesia Celebre (+7 Dias)'
        }).catch(errMail => console.warn("Aviso ao enviar e-mail de reativação via Admin:", errMail));
      }

      alert(`✅ Conta de "${nomeAlvo}" reativada com sucesso com +7 dias de teste!`);
      carregarDados();
    } catch (err) {
      console.error("Erro ao reativar conta suspensa:", err);
      alert("Falha ao reativar a conta. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  };

  // 👑 REATIVAR CONTA SUSPENSA COM PLANO PAGO (ASSINATURA MANUAL VIP)
  const handleReativarComPlanoPago = async () => {
    if (!membroEdicao || !membroEdicao.uid) return;

    const idPlano = membroEdicao.planoId || 'plano_basico';
    const infoPlano = planos[idPlano] || { nome: idPlano };
    const nomeAlvo = membroEdicao.nomeExibicao || membroEdicao.nomeCompleto || membroEdicao.email;

    if (!window.confirm(`Deseja reativar "${nomeAlvo}" com ${infoPlano.nome || 'Plano Pago'} como Assinatura Ativa (Passe VIP)?\n\nA suspensão por inatividade será removida e o acesso da empresa será totalmente liberado sem expiração de teste.`)) {
      return;
    }

    setSalvando(true);
    try {
      const agora = new Date();
      const prox = new Date(agora);
      prox.setMonth(prox.getMonth() + 1);
      const agoraIso = agora.toISOString();
      const proxIso = prox.toISOString();

      const userRef = doc(db, 'usuarios', membroEdicao.uid);
      const updatePayload = {
        statusConta: 'ativo',
        status: 'ativo',
        assinaturaAtiva: true,
        isCortesia: true,
        origemAssinatura: 'cortesia_admin',
        planoId: idPlano,
        plano: 'cortesia',
        statusAssinatura: 'ativa',
        statusPagamentoVulso: 'cortesia',
        metodoPagamento: 'Cortesia',
        valorAssinatura: 0,
        dataPagamento: null,
        dataProximaCobranca: proxIso
      };

      await updateDoc(userRef, updatePayload);

      // Sincroniza contas duplicadas com o mesmo e-mail caso existam
      if (membroEdicao.email) {
        try {
          const emailBusca = membroEdicao.email.toLowerCase().trim();
          const qDuplicados = query(collection(db, 'usuarios'), where('email', '==', emailBusca));
          const snapDuplicados = await getDocs(qDuplicados);
          for (const docDup of snapDuplicados.docs) {
            if (docDup.id !== membroEdicao.uid) {
              await updateDoc(doc(db, 'usuarios', docDup.id), updatePayload).catch(() => {});
            }
          }
        } catch (errSync) {
          console.warn("Aviso na sincronia de duplicatas:", errSync);
        }
      }

      // Registra o log oficial de liberação de cortesia VIP (sem inflar faturamento real)
      await addDoc(collection(db, "logs_atividades"), {
        empresaId: membroEdicao.tenantId || membroEdicao.uid,
        userId: membroEdicao.uid,
        funcionarioId: usuarioLogado?.uid || 'admin',
        nomeFuncionario: 'Super Admin',
        usuarioEmail: membroEdicao.email || "Desconhecido",
        acao: "LIBERAÇÃO VIP (CORTESIA ADMIN)",
        detalhes: `Cortesia VIP de ${infoPlano.nome || 'Plano'} (R$ 0,00 · 30 dias) concedida pelo Super Admin no Controle Geral.`,
        dataHora: agoraIso,
        criadoEm: serverTimestamp()
      }).catch(eLog => console.warn("Aviso ao registrar log de reativação:", eLog));

      setMembroEdicao(prev => ({
        ...prev,
        ...updatePayload,
        status: 'ativo'
      }));

      // Dispara o e-mail oficial de reativação para o cliente
      if (membroEdicao.email) {
        enviarConfirmacaoReativacaoEmail({
          email: membroEdicao.email,
          nome: nomeAlvo,
          nomePlano: infoPlano.nome || 'Assinatura Oficial'
        }).catch(errMail => console.warn("Aviso ao enviar e-mail de reativação via Admin:", errMail));
      }

      alert(`✅ Conta de "${nomeAlvo}" reativada com sucesso com ${infoPlano.nome || 'Plano Pago'} ativo!`);
      await carregarDados();
    } catch (err) {
      console.error("Erro ao reativar conta com plano pago:", err);
      alert("Falha ao reativar a conta. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  };

  // ✉️ ENVIAR E-MAIL OFICIAL DE AVISO DE SUSPENSÃO POR INATIVIDADE
  const handleEnviarAvisoSuspensao = async () => {
    if (!membroEdicao || !membroEdicao.email) return;

    const nomeAlvo = membroEdicao.nomeExibicao || membroEdicao.nomeCompleto || membroEdicao.email;
    if (!window.confirm(`Deseja enviar agora o e-mail oficial de notificação de suspensão por inatividade para:\n"${membroEdicao.email}"?\n\nO cliente será informado sobre o congelamento por segurança e sobre a carência de 30 dias para preservação de seus dados.`)) {
      return;
    }

    setEnviandoAvisoInatividade(true);
    try {
      await enviarAvisoInatividadeEmail({
        email: membroEdicao.email,
        nome: membroEdicao.nomeExibicao || membroEdicao.nomeCompleto || '',
        diasInativo: 180,
        diasCarencia: 30
      });

      const agoraIso = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'usuarios', membroEdicao.uid), {
          ultimoAvisoInatividade: agoraIso
        });
      } catch (errAudit) {
        console.warn("Não foi possível salvar timestamp de auditoria:", errAudit);
      }

      setMembroEdicao(prev => ({
        ...prev,
        ultimoAvisoInatividade: agoraIso
      }));

      alert(`✉️ E-mail oficial de aviso de suspensão enviado com sucesso para ${membroEdicao.email}!`);
    } catch (err) {
      console.error("Erro ao enviar e-mail de inatividade:", err);
      alert(`Falha ao disparar o e-mail: ${err.message || 'Erro desconhecido'}`);
    } finally {
      setEnviandoAvisoInatividade(false);
    }
  };

  // 🗑️ EXCLUIR DEFINITIVAMENTE CONTA SUSPENSA DE DENTRO DO MODAL
  const handleExcluirDefinitivoModal = async () => {
    if (!membroEdicao || !membroEdicao.uid) return;

    const nomeAlvo = membroEdicao.nomeExibicao || membroEdicao.nomeCompleto || membroEdicao.email;
    if (!window.confirm(`⚠️ EXCLUSÃO PERMANENTE E DEFINITIVA\n\nTem certeza absoluta que deseja EXCLUIR DEFINITIVAMENTE a conta de:\n"${nomeAlvo}" (${membroEdicao.email})?\n\nEsta ação irá:\n1. Revogar credenciais de autenticação;\n2. Excluir documentos, configurações e registro fiscal;\n3. Expurga definitiva sem possibilidade de recuperação.`)) {
      return;
    }

    setModalAberto(false);
    await executarExclusao(membroEdicao.uid);
  };

  // 🔗 UNIFICAÇÃO INTELIGENTE DE CONTAS COM O MESMO E-MAIL (GOOGLE + SENHA)
  const unificarContasDuplicadas = async (emailAlvo) => {
    if (!emailAlvo) return;
    const emailLimpo = emailAlvo.toLowerCase().trim();
    
    if (!window.confirm(`⚠️ DESEJA UNIFICAR AS CONTAS DUPLICADAS DE:\n"${emailLimpo}"?\n\nA conta original será mantida como a empresa principal e receberá todos os dados. A conta secundária será unificada a ela para que ambos os acessos compartilhem o mesmo acervo, clientes e contratos, eliminando a duplicidade.`)) {
      return;
    }

    setUnificando(true);
    try {
      // 🔍 Busca abrangente ignorando maiúsculas e espaços residuais no banco
      const allUsersSnap = await getDocs(collection(db, "usuarios"));
      const snapMatchingDocs = allUsersSnap.docs.filter(d => (d.data().email || '').toLowerCase().trim() === emailLimpo);
      
      if (snapMatchingDocs.length < 2) {
        alert(`Não foram encontradas contas duplicadas para o e-mail "${emailLimpo}".`);
        await carregarDados();
        return;
      }

      // Ordena: Conta original primeiro (prioriza a conta que possui dados ou CPF/CNPJ cadastrado)
      const docs = snapMatchingDocs.map(d => ({ id: d.id, ...d.data() }));

      // Checa contagem de itens existentes em cada conta para não perder nada
      const docsComContagem = await Promise.all(docs.map(async (docUser) => {
        const [cliSnap, estSnap, locSnap] = await Promise.all([
          getDocs(query(collection(db, "clientes"), where("userId", "==", docUser.id))).catch(() => ({ size: 0 })),
          getDocs(query(collection(db, "estoque"), where("userId", "==", docUser.id))).catch(() => ({ size: 0 })),
          getDocs(query(collection(db, "locacoes"), where("userId", "==", docUser.id))).catch(() => ({ size: 0 }))
        ]);
        return {
          ...docUser,
          totalItensExistentes: (cliSnap.size || 0) + (estSnap.size || 0) + (locSnap.size || 0)
        };
      }));

      docsComContagem.sort((a, b) => {
        if (a.totalItensExistentes !== b.totalItensExistentes) {
          return b.totalItensExistentes - a.totalItensExistentes;
        }
        if (a.documento && !b.documento) return -1;
        if (!a.documento && b.documento) return 1;
        const dataA = new Date(a.dataCadastro || a.criadoEm || 0).getTime();
        const dataB = new Date(b.dataCadastro || b.criadoEm || 0).getTime();
        return dataA - dataB;
      });

      const contaOriginal = docsComContagem[0];
      const contasSecundarias = docsComContagem.slice(1);
      const targetTenantId = contaOriginal.tenantId || contaOriginal.id;

      // Migrar coleções criadas na secundária para a original
      const colecoes = ["estoque", "locacoes", "clientes", "compras", "financeiro", "contratos"];
      for (const sec of contasSecundarias) {
        for (const colName of colecoes) {
          try {
            const [qItensU, qItensT] = await Promise.all([
              getDocs(query(collection(db, colName), where("userId", "==", sec.id))).catch(() => ({ docs: [] })),
              getDocs(query(collection(db, colName), where("tenantId", "==", sec.id))).catch(() => ({ docs: [] }))
            ]);
            const itensMigrar = new Map();
            [...qItensU.docs, ...qItensT.docs].forEach(d => itensMigrar.set(d.id, d));
            for (const [itemId] of itensMigrar) {
              await updateDoc(doc(db, colName, itemId), {
                userId: targetTenantId,
                tenantId: targetTenantId
              });
            }
          } catch (eCol) {
            console.warn(`Erro ao migrar dados de ${colName}:`, eCol);
          }
        }

        // Atualiza a conta secundária para ser alias vinculado da original e limpa espaços no e-mail
        await updateDoc(doc(db, "usuarios", sec.id), {
          tenantId: targetTenantId,
          role: contaOriginal.role || 'owner',
          isAlias: true,
          contaVinculadaDe: contaOriginal.id,
          email: emailLimpo,
          nomeCompleto: contaOriginal.nomeCompleto || sec.nomeCompleto,
          nomeExibicao: contaOriginal.nomeExibicao || sec.nomeExibicao
        });

        // Limpa configurações de empresa duplicada se existirem
        try {
          if (sec.id !== targetTenantId) {
            await deleteDoc(doc(db, "configuracoes_empresa", sec.id));
          }
        } catch (eCfg) {}
      }

      // Garante que o documento principal também esteja com o e-mail limpo sem espaços
      await updateDoc(doc(db, "usuarios", contaOriginal.id), {
        email: emailLimpo,
        tenantId: targetTenantId
      });

      alert(`✅ Sucesso! As contas de ${emailLimpo} foram unificadas.\n\nA conta principal é "${contaOriginal.nomeExibicao || contaOriginal.nomeCompleto}". Agora, tanto o login por Google quanto por e-mail e senha acessarão exatamente a mesma empresa e acervo.`);
      await carregarDados();
    } catch (err) {
      console.error("Erro ao unificar contas:", err);
      alert("Erro ao unificar contas: " + err.message);
    } finally {
      setUnificando(false);
    }
  };

  const abrirVisualizadorSuporte = async (cliente) => {
    setMembroSuporte(cliente);
    setTabSuporteActive('resumo');
    setModalSuporteAberto(true);
    setLoadingSuporte(true);
    
    try {
      const emailCliente = (cliente.email || '').toLowerCase().trim();
      const uidsAlvoSet = new Set([cliente.tenantId, cliente.uid].filter(Boolean));

      // Busca completa de todas as contas que compartilham o mesmo e-mail ou tenant
      try {
        const snapUsers = await getDocs(collection(db, "usuarios"));
        snapUsers.docs.forEach(dSnap => {
          const d = dSnap.data();
          const dEmail = (d.email || '').toLowerCase().trim();
          if (
            (emailCliente && dEmail === emailCliente) ||
            dSnap.id === cliente.uid ||
            d.tenantId === cliente.uid ||
            (cliente.tenantId && d.tenantId === cliente.tenantId) ||
            (cliente.tenantId && dSnap.id === cliente.tenantId) ||
            d.contaVinculadaDe === cliente.uid ||
            (cliente.tenantId && d.contaVinculadaDe === cliente.tenantId)
          ) {
            uidsAlvoSet.add(dSnap.id);
            if (d.tenantId) uidsAlvoSet.add(d.tenantId);
            if (d.contaVinculadaDe) uidsAlvoSet.add(d.contaVinculadaDe);
          }
        });
      } catch (eEmail) {
        console.warn("Aviso ao buscar contas por e-mail para suporte:", eEmail);
      }

      const uidsAlvo = Array.from(uidsAlvoSet);
      const mapEstoque = new Map();
      const mapLocacoes = new Map();
      const mapClientes = new Map();

      for (const uId of uidsAlvo) {
        // Busca por userId e por tenantId
        const [sEstU, sEstT, sLocU, sLocT, sCliU, sCliT] = await Promise.all([
          getDocs(query(collection(db, "estoque"), where("userId", "==", uId))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, "estoque"), where("tenantId", "==", uId))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, "locacoes"), where("userId", "==", uId))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, "locacoes"), where("tenantId", "==", uId))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, "clientes"), where("userId", "==", uId))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, "clientes"), where("tenantId", "==", uId))).catch(() => ({ docs: [] })),
        ]);

        [...sEstU.docs, ...sEstT.docs].forEach(d => mapEstoque.set(d.id, { id: d.id, ...d.data() }));
        [...sLocU.docs, ...sLocT.docs].forEach(d => mapLocacoes.set(d.id, { id: d.id, ...d.data() }));
        [...sCliU.docs, ...sCliT.docs].forEach(d => mapClientes.set(d.id, { id: d.id, ...d.data() }));
      }

      const estoque = Array.from(mapEstoque.values());
      const locacoes = Array.from(mapLocacoes.values());
      const clientes = Array.from(mapClientes.values());

      setDadosSuporte({ estoque, locacoes, clientes });
    } catch (err) {
      console.error("Erro ao carregar dados de suporte do perfil:", err);
    } finally {
      setLoadingSuporte(false);
    }
  };

  // -------------------------------------------------------------
  // 🎨 CONTROLE DO ACERVO GLOBAL DO MOODBOARD & CATEGORIAS DINÂMICAS
  // -------------------------------------------------------------
  const carregarCategoriasMoodboard = async () => {
    try {
      const snap = await getDoc(doc(db, "configuracoes_globais", "moodboard_categorias"));
      if (snap.exists() && Array.isArray(snap.data()?.categorias) && snap.data().categorias.length > 0) {
        setCategoriasMoodboard(snap.data().categorias);
      } else {
        // Se ainda não existir no Firestore, salva os padrões iniciais
        await setDoc(doc(db, "configuracoes_globais", "moodboard_categorias"), {
          categorias: CATEGORIAS_MOODBOARD_PADRAO,
          criadoEm: new Date().toISOString()
        }, { merge: true });
        setCategoriasMoodboard(CATEGORIAS_MOODBOARD_PADRAO);
      }
    } catch (err) {
      console.error("Erro ao carregar categorias dinâmicas do moodboard:", err);
    }
  };

  const carregarOrnamentosMoodboard = async () => {
    try {
      const snap = await getDoc(doc(db, "configuracoes_globais", "moodboard_ornamentos"));
      if (snap.exists() && snap.data()?.ornamentos) {
        setOrnamentosCustom(snap.data().ornamentos);
      }
    } catch (err) {
      console.error("Erro ao carregar ornamentos do moodboard:", err);
    }
  };

  const carregarItensMoodboard = async () => {
    setLoadingMoodboard(true);
    try {
      await carregarCategoriasMoodboard();
      await carregarOrnamentosMoodboard();
      const snap = await getDocs(collection(db, "moodboard_elementos"));
      const lista = snap.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      }));
      setItensMoodboard(lista);
    } catch (err) {
      console.error("Erro ao carregar elementos do moodboard:", err);
    } finally {
      setLoadingMoodboard(false);
    }
  };

  const handleSalvarNovoOrnamento = async (e) => {
    e.preventDefault();
    if (!novoOrnamentoForm.nome.trim()) return alert("Por favor, digite o nome do ícone/aplique!");
    if (!novoOrnamentoForm.d.trim() && !novoOrnamentoForm.svgContent.trim()) {
      return alert("Por favor, cole o código SVG ou o caminho 'd' do vetor!");
    }

    const slug = novoOrnamentoForm.nome.trim()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '_')
      .toLowerCase();
    const id = slug || `orn_${Date.now()}`;

    let parsedViewBox = (novoOrnamentoForm.viewBox || '0 0 100 100').trim();
    let pathD = novoOrnamentoForm.d.trim();
    let svgRaw = novoOrnamentoForm.svgContent.trim();

    // Se colou código SVG completo (parsing seguro via DOMParser sem regex polinomial)
    if (svgRaw && svgRaw.includes('<svg')) {
      try {
        const parsedSvg = new DOMParser().parseFromString(svgRaw, 'image/svg+xml');
        const svgEl = parsedSvg.querySelector('svg');
        if (svgEl) {
          const vbAttr = svgEl.getAttribute('viewBox');
          if (vbAttr) parsedViewBox = vbAttr.trim();
          const paths = svgEl.querySelectorAll('path');
          if (paths.length === 1 && paths[0].getAttribute('d')) {
            pathD = paths[0].getAttribute('d').trim();
            svgRaw = '';
          } else {
            svgRaw = sanitizarSvg(svgEl.innerHTML);
          }
        }
      } catch (_) {
        svgRaw = sanitizarSvg(svgRaw);
      }
    } else if (svgRaw) {
      svgRaw = sanitizarSvg(svgRaw);
    }

    const novoOrnamento = {
      id,
      nome: novoOrnamentoForm.nome.trim(),
      emoji: (novoOrnamentoForm.emoji || '✨').trim(),
      viewBox: parsedViewBox,
      d: pathD || undefined,
      svgContent: svgRaw || undefined,
      criadoEm: new Date().toISOString()
    };

    const atualizados = { ...ornamentosCustom, [id]: novoOrnamento };
    setSalvandoOrnamento(true);
    try {
      await setDoc(doc(db, "configuracoes_globais", "moodboard_ornamentos"), {
        ornamentos: atualizados,
        atualizadoEm: new Date().toISOString()
      }, { merge: true });
      setOrnamentosCustom(atualizados);
      setNovoOrnamentoForm({ nome: '', emoji: '✨', viewBox: '0 0 100 100', d: '', svgContent: '' });
      setModalNovoOrnamentoAberto(false);
      alert(`🎉 Ícone / Aplique "${novoOrnamento.nome}" adicionado com sucesso! Já está disponível para todas as decoradoras.`);
    } catch (err) {
      console.error("Erro ao salvar ornamento:", err);
      alert("Erro ao salvar ornamento.");
    } finally {
      setSalvandoOrnamento(false);
    }
  };

  const handleExcluirOrnamento = async (ornId, nome) => {
    if (!window.confirm(`Tem certeza que deseja excluir o ícone/aplique "${nome}" do sistema?`)) return;
    const copia = { ...ornamentosCustom };
    delete copia[ornId];
    try {
      await setDoc(doc(db, "configuracoes_globais", "moodboard_ornamentos"), {
        ornamentos: copia,
        atualizadoEm: new Date().toISOString()
      }, { merge: true });
      setOrnamentosCustom(copia);
      alert("Ícone excluído com sucesso!");
    } catch (err) {
      console.error("Erro ao excluir ornamento:", err);
      alert("Erro ao excluir ornamento.");
    }
  };

  const handleAdicionarCategoria = async (e) => {
    e.preventDefault();
    if (!novaCatForm.nome.trim()) return alert("Por favor, digite o nome da categoria!");

    let slug = novaCatForm.nome.trim()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '_');
    while (slug.startsWith('_')) slug = slug.slice(1);
    while (slug.endsWith('_')) slug = slug.slice(0, -1);
    const id = slug || `cat_${Date.now()}`;

    if (categoriasMoodboard.some(c => c.id.toLowerCase() === id.toLowerCase() || c.nome.toLowerCase() === novaCatForm.nome.trim().toLowerCase())) {
      return alert("Já existe uma categoria cadastrada com este nome ou identificador!");
    }

    const nova = {
      id,
      nome: novaCatForm.nome.trim(),
      icone: (novaCatForm.icone || '🏷️').trim()
    };

    const atualizadas = [...categoriasMoodboard, nova];
    setSalvandoCategorias(true);
    try {
      await setDoc(doc(db, "configuracoes_globais", "moodboard_categorias"), {
        categorias: atualizadas,
        atualizadoEm: new Date().toISOString()
      }, { merge: true });
      setCategoriasMoodboard(atualizadas);
      setNovaCatForm({ nome: '', icone: '🌸' });
      alert(`🎉 Categoria "${nova.nome}" criada com sucesso para todas as usuárias do Celebre!`);
    } catch (err) {
      console.error("Erro ao salvar categoria:", err);
      alert("Erro ao salvar categoria.");
    } finally {
      setSalvandoCategorias(false);
    }
  };

  const handleExcluirCategoria = async (catId) => {
    const cat = categoriasMoodboard.find(c => c.id === catId);
    if (!cat) return;
    if (!window.confirm(`Tem certeza que deseja remover a categoria "${cat.nome}"? Os itens já cadastrados continuarão existindo, mas a categoria não aparecerá mais nos menus.`)) return;

    const atualizadas = categoriasMoodboard.filter(c => c.id !== catId);
    setSalvandoCategorias(true);
    try {
      await setDoc(doc(db, "configuracoes_globais", "moodboard_categorias"), {
        categorias: atualizadas,
        atualizadoEm: new Date().toISOString()
      }, { merge: true });
      setCategoriasMoodboard(atualizadas);
      alert(`✓ Categoria "${cat.nome}" removida com sucesso!`);
    } catch (err) {
      console.error("Erro ao excluir categoria:", err);
      alert("Erro ao remover categoria.");
    } finally {
      setSalvandoCategorias(false);
    }
  };

  const handleSalvarEdicaoCategoria = async (catId) => {
    if (!catEditandoForm.nome.trim()) return alert("Digite o nome da categoria!");
    const atualizadas = categoriasMoodboard.map(c => c.id === catId ? { ...c, nome: catEditandoForm.nome.trim(), icone: (catEditandoForm.icone || '🏷️').trim() } : c);
    setSalvandoCategorias(true);
    try {
      await setDoc(doc(db, "configuracoes_globais", "moodboard_categorias"), {
        categorias: atualizadas,
        atualizadoEm: new Date().toISOString()
      }, { merge: true });
      setCategoriasMoodboard(atualizadas);
      setCatEditandoId(null);
      alert("✓ Categoria atualizada com sucesso!");
    } catch (err) {
      console.error("Erro ao atualizar categoria:", err);
      alert("Erro ao atualizar categoria.");
    } finally {
      setSalvandoCategorias(false);
    }
  };

  const handleRestaurarCategoriasPadrao = async () => {
    if (!window.confirm("Deseja restaurar a lista padrão oficial de categorias do Celebre?")) return;
    setSalvandoCategorias(true);
    try {
      await setDoc(doc(db, "configuracoes_globais", "moodboard_categorias"), {
        categorias: CATEGORIAS_MOODBOARD_PADRAO,
        atualizadoEm: new Date().toISOString()
      }, { merge: true });
      setCategoriasMoodboard(CATEGORIAS_MOODBOARD_PADRAO);
      alert("✓ Categorias padrão restauradas com sucesso!");
    } catch (err) {
      console.error("Erro ao restaurar categorias:", err);
      alert("Erro ao restaurar categorias.");
    } finally {
      setSalvandoCategorias(false);
    }
  };

  const handleSalvarNovoItemOficial = async (e) => {
    e.preventDefault();
    if (!novoItemForm.nome || !novoItemForm.imagemUrl) {
      alert("Por favor, preencha o nome e selecione a imagem.");
      return;
    }

    setSalvandoItemMoodboard(true);
    try {
      await addDoc(collection(db, "moodboard_elementos"), {
        nome: novoItemForm.nome.trim(),
        categoria: novoItemForm.categoria,
        tag: (novoItemForm.tag || 'Oficial').trim(),
        cores: novoItemForm.cores || [],
        imagemUrl: novoItemForm.imagemUrl,
        isGlobal: true,
        sugeridoParaGlobal: false,
        criadoPorNome: "Celebre Super Admin",
        criadoEm: new Date().toISOString()
      });

      alert("🎉 Elemento Oficial adicionado com sucesso! Já está disponível para todas as clientes do Celebre.");
      setModalNovoItemAberto(false);
      setNovoItemForm({ nome: '', categoria: 'Parede', imagemUrl: '', tag: 'Ripado', cores: [] });
      carregarItensMoodboard();
    } catch (err) {
      console.error("Erro ao salvar elemento oficial:", err);
      alert("Erro ao salvar elemento.");
    } finally {
      setSalvandoItemMoodboard(false);
    }
  };

  const handleAbrirEdicaoItem = (item) => {
    setItemEmEdicao({
      id: item.id,
      nome: item.nome || '',
      categoria: item.categoria || 'Baloes',
      tag: item.tag || '',
      cores: item.cores || [],
      imagemUrl: item.imagemUrl || '',
      isGlobal: item.isGlobal || false,
      sugeridoParaGlobal: item.sugeridoParaGlobal || false,
      criadoPorNome: item.criadoPorNome || 'Decoradora',
      criadoEm: item.criadoEm || ''
    });
    setDimensoesPreviewEdicao(null);
    setErroDeteccaoCorEdicao('');
    setImagemAntesRecorteEdicao('');
    setModalEdicaoItemAberto(true);
  };

  // 🪄 REMOVEDOR DE FUNDO COM IA DIRETO NO ESTÚDIO (WASM LOCAL GRATUITO)
  const handleRemoverFundoStudio = async () => {
    if (!itemEmEdicao?.imagemUrl || removendoFundoEdicao) return;
    setRemovendoFundoEdicao(true);
    try {
      const lib = await carregarBgRemovalAdmin();
      const resp = await fetch(itemEmEdicao.imagemUrl);
      if (!resp.ok) throw new Error('Falha ao carregar imagem para recorte.');
      const blobOrigem = await resp.blob();
      const blobRecortado = await lib.removeBackground(blobOrigem);
      const rawDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = ev => resolve(ev.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(blobRecortado);
      });
      const imagemOtimizada = await otimizarImagemParaFirestore(rawDataUrl, 1100);
      setImagemAntesRecorteEdicao(prev => prev || itemEmEdicao.imagemUrl);
      setFundoPreviewEdicao('checker');
      setDimensoesPreviewEdicao(null);

      // Re-detecta cores automaticamente se ainda não houver nenhuma marcada
      let novasCores = itemEmEdicao.cores || [];
      const isDecor = !['Parede', 'Piso', 'Ambiente'].includes(itemEmEdicao.categoria);
      if (isDecor && novasCores.length === 0) {
        const resCor = await detectarCoresImagemUrl(imagemOtimizada);
        if (resCor.cores?.length) novasCores = resCor.cores;
      }

      setItemEmEdicao(prev => prev ? { ...prev, imagemUrl: imagemOtimizada, cores: novasCores } : prev);
      mostrarToastMoodboard('🪄 Fundo removido com IA! Clique em Salvar para confirmar.');
    } catch (err) {
      console.error('Erro ao remover fundo com IA no Estúdio:', err);
      alert('Não foi possível remover o fundo desta imagem automaticamente (verifique conexão ou suba o arquivo via "Trocar Foto").');
    } finally {
      setRemovendoFundoEdicao(false);
    }
  };

  const handleDesfazerRecorteStudio = () => {
    if (!imagemAntesRecorteEdicao) return;
    setItemEmEdicao(prev => prev ? { ...prev, imagemUrl: imagemAntesRecorteEdicao } : prev);
    setImagemAntesRecorteEdicao('');
    setDimensoesPreviewEdicao(null);
    mostrarToastMoodboard('↺ Imagem original restaurada.');
  };

  // ✅ AÇÕES EM LOTE NA GALERIA (CHECKBOXES)
  const toggleSelecionarItemMoodboard = (itemId, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    setSelecionadosMoodboard(prev =>
      prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId]
    );
  };

  const handleSelecionarTodosFiltrados = () => {
    const idsVisiveis = itensMoodboardFiltrados.map(i => i.id);
    const todosMarcados = idsVisiveis.length > 0 && idsVisiveis.every(id => selecionadosMoodboard.includes(id));
    setSelecionadosMoodboard(todosMarcados ? [] : idsVisiveis);
  };

  const handleAcaoLoteOficial = async (tornarGlobal) => {
    if (selecionadosMoodboard.length === 0 || executandoAcaoLote) return;
    setExecutandoAcaoLote(true);
    const ids = [...selecionadosMoodboard];
    try {
      await Promise.all(
        ids.map(id =>
          updateDoc(doc(db, "moodboard_elementos", id), {
            isGlobal: tornarGlobal,
            sugeridoParaGlobal: false
          })
        )
      );
      setItensMoodboard(prev =>
        prev.map(i => ids.includes(i.id) ? { ...i, isGlobal: tornarGlobal, sugeridoParaGlobal: false } : i)
      );
      setSelecionadosMoodboard([]);
      mostrarToastMoodboard(
        tornarGlobal
          ? `👑 ${ids.length} item(ns) oficializado(s) para todas as clientes!`
          : `🔒 ${ids.length} item(ns) movido(s) para Privado.`
      );
    } catch (err) {
      console.error('Erro em ação em lote (status):', err);
      alert('Erro ao atualizar itens selecionados.');
    } finally {
      setExecutandoAcaoLote(false);
    }
  };

  const handleAcaoLoteCategoria = async (novaCat) => {
    if (!novaCat || selecionadosMoodboard.length === 0 || executandoAcaoLote) return;
    setExecutandoAcaoLote(true);
    const ids = [...selecionadosMoodboard];
    try {
      await Promise.all(
        ids.map(id => updateDoc(doc(db, "moodboard_elementos", id), { categoria: novaCat }))
      );
      setItensMoodboard(prev =>
        prev.map(i => ids.includes(i.id) ? { ...i, categoria: novaCat } : i)
      );
      setSelecionadosMoodboard([]);
      setCategoriaLoteAlvo('');
      mostrarToastMoodboard(`🏷️ ${ids.length} item(ns) movido(s) para "${novaCat}"!`);
    } catch (err) {
      console.error('Erro em ação em lote (categoria):', err);
      alert('Erro ao alterar categoria em lote.');
    } finally {
      setExecutandoAcaoLote(false);
    }
  };

  const handleAcaoLoteExcluir = async () => {
    if (selecionadosMoodboard.length === 0 || executandoAcaoLote) return;
    const qtd = selecionadosMoodboard.length;
    if (!window.confirm(`Deseja excluir definitivamente ${qtd} ${qtd === 1 ? 'elemento selecionado' : 'elementos selecionados'} da biblioteca?`)) return;
    setExecutandoAcaoLote(true);
    const ids = [...selecionadosMoodboard];
    try {
      await Promise.all(ids.map(id => deleteDoc(doc(db, "moodboard_elementos", id))));
      setItensMoodboard(prev => prev.filter(i => !ids.includes(i.id)));
      setSelecionadosMoodboard([]);
      mostrarToastMoodboard(`🗑️ ${qtd} elemento(s) excluído(s) com sucesso.`);
    } catch (err) {
      console.error('Erro em exclusão em lote:', err);
      alert('Erro ao excluir itens selecionados.');
    } finally {
      setExecutandoAcaoLote(false);
    }
  };

  // 📦 UPLOAD EM LOTE (MULTI-PNG) — ARRASTAR 10–25 RECORTES DE UMA VEZ
  const handleAdicionarArquivosLote = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    const arquivosValidos = Array.from(fileList)
      .filter(f => f.type && f.type.startsWith('image/'))
      .slice(0, 25);
    if (arquivosValidos.length === 0) return;

    const isDecorPadrao = !['Parede', 'Piso', 'Ambiente'].includes(categoriaPadraoLote);

    const novosItens = await Promise.all(
      arquivosValidos.map(async (file, idx) => {
        const rawUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = ev => resolve(ev.target.result);
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        });
        if (!rawUrl) return null;
        const imagemOtimizada = await otimizarImagemParaFirestore(rawUrl, 1100);
        const autoCores = isDecorPadrao ? (await detectarCoresImagemUrl(imagemOtimizada)).cores : [];
        return {
          tempId: `lote_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          nome: limparNomeArquivoParaTitulo(file.name),
          categoria: categoriaPadraoLote,
          tag: tagPadraoLote,
          cores: autoCores,
          imagemUrl: imagemOtimizada,
          processandoIa: false
        };
      })
    );

    const validos = novosItens.filter(Boolean);
    setArquivosLoteMoodboard(prev => [...prev, ...validos]);
    if (validos.length > 0) {
      mostrarToastMoodboard(`📦 ${validos.length} imagem(ns) pronta(s) com cores detectadas!`);
    }
  };

  const handleRemoverFundoItemLote = async (tempId) => {
    const alvo = arquivosLoteMoodboard.find(x => x.tempId === tempId);
    if (!alvo || alvo.processandoIa) return;
    setArquivosLoteMoodboard(prev => prev.map(x => x.tempId === tempId ? { ...x, processandoIa: true } : x));
    try {
      const lib = await carregarBgRemovalAdmin();
      const blob = await fetch(alvo.imagemUrl).then(r => r.blob());
      const resultBlob = await lib.removeBackground(blob);
      const rawUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = ev => resolve(ev.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(resultBlob);
      });
      const otimizada = await otimizarImagemParaFirestore(rawUrl, 1100);
      const isDecor = !['Parede', 'Piso', 'Ambiente'].includes(alvo.categoria);
      const coresDetect = isDecor ? (await detectarCoresImagemUrl(otimizada)).cores : alvo.cores;
      setArquivosLoteMoodboard(prev =>
        prev.map(x => x.tempId === tempId ? { ...x, imagemUrl: otimizada, cores: coresDetect.length ? coresDetect : x.cores, processandoIa: false } : x)
      );
    } catch (err) {
      console.error('Erro IA no lote:', err);
      setArquivosLoteMoodboard(prev => prev.map(x => x.tempId === tempId ? { ...x, processandoIa: false } : x));
      alert(`Não foi possível remover o fundo de "${alvo.nome}".`);
    }
  };

  const handlePublicarLoteMoodboard = async () => {
    if (arquivosLoteMoodboard.length === 0 || processandoLoteUpload) return;
    setProcessandoLoteUpload(true);
    setProgressoLoteUpload({ atual: 0, total: arquivosLoteMoodboard.length });
    let salvos = 0;
    try {
      for (let idx = 0; idx < arquivosLoteMoodboard.length; idx++) {
        const item = arquivosLoteMoodboard[idx];
        await addDoc(collection(db, "moodboard_elementos"), {
          nome: (item.nome || 'Elemento Moodboard').trim(),
          categoria: item.categoria || categoriaPadraoLote,
          tag: (item.tag || tagPadraoLote || 'Oficial').trim(),
          cores: item.cores || [],
          imagemUrl: item.imagemUrl,
          isGlobal: publicarLoteGlobal,
          sugeridoParaGlobal: false,
          criadoPorNome: "Celebre Super Admin",
          criadoEm: new Date().toISOString()
        });
        salvos++;
        setProgressoLoteUpload({ atual: salvos, total: arquivosLoteMoodboard.length });
      }
      setArquivosLoteMoodboard([]);
      setModalLoteMoodboardAberto(false);
      await carregarItensMoodboard();
      mostrarToastMoodboard(`🎉 ${salvos} elemento(s) publicado(s) no Moodboard!`);
    } catch (err) {
      console.error('Erro ao publicar lote:', err);
      alert(`Publicados ${salvos} de ${arquivosLoteMoodboard.length}. Ocorreu um erro em um dos arquivos (tente imagens mais leves).`);
      await carregarItensMoodboard();
    } finally {
      setProcessandoLoteUpload(false);
      setProgressoLoteUpload({ atual: 0, total: 0 });
    }
  };

  const handleDetectarCoresEdicao = async () => {
    if (!itemEmEdicao?.imagemUrl) return;
    setDetectandoCoresEdicao(true);
    setErroDeteccaoCorEdicao('');
    const res = await detectarCoresImagemUrl(itemEmEdicao.imagemUrl);
    setDetectandoCoresEdicao(false);
    if (res.cores && res.cores.length > 0) {
      setItemEmEdicao(prev => prev ? { ...prev, cores: res.cores } : prev);
      mostrarToastMoodboard(`✨ ${res.cores.length} cor(es) detectada(s) da imagem!`);
    } else if (res.erro === 'cors') {
      setErroDeteccaoCorEdicao('Imagem hospedada sem permissão de leitura automática — selecione pelas bolinhas acima.');
    } else {
      setErroDeteccaoCorEdicao('Não foi possível identificar cores predominantes nesta imagem.');
    }
  };

  const handleTrocarImagemEdicao = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setItemEmEdicao(prev => prev ? { ...prev, imagemUrl: ev.target.result } : prev);
      setDimensoesPreviewEdicao(null);
      setErroDeteccaoCorEdicao('');
      mostrarToastMoodboard('🖼️ Nova imagem carregada! Clique em Salvar para confirmar.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSalvarEdicaoItem = async (e, irParaProximo = false) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!itemEmEdicao || !itemEmEdicao.nome.trim()) {
      alert("Por favor, informe o nome do elemento.");
      return;
    }

    const idxAtual = itensMoodboardFiltrados.findIndex(i => i.id === itemEmEdicao.id);
    const proximoItem = (irParaProximo && idxAtual >= 0 && idxAtual < itensMoodboardFiltrados.length - 1)
      ? itensMoodboardFiltrados[idxAtual + 1]
      : null;

    setSalvandoEdicaoItem(true);
    try {
      const payloadAtualizado = {
        nome: itemEmEdicao.nome.trim(),
        categoria: itemEmEdicao.categoria,
        tag: (itemEmEdicao.tag || '').trim(),
        cores: itemEmEdicao.cores || [],
        isGlobal: Boolean(itemEmEdicao.isGlobal),
        sugeridoParaGlobal: itemEmEdicao.isGlobal ? false : Boolean(itemEmEdicao.sugeridoParaGlobal),
        imagemUrl: itemEmEdicao.imagemUrl
      };
      await updateDoc(doc(db, "moodboard_elementos", itemEmEdicao.id), payloadAtualizado);
      setItensMoodboard(prev => prev.map(i => i.id === itemEmEdicao.id ? { ...i, ...payloadAtualizado } : i));

      if (proximoItem) {
        mostrarToastMoodboard(`✓ "${payloadAtualizado.nome}" salvo! Avançando para o próximo...`);
        handleAbrirEdicaoItem(proximoItem);
      } else {
        setModalEdicaoItemAberto(false);
        mostrarToastMoodboard(`✓ "${payloadAtualizado.nome}" atualizado com sucesso!`);
      }
    } catch (err) {
      console.error("Erro ao editar elemento:", err);
      alert("Erro ao salvar alterações.");
    } finally {
      setSalvandoEdicaoItem(false);
    }
  };

  const handleExcluirItemNaEdicao = async () => {
    if (!itemEmEdicao) return;
    if (!window.confirm(`Deseja realmente remover "${itemEmEdicao.nome}" da biblioteca?`)) return;
    const idxAtual = itensMoodboardFiltrados.findIndex(i => i.id === itemEmEdicao.id);
    const proximo = itensMoodboardFiltrados[idxAtual + 1] || itensMoodboardFiltrados[idxAtual - 1] || null;
    try {
      await deleteDoc(doc(db, "moodboard_elementos", itemEmEdicao.id));
      setItensMoodboard(prev => prev.filter(i => i.id !== itemEmEdicao.id));
      mostrarToastMoodboard(`🗑️ "${itemEmEdicao.nome}" removido da biblioteca.`);
      if (proximo && proximo.id !== itemEmEdicao.id) {
        handleAbrirEdicaoItem(proximo);
      } else {
        setModalEdicaoItemAberto(false);
      }
    } catch (err) {
      console.error("Erro ao excluir item:", err);
      alert("Erro ao excluir item.");
    }
  };

  const handleAprovarSugestao = async (item) => {
    try {
      await updateDoc(doc(db, "moodboard_elementos", item.id), {
        isGlobal: true,
        sugeridoParaGlobal: false
      });
      setItensMoodboard(prev => prev.map(i => i.id === item.id ? { ...i, isGlobal: true, sugeridoParaGlobal: false } : i));
      alert(`🎉 Aprovado! "${item.nome}" agora é um elemento Oficial Global para todas as clientes do Celebre.`);
    } catch (err) {
      console.error("Erro ao aprovar sugestão:", err);
      alert("Erro ao aprovar sugestão.");
    }
  };

  const handleRecusarSugestao = async (item) => {
    if (!window.confirm(`Deseja manter o elemento "${item.nome}" apenas no portfólio privado da decoradora?`)) return;
    try {
      await updateDoc(doc(db, "moodboard_elementos", item.id), {
        sugeridoParaGlobal: false
      });
      setItensMoodboard(prev => prev.map(i => i.id === item.id ? { ...i, sugeridoParaGlobal: false } : i));
    } catch (err) {
      console.error("Erro ao recusar sugestão:", err);
      alert("Erro ao atualizar item.");
    }
  };

  const handleAlternarGlobal = async (item) => {
    try {
      const novoStatus = !item.isGlobal;
      await updateDoc(doc(db, "moodboard_elementos", item.id), {
        isGlobal: novoStatus,
        sugeridoParaGlobal: false
      });
      setItensMoodboard(prev => prev.map(i => i.id === item.id ? { ...i, isGlobal: novoStatus, sugeridoParaGlobal: false } : i));
    } catch (err) {
      console.error("Erro ao alternar status:", err);
      alert("Erro ao atualizar status do item.");
    }
  };

  const handleExcluirItemMoodboard = async (itemId) => {
    if (!window.confirm("Deseja realmente remover este elemento da biblioteca?")) return;
    try {
      await deleteDoc(doc(db, "moodboard_elementos", itemId));
      setItensMoodboard(prev => prev.filter(i => i.id !== itemId));
    } catch (err) {
      console.error("Erro ao excluir item:", err);
      alert("Erro ao excluir item.");
    }
  };

  // 🔍 Filtragem avançada dos elementos do Moodboard
  const itensMoodboardFiltrados = useMemo(() => {
    return itensMoodboard.filter(item => {
      // 1. Busca
      if (buscaMoodboard) {
        const termo = buscaMoodboard.trim().toLowerCase();
        const nome = (item.nome || '').toLowerCase();
        const tag = (item.tag || '').toLowerCase();
        const autor = (item.criadoPorNome || '').toLowerCase();
        const cat = (item.categoria || '').toLowerCase();
        if (!nome.includes(termo) && !tag.includes(termo) && !autor.includes(termo) && !cat.includes(termo)) {
          return false;
        }
      }

      // 2. Status / Origem / Curadoria
      if (filtroStatusMoodboard === 'globais' && !item.isGlobal) return false;
      if (filtroStatusMoodboard === 'sugestoes' && !item.sugeridoParaGlobal) return false;
      if (filtroStatusMoodboard === 'privados' && (item.isGlobal || item.sugeridoParaGlobal)) return false;
      if (filtroStatusMoodboard === 'curadoria' && verificarMotivosCuradoria(item).length === 0) return false;

      // 3. Categoria
      if (filtroCatMoodboard !== 'todas') {
        if (item.categoria !== filtroCatMoodboard) return false;
      }

      // 4. Subtipo / Tag rápida
      if (filtroSubtipoMoodboard !== 'todos') {
        const t = (item.tag || '').toLowerCase();
        const n = (item.nome || '').toLowerCase();
        const sub = filtroSubtipoMoodboard.toLowerCase();
        if (!t.includes(sub) && !n.includes(sub)) return false;
      }

      // 5. Cor
      if (filtroCorMoodboard !== 'todas') {
        const corTag = (item.tag || '').toLowerCase();
        const corNome = (item.nome || '').toLowerCase();
        const temCorArray = item.cores && Array.isArray(item.cores) && item.cores.includes(filtroCorMoodboard);
        
        const corObj = PALETA_CORES_MOODBOARD.find(c => c.id === filtroCorMoodboard);
        const palavrasChave = corObj 
          ? corObj.label.toLowerCase().split(/[\s/,-]+/).filter(w => w.length > 2)
          : [filtroCorMoodboard];
        
        const temCorTexto = palavrasChave.some(p => corTag.includes(p) || corNome.includes(p));
        if (!temCorArray && !temCorTexto) return false;
      }

      return true;
    }).sort((a, b) => {
      if (ordenacaoMoodboard === 'nome') {
        return (a.nome || '').localeCompare(b.nome || '');
      }
      if (ordenacaoMoodboard === 'antigos') {
        return new Date(a.criadoEm || 0) - new Date(b.criadoEm || 0);
      }
      return new Date(b.criadoEm || 0) - new Date(a.criadoEm || 0);
    });
  }, [itensMoodboard, buscaMoodboard, filtroStatusMoodboard, filtroCatMoodboard, filtroSubtipoMoodboard, filtroCorMoodboard, ordenacaoMoodboard]);

  const handleLimparTodosFiltrosMoodboard = () => {
    setBuscaMoodboard('');
    setFiltroStatusMoodboard('todos');
    setFiltroCatMoodboard('todas');
    setFiltroSubtipoMoodboard('todos');
    setFiltroCorMoodboard('todas');
  };

  const handleSelecionarStatusMoodboard = (statusId) => {
    setFiltroStatusMoodboard(statusId);
    if (statusId === 'globais') {
      const temOficialNaCat = itensMoodboard.some(i => i.isGlobal && (filtroCatMoodboard === 'todas' || i.categoria === filtroCatMoodboard));
      if (!temOficialNaCat) {
        setFiltroCatMoodboard('todas');
        setFiltroSubtipoMoodboard('todos');
      }
    } else if (statusId === 'sugestoes') {
      const temSugestaoNaCat = itensMoodboard.some(i => i.sugeridoParaGlobal && (filtroCatMoodboard === 'todas' || i.categoria === filtroCatMoodboard));
      if (!temSugestaoNaCat) {
        setFiltroCatMoodboard('todas');
        setFiltroSubtipoMoodboard('todos');
      }
    }
  };

  // 🔍 Contadores 100% Coerentes: Empresas Reais (exclui Super Admin e funcionários vinculados para a matemática sempre fechar!)
  const empresasReais = clientes.filter(c => c.status !== 'admin' && !c.isFuncionarioVinculado);
  const totalEquipeVinculada = clientes.filter(c => c.status !== 'admin' && c.isFuncionarioVinculado).length;

  const totalNovos = empresasReais.filter(c => c.isNovo).length;
  const totalVencendo = empresasReais.filter(c => c.status === 'teste' && c.diasRestantes <= 2).length;

  const totalEmRisco = empresasReais.filter(c => {
    if (c.status === 'suspenso' || c.status === 'excluido') return false;
    const dias = typeof c.diasSemAtividade === 'number' ? c.diasSemAtividade : (c.diasTeste || 0);
    return dias >= 7 || c.status === 'bloqueado' || (c.status === 'teste' && c.diasRestantes <= 2);
  }).length;

  const clientesFiltrados = clientes.filter(c => {
    const matchBusca = busca === '' || 
      c.nomeCompleto.toLowerCase().includes(busca.toLowerCase()) ||
      c.nomeExibicao.toLowerCase().includes(busca.toLowerCase()) ||
      c.email.toLowerCase().includes(busca.toLowerCase()) ||
      c.documento.includes(busca);

    const matchStatus = filtroStatus === 'todos' 
      ? true 
      : filtroStatus === 'novos'
        ? c.isNovo
        : filtroStatus === 'vencendo' 
          ? (c.status === 'teste' && c.diasRestantes <= 2)
          : filtroStatus === 'risco'
            ? (c.status !== 'admin' && c.status !== 'suspenso' && c.status !== 'excluido' && (
                (typeof c.diasSemAtividade === 'number' ? c.diasSemAtividade : (c.diasTeste || 0)) >= 7 ||
                c.status === 'bloqueado' ||
                (c.status === 'teste' && c.diasRestantes <= 2)
              ))
            : (filtroStatus === 'suspenso' || filtroStatus === 'excluido')
              ? (c.status === 'suspenso' || c.status === 'excluido')
              : c.status === filtroStatus;
    
    return matchBusca && matchStatus;
  });

  // Contadores exatos de empresas reais (Em Teste + Pagantes + Cortesias + Bloqueados + Suspensos = Total Empresas)
  const totalClientes = empresasReais.length;
  const totalTeste = empresasReais.filter(c => c.status === 'teste').length;
  const totalAtivos = empresasReais.filter(c => c.status === 'ativo').length;
  const totalCortesias = empresasReais.filter(c => c.status === 'cortesia').length;
  const totalBloqueados = empresasReais.filter(c => c.status === 'bloqueado').length;
  const totalSuspensos = empresasReais.filter(c => c.status === 'suspenso' || c.status === 'excluido').length;
  const totalExcluidos = totalSuspensos;

  const totalRiscoCritico = empresasReais.filter(c => {
    if (c.status === 'suspenso' || c.status === 'excluido') return false;
    const dias = typeof c.diasSemAtividade === 'number' ? c.diasSemAtividade : (c.diasTeste || 0);
    return dias >= 15 || c.status === 'bloqueado' || (c.status === 'teste' && c.diasRestantes <= 2);
  }).length;

  const sugestoesPendentes = itensMoodboard.filter(i => i.sugeridoParaGlobal).length;
  const oficiaisTotais = itensMoodboard.filter(i => i.isGlobal).length;
  const privadosTotais = itensMoodboard.filter(i => !i.isGlobal && !i.sugeridoParaGlobal).length;
  const pendentesCuradoriaTotais = itensMoodboard.filter(i => verificarMotivosCuradoria(i).length > 0).length;
  const totalOrnamentos = Object.keys(ORNAMENTOS_FESTA).length + Object.keys(ornamentosCustom).length;

  const corFiltroAtivaObj = PALETA_CORES_MOODBOARD.find(c => c.id === filtroCorMoodboard);

  const getStatusBadge = (status) => {
    const badges = {
      admin: { label: 'MASTER', className: 'badge-admin' },
      teste: { label: 'TESTE', className: 'badge-teste' },
      cortesia: { label: 'CORTESIA VIP', className: 'badge-teste', style: { background: '#f3e8ff', color: '#7e22ce', border: '1px solid #d8b4fe' } },
      ativo: { label: 'ATIVO', className: 'badge-ativo' },
      bloqueado: { label: 'BLOQUEADO', className: 'badge-bloqueado' },
      suspenso: { label: 'SUSPENSO', className: 'badge-suspenso' },
      excluido: { label: 'SUSPENSO', className: 'badge-suspenso' }
    };
    const b = badges[status] || badges.bloqueado;
    return <span className={`cg-badge ${b.className}`} style={b.style}>{b.label}</span>;
  };

  return (
    <div className="cg-wrapper fade-in">
      {/* 🌟 HEADER EXECUTIVO SLIM (1 LINHA LIMPA COM AÇÕES AGRUPADAS) */}
      <div className="cg-header">
        <div className="cg-header-left">
          <div className="cg-header-title-row">
            <h1>Controle Geral</h1>
            <span className="cg-superadm-badge">
              <i className="fas fa-crown"></i> SUPER ADMIN
            </span>
          </div>
          <p>Gestão executiva de empresas, assinaturas, cortesias VIP e acervo oficial.</p>
        </div>
        <div className="cg-header-actions">
          <div id="cg-header-actions-slot" className="cg-header-actions-slot"></div>
          {abaPrincipal === 'clientes' && (
            <button 
              type="button"
              className="cg-btn-sync-auth" 
              onClick={sincronizarContas} 
              disabled={sincronizando}
              title="Sincronizar contas Google/Auth e restaurar datas originais de cadastro"
            >
              <i className={`fas fa-sync-alt ${sincronizando ? 'fa-spin' : ''}`}></i>
              <span className="cg-sync-label-desktop">{sincronizando ? 'Sincronizando...' : 'Sincronizar Auth'}</span>
              <span className="cg-sync-label-mobile">{sincronizando ? 'Sync...' : 'Sync Auth'}</span>
            </button>
          )}
          {abaPrincipal === 'moodboard' && subAbaMoodboard === 'cenarios' && (
            <>
              <button
                type="button"
                className="cg-btn-refresh"
                onClick={() => setModalCategoriasAberto(true)}
                title="Gerenciar categorias de elementos do Moodboard"
              >
                <i className="fas fa-tags"></i> Categorias ({categoriasMoodboard.length})
              </button>
              <button
                type="button"
                className="cg-btn-refresh"
                onClick={() => setModalLoteMoodboardAberto(true)}
                title="Arrastar vários recortes PNG de uma vez com detecção automática de cores"
              >
                <i className="fas fa-images"></i> Lote PNG
              </button>
              <button
                type="button"
                className="cg-btn-sync-auth"
                onClick={() => setModalNovoItemAberto(true)}
                title="Cadastrar novo cenário ou peça PNG oficial no Moodboard"
              >
                <i className="fas fa-plus"></i> Novo Item
              </button>
            </>
          )}
          {abaPrincipal === 'moodboard' && subAbaMoodboard === 'ornamentos' && (
            <button
              type="button"
              className="cg-btn-sync-auth"
              onClick={() => setModalNovoOrnamentoAberto(true)}
              title="Cadastrar novo ícone ou aplique vetorial dourado"
            >
              <i className="fas fa-plus"></i> Novo Ícone
            </button>
          )}
          <button 
            type="button"
            className="cg-btn-refresh" 
            onClick={() => { carregarDados(); if (abaPrincipal === 'moodboard') carregarItensMoodboard(); }}
            title="Recarregar Dados"
          >
            <i className={`fas fa-redo-alt ${loading || loadingMoodboard ? 'fa-spin' : ''}`}></i> Atualizar
          </button>
        </div>
      </div>

      {/* 🌟 NAVEGADOR PRINCIPAL DE MÓDULOS (SEGMENTED SWITCHER COMPACTO) */}
      <div className="cg-main-tabs">
        <button 
          type="button"
          className={`cg-main-tab-btn ${abaPrincipal === 'clientes' ? 'active' : ''}`}
          onClick={() => setAbaPrincipal('clientes')}
        >
          <i className="fas fa-users-cog"></i>
          <span className="cg-tab-text-full">Empresas & Assinaturas</span>
          <span className="cg-tab-text-short">Empresas</span>
          <span className="cg-tab-badge">{totalClientes}</span>
        </button>
        <button 
          type="button"
          className={`cg-main-tab-btn ${abaPrincipal === 'faturamento' ? 'active' : ''}`}
          onClick={() => setAbaPrincipal('faturamento')}
        >
          <i className="fas fa-receipt"></i>
          <span className="cg-tab-text-full">Faturas & Auditoria de Pagamentos</span>
          <span className="cg-tab-text-short">Faturas</span>
          <span className="cg-tab-badge green">
            <span className="cg-tab-badge-full">Faturamento Global</span>
            <span className="cg-tab-badge-short"><i className="fas fa-dollar-sign"></i></span>
          </span>
        </button>
        <button 
          type="button"
          className={`cg-main-tab-btn ${abaPrincipal === 'moodboard' ? 'active' : ''}`}
          onClick={() => { setAbaPrincipal('moodboard'); carregarItensMoodboard(); }}
        >
          <i className="fas fa-palette"></i>
          <span className="cg-tab-text-full">Acervo Global do Moodboard</span>
          <span className="cg-tab-text-short">Moodboard</span>
          <span className="cg-tab-badge gold">
            <span className="cg-tab-badge-full">
              {oficiaisTotais} Oficiais{sugestoesPendentes > 0 && ` · ${sugestoesPendentes} Sugestões`}
            </span>
            <span className="cg-tab-badge-short">{oficiaisTotais}</span>
          </span>
        </button>
      </div>

      {abaPrincipal === 'faturamento' ? (
        <AbaFaturamentoAdmin 
          clientes={clientes} 
          onAbrirSuporteCliente={abrirVisualizadorSuporte} 
        />
      ) : abaPrincipal === 'moodboard' ? (
        <div className="cg-moodboard-manager">

          {/* 📊 6 CARDS KPI HORIZONTAIS — EXATOS 60px (GÊMEO 0.0px DAS ABAS EMPRESAS E FATURAS!) */}
          <div className="cg-kpi-row">
            <div
              className={`cg-kpi-card ${subAbaMoodboard === 'cenarios' && filtroStatusMoodboard === 'todos' ? 'is-active-kpi' : ''}`}
              onClick={() => { setSubAbaMoodboard('cenarios'); handleLimparTodosFiltrosMoodboard(); }}
              title="Ver todo o acervo de cenários e peças PNG"
            >
              <div className="cg-kpi-icon kpi-slate"><i className="fas fa-layer-group"></i></div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row"><span className="cg-kpi-value">{itensMoodboard.length}</span></div>
                <span className="cg-kpi-label">Acervo PNG</span>
              </div>
            </div>

            <div
              className={`cg-kpi-card ${subAbaMoodboard === 'cenarios' && filtroStatusMoodboard === 'globais' ? 'is-active-kpi' : ''}`}
              onClick={() => { setSubAbaMoodboard('cenarios'); handleSelecionarStatusMoodboard('globais'); }}
              title="Filtrar apenas itens oficiais globais"
            >
              <div className="cg-kpi-icon kpi-emerald"><i className="fas fa-crown"></i></div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row"><span className="cg-kpi-value">{oficiaisTotais}</span></div>
                <span className="cg-kpi-label">Oficiais</span>
              </div>
            </div>

            <div
              className={`cg-kpi-card ${subAbaMoodboard === 'cenarios' && filtroStatusMoodboard === 'privados' ? 'is-active-kpi' : ''}`}
              onClick={() => { setSubAbaMoodboard('cenarios'); setFiltroStatusMoodboard('privados'); }}
              title="Filtrar peças privadas cadastradas por clientes"
            >
              <div className="cg-kpi-icon kpi-muted"><i className="fas fa-lock"></i></div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row"><span className="cg-kpi-value">{privadosTotais}</span></div>
                <span className="cg-kpi-label">Privados</span>
              </div>
            </div>

            <div
              className={`cg-kpi-card ${subAbaMoodboard === 'cenarios' && filtroStatusMoodboard === 'sugestoes' ? 'is-active-kpi' : ''}`}
              onClick={() => { setSubAbaMoodboard('cenarios'); handleSelecionarStatusMoodboard('sugestoes'); }}
              title="Moderar sugestões enviadas por clientes"
            >
              <div className="cg-kpi-icon kpi-amber"><i className="fas fa-star"></i></div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row">
                  <span className="cg-kpi-value" style={{ color: sugestoesPendentes > 0 ? '#d97706' : undefined }}>{sugestoesPendentes}</span>
                  {sugestoesPendentes > 0 && <span className="cg-kpi-micro is-warn">revisar</span>}
                </div>
                <span className="cg-kpi-label">Sugestões</span>
              </div>
            </div>

            <div
              className="cg-kpi-card"
              onClick={() => setModalCategoriasAberto(true)}
              title="Clique para abrir e gerenciar categorias do Moodboard"
            >
              <div className="cg-kpi-icon kpi-rose"><i className="fas fa-tags"></i></div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row"><span className="cg-kpi-value">{categoriasMoodboard.length}</span></div>
                <span className="cg-kpi-label">Categorias</span>
              </div>
            </div>

            <div
              className={`cg-kpi-card ${subAbaMoodboard === 'ornamentos' ? 'is-active-kpi' : ''}`}
              onClick={() => setSubAbaMoodboard('ornamentos')}
              title="Gerenciar ícones e apliques vetoriais dourados"
            >
              <div className="cg-kpi-icon kpi-violet"><i className="fas fa-shapes"></i></div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row">
                  <span className="cg-kpi-value">{totalOrnamentos}</span>
                  {Object.keys(ornamentosCustom).length > 0 && <span className="cg-kpi-micro is-vip">+{Object.keys(ornamentosCustom).length}</span>}
                </div>
                <span className="cg-kpi-label">Ícones SVG</span>
              </div>
            </div>
          </div>

          {/* 🛠️ TOOLBAR ÚNICA BOUTIQUE — EXATOS 58px (GÊMEA 0.0px DAS ABAS EMPRESAS E FATURAS!) */}
          <div className="cg-toolbar cg-mb-toolbar-unified">
            <div className="cg-search-box">
              <i className="fas fa-search"></i>
              {subAbaMoodboard === 'ornamentos' ? (
                <>
                  <input
                    type="text"
                    placeholder="Buscar ícone ou aplique vetorial por nome..."
                    value={buscaOrnamento}
                    onChange={(e) => setBuscaOrnamento(e.target.value)}
                  />
                  {buscaOrnamento && (
                    <button className="cg-search-clear" onClick={() => setBuscaOrnamento('')} title="Limpar busca">
                      <i className="fas fa-times"></i>
                    </button>
                  )}
                </>
              ) : (
                <>
                  <input
                    type="text"
                    placeholder="Buscar por nome, categoria, tag ou criador..."
                    value={buscaMoodboard}
                    onChange={(e) => setBuscaMoodboard(e.target.value)}
                  />
                  {buscaMoodboard && (
                    <button className="cg-search-clear" onClick={() => setBuscaMoodboard('')} title="Limpar busca">
                      <i className="fas fa-times"></i>
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Bandeja Segmentada Unificada (Status PNG + Curadoria + Ícones SVG em 1 clique!) */}
            <div className="cg-filter-pills">
              {[
                { id: 'todos', label: 'Todos', count: itensMoodboard.length },
                { id: 'globais', label: 'Oficiais', count: oficiaisTotais },
                { id: 'privados', label: 'Privados', count: privadosTotais },
                { id: 'sugestoes', label: 'Sugestões', count: sugestoesPendentes },
                { id: 'curadoria', label: 'Curadoria', count: pendentesCuradoriaTotais, warn: true }
              ].map(st => (
                <button
                  key={st.id}
                  type="button"
                  className={`cg-pill ${subAbaMoodboard === 'cenarios' && filtroStatusMoodboard === st.id ? 'active' : ''} ${st.warn && st.count > 0 ? 'cg-pill-curadoria-warn' : ''}`}
                  onClick={() => { setSubAbaMoodboard('cenarios'); handleSelecionarStatusMoodboard(st.id); }}
                  title={st.id === 'curadoria' ? 'Itens sem cor marcada, na categoria Outros ou com nome cru de arquivo' : undefined}
                >
                  <span>{st.label}</span>
                  {st.count > 0 && <span className="cg-pill-cnt">{st.count}</span>}
                </button>
              ))}
              <button
                type="button"
                className={`cg-pill ${subAbaMoodboard === 'ornamentos' ? 'active' : ''}`}
                onClick={() => setSubAbaMoodboard('ornamentos')}
              >
                <span>Ícones SVG</span>
                <span className="cg-pill-cnt">{totalOrnamentos}</span>
              </button>
            </div>

            {/* Controles Auxiliares à Direita (Categoria, Cor e Ordenação) */}
            {subAbaMoodboard === 'cenarios' && (
              <div className="cg-mb-toolbar-selects">
                <select
                  className="cg-mb-compact-select"
                  value={filtroCatMoodboard}
                  onChange={(e) => {
                    setFiltroCatMoodboard(e.target.value);
                    setFiltroSubtipoMoodboard('todos');
                  }}
                  title="Filtrar por Categoria"
                >
                  <option value="todas">Categoria: Todas</option>
                  <optgroup label="Cenários & Fundos">
                    <option value="Parede">🧱 Paredes ({itensMoodboard.filter(i => i.categoria === 'Parede').length})</option>
                    <option value="Piso">🪵 Pisos & Tablados ({itensMoodboard.filter(i => i.categoria === 'Piso').length})</option>
                    <option value="Ambiente">🏞️ Ambientes ({itensMoodboard.filter(i => i.categoria === 'Ambiente').length})</option>
                  </optgroup>
                  <optgroup label="Cenografia & Decoração">
                    {categoriasMoodboard.map(cat => {
                      const count = itensMoodboard.filter(i => i.categoria === cat.id).length;
                      return (
                        <option key={cat.id} value={cat.id}>
                          {cat.icone} {cat.nome} ({count})
                        </option>
                      );
                    })}
                  </optgroup>
                </select>

                {/* Popover de Cores */}
                <div className="cg-color-popover-wrapper">
                  <button
                    type="button"
                    className={`cg-mb-compact-btn ${filtroCorMoodboard !== 'todas' ? 'active' : ''}`}
                    onClick={() => setPaletaPopoverAberto(!paletaPopoverAberto)}
                    title="Filtrar acervo por cor"
                  >
                    {filtroCorMoodboard !== 'todas' && corFiltroAtivaObj ? (
                      <>
                        <span className="cg-dot-active" style={{ background: corFiltroAtivaObj.cor, border: corFiltroAtivaObj.borda ? `1px solid ${corFiltroAtivaObj.borda}` : 'none' }}></span>
                        <span>{corFiltroAtivaObj.label.split(' ')[0]}</span>
                      </>
                    ) : (
                      <>
                        <i className="fas fa-palette"></i>
                        <span>Cor</span>
                      </>
                    )}
                    <i className={`fas fa-chevron-${paletaPopoverAberto ? 'up' : 'down'}`} style={{ fontSize: '9px' }}></i>
                  </button>

                  {paletaPopoverAberto && (
                    <div className="cg-popover-palette-dropdown" onClick={e => e.stopPropagation()}>
                      <div className="cg-popover-header">
                        <strong><i className="fas fa-palette"></i> Paleta de Cores ({PALETA_CORES_MOODBOARD.length - 1})</strong>
                        <button className="cg-popover-close" onClick={() => setPaletaPopoverAberto(false)}>✕</button>
                      </div>
                      <div className="cg-popover-grid">
                        {PALETA_CORES_MOODBOARD.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            className={`cg-popover-color-chip ${filtroCorMoodboard === c.id ? 'active' : ''}`}
                            onClick={() => {
                              setFiltroCorMoodboard(c.id);
                              setPaletaPopoverAberto(false);
                            }}
                          >
                            <span className="cg-color-dot-mini" style={{ background: c.cor, border: c.borda ? `1px solid ${c.borda}` : 'none' }}>
                              {filtroCorMoodboard === c.id && <i className="fas fa-check" style={{ color: c.id === 'branco' || c.id === 'nude' || c.id === 'dourado' ? '#0f172a' : '#fff' }}></i>}
                            </span>
                            <span>{c.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <select
                  className="cg-mb-compact-select"
                  value={ordenacaoMoodboard}
                  onChange={e => setOrdenacaoMoodboard(e.target.value)}
                  title="Ordenar acervo"
                >
                  <option value="recentes">Recentes</option>
                  <option value="nome">Nome A–Z</option>
                  <option value="antigos">Antigos</option>
                </select>

                {(buscaMoodboard || filtroStatusMoodboard !== 'todos' || filtroCatMoodboard !== 'todas' || filtroSubtipoMoodboard !== 'todos' || filtroCorMoodboard !== 'todas') && (
                  <button
                    type="button"
                    className="cg-mb-clear-filters-btn"
                    onClick={handleLimparTodosFiltrosMoodboard}
                    title="Limpar todos os filtros"
                  >
                    <i className="fas fa-times"></i>
                  </button>
                )}
              </div>
            )}
          </div>

          {subAbaMoodboard === 'ornamentos' ? (
            <div className="cg-ornaments-manager-section">
              <div className="cg-ornaments-grid">
                {Object.entries({ ...ORNAMENTOS_FESTA, ...ornamentosCustom })
                  .filter(([key, orn]) => {
                    if (!buscaOrnamento) return true;
                    return (orn.nome || '').toLowerCase().includes(buscaOrnamento.toLowerCase());
                  })
                  .map(([key, orn]) => {
                    const isCustom = !!ornamentosCustom[key];
                    return (
                      <div key={key} className="cg-ornament-admin-card">
                        <span className={`cg-ornament-badge ${isCustom ? 'custom' : 'native'}`}>
                          {isCustom ? '⭐ Custom' : '🔒 Nativo'}
                        </span>

                        <div className="cg-ornament-preview-box">
                          <svg
                            width="100%"
                            height="100%"
                            viewBox={orn.viewBox || "0 0 100 100"}
                            style={{ filter: 'drop-shadow(1px 2px 3px rgba(0,0,0,0.35))' }}
                          >
                            <defs>
                              <linearGradient id={`adm-gold-${key}`} x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#bf953f" />
                                <stop offset="50%" stopColor="#fcf6ba" />
                                <stop offset="100%" stopColor="#aa771c" />
                              </linearGradient>
                            </defs>
                            <g fill={`url(#adm-gold-${key})`}>
                              {orn.path
                                ? renderAdminSvgWithFill(orn.path, `url(#adm-gold-${key})`)
                                : orn.d
                                  ? <path d={orn.d} fill={`url(#adm-gold-${key})`} />
                                  : orn.svgContent
                                    ? <g dangerouslySetInnerHTML={{ __html: sanitizarSvg(orn.svgContent.replace(/currentColor/g, `url(#adm-gold-${key})`)) }} />
                                    : null}
                            </g>
                          </svg>
                        </div>

                        <div className="cg-ornament-card-meta">
                          <strong>{orn.emoji || '✨'} {orn.nome}</strong>
                          <span>ID: {key}</span>
                        </div>

                        {isCustom ? (
                          <button
                            type="button"
                            className="cg-ornament-del-btn"
                            onClick={() => handleExcluirOrnamento(key, orn.nome)}
                          >
                            <i className="fas fa-trash-alt"></i> Excluir Ícone
                          </button>
                        ) : (
                          <div className="cg-ornament-locked-lbl">
                            <i className="fas fa-lock"></i> Padrão Celebre
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          ) : (
            <>
              {/* 🔔 BANNER DE MODERAÇÃO DE SUGESTÕES (QUANDO HOUVER PENDÊNCIAS) */}
              {sugestoesPendentes > 0 && filtroStatusMoodboard !== 'sugestoes' && (
                <div className="cg-moderation-alert-banner" onClick={() => setFiltroStatusMoodboard('sugestoes')}>
                  <div className="cg-mod-banner-left">
                    <span className="cg-mod-bell"><i className="fas fa-bell"></i></span>
                    <div>
                      <strong>{sugestoesPendentes} {sugestoesPendentes === 1 ? 'sugestão de cliente aguardando moderação!' : 'sugestões de clientes aguardando moderação!'}</strong>
                      <p>Clique aqui para avaliar os elementos enviados pelas decoradoras e torná-los Oficiais em 1 clique.</p>
                    </div>
                  </div>
                  <button className="cg-mod-banner-btn">
                    Moderar ({sugestoesPendentes}) <i className="fas fa-arrow-right"></i>
                  </button>
                </div>
              )}

          {/* 🏷️ SUBFILTROS RÁPIDOS SELECIONADOS (SE FOR PAREDE, PISO OU AMBIENTE) */}
          {filtroCatMoodboard === 'Parede' && (
            <div className="cg-subfilter-chips-row">
              <span className="cg-subfilter-label"><i className="fas fa-filter"></i> Tipo de Parede:</span>
              <button 
                className={`cg-subchip-btn ${filtroSubtipoMoodboard === 'todos' ? 'active' : ''}`}
                onClick={() => setFiltroSubtipoMoodboard('todos')}
              >
                Todas
              </button>
              {SUBTIPOS_PAREDE.map(sub => (
                <button
                  key={sub.tag}
                  className={`cg-subchip-btn ${filtroSubtipoMoodboard === sub.tag ? 'active' : ''}`}
                  onClick={() => setFiltroSubtipoMoodboard(filtroSubtipoMoodboard === sub.tag ? 'todos' : sub.tag)}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}

          {filtroCatMoodboard === 'Piso' && (
            <div className="cg-subfilter-chips-row">
              <span className="cg-subfilter-label"><i className="fas fa-filter"></i> Tipo de Chão:</span>
              <button 
                className={`cg-subchip-btn ${filtroSubtipoMoodboard === 'todos' ? 'active' : ''}`}
                onClick={() => setFiltroSubtipoMoodboard('todos')}
              >
                Todos
              </button>
              {SUBTIPOS_PISO.map(sub => (
                <button
                  key={sub.tag}
                  className={`cg-subchip-btn ${filtroSubtipoMoodboard === sub.tag ? 'active' : ''}`}
                  onClick={() => setFiltroSubtipoMoodboard(filtroSubtipoMoodboard === sub.tag ? 'todos' : sub.tag)}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}

          {filtroCatMoodboard === 'Ambiente' && (
            <div className="cg-subfilter-chips-row">
              <span className="cg-subfilter-label"><i className="fas fa-filter"></i> Tipo de Ambiente:</span>
              <button 
                className={`cg-subchip-btn ${filtroSubtipoMoodboard === 'todos' ? 'active' : ''}`}
                onClick={() => setFiltroSubtipoMoodboard('todos')}
              >
                Todos
              </button>
              {SUBTIPOS_AMBIENTE.map(sub => (
                <button
                  key={sub.tag}
                  className={`cg-subchip-btn ${filtroSubtipoMoodboard === sub.tag ? 'active' : ''}`}
                  onClick={() => setFiltroSubtipoMoodboard(filtroSubtipoMoodboard === sub.tag ? 'todos' : sub.tag)}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}

          {/* 🖼️ GRADE DE CARDS DO ACERVO */}
          {loadingMoodboard ? (
            <div className="cg-loading-tab">
              <i className="fas fa-spinner fa-spin"></i>
              <p>Carregando elementos do acervo...</p>
            </div>
          ) : itensMoodboardFiltrados.length === 0 ? (
            <div className="cg-empty-mb">
              <i className="fas fa-filter"></i>
              <h4>Nenhum elemento encontrado</h4>
              <p>
                {itensMoodboard.length === 0 ? (
                  'Seu acervo ainda está vazio. Comece cadastrando os primeiros elementos oficiais da biblioteca!'
                ) : filtroStatusMoodboard === 'globais' ? (
                  `Existem ${oficiaisTotais} itens oficiais cadastrados no acervo, mas nenhum corresponde aos filtros atuais.`
                ) : filtroStatusMoodboard === 'sugestoes' ? (
                  'Não há sugestões de decoradoras pendentes para os filtros atuais.'
                ) : (
                  'Nenhum elemento corresponde aos filtros selecionados no momento.'
                )}
              </p>
              {itensMoodboard.length > 0 ? (
                <button 
                  className="cg-btn-reset-all-filters" 
                  onClick={handleLimparTodosFiltrosMoodboard}
                  style={{ height: '38px', padding: '0 16px', fontSize: '12px' }}
                >
                  <i className="fas fa-undo"></i> Limpar Filtros e Ver Todos ({itensMoodboard.length})
                </button>
              ) : (
                <button className="cg-btn-add-global-primary" onClick={() => setModalNovoItemAberto(true)}>
                  <i className="fas fa-plus-circle"></i> + Cadastrar Novo Elemento
                </button>
              )}
            </div>
          ) : (
            <div className={`cg-mb-grid ${selecionadosMoodboard.length > 0 ? 'has-selection-mode' : ''}`}>
              {itensMoodboardFiltrados.map((item) => {
                const estaSelecionado = selecionadosMoodboard.includes(item.id);
                const motivosCuradoria = verificarMotivosCuradoria(item);
                return (
                  <div
                    key={item.id}
                    className={`cg-mb-card ${item.isGlobal ? 'is-global' : ''} ${item.sugeridoParaGlobal ? 'is-suggested' : ''} ${estaSelecionado ? 'is-selected' : ''}`}
                  >
                    <div
                      className="cg-mb-thumb-container"
                      onClick={() => selecionadosMoodboard.length > 0 ? toggleSelecionarItemMoodboard(item.id) : handleAbrirEdicaoItem(item)}
                      title={selecionadosMoodboard.length > 0 ? 'Clique para marcar/desmarcar na seleção em lote' : 'Clique para abrir o Estúdio do Elemento'}
                      style={{ cursor: 'pointer' }}
                    >
                      <button
                        type="button"
                        className={`cg-mb-select-check ${estaSelecionado ? 'checked' : ''}`}
                        onClick={(e) => toggleSelecionarItemMoodboard(item.id, e)}
                        title={estaSelecionado ? 'Desmarcar item' : 'Selecionar para ação em lote'}
                        aria-label="Selecionar item"
                      >
                        {estaSelecionado && <i className="fas fa-check"></i>}
                      </button>

                      <img src={item.imagemUrl} alt={item.nome} />
                      <span className="cg-mb-cat-badge">{item.categoria}</span>
                      
                      {item.isGlobal ? (
                        <span className="cg-mb-status-badge global"><i className="fas fa-crown"></i> OFICIAL</span>
                      ) : item.sugeridoParaGlobal ? (
                        <span className="cg-mb-status-badge suggested"><i className="fas fa-star"></i> SUGESTÃO</span>
                      ) : (
                        <span className="cg-mb-status-badge private"><i className="fas fa-lock"></i> PRIVADO</span>
                      )}

                      {motivosCuradoria.length > 0 && (
                        <span
                          className="cg-mb-curadoria-dot-badge"
                          title={`Pendente de curadoria: ${motivosCuradoria.join(' · ')}`}
                        >
                          <i className="fas fa-exclamation-circle"></i> {motivosCuradoria[0]}
                        </span>
                      )}
                    </div>

                    <div className="cg-mb-card-body">
                      <div className="cg-mb-card-title" title={item.nome}>{item.nome}</div>
                      
                      <div className="cg-mb-card-meta">
                        <span className="cg-mb-author">
                          <i className="fas fa-user-circle"></i> {item.criadoPorNome || 'Super Admin'}
                        </span>
                        {item.tag && <span className="cg-mb-tag">{item.tag}</span>}
                      </div>

                      {/* Cores Cadastradas no Card */}
                      {item.cores && Array.isArray(item.cores) && item.cores.length > 0 && (
                        <div className="cg-mb-colors-dots-row">
                          {item.cores.slice(0, 5).map(cId => {
                            const cObj = PALETA_CORES_MOODBOARD.find(c => c.id === cId) || { label: cId, cor: '#cbd5e1' };
                            return (
                              <span 
                                key={cId} 
                                className="cg-color-dot-micro" 
                                style={{ background: cObj.cor, border: cObj.borda ? `1px solid ${cObj.borda}` : 'none' }}
                                title={cObj.label}
                              />
                            );
                          })}
                          {item.cores.length > 5 && <small>+{item.cores.length - 5}</small>}
                        </div>
                      )}

                      {/* AÇÕES DO CARD */}
                      {item.sugeridoParaGlobal ? (
                        <div className="cg-mb-moderation-actions">
                          <button 
                            className="cg-btn-approve-suggested"
                            onClick={() => handleAprovarSugestao(item)}
                            title="Aprovar como Oficial Global para todos os clientes"
                          >
                            <i className="fas fa-check"></i> Aprovar Oficial
                          </button>
                          <button 
                            className="cg-btn-reject-suggested"
                            onClick={() => handleRecusarSugestao(item)}
                            title="Manter apenas no portfólio privado da decoradora"
                          >
                            <i className="fas fa-times"></i> Manter Privado
                          </button>
                          <button 
                            className="cg-btn-edit-item"
                            onClick={() => handleAbrirEdicaoItem(item)}
                            title="Editar Informações"
                          >
                            <i className="fas fa-pen"></i>
                          </button>
                        </div>
                      ) : (
                        <div className="cg-mb-card-actions">
                          <button 
                            className={`cg-btn-toggle-global ${item.isGlobal ? 'active' : ''}`}
                            onClick={() => handleAlternarGlobal(item)}
                            title={item.isGlobal ? 'Elemento ativo para todos os clientes. Clique para desativar.' : 'Clique para tornar oficial global'}
                          >
                            {item.isGlobal ? (
                              <><i className="fas fa-check-circle"></i> Oficial</>
                            ) : (
                              <>
                                <i className="fas fa-star"></i>
                                <span className="cg-btn-text-full">Tornar Oficial</span>
                                <span className="cg-btn-text-short">Oficializar</span>
                              </>
                            )}
                          </button>

                          <button 
                            className="cg-btn-edit-item"
                            onClick={() => handleAbrirEdicaoItem(item)}
                            title="Edição Rápida (Nome, Categoria, Tags, Cores)"
                          >
                            <i className="fas fa-pen"></i>
                          </button>

                          <button 
                            className="cg-btn-del-item"
                            onClick={() => handleExcluirItemMoodboard(item.id)}
                            title="Excluir Elemento"
                          >
                            <i className="fas fa-trash-alt"></i>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  ) : (
        <>
          {/* KPI CARDS EXECUTIVOS SLIM (MATEMÁTICA 100% FECHADA — TABELA VISÍVEL ACIMA DA DOBRA) */}
          <div className={`cg-kpi-row ${!mostrarKpi ? 'cg-kpi-hidden' : ''}`}>
            <div className={`cg-kpi-card ${filtroStatus === 'todos' ? 'is-active-kpi' : ''}`} onClick={() => setFiltroStatus('todos')}>
              <div className="cg-kpi-icon kpi-slate">
                <i className="fas fa-building"></i>
              </div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row">
                  <span className="cg-kpi-value">{totalClientes}</span>
                  {totalEquipeVinculada > 0 && <span className="cg-kpi-micro">+{totalEquipeVinculada} eq.</span>}
                </div>
                <span className="cg-kpi-label">Empresas</span>
              </div>
            </div>

            <div className={`cg-kpi-card ${filtroStatus === 'risco' ? 'is-active-kpi' : ''}`} onClick={() => setFiltroStatus('risco')}>
              <div className="cg-kpi-icon kpi-rose">
                <i className="fas fa-heartbeat"></i>
              </div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row">
                  <span className="cg-kpi-value" style={{ color: totalEmRisco > 0 ? '#dc2626' : undefined }}>{totalEmRisco}</span>
                </div>
                <span className="cg-kpi-label">Em Risco</span>
              </div>
            </div>

            <div className={`cg-kpi-card ${filtroStatus === 'teste' || filtroStatus === 'vencendo' ? 'is-active-kpi' : ''}`} onClick={() => setFiltroStatus(totalVencendo > 0 ? 'vencendo' : 'teste')}>
              <div className="cg-kpi-icon kpi-amber">
                <i className="fas fa-hourglass-half"></i>
              </div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row">
                  <span className="cg-kpi-value" style={{ color: totalVencendo > 0 ? '#d97706' : undefined }}>{totalTeste}</span>
                  {totalVencendo > 0 && <span className="cg-kpi-micro is-warn">{totalVencendo} venc.</span>}
                </div>
                <span className="cg-kpi-label">Em Teste</span>
              </div>
            </div>

            <div className={`cg-kpi-card ${filtroStatus === 'ativo' || filtroStatus === 'cortesia' ? 'is-active-kpi' : ''}`} onClick={() => setFiltroStatus(totalAtivos > 0 ? 'ativo' : (totalCortesias > 0 ? 'cortesia' : 'ativo'))}>
              <div className="cg-kpi-icon kpi-emerald">
                <i className="fas fa-check-circle"></i>
              </div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row">
                  <span className="cg-kpi-value">{totalAtivos}</span>
                  {totalCortesias > 0 && <span className="cg-kpi-micro is-vip">+{totalCortesias} VIP</span>}
                </div>
                <span className="cg-kpi-label">Pagantes</span>
              </div>
            </div>

            <div className={`cg-kpi-card ${filtroStatus === 'bloqueado' ? 'is-active-kpi' : ''}`} onClick={() => setFiltroStatus('bloqueado')}>
              <div className="cg-kpi-icon kpi-red">
                <i className="fas fa-lock"></i>
              </div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row">
                  <span className="cg-kpi-value">{totalBloqueados}</span>
                </div>
                <span className="cg-kpi-label">Bloqueados</span>
              </div>
            </div>

            <div className={`cg-kpi-card ${filtroStatus === 'suspenso' ? 'is-active-kpi' : ''}`} onClick={() => setFiltroStatus('suspenso')}>
              <div className="cg-kpi-icon kpi-muted">
                <i className="fas fa-pause-circle"></i>
              </div>
              <div className="cg-kpi-info">
                <div className="cg-kpi-val-row">
                  <span className="cg-kpi-value">{totalSuspensos}</span>
                </div>
                <span className="cg-kpi-label">Suspensos</span>
              </div>
            </div>
          </div>

          {/* BARRA ÚNICA COMPACTA DE BUSCA + FILTROS (1 LINHA NO DESKTOP) */}
          <div className="cg-toolbar">
            <div className="cg-search-box">
              <i className="fas fa-search"></i>
              <input 
                type="text" 
                placeholder="Buscar empresa, e-mail ou CPF/CNPJ..." 
                value={busca} 
                onChange={(e) => setBusca(e.target.value)}
              />
              {busca && (
                <button className="cg-search-clear" onClick={() => setBusca('')} title="Limpar busca">
                  <i className="fas fa-times"></i>
                </button>
              )}
            </div>

            {/* DROPDOWN SELECT PADRÃO DE STATUS (MOBILE) */}
            <select
              value={filtroStatus}
              onChange={(e) => setFiltroStatus(e.target.value)}
              className="select-pill-filter cg-status-select"
              title="Filtrar por Status"
              aria-label="Filtrar Empresas por Status"
            >
              <option value="todos">🏢 Todas as Empresas ({totalClientes})</option>
              <option value="novos">✨ Novos ({totalNovos})</option>
              <option value="risco">🔴 Em Risco ({totalEmRisco})</option>
              <option value="vencendo">⏳ Vencendo ({totalVencendo})</option>
              <option value="teste">🧪 Em Teste ({totalTeste})</option>
              <option value="cortesia">🎁 Cortesia VIP ({totalCortesias})</option>
              <option value="ativo">💎 Pagantes ({totalAtivos})</option>
              <option value="bloqueado">🔒 Bloqueados ({totalBloqueados})</option>
              <option value="suspenso">⏸️ Suspensos ({totalSuspensos})</option>
            </select>

            {/* Filtros Discretos em 1 Linha no Desktop */}
            <div className="cg-filter-pills cg-desktop-only-pills">
              {[
                { id: 'todos', label: 'Todos' },
                { id: 'novos', label: 'Novos', count: totalNovos },
                { id: 'risco', label: 'Em Risco', count: totalEmRisco },
                { id: 'teste', label: 'Teste', count: totalTeste },
                { id: 'cortesia', label: 'Cortesia VIP', count: totalCortesias },
                { id: 'ativo', label: 'Pagantes', count: totalAtivos },
                { id: 'bloqueado', label: 'Bloqueados', count: totalBloqueados },
                { id: 'suspenso', label: 'Suspensos', count: totalSuspensos }
              ].map(f => (
                <button 
                  key={f.id} 
                  type="button"
                  className={`cg-pill ${filtroStatus === f.id ? 'active' : ''}`}
                  onClick={() => setFiltroStatus(f.id)}
                >
                  <span>{f.label}</span>
                  {typeof f.count === 'number' && f.count > 0 && (
                    <span className="cg-pill-cnt">{f.count}</span>
                  )}
                </button>
              ))}
            </div>

            <div className="cg-toolbar-right-meta">
              <button
                type="button"
                className="cg-btn-kpi-mini-toggle"
                onClick={toggleKpi}
                title={mostrarKpi ? 'Recolher cartões de indicadores' : 'Exibir cartões de indicadores'}
              >
                <i className={`fas ${mostrarKpi ? 'fa-chevron-up' : 'fa-chart-bar'}`}></i>
                <span>{mostrarKpi ? 'Resumo' : 'Ver KPIs'}</span>
              </button>
            </div>
          </div>

          {/* ⚠️ ALERTA INTELIGENTE DE CONTAS DUPLICADAS POR E-MAIL */}
          {duplicatasDetectadas.length > 0 && (
            <div style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '12px',
              padding: '14px 18px',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              boxShadow: '0 2px 8px rgba(217, 119, 6, 0.08)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '1.4rem' }}>⚠️</span>
                <div>
                  <strong style={{ color: '#92400e', fontSize: '0.95rem' }}>
                    Contas Duplicadas Detectadas ({duplicatasDetectadas.length})
                  </strong>
                  <p style={{ margin: '2px 0 0', color: '#b45309', fontSize: '0.82rem' }}>
                    O e-mail <strong>{duplicatasDetectadas.join(', ')}</strong> possui mais de um cadastro no banco (ex: criado com e-mail e depois acessado via Google).
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => unificarContasDuplicadas(duplicatasDetectadas[0])}
                disabled={unificando}
                style={{
                  background: '#d97706',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '8px 16px',
                  fontSize: '0.85rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 6px rgba(217, 119, 6, 0.3)'
                }}
              >
                <i className={`fas fa-link ${unificando ? 'fa-spin' : ''}`}></i>
                {unificando ? 'Unificando...' : '🔗 Unificar e Resolver Agora'}
              </button>
            </div>
          )}

          {/* TABELA DE CLIENTES EXECUTIVA 6 COLUNAS (ZERO OVERFLOW DESKTOP) + CARDS RESPONSIVOS (MOBILE/TABLET) */}
          <div className="cg-table-container">
            <table className="cg-table">
              <thead>
                <tr>
                  <th className="cg-col-empresa">Empresa & Contato</th>
                  <th className="cg-col-cadastro">Cadastro</th>
                  <th className="cg-col-plano">Plano</th>
                  <th className="cg-col-status">Status</th>
                  <th className="cg-col-vigencia">Vigência / Pagamento</th>
                  <th className="cg-col-acoes" style={{ textAlign: 'right' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {clientesFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="cg-empty">
                      <i className="fas fa-inbox"></i>
                      <p>Nenhum cliente encontrado com os filtros selecionados.</p>
                    </td>
                  </tr>
                ) : (
                  clientesFiltrados.map(c => (
                    <tr key={c.uid} className={`cg-row cg-row-${c.status} ${c.isNovo ? 'row-novo' : ''} ${c.isCortesia ? 'row-cortesia' : ''} ${c.status === 'teste' && c.diasRestantes <= 2 ? 'row-vencendo' : ''}`}>
                      <td className="cg-cell-name">
                        <div className="cg-cell-name-inner">
                          <div className="cg-avatar">
                            {(c.nomeExibicao || '?')[0].toUpperCase()}
                          </div>
                          <div className="cg-name-group">
                            <div className="cg-name-title-row">
                              <strong title={c.nomeExibicao}>{c.nomeExibicao}</strong>
                              {c.isNovo && (
                                <span className="cg-badge-novo" title={`Cliente novo! Cadastrado ${c.rotuloNovo.toLowerCase()}`}>
                                  ✨ NOVO • {c.rotuloNovo}
                                </span>
                              )}
                              {c.isDuplicado && (
                                <span className="cg-badge-dup" title="Mais de um cadastro com este e-mail">
                                  ⚠️ Duplicado
                                </span>
                              )}
                            </div>
                            <div className="cg-contact-subrow">
                              <span className="cg-contact-email" title={c.email}>{c.email}</span>
                              {c.documento && c.documento !== '—' && (
                                <span className="cg-contact-doc" title={`${c.tipoPessoa === 'PJ' ? 'CNPJ' : 'CPF'}: ${c.documento}`}>
                                  <span className="cg-doc-type">{c.tipoPessoa === 'PJ' ? 'CNPJ' : 'CPF'}</span>
                                  {c.documento}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="cg-cell-data">
                        <div className="cg-data-stack">
                          <span className="cg-data-main">{c.dataCadastroExibida}</span>
                          {c.status !== 'admin' && (
                            <span className="cg-activity-pill">
                              {c.diasSemAtividade === 0 ? (
                                <span className="cg-act-ok" title="Acessou o sistema hoje">🟢 Hoje</span>
                              ) : c.diasSemAtividade >= 15 ? (
                                <span className="cg-act-crit" title="Crítico: 15 dias ou mais sem uso">🔴 {c.diasSemAtividade}d sem uso</span>
                              ) : c.diasSemAtividade >= 7 ? (
                                <span className="cg-act-warn" title="Alerta: 7 a 14 dias sem uso">🟠 {c.diasSemAtividade}d sem uso</span>
                              ) : typeof c.diasSemAtividade === 'number' && c.diasSemAtividade > 0 ? (
                                <span className="cg-act-idle" title={`Última atividade há ${c.diasSemAtividade} dias`}>Há {c.diasSemAtividade}d</span>
                              ) : null}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="cg-cell-plano">
                        <div className="cg-plano-stack">
                          <span className={`cg-plano-tag ${c.isCortesia ? 'is-cortesia' : ''}`} title={c.nomePlano}>
                            {c.nomePlanoCurto || c.nomePlano}
                          </span>
                          {c.nomeEmpresaEquipe && (
                            <small className="cg-equipe-sub" title={`Equipe vinculada: ${c.nomeEmpresaEquipe}`}>
                              <i className="fas fa-users"></i> Equipe {c.nomeEmpresaEquipe}
                            </small>
                          )}
                        </div>
                      </td>
                      <td className="cg-cell-status">{getStatusBadge(c.status)}</td>
                      <td className="cg-cell-vigencia">
                        {c.status === 'admin' ? (
                          <span className="cg-admin-badge">
                            <i className="fas fa-shield-alt"></i> Super Admin
                          </span>
                        ) : c.status === 'teste' ? (
                          <div className="cg-teste-info">
                            <div className="cg-teste-bar">
                              <div 
                                className="cg-teste-fill" 
                                style={{ 
                                  width: `${Math.min(100, Math.max(0, (((c.totalDiasTeste || 7) - c.diasRestantes) / (c.totalDiasTeste || 7)) * 100))}%`,
                                  background: c.diasRestantes <= 2 ? '#ea580c' : '#f59e0b' 
                                }}
                              ></div>
                            </div>
                            <small style={{ color: c.diasRestantes <= 2 ? '#ea580c' : '#64748b', fontWeight: c.diasRestantes <= 2 ? '800' : '600' }}>
                              {c.diasRestantes <= 0 ? '⚠️ Vencido' : `${c.diasRestantes}d restantes`}
                            </small>
                          </div>
                        ) : c.isCortesia ? (
                          <div className="cg-vip-cell">
                            <span className="cg-vip-tag is-presente">
                              <i className="fas fa-gift"></i> Presente VIP
                            </span>
                            <small className="cg-vip-ate is-presente">
                              Sem cobrança · Até {formatarDataExibicao(c.dataProximaCobranca || c.dataFimTeste)}
                            </small>
                          </div>
                        ) : c.isAssinantePago ? (
                          <div className="cg-pagamento-cell">
                            <div className="cg-pagamento-top">
                              <span className="cg-pagamento-pago-tag" title={c.dataPagamento ? `Quitado em ${formatarDataExibicao(c.dataPagamento)}` : 'Assinatura Quitada'}>
                                <i className="fas fa-check-circle"></i> {c.dataPagamento ? formatarDataExibicao(c.dataPagamento) : 'Quitado'}
                              </span>
                              <span className={`cg-metodo-badge-mini ${String(c.metodoPagamento || '').toLowerCase().includes('pix') ? 'pix' : 'cartao'}`}>
                                {String(c.metodoPagamento || '').toLowerCase().includes('pix') ? (
                                  <><i className="fas fa-qrcode"></i> PIX</>
                                ) : (
                                  <><i className="fas fa-credit-card"></i> Cartão</>
                                )}
                              </span>
                            </div>
                            {c.dataProximaCobranca ? (
                              <small className="cg-pagamento-renova" title={`Próxima cobrança/renovação em ${formatarDataExibicao(c.dataProximaCobranca)}`}>
                                <i className="fas fa-sync-alt"></i> Renova {formatarDataExibicao(c.dataProximaCobranca)}
                              </small>
                            ) : (
                              <small className="cg-pagamento-renova" style={{ color: '#059669' }}>
                                <i className="fas fa-shield-alt"></i> Ativa (30 dias)
                              </small>
                            )}
                          </div>
                        ) : c.dataPagamento ? (
                          <div className="cg-pagamento-cell">
                            <div className="cg-pagamento-top">
                              <span className="cg-pagamento-pago-tag" style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca' }}>
                                <i className="fas fa-times-circle"></i> Expirado
                              </span>
                              <span className={`cg-metodo-badge-mini ${String(c.metodoPagamento || '').toLowerCase().includes('pix') ? 'pix' : 'cartao'}`}>
                                {String(c.metodoPagamento || '').toLowerCase().includes('pix') ? (
                                  <><i className="fas fa-qrcode"></i> PIX</>
                                ) : (
                                  <><i className="fas fa-credit-card"></i> Cartão</>
                                )}
                              </span>
                            </div>
                            {c.dataProximaCobranca && (
                              <small style={{ color: '#dc2626', fontSize: '0.68rem', fontWeight: 700 }}>
                                <i className="fas fa-calendar-times"></i> Venceu {formatarDataExibicao(c.dataProximaCobranca)}
                              </small>
                            )}
                          </div>
                        ) : (
                          <span className="cg-teste-na">—</span>
                        )}
                      </td>
                      <td className="cg-cell-actions">
                        {c.status !== 'admin' ? (
                          <div className="cg-actions-group">
                            {c.telefone && (
                              <button 
                                type="button"
                                onClick={() => handleChamarWhatsApp(c)}
                                className="cg-btn-whatsapp-direct"
                                title={`Chamar no WhatsApp (${c.telefone})`}
                              >
                                <i className="fab fa-whatsapp"></i>
                              </button>
                            )}
                            {c.isDuplicado && (
                              <button 
                                className="cg-btn-merge"
                                onClick={() => unificarContasDuplicadas(c.email)}
                                title="Unificar contas duplicadas deste e-mail"
                              >
                                <i className="fas fa-link"></i>
                              </button>
                            )}
                            <button 
                              className="cg-btn-impersonate" 
                              onClick={() => entrarModoSuporte(c)}
                              title="Acessar conta em Modo Suporte (Livre Acesso)"
                            >
                              <i className="fas fa-rocket"></i> <span>Acessar</span>
                            </button>
                            <button 
                              className="cg-btn-support" 
                              onClick={() => abrirVisualizadorSuporte(c)}
                              title="Visualizar Conta e Dados da Empresa"
                            >
                              <i className="fas fa-eye"></i>
                            </button>
                            <button 
                              className="cg-btn-edit" 
                              onClick={() => abrirEdicao(c)}
                              title="Editar Cadastro/Plano"
                            >
                              <i className="fas fa-edit"></i>
                            </button>
                            <button 
                              className="cg-btn-delete" 
                              onClick={() => confirmarExclusao(c.uid, c.nomeExibicao)}
                              title="Excluir Empresa"
                            >
                              <i className="fas fa-trash-alt"></i>
                            </button>
                          </div>
                        ) : (
                          <span className="cg-admin-na">
                            <i className="fas fa-shield-alt"></i> Conta Master
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Mobile Cards View */}
            <div className="cg-mobile-cards-list">
              {clientesFiltrados.length === 0 ? (
                <div className="cg-empty-mobile">
                  <i className="fas fa-inbox"></i>
                  <p>Nenhuma empresa encontrada com os filtros selecionados.</p>
                </div>
              ) : (
                clientesFiltrados.map(c => (
                  <div className={`cg-mobile-client-card ${c.isNovo ? 'card-novo' : ''} ${c.status === 'teste' && c.diasRestantes <= 2 ? 'card-vencendo' : ''}`} key={c.uid}>
                    <div className="cg-mcard-header">
                      <div className="cg-mcard-user">
                        <div className="cg-avatar">{(c.nomeExibicao || '?')[0].toUpperCase()}</div>
                        <div className="cg-mcard-titles">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong className="cg-mcard-name">{c.nomeExibicao}</strong>
                            {c.isNovo && (
                              <span className="cg-badge-novo" title={`Cliente novo! Cadastrado ${c.rotuloNovo.toLowerCase()}`}>
                                ✨ NOVO • {c.rotuloNovo}
                              </span>
                            )}
                          </div>
                          {c.isDuplicado && (
                            <span style={{
                              background: '#fef3c7',
                              color: '#b45309',
                              border: '1px solid #fcd34d',
                              borderRadius: '6px',
                              fontSize: '0.62rem',
                              fontWeight: '700',
                              padding: '1px 5px',
                              display: 'inline-block',
                              width: 'fit-content'
                            }}>
                              ⚠️ E-mail Duplicado
                            </span>
                          )}
                          {c.nomeCompleto && c.nomeCompleto !== c.nomeExibicao && (
                            <small className="cg-mcard-subname">{c.nomeCompleto}</small>
                          )}
                        </div>
                      </div>
                      <div className="cg-mcard-badge-box">
                        {getStatusBadge(c.status)}
                      </div>
                    </div>

                    <div className="cg-mcard-body">
                      <div className="cg-mcard-row">
                        <span className="cg-mcard-lbl"><i className="fas fa-envelope"></i> Email:</span>
                        <span className="cg-mcard-val-email">{c.email}</span>
                      </div>

                      {c.telefone && (
                        <div className="cg-mcard-row">
                          <span className="cg-mcard-lbl"><i className="fab fa-whatsapp"></i> Zap:</span>
                          <span className="cg-mcard-val" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {c.telefone}
                            <button
                              type="button"
                              onClick={() => handleChamarWhatsApp(c)}
                              className="cg-btn-whatsapp-direct"
                              style={{ width: '26px', height: '26px', fontSize: '12px', padding: 0, border: 'none', cursor: 'pointer', background: '#dcfce7', color: '#16a34a', borderRadius: '6px' }}
                              title="Chamar no WhatsApp com mensagem contextualizada"
                            >
                              <i className="fab fa-whatsapp"></i>
                            </button>
                          </span>
                        </div>
                      )}

                      <div className="cg-mcard-row">
                        <span className="cg-mcard-lbl"><i className="fas fa-id-card"></i> Doc:</span>
                        <span className="cg-mcard-val">{c.documento || '—'} <small>({c.tipoPessoa === 'PJ' ? 'CNPJ' : 'CPF'})</small></span>
                      </div>

                      {/* CAIXA DE PLANO & VIGÊNCIA DE TESTE */}
                      <div className="cg-mcard-plan-box">
                        <div className="cg-mcard-plan-header">
                          <div className="cg-mcard-plan-item">
                            <span className="cg-mcard-plan-lbl"><i className="fas fa-crown"></i> Plano:</span>
                            <span className="cg-plano-tag">{c.nomePlano}</span>
                            {c.status !== 'admin' && typeof c.diasSemAtividade === 'number' && (
                              <span style={{ fontSize: '10px', fontWeight: '750', color: c.diasSemAtividade >= 15 ? '#dc2626' : c.diasSemAtividade >= 7 ? '#ea580c' : '#10b981' }}>
                                {c.diasSemAtividade === 0 ? '🟢 Hoje' : `${c.diasSemAtividade}d sem uso`}
                              </span>
                            )}
                          </div>
                          <div className="cg-mcard-plan-item" style={{ textAlign: 'right', alignItems: 'center' }}>
                            <span className="cg-mcard-plan-lbl"><i className="far fa-calendar-alt"></i> Cad:</span>
                            <span className="cg-mcard-date-val">
                              {c.dataCadastroExibida}
                              {c.isNovo && <span className="cg-mcard-tag-novo">{c.rotuloNovo}</span>}
                            </span>
                          </div>
                        </div>

                        {c.status === 'teste' ? (
                          <div className={`cg-mcard-trial-gauge ${c.diasRestantes <= 2 ? 'is-expiring' : ''}`}>
                            <div className="cg-trial-gauge-header">
                              <span className="cg-trial-gauge-title">
                                <i className="fas fa-hourglass-half"></i> Período de Teste
                              </span>
                              <span className="cg-trial-gauge-days">
                                {c.diasRestantes <= 0 ? '⚠️ Período Vencido' : `⏳ ${c.diasRestantes} dias restantes`}
                              </span>
                            </div>
                            <div className="cg-trial-progress-bar">
                              <div 
                                className="cg-trial-progress-fill" 
                                style={{ 
                                  width: `${Math.min(100, Math.max(0, (((c.totalDiasTeste || 7) - c.diasRestantes) / (c.totalDiasTeste || 7)) * 100))}%`,
                                  background: c.diasRestantes <= 2 
                                    ? 'linear-gradient(90deg, #f97316, #dc2626)' 
                                    : 'linear-gradient(90deg, #f59e0b, #d97706)'
                                }}
                              ></div>
                            </div>
                          </div>
                        ) : c.isCortesia ? (
                          <div className="cg-mcard-payment-box" style={{ background: '#faf5ff', borderColor: '#d8b4fe' }}>
                            <div className="cg-mcard-payment-top">
                              <span className="cg-mcard-payment-pago" style={{ color: '#7e22ce' }}>
                                <i className="fas fa-gift"></i> Cortesia VIP (Presente)
                              </span>
                              <span className="cg-metodo-badge-mini" style={{ background: '#f3e8ff', color: '#6b21a8', border: '1px solid #d8b4fe' }}>
                                R$ 0,00
                              </span>
                            </div>
                            <small className="cg-mcard-payment-renova" style={{ color: '#6b21a8' }}>
                              <i className="fas fa-calendar-check"></i> Sem cobrança · Válida até {formatarDataExibicao(c.dataProximaCobranca || c.dataFimTeste)}
                            </small>
                          </div>
                        ) : c.isAssinantePago ? (
                          <div className="cg-mcard-payment-box">
                            <div className="cg-mcard-payment-top">
                              <span className="cg-mcard-payment-pago">
                                <i className="fas fa-check-circle"></i> Quitado: {c.dataPagamento ? formatarDataExibicao(c.dataPagamento) : 'Pago'}
                              </span>
                              <span className={`cg-metodo-badge-mini ${String(c.metodoPagamento || '').toLowerCase().includes('pix') ? 'pix' : 'cartao'}`}>
                                {String(c.metodoPagamento || '').toLowerCase().includes('pix') ? 'PIX' : 'Cartão'}
                              </span>
                            </div>
                            {c.dataProximaCobranca ? (
                              <small className="cg-mcard-payment-renova">
                                <i className="fas fa-sync-alt"></i> Próxima Cobrança: {formatarDataExibicao(c.dataProximaCobranca)}
                              </small>
                            ) : (
                              <small className="cg-mcard-payment-renova" style={{ color: '#059669' }}>
                                <i className="fas fa-shield-alt"></i> Assinatura Ativa (30 dias)
                              </small>
                            )}
                          </div>
                        ) : c.dataPagamento ? (
                          <div className="cg-mcard-payment-box" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
                            <div className="cg-mcard-payment-top">
                              <span className="cg-mcard-payment-pago" style={{ color: '#dc2626' }}>
                                <i className="fas fa-times-circle"></i> Expirado: {formatarDataExibicao(c.dataPagamento)}
                              </span>
                              <span className={`cg-metodo-badge-mini ${String(c.metodoPagamento || '').toLowerCase().includes('pix') ? 'pix' : 'cartao'}`}>
                                {String(c.metodoPagamento || '').toLowerCase().includes('pix') ? 'PIX' : 'Cartão'}
                              </span>
                            </div>
                            {c.dataProximaCobranca && (
                              <small className="cg-mcard-payment-renova" style={{ color: '#dc2626', fontWeight: 700 }}>
                                <i className="fas fa-calendar-times"></i> Venceu em: {formatarDataExibicao(c.dataProximaCobranca)}
                              </small>
                            )}
                          </div>
                        ) : (c.dataFimTeste && c.status === 'ativo') ? (
                          <div className="cg-mcard-vip-box">
                            <div className="cg-mcard-payment-top">
                              <span className="cg-mcard-vip-pago"><i className="fas fa-award"></i> Cortesia VIP</span>
                            </div>
                            <small className="cg-mcard-payment-renova">Válido até: {formatarDataExibicao(c.dataFimTeste)}</small>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {c.status !== 'admin' && (
                      <div className="cg-mcard-actions-wrapper">
                        {/* Botão Primário: Acessar Conta com livre acesso */}
                        <button 
                          type="button"
                          className="cg-btn-mcard-access-primary" 
                          onClick={() => entrarModoSuporte(c)}
                          title="Acessar conta em Modo Suporte (Livre Acesso)"
                        >
                          <i className="fas fa-rocket"></i>
                          <span>Acessar Conta</span>
                          <i className="fas fa-arrow-right cg-btn-access-arrow"></i>
                        </button>

                        {/* Linha de Ações Secundárias Simétricas */}
                        <div className="cg-mcard-secondary-actions">
                          {c.telefone && (
                            <button
                              type="button"
                              className="cg-btn-mcard-action cg-action-whatsapp"
                              onClick={() => handleChamarWhatsApp(c)}
                              title={`Chamar no WhatsApp (${c.telefone})`}
                            >
                              <i className="fab fa-whatsapp"></i>
                              <span>Zap</span>
                            </button>
                          )}

                          <button 
                            type="button"
                            className="cg-btn-mcard-action cg-action-support" 
                            onClick={() => abrirVisualizadorSuporte(c)}
                            title="Visualizar Conta e Dados da Empresa"
                          >
                            <i className="fas fa-eye"></i>
                            <span>Ver Conta</span>
                          </button>

                          <button 
                            type="button"
                            className="cg-btn-mcard-action cg-action-edit" 
                            onClick={() => abrirEdicao(c)}
                            title="Editar Cadastro / Plano"
                          >
                            <i className="fas fa-edit"></i>
                            <span>Editar</span>
                          </button>

                          {c.isDuplicado && (
                            <button 
                              type="button"
                              className="cg-btn-mcard-action cg-action-merge" 
                              onClick={() => unificarContasDuplicadas(c.email)}
                              title="Unificar contas deste e-mail"
                            >
                              <i className="fas fa-link"></i>
                              <span>Unificar</span>
                            </button>
                          )}

                          <button 
                            type="button"
                            className="cg-btn-mcard-delete" 
                            onClick={() => confirmarExclusao(c.uid, c.nomeExibicao)}
                            title="Excluir Empresa"
                          >
                            <i className="fas fa-trash-alt"></i>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* MODAL DE EDIÇÃO DO CLIENTE / CONTROLE MASTER DA CONTA (REDESENHADO E ORGANIZADO) */}
          {modalAberto && membroEdicao && (() => {
            const ehSuspensoModal = membroEdicao.status === 'suspenso' || membroEdicao.statusConta === 'suspenso';
            const ehCortesiaAtual = Boolean(
              membroEdicao.assinaturaAtiva && (
                membroEdicao.isCortesia === true ||
                membroEdicao.plano === 'cortesia' ||
                membroEdicao.statusPagamentoVulso === 'cortesia' ||
                String(membroEdicao.metodoPagamento || '').toLowerCase().includes('cortesia')
              )
            );
            const ehPagoAtual = Boolean(membroEdicao.assinaturaAtiva && !ehCortesiaAtual);
            const ehBloqueadoAtual = Boolean(
              !membroEdicao.assinaturaAtiva &&
              (membroEdicao.statusAssinatura === 'cancelada' || membroEdicao.statusConta === 'bloqueado')
            );
            const modoAcesso = ehCortesiaAtual ? 'cortesia' : ehPagoAtual ? 'pago' : ehBloqueadoAtual ? 'bloqueado' : 'teste';
            const planoAtualOpt = resolverPlanoOption(membroEdicao.planoId);
            const nomePlanoResumo = planoAtualOpt ? planoAtualOpt.nome : 'Nenhum plano escolhido';
            const dataVigenciaResumo = membroEdicao.dataProximaCobranca
              ? formatarDataExibicao(membroEdicao.dataProximaCobranca)
              : '—';
            const dataFimTesteResumo = membroEdicao.dataFimTeste
              ? formatarDataExibicao(membroEdicao.dataFimTeste)
              : '—';

            return createPortal(
              <div className="cg-portal-root">
                <div className="cg-modal-overlay" onClick={() => setModalAberto(false)}>
                  <div className="cg-modal-content cg-client-edit-modal cg-client-studio-modal" onClick={e => e.stopPropagation()}>
                    
                    {/* TOPO DO MODAL */}
                    <div className="cg-modal-header cg-mb-edit-header">
                      <div className="cg-mb-edit-header-left">
                        <h2><i className="fas fa-wallet"></i> Gestão Financeira & Planos</h2>
                        <span className={`cg-mb-edit-status-pill ${modoAcesso === 'cortesia' ? 'sugestao' : modoAcesso === 'pago' ? 'oficial' : 'privado'}`}>
                          {modoAcesso === 'cortesia'
                            ? `🎁 Cortesia VIP${planoAtualOpt ? ` · ${planoAtualOpt.nome}` : ''}`
                            : modoAcesso === 'pago'
                              ? `✓ Pagante${planoAtualOpt ? ` · ${planoAtualOpt.nome}` : ''}`
                              : modoAcesso === 'bloqueado'
                                ? '🚫 Bloqueado'
                                : '⏳ Período de Teste'}
                        </span>
                      </div>
                      <button type="button" className="cg-modal-close" onClick={() => setModalAberto(false)} title="Fechar">
                        <i className="fas fa-times"></i>
                      </button>
                    </div>

                    <form onSubmit={salvarEdicao} className="cg-mb-edit-form">
                      <div className="cg-modal-body cg-client-fin-body">
                        {/* FAIXA SUPERIOR COMPACTA: IDENTIDADE + AÇÕES DE SUPORTE (1 ÚNICA LINHA, ZERO ROLAGEM) */}
                        <div className="cg-client-top-strip">
                          <div className="cg-client-top-id">
                            <div className="cg-client-hero-avatar">
                              {(membroEdicao.nomeExibicao || '?')[0].toUpperCase()}
                            </div>
                            <div className="cg-client-identity-info">
                              <div className="cg-client-identity-top">
                                <strong>{membroEdicao.nomeExibicao}</strong>
                                {membroEdicao.isNovo && (
                                  <span className="cg-badge-novo">✨ NOVO • {membroEdicao.rotuloNovo}</span>
                                )}
                                {membroEdicao.nomeEmpresaEquipe && (
                                  <span className="cg-team-owner-pill" title="Funcionário vinculado: a assinatura principal pertence à empresa titular">
                                    <i className="fas fa-users"></i> Equipe {membroEdicao.nomeEmpresaEquipe}
                                  </span>
                                )}
                              </div>
                              <div className="cg-client-sub-meta">
                                <span>{membroEdicao.email}</span>
                                <span>•</span>
                                <span><i className="fas fa-lock" style={{ fontSize: '9.5px' }}></i> Cadastro {formatarDataExibicao(membroEdicao.dataCadastro)}</span>
                                {membroEdicao.documento && membroEdicao.documento !== '—' && (
                                  <>
                                    <span>•</span>
                                    <span>{membroEdicao.documento}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="cg-client-top-actions">
                            <button
                              type="button"
                              className="cg-sup-btn primary"
                              onClick={() => entrarModoSuporte(membroEdicao)}
                              title="Entrar na conta desta empresa em Modo Suporte"
                            >
                              <i className="fas fa-rocket"></i> Acessar
                            </button>
                            <button
                              type="button"
                              className="cg-sup-btn whatsapp"
                              onClick={() => handleChamarWhatsApp(membroEdicao)}
                              title="Chamar no WhatsApp"
                            >
                              <i className="fab fa-whatsapp"></i>
                            </button>
                            <button
                              type="button"
                              className="cg-sup-btn"
                              onClick={() => handleEnviarRedefinicaoSenha(membroEdicao.email)}
                              disabled={enviandoEmailSenha}
                              title="Enviar link de redefinição de senha"
                            >
                              <i className={`fas ${enviandoEmailSenha ? 'fa-spinner fa-spin' : 'fa-key'}`}></i>
                            </button>
                            <button
                              type="button"
                              className="cg-sup-btn violet"
                              onClick={handleSincronizarAcesso}
                              disabled={salvando}
                              title="Sincronizar acesso entre contas duplicadas do mesmo e-mail"
                            >
                              <i className="fas fa-sync-alt"></i>
                            </button>
                          </div>
                        </div>

                        {/* CORPO PRINCIPAL EM 2 COLUNAS EQUILIBRADAS (100% FINANCEIRO & PLANOS · ZERO ESPAÇO VAZIO) */}
                        <div className="cg-client-fin-grid">
                          {/* COLUNA ESQUERDA: MODALIDADE DE ACESSO & ESCOLHA DE PLANO */}
                          <div className="cg-client-fin-col">
                            {ehSuspensoModal ? (
                              <div className="cg-suspended-management-card">
                                <div className="cg-suspended-card-header">
                                  <div className="cg-suspended-card-header-left">
                                    <i className="fas fa-pause-circle"></i>
                                    <h3>Gestão de Conta Suspensa</h3>
                                  </div>
                                  <span className="cg-suspended-badge-timer">
                                    <i className="fas fa-clock"></i> 6 Meses Inativo
                                  </span>
                                </div>

                                <p className="cg-suspended-card-desc">
                                  Conta suspensa por inatividade prolongada (180+ dias). Os dados continuam preservados temporariamente.
                                </p>

                                {membroEdicao.ultimoAvisoInatividade && (
                                  <div className="cg-client-info-chip">
                                    <i className="fas fa-paper-plane"></i>
                                    Aviso enviado em {formatarDataExibicao(membroEdicao.ultimoAvisoInatividade)}
                                  </div>
                                )}

                                <div className="cg-suspended-actions-list">
                                  <div className="cg-suspended-plan-picker">
                                    <div className="cg-suspended-plan-label">
                                      <span><i className="fas fa-gift" style={{ color: '#9333ea' }}></i> Reativar com Cortesia VIP (30 dias):</span>
                                    </div>
                                    <select
                                      value={membroEdicao.planoId || opcoesPlanosAdmin[0]?.id || 'plano_basico'}
                                      onChange={e => setMembroEdicao({ ...membroEdicao, planoId: e.target.value })}
                                      className="cg-select-plano-reativacao"
                                    >
                                      {opcoesPlanosAdmin.map(p => (
                                        <option key={p.id} value={p.id}>
                                          {p.nome}{p.preco ? ` (R$ ${p.preco}/mês)` : ''}
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      className="cg-btn-suspended-action reactivate-vip"
                                      onClick={handleReativarComPlanoPago}
                                      disabled={salvando}
                                    >
                                      <i className="fas fa-gift"></i>
                                      <div className="cg-action-texts">
                                        <strong>Reativar com Cortesia VIP (30 dias)</strong>
                                        <small>Remove suspensão e libera acesso no plano acima sem cobrança</small>
                                      </div>
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    className="cg-btn-suspended-action reactivate"
                                    onClick={handleReativarContaSuspensa}
                                    disabled={salvando}
                                  >
                                    <i className="fas fa-redo-alt"></i>
                                    <div className="cg-action-texts">
                                      <strong>Reativar com Degustação (+7 Dias)</strong>
                                      <small>Restaura status ativo com 7 dias de avaliação</small>
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    className="cg-btn-suspended-action notify"
                                    onClick={handleEnviarAvisoSuspensao}
                                    disabled={enviandoAvisoInatividade}
                                  >
                                    <i className={`fas ${enviandoAvisoInatividade ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`}></i>
                                    <div className="cg-action-texts">
                                      <strong>{enviandoAvisoInatividade ? 'Enviando E-mail...' : 'Enviar E-mail de Aviso de Suspensão'}</strong>
                                      <small>Aviso oficial de carência de 30 dias antes da exclusão</small>
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    className="cg-btn-suspended-action delete"
                                    onClick={handleExcluirDefinitivoModal}
                                  >
                                    <i className="fas fa-trash-alt"></i>
                                    <div className="cg-action-texts">
                                      <strong>Excluir Definitivamente</strong>
                                      <small>Remove autenticação e dados mantendo cartório anti-burla</small>
                                    </div>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="cg-access-control-card cg-equal-card">
                                <div className="cg-access-card-head">
                                  <h3><i className="fas fa-shield-alt"></i> Plano & Liberação Financeira</h3>
                                  <span>Selecione a modalidade</span>
                                </div>

                                <div className="cg-access-modes-grid">
                                  <button
                                    type="button"
                                    className={`cg-mode-btn cortesia ${modoAcesso === 'cortesia' ? 'active' : ''}`}
                                    onClick={aplicarPresetVip}
                                  >
                                    <i className="fas fa-gift"></i>
                                    <strong>Cortesia VIP</strong>
                                    <small>Presente · R$ 0</small>
                                  </button>

                                  <button
                                    type="button"
                                    className={`cg-mode-btn pago ${modoAcesso === 'pago' ? 'active' : ''}`}
                                    onClick={aplicarPresetPago}
                                  >
                                    <i className="fas fa-check-circle"></i>
                                    <strong>Pagante Real</strong>
                                    <small>PIX / Cartão</small>
                                  </button>

                                  <button
                                    type="button"
                                    className={`cg-mode-btn teste ${modoAcesso === 'teste' ? 'active' : ''}`}
                                    onClick={aplicarPresetTeste}
                                  >
                                    <i className="fas fa-hourglass-half"></i>
                                    <strong>Em Teste</strong>
                                    <small>Degustação</small>
                                  </button>

                                  <button
                                    type="button"
                                    className={`cg-mode-btn bloqueado ${modoAcesso === 'bloqueado' ? 'active' : ''}`}
                                    onClick={aplicarPresetBloquear}
                                  >
                                    <i className="fas fa-ban"></i>
                                    <strong>Bloqueado</strong>
                                    <small>Sem acesso</small>
                                  </button>
                                </div>

                                {modoAcesso === 'cortesia' && (
                                  <div className="cg-mode-detail-panel cortesia">
                                    <div className="cg-mode-detail-title">
                                      <span>1. Qual plano oferecer na Cortesia?</span>
                                      {membroEdicao.planoAnteriorId && (
                                        <button
                                          type="button"
                                          className={`cg-keep-prev-plan-chip ${membroEdicao.planoId === membroEdicao.planoAnteriorId ? 'active' : ''}`}
                                          onClick={() => setMembroEdicao({ ...membroEdicao, planoId: membroEdicao.planoAnteriorId })}
                                        >
                                          <i className="fas fa-history"></i> Manter anterior ({membroEdicao.planoAnteriorNome})
                                        </button>
                                      )}
                                    </div>

                                    {!membroEdicao.planoId && (
                                      <div className="cg-plan-pick-alert">
                                        <i className="fas fa-hand-pointer"></i> Escolha abaixo qual plano deseja oferecer como presente:
                                      </div>
                                    )}

                                    <div className="cg-plan-cards-picker">
                                      {opcoesPlanosAdmin.map(p => {
                                        const ativo = membroEdicao.planoId === p.id;
                                        const eraAnterior = membroEdicao.planoAnteriorId === p.id;
                                        return (
                                          <button
                                            key={p.id}
                                            type="button"
                                            className={`cg-plan-pick-card ${ativo ? 'active cortesia' : ''}`}
                                            onClick={() => setMembroEdicao({ ...membroEdicao, planoId: p.id })}
                                          >
                                            <div className="cg-plan-pick-top">
                                              <strong>{p.nome}</strong>
                                              {eraAnterior && <span className="cg-plan-prev-tag">Anterior</span>}
                                            </div>
                                            <span className="cg-plan-pick-price">
                                              {ativo ? '🎁 R$ 0,00 (Cortesia)' : (p.preco ? `Ref. R$ ${p.preco}/mês` : 'Selecionar')}
                                            </span>
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <div className="cg-mode-duration-row">
                                      <div className="cg-form-group" style={{ flex: 1, margin: 0 }}>
                                        <label>2. Cortesia válida até:</label>
                                        <input
                                          type="date"
                                          className="cg-form-input"
                                          value={formatarDataParaInput(membroEdicao.dataProximaCobranca)}
                                          onChange={e => setMembroEdicao({ ...membroEdicao, dataProximaCobranca: e.target.value })}
                                        />
                                      </div>
                                      <div className="cg-duration-pills-col">
                                        <label>Atalhos:</label>
                                        <div className="cg-duration-pills">
                                          {[15, 30, 60, 90].map(d => (
                                            <button
                                              key={d}
                                              type="button"
                                              className="cg-dur-pill"
                                              onClick={() => aplicarDuracaoCortesia(d)}
                                            >
                                              {d}d
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {modoAcesso === 'pago' && (
                                  <div className="cg-mode-detail-panel pago">
                                    <div className="cg-mode-detail-title">
                                      <span>1. Plano Contratado (Pagante Real)</span>
                                    </div>

                                    <div className="cg-plan-cards-picker">
                                      {opcoesPlanosAdmin.map(p => {
                                        const ativo = membroEdicao.planoId === p.id;
                                        const precoNum = p.preco ? Number(String(p.preco).replace(',', '.')) || 0 : 0;
                                        return (
                                          <button
                                            key={p.id}
                                            type="button"
                                            className={`cg-plan-pick-card ${ativo ? 'active pago' : ''}`}
                                            onClick={() => setMembroEdicao({
                                              ...membroEdicao,
                                              planoId: p.id,
                                              valorAssinatura: precoNum > 0 ? precoNum : membroEdicao.valorAssinatura
                                            })}
                                          >
                                            <div className="cg-plan-pick-top">
                                              <strong>{p.nome}</strong>
                                            </div>
                                            <span className="cg-plan-pick-price">
                                              {p.preco ? `R$ ${p.preco}/mês` : 'Ativo'}
                                            </span>
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <div className="cg-form-row-2" style={{ marginTop: '6px' }}>
                                      <div className="cg-form-group" style={{ margin: 0 }}>
                                        <label>Forma de Pagamento</label>
                                        <select
                                          className="cg-form-select"
                                          value={membroEdicao.metodoPagamento && membroEdicao.metodoPagamento !== 'Cortesia' ? membroEdicao.metodoPagamento : 'PIX'}
                                          onChange={e => setMembroEdicao({ ...membroEdicao, metodoPagamento: e.target.value })}
                                        >
                                          <option value="PIX">PIX</option>
                                          <option value="Cartão de Crédito">Cartão de Crédito</option>
                                          <option value="Boleto Bancário">Boleto Bancário</option>
                                        </select>
                                      </div>
                                      <div className="cg-form-group" style={{ margin: 0 }}>
                                        <label>Próxima Cobrança / Vigência</label>
                                        <input
                                          type="date"
                                          className="cg-form-input"
                                          value={formatarDataParaInput(membroEdicao.dataProximaCobranca)}
                                          onChange={e => setMembroEdicao({ ...membroEdicao, dataProximaCobranca: e.target.value })}
                                        />
                                      </div>
                                    </div>

                                    {/* 🔗 GERADOR DE LINK OFICIAL DE PAGAMENTO MERCADO PAGO (PIX / CARTÃO / BOLETO) */}
                                    <div className="cg-paylink-box">
                                      <div className="cg-paylink-top">
                                        <div className="cg-paylink-info">
                                          <strong><i className="fas fa-link"></i> Link de Cobrança Mercado Pago</strong>
                                          <small>Envie para o cliente pagar via PIX, Cartão ou Boleto (liberação automática).</small>
                                        </div>
                                        <button
                                          type="button"
                                          className="cg-btn-gen-paylink"
                                          onClick={handleGerarLinkPagamentoCliente}
                                          disabled={gerandoLinkPagamento || !membroEdicao.planoId}
                                          title="Gera um link oficial do Mercado Pago para o plano selecionado acima"
                                        >
                                          {gerandoLinkPagamento ? (
                                            <><i className="fas fa-spinner fa-spin"></i> Gerando...</>
                                          ) : (
                                            <><i className="fas fa-bolt"></i> {linkPagamentoGerado ? 'Gerar Novo Link' : 'Gerar Link'}</>
                                          )}
                                        </button>
                                      </div>

                                      {linkPagamentoGerado && (
                                        <div className="cg-paylink-result">
                                          <div className="cg-paylink-url-row">
                                            <span className="cg-paylink-meta-tag">
                                              {linkPagamentoGerado.planoNome} · R$ {Number(linkPagamentoGerado.valor || 0).toFixed(2).replace('.', ',')}
                                            </span>
                                            <input
                                              type="text"
                                              readOnly
                                              className="cg-paylink-input"
                                              value={linkPagamentoGerado.link}
                                              onFocus={e => e.target.select()}
                                            />
                                          </div>
                                          <div className="cg-paylink-actions">
                                            <button type="button" className="cg-pl-btn" onClick={handleCopiarLinkPagamento}>
                                              <i className={`fas ${linkPagamentoCopiado ? 'fa-check' : 'fa-copy'}`}></i>
                                              {linkPagamentoCopiado ? 'Copiado!' : 'Copiar Link'}
                                            </button>
                                            <button type="button" className="cg-pl-btn zap" onClick={handleEnviarLinkPagamentoWhatsApp}>
                                              <i className="fab fa-whatsapp"></i> Enviar no WhatsApp
                                            </button>
                                            <a
                                              href={linkPagamentoGerado.link}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="cg-pl-btn"
                                              title="Abrir link do Mercado Pago em nova guia"
                                            >
                                              <i className="fas fa-external-link-alt"></i>
                                            </a>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {modoAcesso === 'teste' && (
                                  <div className="cg-mode-detail-panel teste">
                                    <div className="cg-mode-duration-row">
                                      <div className="cg-form-group" style={{ flex: 1, margin: 0 }}>
                                        <label>Término do Período de Teste:</label>
                                        <input
                                          type="date"
                                          className="cg-form-input"
                                          value={formatarDataParaInput(membroEdicao.dataFimTeste)}
                                          onChange={e => setMembroEdicao({ ...membroEdicao, dataFimTeste: e.target.value })}
                                        />
                                      </div>
                                      <div className="cg-duration-pills-col">
                                        <label>Prorrogar:</label>
                                        <div className="cg-duration-pills">
                                          <button type="button" className="cg-dur-pill" onClick={() => prorrogarTesteDias(7)}>+7d</button>
                                          <button type="button" className="cg-dur-pill" onClick={() => prorrogarTesteDias(15)}>+15d</button>
                                          <button type="button" className="cg-dur-pill" onClick={() => prorrogarTesteDias(30)}>+30d</button>
                                          <button type="button" className="cg-dur-pill reset" onClick={resetarTesteHoje}>Hoje +7d</button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {modoAcesso === 'bloqueado' && (
                                  <div className="cg-mode-detail-panel bloqueado">
                                    <i className="fas fa-lock"></i>
                                    <span>Esta empresa ficará bloqueada ao salvar e verá a tela de assinatura até contratar um plano ou receber nova liberação.</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* COLUNA DIREITA: RESUMO FINANCEIRO + OBSERVAÇÃO INTERNA (MESMA ALTURA, ZERO ESPAÇO VAZIO) */}
                          <div className="cg-client-fin-col">
                            <div className={`cg-save-summary-card cg-equal-card mode-${modoAcesso}`}>
                              <div className="cg-save-summary-head">
                                <i className={`fas ${modoAcesso === 'cortesia' ? 'fa-gift' : modoAcesso === 'pago' ? 'fa-check-circle' : modoAcesso === 'bloqueado' ? 'fa-ban' : 'fa-hourglass-half'}`}></i>
                                <strong>Resumo Financeiro & Vigência</strong>
                              </div>

                              <div className="cg-save-summary-rows">
                                <div className="cg-sum-row">
                                  <span>Modalidade</span>
                                  <strong>
                                    {modoAcesso === 'cortesia'
                                      ? '🎁 Cortesia VIP'
                                      : modoAcesso === 'pago'
                                        ? '💳 Pagante Real'
                                        : modoAcesso === 'bloqueado'
                                          ? '🚫 Bloqueado'
                                          : '⏳ Em Teste'}
                                  </strong>
                                </div>
                                {(modoAcesso === 'cortesia' || modoAcesso === 'pago') && (
                                  <div className="cg-sum-row">
                                    <span>Plano Liberado</span>
                                    <strong>{nomePlanoResumo}</strong>
                                  </div>
                                )}
                                <div className="cg-sum-row">
                                  <span>Cobrança</span>
                                  <strong>
                                    {modoAcesso === 'cortesia'
                                      ? 'R$ 0,00 (Sem cobrança)'
                                      : modoAcesso === 'pago'
                                        ? `${membroEdicao.metodoPagamento || 'PIX'} · R$ ${Number(membroEdicao.valorAssinatura || 0).toFixed(2).replace('.', ',')}`
                                        : modoAcesso === 'teste'
                                          ? 'R$ 0,00 (Degustação)'
                                          : 'Inativa'}
                                  </strong>
                                </div>
                                <div className="cg-sum-row">
                                  <span>{modoAcesso === 'teste' ? 'Fim do Teste' : 'Vigência até'}</span>
                                  <strong>{modoAcesso === 'teste' ? dataFimTesteResumo : modoAcesso === 'bloqueado' ? 'Expirada' : dataVigenciaResumo}</strong>
                                </div>
                                <div className="cg-sum-row">
                                  <span>1º Cadastro</span>
                                  <strong>🔒 {formatarDataExibicao(membroEdicao.dataCadastro)}</strong>
                                </div>
                              </div>

                              <div className="cg-fin-note-box">
                                <label>Observação Interna (motivo da cortesia / acordo):</label>
                                <textarea
                                  rows={2}
                                  className="cg-fin-note-textarea"
                                  placeholder="Ex: Cortesia 30d para teste de implantação, acordo anual via PIX..."
                                  value={membroEdicao.observacaoAdmin || ''}
                                  onChange={e => setMembroEdicao({ ...membroEdicao, observacaoAdmin: e.target.value })}
                                />
                              </div>

                              <button
                                type="button"
                                className="cg-toggle-cadastral-btn"
                                onClick={() => setMostrarDadosCadastraisEdicao(prev => !prev)}
                              >
                                <i className={`fas ${mostrarDadosCadastraisEdicao ? 'fa-chevron-up' : 'fa-id-card'}`}></i>
                                {mostrarDadosCadastraisEdicao ? 'Ocultar dados cadastrais' : 'Editar nome / WhatsApp / CPF'}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* GAVETA OPCIONAL (RECOLHIDA POR PADRÃO) PARA CORRIGIR DADOS CADASTRAIS SÓ SE PRECISAR */}
                        {mostrarDadosCadastraisEdicao && (
                          <div className="cg-cadastral-drawer-inline">
                            <div className="cg-form-group">
                              <label>Nome Fantasia</label>
                              <input
                                type="text"
                                className="cg-form-input"
                                value={membroEdicao.nomeExibicao || ''}
                                onChange={e => setMembroEdicao({ ...membroEdicao, nomeExibicao: e.target.value })}
                                required
                              />
                            </div>
                            <div className="cg-form-group">
                              <label>Telefone / WhatsApp</label>
                              <input
                                type="text"
                                className="cg-form-input"
                                placeholder="(00) 00000-0000"
                                value={membroEdicao.telefone || ''}
                                onChange={e => setMembroEdicao({ ...membroEdicao, telefone: e.target.value })}
                              />
                            </div>
                            <div className="cg-form-group">
                              <label>CPF ou CNPJ</label>
                              <input
                                type="text"
                                className="cg-form-input"
                                value={membroEdicao.documento || ''}
                                onChange={e => setMembroEdicao({ ...membroEdicao, documento: e.target.value })}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="cg-modal-footer cg-mb-edit-footer">
                        <div className="cg-mb-edit-footer-left">
                          <span className="cg-footer-security-hint">
                            <i className="fas fa-shield-alt"></i> Data de cadastro bloqueada contra burla (E-mail + CPF/CNPJ)
                          </span>
                        </div>
                        <div className="cg-mb-edit-footer-right">
                          <button
                            type="button"
                            className="cg-btn-cancel"
                            onClick={() => setModalAberto(false)}
                            disabled={salvando}
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            className="cg-btn-save"
                            disabled={salvando}
                          >
                            {salvando ? <><i className="fas fa-spinner fa-spin"></i> Salvando...</> : <><i className="fas fa-check"></i> Salvar Alterações</>}
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>
                </div>
              </div>,
              document.body
            );
          })()}

          {/* MODAL DE VISUALIZAÇÃO DE CONTA / RESUMO EXECUTIVO */}
          {modalSuporteAberto && membroSuporte && createPortal(
            <div className="cg-modal-backdrop" onClick={() => setModalSuporteAberto(false)}>
              <div className="cg-modal-content support-modal-width" onClick={e => e.stopPropagation()}>
                <div className="cg-modal-header">
                  <div className="cg-modal-header-titles">
                    <h2 style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <span><i className="fas fa-id-card"></i> Visualizar Conta: {membroSuporte.nomeExibicao}</span>
                      {membroSuporte.isNovo && (
                        <span className="cg-badge-novo" title={`Cliente novo! Cadastrado ${membroSuporte.rotuloNovo.toLowerCase()}`}>
                          ✨ NOVO • {membroSuporte.rotuloNovo}
                        </span>
                      )}
                    </h2>
                    <span className="cg-modal-header-sub">Resumo executivo de acervo, locações e clientes cadastrados</span>
                  </div>
                  <button className="cg-modal-close" onClick={() => setModalSuporteAberto(false)}>
                    <i className="fas fa-times"></i>
                  </button>
                </div>

                {/* BOTÃO MODO SUPORTE NO TOPO DO MODAL */}
                <div className="cg-support-modal-top-action">
                  <button 
                    type="button" 
                    className="cg-btn-impersonate-modal-sup" 
                    onClick={() => entrarModoSuporte(membroSuporte)}
                  >
                    <i className="fas fa-rocket"></i> Acessar Toda a Loja Desta Empresa (Modo Suporte Completo)
                  </button>
                </div>

                <div className="cg-support-tabs-wrapper">
                  <button 
                    type="button" 
                    className={`cg-support-tab-nav-btn prev ${canScrollTabsLeft ? 'is-active' : 'is-disabled'}`}
                    onClick={() => scrollSupportTabs('left')}
                    title="Rolar abas para esquerda"
                    aria-label="Rolar abas para esquerda"
                  >
                    <i className="fas fa-chevron-left"></i>
                  </button>

                  <div 
                    className="cg-support-tabs"
                    ref={supportTabsRef}
                    onScroll={checkSupportTabsScroll}
                  >
                    <button 
                      className={`cg-support-tab-btn ${tabSuporteActive === 'resumo' ? 'active' : ''}`}
                      onClick={() => setTabSuporteActive('resumo')}
                    >
                      <i className="fas fa-info-circle"></i> Resumo Perfil
                    </button>
                    <button 
                      className={`cg-support-tab-btn ${tabSuporteActive === 'acervo' ? 'active' : ''}`}
                      onClick={() => setTabSuporteActive('acervo')}
                    >
                      <i className="fas fa-boxes"></i> Acervo ({dadosSuporte.estoque.length})
                    </button>
                    <button 
                      className={`cg-support-tab-btn ${tabSuporteActive === 'locacoes' ? 'active' : ''}`}
                      onClick={() => setTabSuporteActive('locacoes')}
                    >
                      <i className="fas fa-calendar-alt"></i> Locações/Pedidos ({dadosSuporte.locacoes.length})
                    </button>
                    <button 
                      className={`cg-support-tab-btn ${tabSuporteActive === 'clientes' ? 'active' : ''}`}
                      onClick={() => setTabSuporteActive('clientes')}
                    >
                      <i className="fas fa-users"></i> Clientes ({dadosSuporte.clientes.length})
                    </button>
                  </div>

                  <button 
                    type="button" 
                    className={`cg-support-tab-nav-btn next ${canScrollTabsRight ? 'has-more is-active' : 'is-disabled'}`}
                    onClick={() => scrollSupportTabs('right')}
                    title="Rolar abas para direita"
                    aria-label="Rolar abas para direita"
                  >
                    <i className="fas fa-chevron-right"></i>
                  </button>
                </div>

                <div className="cg-modal-form" style={{ minHeight: '380px' }}>
                  {loadingSuporte ? (
                    <div className="cg-support-tab-loading">
                      <i className="fas fa-spinner fa-spin"></i>
                      <p>Carregando dados da empresa...</p>
                    </div>
                  ) : (
                    <>
                      {/* TAB 1: RESUMO DO PERFIL */}
                      {tabSuporteActive === 'resumo' && (
                        <div className="cg-support-resumo-grid">
                          <div className="cg-support-kpi-subrow">
                            <div className="cg-support-subkpi">
                              <h4>Acervo Total</h4>
                              <span>{dadosSuporte.estoque.length}</span>
                            </div>
                            <div className="cg-support-subkpi">
                              <h4>Total Pedidos</h4>
                              <span>{dadosSuporte.locacoes.length}</span>
                            </div>
                            <div className="cg-support-subkpi">
                              <h4>Total Clientes</h4>
                              <span>{dadosSuporte.clientes.length}</span>
                            </div>
                          </div>

                          <div className="cg-support-details-card">
                            <h3>Informações Gerais</h3>
                            <table className="cg-support-details-table">
                              <tbody>
                                <tr>
                                  <td><strong>UID do Usuário:</strong></td>
                                  <td style={{ fontFamily: 'monospace', fontSize: '11.5px' }}>{membroSuporte.uid}</td>
                                </tr>
                                <tr>
                                  <td><strong>E-mail de Login:</strong></td>
                                  <td>{membroSuporte.email}</td>
                                </tr>
                                <tr>
                                  <td><strong>Documento (CPF/CNPJ):</strong></td>
                                  <td>{membroSuporte.documento || 'Não informado'}</td>
                                </tr>
                                <tr>
                                  <td><strong>Plano Selecionado:</strong></td>
                                  <td><span className="cg-plano-tag">{membroSuporte.nomePlano}</span></td>
                                </tr>
                                <tr>
                                  <td><strong>Data de Cadastro:</strong></td>
                                  <td>{membroSuporte.dataCadastroExibida}</td>
                                </tr>
                                <tr>
                                  <td><strong>Status do Teste Grátis:</strong></td>
                                  <td>
                                    {membroSuporte.status === 'teste' ? (
                                      <span style={{ color: '#d97706', fontWeight: 'bold' }}>Período de Teste Ativo ({membroSuporte.diasRestantes} dias restantes)</span>
                                    ) : (
                                      <span style={{ color: '#64748b' }}>Teste Finalizado / Expirado</span>
                                    )}
                                  </td>
                                </tr>
                                <tr>
                                  <td><strong>Fim do Período de Teste:</strong></td>
                                  <td>{membroSuporte.dataFimTeste ? new Date(membroSuporte.dataFimTeste).toLocaleDateString('pt-BR') : '—'}</td>
                                </tr>
                                <tr>
                                  <td><strong>Assinatura Ativa (Passe VIP):</strong></td>
                                  <td>{membroSuporte.assinaturaAtiva ? 'Sim (Liberado)' : 'Não'}</td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* TAB 2: ACERVO / ESTOQUE */}
                      {tabSuporteActive === 'acervo' && (
                        <div className="cg-support-table-panel">
                          <table className="cg-support-subtable">
                            <thead>
                              <tr>
                                <th>Código</th>
                                <th>Item</th>
                                <th>Categoria</th>
                                <th>Quantidade</th>
                                <th>Valor Locação</th>
                              </tr>
                            </thead>
                            <tbody>
                              {dadosSuporte.estoque.length === 0 ? (
                                <tr>
                                  <td colSpan="5" className="cg-empty-tab">Nenhum item cadastrado no acervo.</td>
                                </tr>
                              ) : (
                                dadosSuporte.estoque.map(item => (
                                  <tr key={item.id}>
                                    <td style={{ fontFamily: 'monospace', fontSize: '11px' }}>{item.codigo || '—'}</td>
                                    <td>
                                      <strong>{item.nome}</strong>
                                    </td>
                                    <td>{item.categoria || 'Sem Categoria'}</td>
                                    <td>{item.quantidade || 0} unidades</td>
                                    <td>R$ {Number(item.valorLocacao || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* TAB 3: LOCAÇÕES / PEDIDOS */}
                      {tabSuporteActive === 'locacoes' && (
                        <div className="cg-support-table-panel">
                          <table className="cg-support-subtable">
                            <thead>
                              <tr>
                                <th>Festa/Evento</th>
                                <th>Cliente</th>
                                <th>Status</th>
                                <th>Data Retirada</th>
                                <th>Valor Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {dadosSuporte.locacoes.length === 0 ? (
                                <tr>
                                  <td colSpan="5" className="cg-empty-tab">Nenhuma locação ou orçamento criado.</td>
                                </tr>
                              ) : (
                                dadosSuporte.locacoes.map(loc => (
                                  <tr key={loc.id}>
                                    <td><strong>{loc.nomeEvento || 'Sem Nome'}</strong></td>
                                    <td>{loc.clienteNome || 'Não Informado'}</td>
                                    <td>
                                      <span className={`cg-badge badge-${(loc.status || 'orcamento').toLowerCase()}`}>
                                        {loc.status || 'Orçamento'}
                                      </span>
                                    </td>
                                    <td>{loc.dataRetirada ? loc.dataRetirada.split('-').reverse().join('/') : '—'}</td>
                                    <td>R$ {Number(loc.valorTotal || loc.total || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* TAB 4: CLIENTES */}
                      {tabSuporteActive === 'clientes' && (
                        <div className="cg-support-table-panel">
                          <table className="cg-support-subtable">
                            <thead>
                              <tr>
                                <th>Nome</th>
                                <th>E-mail</th>
                                <th>Telefone / WhatsApp</th>
                                <th>CPF / CNPJ</th>
                              </tr>
                            </thead>
                            <tbody>
                              {dadosSuporte.clientes.length === 0 ? (
                                <tr>
                                  <td colSpan="4" className="cg-empty-tab">Nenhum cliente cadastrado por esta empresa.</td>
                                </tr>
                              ) : (
                                dadosSuporte.clientes.map(cli => (
                                  <tr key={cli.id}>
                                    <td><strong>{cli.nome || cli.razaoSocial}</strong></td>
                                    <td style={{ color: '#3b82f6' }}>{cli.email || '—'}</td>
                                    <td>{cli.telefone || cli.celular || '—'}</td>
                                    <td>{cli.cpf || cli.cnpj || '—'}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="cg-modal-footer" style={{ padding: '0 24px 20px 24px', borderTop: 'none' }}>
                  <button className="cg-btn-cancel" onClick={() => setModalSuporteAberto(false)}>
                    Fechar Painel
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}
        </>
      )}

      {/* 🌟 MODAL: SUBIR NOVO ELEMENTO OFICIAL (PORTAL CENTRALIZADO NO VIEWPORT) */}
      {modalNovoItemAberto && createPortal(
        <div className="cg-portal-root">
          <div className="cg-modal-overlay" onClick={() => setModalNovoItemAberto(false)}>
            <div className="cg-modal-content cg-modal-upload-moodboard" onClick={e => e.stopPropagation()} style={{ maxWidth: '840px', width: '95%' }}>
            <div className="cg-modal-header">
              <h2><i className="fas fa-cloud-upload-alt"></i> Cadastrar Novo Item Oficial</h2>
              <button className="cg-modal-close" onClick={() => setModalNovoItemAberto(false)}>✕</button>
            </div>

            <form onSubmit={handleSalvarNovoItemOficial}>
              <div className="cg-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                
                {/* Linha 1: Categoria + Nome */}
                <div className="cg-form-row-2">
                  <div className="cg-form-group" style={{ flex: 1 }}>
                    <label className="cg-form-label">1. O que você está cadastrando?</label>
                    <select 
                      className="cg-form-select highlight-select" 
                      value={novoItemForm.categoria}
                      onChange={e => {
                        const novaCat = e.target.value;
                        let defaultTag = 'Oficial';
                        if (novaCat === 'Parede') defaultTag = 'Ripado';
                        else if (novaCat === 'Piso') defaultTag = 'Madeira';
                        else if (novaCat === 'Ambiente') defaultTag = 'Salão de Festa';
                        
                        setNovoItemForm({
                          ...novoItemForm, 
                          categoria: novaCat, 
                          tag: defaultTag,
                          cores: []
                        });
                      }}
                    >
                      <optgroup label="Cenários & Fundos (Fotos/Texturas)">
                        <option value="Parede">🧱 Fundo de Parede</option>
                        <option value="Piso">🪵 Fundo de Piso / Chão</option>
                        <option value="Ambiente">🏞️ Ambiente Inteiro / Salão Completo</option>
                      </optgroup>
                      <optgroup label="Cenografia & Decoração (PNGs)">
                        {categoriasMoodboard.map(c => (
                          <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div className="cg-form-group" style={{ flex: 1.2 }}>
                    <label className="cg-form-label">2. Nome de Exibição do Item:</label>
                    <input 
                      type="text" 
                      className="cg-form-input" 
                      placeholder={
                        novoItemForm.categoria === 'Parede' ? 'Ex: Parede Ripada Bege, Tijolo Rústico...' :
                        novoItemForm.categoria === 'Piso' ? 'Ex: Tablado Madeira Nobre, Concreto...' :
                        novoItemForm.categoria === 'Ambiente' ? 'Ex: Salão de Festas com Janelas, Jardim...' :
                        'Ex: Arco Orgânico Rose Gold, Painel Romano...'
                      }
                      required 
                      value={novoItemForm.nome} 
                      onChange={e => setNovoItemForm({...novoItemForm, nome: e.target.value})}
                    />
                  </div>
                </div>

                {/* Linha 2: Subtipo Contextual Inteligente (Parede / Piso / Ambiente / Peças) */}
                {novoItemForm.categoria === 'Parede' && (
                  <div className="cg-contextual-subtype-box">
                    <label className="cg-form-label"><i className="fas fa-th-large"></i> Selecione o Tipo / Estilo da Parede:</label>
                    <div className="cg-subtype-chips-grid">
                      {SUBTIPOS_PAREDE.map(sub => (
                        <button
                          key={sub.tag}
                          type="button"
                          className={`cg-subtype-btn ${novoItemForm.tag === sub.tag ? 'active' : ''}`}
                          onClick={() => {
                            setNovoItemForm({
                              ...novoItemForm,
                              tag: sub.tag,
                              nome: novoItemForm.nome || `Parede ${sub.tag}`
                            });
                          }}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {novoItemForm.categoria === 'Piso' && (
                  <div className="cg-contextual-subtype-box">
                    <label className="cg-form-label"><i className="fas fa-layer-group"></i> Selecione o Tipo de Chão / Piso:</label>
                    <div className="cg-subtype-chips-grid">
                      {SUBTIPOS_PISO.map(sub => (
                        <button
                          key={sub.tag}
                          type="button"
                          className={`cg-subtype-btn ${novoItemForm.tag === sub.tag ? 'active' : ''}`}
                          onClick={() => {
                            setNovoItemForm({
                              ...novoItemForm,
                              tag: sub.tag,
                              nome: novoItemForm.nome || `Piso ${sub.tag}`
                            });
                          }}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {novoItemForm.categoria === 'Ambiente' && (
                  <div className="cg-contextual-subtype-box">
                    <label className="cg-form-label"><i className="fas fa-image"></i> Selecione o Tipo de Ambiente / Salão:</label>
                    <div className="cg-subtype-chips-grid">
                      {SUBTIPOS_AMBIENTE.map(sub => (
                        <button
                          key={sub.tag}
                          type="button"
                          className={`cg-subtype-btn ${novoItemForm.tag === sub.tag ? 'active' : ''}`}
                          onClick={() => {
                            setNovoItemForm({
                              ...novoItemForm,
                              tag: sub.tag,
                              nome: novoItemForm.nome || `Ambiente ${sub.tag}`
                            });
                          }}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Se for peça decorativa (Balões, Painéis, Flores, Móveis, LED), exibe Seletor de Cores */}
                {novoItemForm.categoria !== 'Parede' && novoItemForm.categoria !== 'Piso' && novoItemForm.categoria !== 'Ambiente' && (
                  <SeletorCoresModal 
                    coresSelecionadas={novoItemForm.cores || []}
                    onToggleCor={(corId) => {
                      const cur = novoItemForm.cores || [];
                      const updated = cur.includes(corId) ? cur.filter(x => x !== corId) : [...cur, corId];
                      setNovoItemForm({ ...novoItemForm, cores: updated });
                    }}
                    onLimpar={() => setNovoItemForm({ ...novoItemForm, cores: [] })}
                    onDetectarCores={novoItemForm.imagemUrl ? async () => {
                      const res = await detectarCoresImagemUrl(novoItemForm.imagemUrl);
                      if (res.cores?.length) {
                        setNovoItemForm(prev => ({ ...prev, cores: res.cores }));
                        mostrarToastMoodboard(`✨ ${res.cores.length} cor(es) detectada(s)!`);
                      }
                    } : undefined}
                  />
                )}

                {/* Linha de Upload e Preview */}
                <div className="cg-form-row-2" style={{ alignItems: 'flex-start' }}>
                  <div className="cg-form-group" style={{ flex: 1 }}>
                    <label className="cg-form-label">
                      {novoItemForm.categoria === 'Parede' || novoItemForm.categoria === 'Piso' || novoItemForm.categoria === 'Ambiente'
                        ? '3. Foto de Fundo (JPG, WebP ou PNG em boa resolução):'
                        : '3. Recorte do Elemento (PNG com fundo transparente):'}
                    </label>
                    
                    <div className="cg-upload-dropzone">
                      <input 
                        id="file-upload-global-mb"
                        type="file" 
                        accept="image/png, image/jpeg, image/jpg, image/webp" 
                        required={!novoItemForm.imagemUrl}
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = async (event) => {
                            const dataUrl = event.target.result;
                            const isDecor = !['Parede', 'Piso', 'Ambiente'].includes(novoItemForm.categoria);
                            const autoCores = isDecor ? (await detectarCoresImagemUrl(dataUrl)).cores : [];
                            setNovoItemForm(prev => ({
                              ...prev,
                              imagemUrl: dataUrl,
                              cores: (prev.cores && prev.cores.length > 0) ? prev.cores : autoCores
                            }));
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                      <label htmlFor="file-upload-global-mb" className="cg-dropzone-label">
                        <i className="fas fa-file-image"></i>
                        <strong>{novoItemForm.imagemUrl ? '✓ Imagem Carregada (Clique para trocar)' : 'Clique para selecionar a imagem do Computador'}</strong>
                        <small>
                          {novoItemForm.categoria === 'Parede' || novoItemForm.categoria === 'Piso' || novoItemForm.categoria === 'Ambiente'
                            ? 'Fotografias em JPG/WebP ou textura de alta qualidade'
                            : 'Formato PNG com fundo transparente para sobreposição realista'}
                        </small>
                      </label>
                    </div>
                  </div>

                  {novoItemForm.imagemUrl && (
                    <div className="cg-preview-box" style={{ flex: '0 0 160px', margin: 0 }}>
                      <span className="cg-preview-label">Pré-visualização:</span>
                      <div className="cg-preview-checkerboard" style={{ height: '110px' }}>
                        <img src={novoItemForm.imagemUrl} alt="Preview" style={{ maxHeight: '100px' }} />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="cg-modal-footer">
                <button type="button" className="cg-btn-cancel" onClick={() => setModalNovoItemAberto(false)}>
                  Cancelar
                </button>
                <button type="submit" className="cg-btn-save" disabled={salvandoItemMoodboard}>
                  {salvandoItemMoodboard ? <><i className="fas fa-spinner fa-spin"></i> Salvando...</> : <><i className="fas fa-check"></i> Publicar Oficial Global</>}
                </button>
              </div>
            </form>
          </div>
          </div>
        </div>,
        document.body
      )}

      {/* 🔔 TOAST DISCRETO DE CURADORIA DO MOODBOARD */}
      {toastMoodboard && createPortal(
        <div className="cg-portal-root">
          <div className="cg-mb-toast-pill" role="status">
            {toastMoodboard}
          </div>
        </div>,
        document.body
      )}

      {/* ✅ BARRA FLUTUANTE DE AÇÕES EM LOTE DA GALERIA (PORTALIZADA NO VIEWPORT) */}
      {abaPrincipal === 'moodboard' && subAbaMoodboard === 'cenarios' && selecionadosMoodboard.length > 0 && createPortal(
        <div className="cg-portal-root">
          <div className="cg-mb-bulk-bar">
            <div className="cg-mb-bulk-left">
              <span className="cg-mb-bulk-count">
                <i className="fas fa-check-square"></i> {selecionadosMoodboard.length} {selecionadosMoodboard.length === 1 ? 'selecionado' : 'selecionados'}
              </span>
              <button type="button" className="cg-mb-bulk-link" onClick={handleSelecionarTodosFiltrados}>
                {itensMoodboardFiltrados.every(i => selecionadosMoodboard.includes(i.id)) ? 'Desmarcar todos' : `Todos (${itensMoodboardFiltrados.length})`}
              </button>
              <button type="button" className="cg-mb-bulk-link" onClick={() => setSelecionadosMoodboard([])}>
                Limpar
              </button>
            </div>

            <div className="cg-mb-bulk-actions">
              <button
                type="button"
                className="cg-mb-bulk-btn emerald"
                disabled={executandoAcaoLote}
                onClick={() => handleAcaoLoteOficial(true)}
                title="Tornar todos os selecionados Oficiais Globais"
              >
                <i className="fas fa-crown"></i> Oficializar
              </button>
              <button
                type="button"
                className="cg-mb-bulk-btn"
                disabled={executandoAcaoLote}
                onClick={() => handleAcaoLoteOficial(false)}
                title="Mover todos os selecionados para Privado"
              >
                <i className="fas fa-lock"></i> Privado
              </button>
              <select
                className="cg-mb-bulk-select"
                value={categoriaLoteAlvo}
                disabled={executandoAcaoLote}
                onChange={(e) => {
                  const v = e.target.value;
                  setCategoriaLoteAlvo(v);
                  if (v) handleAcaoLoteCategoria(v);
                }}
                title="Mover selecionados para outra categoria"
              >
                <option value="">Mover categoria...</option>
                <optgroup label="Cenários & Fundos">
                  <option value="Parede">🧱 Parede</option>
                  <option value="Piso">🪵 Piso</option>
                  <option value="Ambiente">🏞️ Ambiente</option>
                </optgroup>
                <optgroup label="Cenografia & Decoração">
                  {categoriasMoodboard.map(c => (
                    <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>
                  ))}
                </optgroup>
              </select>
              <button
                type="button"
                className="cg-mb-bulk-btn danger"
                disabled={executandoAcaoLote}
                onClick={handleAcaoLoteExcluir}
                title="Excluir todos os selecionados"
              >
                <i className="fas fa-trash-alt"></i> Excluir
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 📦 MODAL: UPLOAD EM LOTE (MULTI-PNG COM DETECÇÃO AUTOMÁTICA DE CORES E IA) */}
      {modalLoteMoodboardAberto && createPortal(
        <div className="cg-portal-root">
          <div className="cg-modal-overlay" onClick={() => !processandoLoteUpload && setModalLoteMoodboardAberto(false)}>
            <div className="cg-modal-content cg-modal-edit-studio cg-modal-lote-mb" onClick={e => e.stopPropagation()}>
              <div className="cg-modal-header cg-mb-edit-header">
                <div className="cg-mb-edit-header-left">
                  <h2><i className="fas fa-images"></i> Upload em Lote (Multi-PNG)</h2>
                  {arquivosLoteMoodboard.length > 0 && (
                    <span className="cg-mb-edit-status-pill oficial">
                      {arquivosLoteMoodboard.length} na fila
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="cg-modal-close"
                  disabled={processandoLoteUpload}
                  onClick={() => setModalLoteMoodboardAberto(false)}
                >✕</button>
              </div>

              <div className="cg-modal-body cg-lote-body">
                {/* Barra de Padrões do Lote */}
                <div className="cg-lote-defaults-bar">
                  <div className="cg-lote-def-field">
                    <label>Categoria padrão</label>
                    <select
                      className="cg-form-select"
                      value={categoriaPadraoLote}
                      onChange={e => setCategoriaPadraoLote(e.target.value)}
                    >
                      <optgroup label="Cenários & Fundos">
                        <option value="Parede">🧱 Fundo de Parede</option>
                        <option value="Piso">🪵 Fundo de Piso / Chão</option>
                        <option value="Ambiente">🏞️ Ambiente Inteiro</option>
                      </optgroup>
                      <optgroup label="Cenografia & Decoração">
                        {categoriasMoodboard.map(c => (
                          <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <div className="cg-lote-def-field">
                    <label>Tag / Tema padrão</label>
                    <input
                      type="text"
                      className="cg-form-input"
                      placeholder="Ex: Boho, Luxo, Safari..."
                      value={tagPadraoLote}
                      onChange={e => setTagPadraoLote(e.target.value)}
                    />
                  </div>

                  <div className="cg-lote-def-field">
                    <label>Publicar como</label>
                    <div className="cg-mb-vis-segmented">
                      <button
                        type="button"
                        className={!publicarLoteGlobal ? 'active privado' : ''}
                        onClick={() => setPublicarLoteGlobal(false)}
                      >
                        <i className="fas fa-lock"></i> Privado
                      </button>
                      <button
                        type="button"
                        className={publicarLoteGlobal ? 'active oficial' : ''}
                        onClick={() => setPublicarLoteGlobal(true)}
                      >
                        <i className="fas fa-crown"></i> Oficial
                      </button>
                    </div>
                  </div>

                  {arquivosLoteMoodboard.length > 0 && (
                    <button
                      type="button"
                      className="cg-lote-apply-all-btn"
                      onClick={() => {
                        setArquivosLoteMoodboard(prev => prev.map(x => ({
                          ...x,
                          categoria: categoriaPadraoLote,
                          tag: tagPadraoLote
                        })));
                        mostrarToastMoodboard('✓ Categoria e tag padrão aplicadas a toda a fila!');
                      }}
                      title="Aplica a categoria e a tag acima em todos os itens da fila"
                    >
                      Aplicar a todos
                    </button>
                  )}
                </div>

                {/* Zona Drag & Drop Multi-arquivos */}
                <div
                  className={`cg-lote-dropzone ${arrastandoLote ? 'dragging' : ''}`}
                  onDragOver={(e) => { e.preventDefault(); setArrastandoLote(true); }}
                  onDragLeave={() => setArrastandoLote(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setArrastandoLote(false);
                    handleAdicionarArquivosLote(e.dataTransfer.files);
                  }}
                >
                  <input
                    id="cg-lote-file-input"
                    type="file"
                    accept="image/png, image/jpeg, image/jpg, image/webp"
                    multiple
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      handleAdicionarArquivosLote(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <label htmlFor="cg-lote-file-input" className="cg-lote-drop-label">
                    <i className="fas fa-cloud-upload-alt"></i>
                    <div>
                      <strong>Arraste até 25 recortes PNG/JPG aqui ou clique para selecionar</strong>
                      <small>Nomes limpos, compressão segura e detecção de cores aplicados automaticamente em cada peça.</small>
                    </div>
                  </label>
                </div>

                {/* Barra de Progresso de Publicação */}
                {processandoLoteUpload && progressoLoteUpload.total > 0 && (
                  <div className="cg-lote-progress-wrap">
                    <div className="cg-lote-progress-text">
                      <span><i className="fas fa-spinner fa-spin"></i> Publicando no acervo...</span>
                      <strong>{progressoLoteUpload.atual} de {progressoLoteUpload.total}</strong>
                    </div>
                    <div className="cg-lote-progress-track">
                      <div
                        className="cg-lote-progress-fill"
                        style={{ width: `${Math.round((progressoLoteUpload.atual / progressoLoteUpload.total) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Grade de Pré-visualização da Fila */}
                {arquivosLoteMoodboard.length > 0 && (
                  <div className="cg-lote-queue-grid">
                    {arquivosLoteMoodboard.map((item) => (
                      <div key={item.tempId} className="cg-lote-queue-card">
                        <div className="cg-lote-q-thumb">
                          <img src={item.imagemUrl} alt={item.nome} />
                          <button
                            type="button"
                            className="cg-lote-q-remove"
                            disabled={processandoLoteUpload}
                            onClick={() => setArquivosLoteMoodboard(prev => prev.filter(x => x.tempId !== item.tempId))}
                            title="Remover da fila"
                          >✕</button>
                          {!['Parede', 'Piso', 'Ambiente'].includes(item.categoria) && (
                            <button
                              type="button"
                              className="cg-lote-q-ai"
                              disabled={item.processandoIa || processandoLoteUpload}
                              onClick={() => handleRemoverFundoItemLote(item.tempId)}
                              title="Remover fundo desta peça com IA"
                            >
                              {item.processandoIa ? <i className="fas fa-spinner fa-spin"></i> : <><i className="fas fa-magic"></i> IA</>}
                            </button>
                          )}
                        </div>

                        <div className="cg-lote-q-fields">
                          <input
                            type="text"
                            className="cg-lote-q-input"
                            value={item.nome}
                            onChange={e => setArquivosLoteMoodboard(prev => prev.map(x => x.tempId === item.tempId ? { ...x, nome: e.target.value } : x))}
                            placeholder="Nome do item"
                          />
                          <select
                            className="cg-lote-q-select"
                            value={item.categoria}
                            onChange={e => setArquivosLoteMoodboard(prev => prev.map(x => x.tempId === item.tempId ? { ...x, categoria: e.target.value } : x))}
                          >
                            <optgroup label="Cenários">
                              <option value="Parede">🧱 Parede</option>
                              <option value="Piso">🪵 Piso</option>
                              <option value="Ambiente">🏞️ Ambiente</option>
                            </optgroup>
                            <optgroup label="Decoração">
                              {categoriasMoodboard.map(c => (
                                <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>
                              ))}
                            </optgroup>
                          </select>
                          {item.cores && item.cores.length > 0 && (
                            <div className="cg-lote-q-colors">
                              {item.cores.map(cid => {
                                const cObj = PALETA_CORES_MOODBOARD.find(c => c.id === cid);
                                return cObj ? (
                                  <span
                                    key={cid}
                                    className="cg-color-dot-micro"
                                    style={{ background: cObj.cor, border: cObj.borda ? `1px solid ${cObj.borda}` : 'none' }}
                                    title={cObj.label}
                                  />
                                ) : null;
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="cg-modal-footer cg-mb-edit-footer">
                <div className="cg-mb-edit-footer-left">
                  {arquivosLoteMoodboard.length > 0 && (
                    <button
                      type="button"
                      className="cg-mb-btn-del-inline"
                      disabled={processandoLoteUpload}
                      onClick={() => setArquivosLoteMoodboard([])}
                    >
                      <i className="fas fa-trash-alt"></i> Limpar Fila
                    </button>
                  )}
                </div>
                <div className="cg-mb-edit-footer-right">
                  <button
                    type="button"
                    className="cg-btn-cancel"
                    disabled={processandoLoteUpload}
                    onClick={() => setModalLoteMoodboardAberto(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="cg-btn-save"
                    disabled={arquivosLoteMoodboard.length === 0 || processandoLoteUpload}
                    onClick={handlePublicarLoteMoodboard}
                  >
                    {processandoLoteUpload ? (
                      <><i className="fas fa-spinner fa-spin"></i> Publicando ({progressoLoteUpload.atual}/{progressoLoteUpload.total})...</>
                    ) : (
                      <><i className="fas fa-check"></i> Publicar {arquivosLoteMoodboard.length || ''} {arquivosLoteMoodboard.length === 1 ? 'Item' : 'Itens'}</>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ✏️ MODAL ESTÚDIO: EDIÇÃO RÁPIDA DE ELEMENTO MOODBOARD (PORTAL CENTRALIZADO NO VIEWPORT) */}
      {modalEdicaoItemAberto && itemEmEdicao && (() => {
        const idxAtual = itensMoodboardFiltrados.findIndex(i => i.id === itemEmEdicao.id);
        const totalFiltrados = itensMoodboardFiltrados.length;
        const temAnterior = idxAtual > 0;
        const temProximo = idxAtual >= 0 && idxAtual < totalFiltrados - 1;
        const isCenarioFundo = ['Parede', 'Piso', 'Ambiente'].includes(itemEmEdicao.categoria);

        return createPortal(
          <div className="cg-portal-root">
          <div className="cg-modal-overlay" onClick={() => setModalEdicaoItemAberto(false)}>
            <div className="cg-modal-content cg-modal-edit-studio" onClick={e => e.stopPropagation()}>
              <div className="cg-modal-header cg-mb-edit-header">
                <div className="cg-mb-edit-header-left">
                  <h2><i className="fas fa-sliders-h"></i> Estúdio do Elemento</h2>
                  <span className={`cg-mb-edit-status-pill ${itemEmEdicao.isGlobal ? 'oficial' : itemEmEdicao.sugeridoParaGlobal ? 'sugestao' : 'privado'}`}>
                    {itemEmEdicao.isGlobal ? '👑 Oficial Global' : itemEmEdicao.sugeridoParaGlobal ? '⭐ Sugestão Pendente' : '🔒 Privado'}
                  </span>
                  {idxAtual >= 0 && totalFiltrados > 1 && (
                    <span className="cg-mb-edit-counter-pill">
                      {idxAtual + 1} de {totalFiltrados}
                    </span>
                  )}
                </div>
                <button type="button" className="cg-modal-close" onClick={() => setModalEdicaoItemAberto(false)} title="Fechar">✕</button>
              </div>

              <form onSubmit={(e) => handleSalvarEdicaoItem(e, false)} className="cg-mb-edit-form">
                <div className="cg-modal-body cg-mb-edit-studio-grid">
                  {/* COLUNA ESQUERDA: VITRINE INTERATIVA & METADADOS */}
                  <div className="cg-mb-edit-visual-col">
                    <div className={`cg-mb-edit-stage bg-${fundoPreviewEdicao}`}>
                      <div className="cg-mb-stage-bg-switcher" title="Testar recorte em fundos diferentes">
                        <button
                          type="button"
                          className={fundoPreviewEdicao === 'checker' ? 'active' : ''}
                          onClick={() => setFundoPreviewEdicao('checker')}
                          title="Fundo quadriculado (transparência)"
                        >
                          <i className="fas fa-border-all"></i>
                        </button>
                        <button
                          type="button"
                          className={fundoPreviewEdicao === 'light' ? 'active' : ''}
                          onClick={() => setFundoPreviewEdicao('light')}
                          title="Fundo claro"
                        >
                          <i className="fas fa-sun"></i>
                        </button>
                        <button
                          type="button"
                          className={fundoPreviewEdicao === 'dark' ? 'active' : ''}
                          onClick={() => setFundoPreviewEdicao('dark')}
                          title="Fundo escuro (confere rebarbas brancas)"
                        >
                          <i className="fas fa-moon"></i>
                        </button>
                      </div>

                      <img
                        src={itemEmEdicao.imagemUrl}
                        alt={itemEmEdicao.nome || 'Preview'}
                        className="cg-mb-edit-stage-img"
                        onLoad={(ev) => {
                          setDimensoesPreviewEdicao({
                            w: ev.currentTarget.naturalWidth,
                            h: ev.currentTarget.naturalHeight
                          });
                        }}
                      />

                      {removendoFundoEdicao && (
                        <div className="cg-mb-stage-ai-loading">
                          <i className="fas fa-magic fa-spin"></i>
                          <span>Recortando com IA...</span>
                        </div>
                      )}

                      {dimensoesPreviewEdicao && (
                        <span className="cg-mb-stage-dims">
                          {dimensoesPreviewEdicao.w} × {dimensoesPreviewEdicao.h} px
                        </span>
                      )}
                    </div>

                    <div className="cg-mb-edit-visual-side">
                      {/* 🪄 Removedor de Fundo IA + Desfazer */}
                      {!isCenarioFundo && (
                        <div className="cg-mb-ai-cutout-row">
                          <button
                            type="button"
                            className="cg-mb-btn-ai-remove"
                            onClick={handleRemoverFundoStudio}
                            disabled={removendoFundoEdicao}
                            title="Remove automaticamente o fundo branco/colorido usando IA local gratuita"
                          >
                            {removendoFundoEdicao ? (
                              <><i className="fas fa-spinner fa-spin"></i> Recortando...</>
                            ) : (
                              <><i className="fas fa-magic"></i> Remover Fundo (IA)</>
                            )}
                          </button>
                          {imagemAntesRecorteEdicao && !removendoFundoEdicao && (
                            <button
                              type="button"
                              className="cg-mb-img-action-btn"
                              onClick={handleDesfazerRecorteStudio}
                              title="Desfazer recorte e voltar para a imagem anterior"
                            >
                              <i className="fas fa-undo"></i>
                            </button>
                          )}
                        </div>
                      )}

                      {/* Ações da Imagem (Trocar / Baixar / Abrir) */}
                      <div className="cg-mb-edit-img-actions">
                        <label className="cg-mb-img-action-btn primary" title="Substituir imagem por um novo arquivo PNG/JPG">
                          <i className="fas fa-upload"></i> Trocar Foto
                          <input
                            type="file"
                            accept="image/png, image/jpeg, image/jpg, image/webp"
                            style={{ display: 'none' }}
                            onChange={handleTrocarImagemEdicao}
                          />
                        </label>
                        <a
                          href={itemEmEdicao.imagemUrl}
                          download={`${(itemEmEdicao.nome || 'elemento').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`}
                          className="cg-mb-img-action-btn"
                          title="Baixar imagem"
                        >
                          <i className="fas fa-download"></i>
                        </a>
                        <a
                          href={itemEmEdicao.imagemUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cg-mb-img-action-btn"
                          title="Abrir em tamanho original"
                        >
                          <i className="fas fa-external-link-alt"></i>
                        </a>
                      </div>

                      {/* Ficha técnica de origem */}
                      <div className="cg-mb-edit-meta-card">
                        <div className="cg-mb-meta-line">
                          <span>Enviado por</span>
                          <strong>{itemEmEdicao.criadoPorNome || 'Decoradora'}</strong>
                        </div>
                        {itemEmEdicao.criadoEm && (
                          <div className="cg-mb-meta-line">
                            <span>Cadastro</span>
                            <strong>{formatarDataExibicao(itemEmEdicao.criadoEm)}</strong>
                          </div>
                        )}
                        <div className="cg-mb-meta-line">
                          <span>Tipo</span>
                          <strong>{isCenarioFundo ? 'Cenário / Fundo' : 'Recorte PNG'}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* COLUNA DIREITA: FICHA DE CURADORIA & TAGS */}
                  <div className="cg-mb-edit-form-col">
                    {/* Visibilidade em 1 clique */}
                    <div className="cg-mb-visibility-toggle-box">
                      <span className="cg-form-label" style={{ marginBottom: 0 }}>Visibilidade no Sistema</span>
                      <div className="cg-mb-vis-segmented">
                        <button
                          type="button"
                          className={!itemEmEdicao.isGlobal ? 'active privado' : ''}
                          onClick={() => setItemEmEdicao({ ...itemEmEdicao, isGlobal: false })}
                        >
                          <i className="fas fa-lock"></i> Privado (Só criador)
                        </button>
                        <button
                          type="button"
                          className={itemEmEdicao.isGlobal ? 'active oficial' : ''}
                          onClick={() => setItemEmEdicao({ ...itemEmEdicao, isGlobal: true, sugeridoParaGlobal: false })}
                        >
                          <i className="fas fa-crown"></i> Oficial Global (Todas)
                        </button>
                      </div>
                    </div>

                    {/* Nome com botão limpar rápido */}
                    <div className="cg-form-group">
                      <label className="cg-form-label">Nome de Exibição:</label>
                      <div className="cg-input-with-clear">
                        <input
                          type="text"
                          className="cg-form-input"
                          placeholder="Ex: Poltrona Nude Pés Madeira, Arco Orgânico Verde..."
                          required
                          value={itemEmEdicao.nome}
                          onChange={e => setItemEmEdicao({ ...itemEmEdicao, nome: e.target.value })}
                        />
                        {itemEmEdicao.nome && (
                          <button
                            type="button"
                            className="cg-input-clear-btn"
                            onClick={() => setItemEmEdicao({ ...itemEmEdicao, nome: '' })}
                            title="Limpar nome"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Categoria + Tag / Subtipo */}
                    <div className="cg-form-row-2">
                      <div className="cg-form-group">
                        <label className="cg-form-label">Categoria:</label>
                        <select
                          className="cg-form-select"
                          value={itemEmEdicao.categoria}
                          onChange={e => setItemEmEdicao({ ...itemEmEdicao, categoria: e.target.value })}
                        >
                          <optgroup label="Cenários & Fundos">
                            <option value="Parede">🧱 Fundo de Parede</option>
                            <option value="Piso">🪵 Fundo de Piso / Chão</option>
                            <option value="Ambiente">🏞️ Ambiente Inteiro / Salão</option>
                          </optgroup>
                          <optgroup label="Cenografia & Decoração">
                            {categoriasMoodboard.map(c => (
                              <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>
                            ))}
                          </optgroup>
                        </select>
                      </div>

                      <div className="cg-form-group">
                        <label className="cg-form-label">Tag / Tema / Subtipo:</label>
                        <input
                          type="text"
                          className="cg-form-input"
                          placeholder="Ex: Boho, Safari, Clássico, Ripado..."
                          value={itemEmEdicao.tag}
                          onChange={e => setItemEmEdicao({ ...itemEmEdicao, tag: e.target.value })}
                        />
                      </div>
                    </div>

                    {/* Chips rápidos contextuais (Cenários OU Estilos/Temas de Festa) */}
                    {itemEmEdicao.categoria === 'Parede' && (
                      <div className="cg-contextual-subtype-box">
                        <label className="cg-form-label"><i className="fas fa-th-large"></i> Subtipo de Parede:</label>
                        <div className="cg-subtype-chips-grid">
                          {SUBTIPOS_PAREDE.map(sub => (
                            <button
                              key={sub.tag}
                              type="button"
                              className={`cg-subtype-btn ${itemEmEdicao.tag === sub.tag ? 'active' : ''}`}
                              onClick={() => setItemEmEdicao({ ...itemEmEdicao, tag: sub.tag })}
                            >
                              {sub.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {itemEmEdicao.categoria === 'Piso' && (
                      <div className="cg-contextual-subtype-box">
                        <label className="cg-form-label"><i className="fas fa-layer-group"></i> Subtipo de Chão / Piso:</label>
                        <div className="cg-subtype-chips-grid">
                          {SUBTIPOS_PISO.map(sub => (
                            <button
                              key={sub.tag}
                              type="button"
                              className={`cg-subtype-btn ${itemEmEdicao.tag === sub.tag ? 'active' : ''}`}
                              onClick={() => setItemEmEdicao({ ...itemEmEdicao, tag: sub.tag })}
                            >
                              {sub.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {itemEmEdicao.categoria === 'Ambiente' && (
                      <div className="cg-contextual-subtype-box">
                        <label className="cg-form-label"><i className="fas fa-image"></i> Subtipo de Ambiente:</label>
                        <div className="cg-subtype-chips-grid">
                          {SUBTIPOS_AMBIENTE.map(sub => (
                            <button
                              key={sub.tag}
                              type="button"
                              className={`cg-subtype-btn ${itemEmEdicao.tag === sub.tag ? 'active' : ''}`}
                              onClick={() => setItemEmEdicao({ ...itemEmEdicao, tag: sub.tag })}
                            >
                              {sub.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {!isCenarioFundo && (
                      <div className="cg-mb-quick-tags-box">
                        <span className="cg-mb-quick-tags-lbl">Estilos & Temas (clique para aplicar):</span>
                        <div className="cg-mb-quick-tags-list">
                          {TAGS_RAPIDAS_DECORACAO.map(t => {
                            const tagsAtuais = (itemEmEdicao.tag || '').split(',').map(x => x.trim()).filter(Boolean);
                            const selecionada = tagsAtuais.some(x => x.toLowerCase() === t.toLowerCase());
                            return (
                              <button
                                key={t}
                                type="button"
                                className={`cg-mb-quick-tag-chip ${selecionada ? 'active' : ''}`}
                                onClick={() => {
                                  const limpas = tagsAtuais.filter(x => x.toLowerCase() !== 'meu acervo' && x.toLowerCase() !== 'oficial');
                                  const prox = selecionada
                                    ? limpas.filter(x => x.toLowerCase() !== t.toLowerCase())
                                    : [...limpas, t];
                                  setItemEmEdicao({ ...itemEmEdicao, tag: prox.join(', ') });
                                }}
                              >
                                {selecionada ? '✓ ' : '+ '}{t}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {!isCenarioFundo && (
                      <SeletorCoresModal
                        coresSelecionadas={itemEmEdicao.cores || []}
                        onToggleCor={(corId) => {
                          const cur = itemEmEdicao.cores || [];
                          const updated = cur.includes(corId) ? cur.filter(x => x !== corId) : [...cur, corId];
                          setItemEmEdicao({ ...itemEmEdicao, cores: updated });
                        }}
                        onLimpar={() => setItemEmEdicao({ ...itemEmEdicao, cores: [] })}
                        onDetectarCores={handleDetectarCoresEdicao}
                        detectandoCores={detectandoCoresEdicao}
                        erroDeteccaoCor={erroDeteccaoCorEdicao}
                      />
                    )}
                  </div>
                </div>

                {/* RODAPÉ INTELIGENTE: EXCLUIR + NAVEGAÇÃO EM LOTE + SALVAR */}
                <div className="cg-modal-footer cg-mb-edit-footer">
                  <div className="cg-mb-edit-footer-left">
                    <button
                      type="button"
                      className="cg-mb-btn-del-inline"
                      onClick={handleExcluirItemNaEdicao}
                      title="Excluir este elemento da biblioteca"
                    >
                      <i className="fas fa-trash-alt"></i> Excluir
                    </button>

                    {totalFiltrados > 1 && idxAtual >= 0 && (
                      <div className="cg-mb-edit-nav-group">
                        <button
                          type="button"
                          className="cg-mb-nav-btn"
                          disabled={!temAnterior}
                          onClick={() => temAnterior && handleAbrirEdicaoItem(itensMoodboardFiltrados[idxAtual - 1])}
                          title="Elemento anterior"
                        >
                          <i className="fas fa-chevron-left"></i>
                        </button>
                        <button
                          type="button"
                          className="cg-mb-nav-btn"
                          disabled={!temProximo}
                          onClick={() => temProximo && handleAbrirEdicaoItem(itensMoodboardFiltrados[idxAtual + 1])}
                          title="Próximo elemento"
                        >
                          <i className="fas fa-chevron-right"></i>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="cg-mb-edit-footer-right">
                    <button type="button" className="cg-btn-cancel" onClick={() => setModalEdicaoItemAberto(false)}>
                      Cancelar
                    </button>
                    {temProximo && (
                      <button
                        type="button"
                        className="cg-mb-btn-save-next"
                        disabled={salvandoEdicaoItem}
                        onClick={() => handleSalvarEdicaoItem(null, true)}
                        title="Salva este item e já abre o próximo da fila"
                      >
                        Salvar e Próximo <i className="fas fa-arrow-right"></i>
                      </button>
                    )}
                    <button type="submit" className="cg-btn-save" disabled={salvandoEdicaoItem}>
                      {salvandoEdicaoItem ? <><i className="fas fa-spinner fa-spin"></i> Salvando...</> : <><i className="fas fa-check"></i> Salvar</>}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
          </div>,
          document.body
        );
      })()}

      {/* 🏷️ MODAL: GERENCIAR CATEGORIAS DO MOODBOARD (PORTAL CENTRALIZADO) */}
      {modalCategoriasAberto && createPortal(
        <div className="cg-portal-root">
        <div className="cg-modal-overlay" onClick={() => setModalCategoriasAberto(false)}>
          <div className="cg-modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '640px', width: '95%' }}>
            <div className="cg-modal-header">
              <h2><i className="fas fa-tags"></i> Gerenciar Categorias do Moodboard</h2>
              <button className="cg-modal-close" onClick={() => setModalCategoriasAberto(false)}>✕</button>
            </div>
            <div className="cg-modal-body cg-cats-modal-wrap">
              <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: '#64748b', lineHeight: 1.4 }}>
                As categorias cadastradas aqui aparecem automaticamente nos filtros e no modal de Upload para todas as usuárias do Celebre em tempo real.
              </p>

              {/* Formulário: Nova Categoria */}
              <form onSubmit={handleAdicionarCategoria} className="cg-new-cat-card">
                <div className="cg-new-cat-title">
                  <i className="fas fa-plus-circle"></i> Cadastrar Nova Categoria
                </div>
                <div className="cg-new-cat-inputs-row">
                  <input
                    type="text"
                    className="cg-cat-emoji-input"
                    value={novaCatForm.icone}
                    onChange={e => setNovaCatForm({ ...novaCatForm, icone: e.target.value })}
                    placeholder="🌸"
                    maxLength={4}
                    title="Emoji ou Ícone"
                  />
                  <input
                    type="text"
                    className="cg-cat-name-input"
                    value={novaCatForm.nome}
                    onChange={e => setNovaCatForm({ ...novaCatForm, nome: e.target.value })}
                    placeholder="Ex: Doces Fake, Bolos Cenográficos, Velas..."
                    required
                  />
                  <button type="submit" className="cg-btn-add-cat" disabled={salvandoCategorias}>
                    {salvandoCategorias ? 'Salvando...' : '+ Adicionar'}
                  </button>
                </div>
                {/* Sugestões de Emojis Rápidos */}
                <div className="cg-quick-emojis-row">
                  <span style={{ fontSize: '10.5px', color: '#94a3b8', marginRight: '4px' }}>Sugestões:</span>
                  {['🌸', '🧸', '🍽️', '🦸', '🎈', '🏛️', '🛋️', '✨', '🧁', '🕯️', '🎂', '🎀', '🎪', '🪴', '🪑', '📦'].map(emoji => (
                    <button
                      key={emoji}
                      type="button"
                      className="cg-quick-emoji-btn"
                      onClick={() => setNovaCatForm({ ...novaCatForm, icone: emoji })}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </form>

              {/* Lista de Categorias Ativas */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                <strong style={{ fontSize: '12.5px', color: '#0f172a' }}>
                  Categorias Ativas ({categoriasMoodboard.length})
                </strong>
                <button
                  type="button"
                  onClick={handleRestaurarCategoriasPadrao}
                  style={{ background: 'transparent', border: 'none', color: '#c5a059', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
                  title="Restaurar lista original do Celebre"
                >
                  ↺ Restaurar Padrões
                </button>
              </div>

              <div className="cg-cats-grid">
                {categoriasMoodboard.map(cat => (
                  <div key={cat.id} className="cg-cat-item-card">
                    {catEditandoId === cat.id ? (
                      <div style={{ display: 'flex', gap: '6px', width: '100%', alignItems: 'center' }}>
                        <input
                          type="text"
                          className="cg-cat-emoji-input"
                          style={{ width: '40px', height: '32px', fontSize: '14px' }}
                          value={catEditandoForm.icone}
                          onChange={e => setCatEditandoForm({ ...catEditandoForm, icone: e.target.value })}
                        />
                        <input
                          type="text"
                          className="cg-cat-name-input"
                          style={{ height: '32px', fontSize: '12px' }}
                          value={catEditandoForm.nome}
                          onChange={e => setCatEditandoForm({ ...catEditandoForm, nome: e.target.value })}
                        />
                        <button
                          type="button"
                          className="cg-btn-cat-action"
                          style={{ background: '#0f172a', color: '#c5a059' }}
                          onClick={() => handleSalvarEdicaoCategoria(cat.id)}
                          title="Salvar"
                        >
                          ✓
                        </button>
                        <button
                          type="button"
                          className="cg-btn-cat-action"
                          onClick={() => setCatEditandoId(null)}
                          title="Cancelar"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="cg-cat-item-info">
                          <span className="cg-cat-item-icon">{cat.icone || '🏷️'}</span>
                          <div>
                            <div className="cg-cat-item-name">{cat.nome}</div>
                            <span className="cg-cat-item-id">ID: {cat.id}</span>
                          </div>
                        </div>
                        <div className="cg-cat-item-actions">
                          <button
                            type="button"
                            className="cg-btn-cat-action"
                            onClick={() => {
                              setCatEditandoId(cat.id);
                              setCatEditandoForm({ nome: cat.nome, icone: cat.icone || '🏷️' });
                            }}
                            title="Editar categoria"
                          >
                            <i className="fas fa-pencil-alt"></i>
                          </button>
                          <button
                            type="button"
                            className="cg-btn-cat-action danger"
                            onClick={() => handleExcluirCategoria(cat.id)}
                            title="Excluir categoria"
                          >
                            <i className="fas fa-trash-alt"></i>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="cg-modal-footer">
              <button type="button" className="cg-btn-cancel" onClick={() => setModalCategoriasAberto(false)}>
                Fechar
              </button>
            </div>
          </div>
        </div>
        </div>,
        document.body
      )}

      {/* 🌿 MODAL: CADASTRAR NOVO ÍCONE / APLIQUE VETORIAL (PORTAL CENTRALIZADO) */}
      {modalNovoOrnamentoAberto && createPortal(
        <div className="cg-portal-root">
        <div className="cg-modal-overlay" onClick={() => setModalNovoOrnamentoAberto(false)}>
          <div className="cg-modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '680px', width: '95%' }}>
            <div className="cg-modal-header">
              <h2><i className="fas fa-crown"></i> Cadastrar Novo Ícone / Aplique Vetorial</h2>
              <button className="cg-modal-close" onClick={() => setModalNovoOrnamentoAberto(false)}>✕</button>
            </div>

            <form onSubmit={handleSalvarNovoOrnamento}>
              <div className="cg-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: 1.4 }}>
                  Adicione novos ícones e apliques para que fiquem disponíveis como padrão no catálogo de Letreiros & Ícones para todas as usuárias do Celebre.
                </p>

                {/* Linha 1: Nome + Emoji + ViewBox */}
                <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr 140px', gap: '12px' }}>
                  <div className="cg-form-group">
                    <label className="cg-form-label">Emoji:</label>
                    <input
                      type="text"
                      className="cg-form-input"
                      style={{ textAlign: 'center', fontSize: '16px' }}
                      value={novoOrnamentoForm.emoji}
                      onChange={e => setNovoOrnamentoForm({ ...novoOrnamentoForm, emoji: e.target.value })}
                      placeholder="✨"
                      maxLength={4}
                    />
                  </div>

                  <div className="cg-form-group">
                    <label className="cg-form-label">Nome do Ícone / Aplique:</label>
                    <input
                      type="text"
                      className="cg-form-input"
                      value={novoOrnamentoForm.nome}
                      onChange={e => setNovoOrnamentoForm({ ...novoOrnamentoForm, nome: e.target.value })}
                      placeholder="Ex: Ursinho Real, Borboleta 3D, Anjo..."
                      required
                    />
                  </div>

                  <div className="cg-form-group">
                    <label className="cg-form-label">ViewBox SVG:</label>
                    <input
                      type="text"
                      className="cg-form-input"
                      value={novoOrnamentoForm.viewBox}
                      onChange={e => setNovoOrnamentoForm({ ...novoOrnamentoForm, viewBox: e.target.value })}
                      placeholder="0 0 100 100"
                    />
                  </div>
                </div>

                {/* Linha 2: Código SVG ou Caminho Path */}
                <div className="cg-form-group">
                  <label className="cg-form-label">
                    Código SVG ou Caminho Vetorial (Path 'd'):
                  </label>
                  <textarea
                    className="cg-form-textarea"
                    style={{ fontFamily: 'monospace', fontSize: '12px', minHeight: '120px', width: '100%', resize: 'vertical' }}
                    value={novoOrnamentoForm.d || novoOrnamentoForm.svgContent}
                    onChange={e => {
                      const val = e.target.value;
                      if (val.includes('<svg') || val.includes('<g') || val.includes('<polygon') || val.includes('<circle')) {
                        setNovoOrnamentoForm({ ...novoOrnamentoForm, svgContent: val, d: '' });
                      } else {
                        setNovoOrnamentoForm({ ...novoOrnamentoForm, d: val, svgContent: '' });
                      }
                    }}
                    placeholder="Cole aqui o código SVG completo (<svg>...</svg>) OU a tag <path d='...' /> OU apenas o caminho d='M10,20 ...'"
                    required
                  />
                  <small style={{ color: '#64748b', fontSize: '11px', marginTop: '4px' }}>
                    💡 Dica: Você pode copiar o SVG do Canva, Figma, Freepik ou Flaticon e colar aqui diretamente.
                  </small>
                </div>

                {/* Linha 3: Live Preview Instantâneo */}
                <div style={{
                  background: 'linear-gradient(135deg, #0f172a, #1e293b)',
                  borderRadius: '10px',
                  padding: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '20px'
                }}>
                  <div style={{
                    width: '80px',
                    height: '80px',
                    background: 'rgba(255,255,255,0.05)',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px dashed rgba(197, 160, 89, 0.4)',
                    flexShrink: 0
                  }}>
                    {novoOrnamentoForm.d || novoOrnamentoForm.svgContent ? (
                      <svg width="60" height="60" viewBox={novoOrnamentoForm.viewBox || "0 0 100 100"}>
                        <defs>
                          <linearGradient id="modal-preview-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#bf953f" />
                            <stop offset="50%" stopColor="#fcf6ba" />
                            <stop offset="100%" stopColor="#aa771c" />
                          </linearGradient>
                        </defs>
                        {novoOrnamentoForm.d ? (
                          <path d={novoOrnamentoForm.d} fill="url(#modal-preview-gold)" />
                        ) : (
                          <g dangerouslySetInnerHTML={{
                            __html: sanitizarSvg(
                              (novoOrnamentoForm.svgContent || '')
                                .replace(/currentColor/g, 'url(#modal-preview-gold)')
                                .replace(/fill="[^"]*"/g, 'fill="url(#modal-preview-gold)"')
                            )
                          }} />
                        )}
                      </svg>
                    ) : (
                      <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11px', textAlign: 'center' }}>
                        Preview do Vetor
                      </span>
                    )}
                  </div>
                  <div style={{ color: '#ffffff' }}>
                    <div style={{ fontWeight: 'bold', fontSize: '14px', color: '#c5a059', marginBottom: '4px' }}>
                      {novoOrnamentoForm.emoji || '✨'} {novoOrnamentoForm.nome || 'Nome do Ícone'}
                    </div>
                    <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                      {novoOrnamentoForm.d || novoOrnamentoForm.svgContent
                        ? '✨ Vetor reconhecido! Veja ao lado como ele será renderizado em Acrílico Dourado.'
                        : 'Cole o código ou caminho do vetor acima para visualizar a prévia instantânea.'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="cg-modal-footer">
                <button type="button" className="cg-btn-cancel" onClick={() => setModalNovoOrnamentoAberto(false)}>
                  Cancelar
                </button>
                <button type="submit" className="cg-btn-save" disabled={salvandoOrnamento}>
                  {salvandoOrnamento ? <><i className="fas fa-spinner fa-spin"></i> Salvando...</> : <><i className="fas fa-check"></i> Salvar Ícone no Sistema</>}
                </button>
              </div>
            </form>
          </div>
        </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default ControleGeral;
