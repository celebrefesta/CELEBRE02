import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import './CentralAjudaModal.css';

const GUIAS_AJUDA = [
  {
    id: 'marca',
    categoria: 'Primeiros Passos',
    icone: 'fas fa-store',
    titulo: 'Como personalizar logo, cores da marca e chave PIX',
    resumo: 'Deixe contratos, recibos e seu Catálogo Online com a identidade da sua empresa.',
    rota: '/configuracoes',
    labelBotao: 'Abrir Configurações',
    palavrasChave: 'logo marca cor pix endereco empresa configuracoes tema',
    passos: [
      'Acesse Configurações no menu do seu perfil (canto superior direito).',
      'Envie a logomarca da sua empresa e preencha CNPJ/CPF, endereço do galpão e WhatsApp comercial.',
      'Cadastre sua chave PIX para que ela apareça automaticamente nos orçamentos e recibos.',
      'Escolha a cor de destaque da sua marca e clique em Salvar — ela atualiza todo o sistema na hora.'
    ]
  },
  {
    id: 'acervo',
    categoria: 'Acervo & Locações',
    icone: 'fas fa-box-open',
    titulo: 'Como cadastrar peças avulsas e Kits Pegue & Monte',
    resumo: 'Organize seu estoque com SKU automático, fotos HD e controle de manutenção.',
    rota: '/cadastro-estoque',
    labelBotao: 'Cadastrar Item',
    palavrasChave: 'estoque peca kit pegue monte decoracao sku foto acervo',
    passos: [
      'Vá em Estoque & Acervo e clique em + Novo Item.',
      'Escolha se é Peça Avulsa, Kit Pegue & Monte ou Decoração Completa — o SKU é gerado automaticamente.',
      'Defina a quantidade total, valor de locação e valor de reposição (usado em caso de avaria).',
      'Marque "Exibir no Catálogo Online" se quiser que os clientes vejam a peça na sua vitrine pública.'
    ]
  },
  {
    id: 'disponibilidade',
    categoria: 'Acervo & Locações',
    icone: 'fas fa-calendar-alt',
    titulo: 'Como evitar overbooking com a Matriz de Disponibilidade',
    resumo: 'Veja em segundos quais peças estão livres, reservadas ou em reforma em cada data.',
    rota: '/disponibilidade',
    labelBotao: 'Abrir Disponibilidade',
    palavrasChave: 'overbooking agenda data livre ocupado reforma conflito matriz',
    passos: [
      'Abra Locações → Disponibilidade para ver o calendário visual de todo o seu acervo.',
      'Ao criar uma Nova Locação, o sistema já calcula automaticamente a quantidade livre entre a data de retirada e a devolução.',
      'Peças marcadas em manutenção ou reforma são descontadas automaticamente da disponibilidade.'
    ]
  },
  {
    id: 'locacao',
    categoria: 'Acervo & Locações',
    icone: 'fas fa-shopping-cart',
    titulo: 'Como criar orçamento, confirmar locação e imprimir romaneio',
    resumo: 'Fluxo completo do atendimento inicial até a separação no galpão.',
    rota: '/locacoes/nova',
    labelBotao: 'Nova Locação',
    palavrasChave: 'orcamento locacao pedido frete desconto sinal romaneio whatsapp',
    passos: [
      'Clique em Nova Locação, selecione o cliente (ou cadastre na hora) e defina Retirada, Evento e Devolução.',
      'Adicione as peças/kits desejados, informe frete, sinal e desconto — o total é recalculado na hora.',
      'Salve como Orçamento para enviar a proposta no WhatsApp; quando o cliente pagar o sinal, mude para Confirmado.',
      'No dia da separação, abra o Romaneio / Mapa de Separação em PDF ou envie direto para a equipe do galpão.'
    ]
  },
  {
    id: 'catalogo',
    categoria: 'Catálogo & Contratos',
    icone: 'fas fa-gem',
    titulo: 'Como ativar e compartilhar seu Catálogo Online & Auto-Cadastro',
    resumo: 'Receba pedidos de orçamento e cadastros de clientes direto pelo link no WhatsApp ou Instagram.',
    rota: '/minha-vitrine',
    labelBotao: 'Abrir Minha Vitrine',
    palavrasChave: 'catalogo vitrine link bio instagram whatsapp autocadastro cliente',
    passos: [
      'Acesse Minha Vitrine para copiar o link oficial do seu Catálogo Online e colar na bio do Instagram ou WhatsApp.',
      'O cliente escolhe a data da festa, monta o carrinho e envia o pedido — ele entra automaticamente como Orçamento no seu painel.',
      'Você também pode enviar o link de Auto-Cadastro (em Clientes) para o próprio cliente preencher CPF, endereço e telefone.'
    ]
  },
  {
    id: 'contrato',
    categoria: 'Catálogo & Contratos',
    icone: 'fas fa-file-signature',
    titulo: 'Como enviar Contrato com Assinatura Digital pelo celular',
    resumo: 'Seu cliente assina com o dedo na tela do celular e o contrato fica travado contra alterações.',
    rota: '/contratos',
    labelBotao: 'Abrir Contratos',
    palavrasChave: 'contrato assinatura digital pdf clausula modelo link',
    passos: [
      'Em Contratos → Modelos, personalize suas cláusulas padrão uma única vez.',
      'Clique em Novo Contrato vinculando a locação — os dados do cliente, peças e valores são preenchidos automaticamente.',
      'Clique em Enviar Link de Assinatura no WhatsApp: o cliente assina na tela do celular e o documento é selado digitalmente.'
    ]
  },
  {
    id: 'logistica',
    categoria: 'Galpão & Equipe',
    icone: 'fas fa-qrcode',
    titulo: 'Como fazer Check-out, Check-in e cobrar avarias automaticamente',
    resumo: 'Confira saída e retorno com leitor de QR Code/código de barras e lance avarias direto no caixa.',
    rota: '/logistica',
    labelBotao: 'Abrir Logística',
    palavrasChave: 'checkin checkout avaria quebra qr code bipagem galpao devolucao',
    passos: [
      'Use o Kanban de Logística para acompanhar cada pedido: Separação → Saída (Check-out) → Retorno (Check-in).',
      'No celular, clique no ícone de bipagem para conferir as peças usando a câmera (QR Code / código de barras).',
      'Se alguma peça voltar quebrada ou faltando no Check-in, registre a avaria com foto — o valor de ressarcimento já pode ser lançado automaticamente no Financeiro.'
    ]
  },
  {
    id: 'equipe',
    categoria: 'Galpão & Equipe',
    icone: 'fas fa-users-cog',
    titulo: 'Como adicionar funcionários e controlar permissões',
    resumo: 'Libere apenas os módulos que cada colaborador precisa ver (ex.: esconder Financeiro da equipe de galpão).',
    rota: '/usuarios',
    labelBotao: 'Gerenciar Equipe',
    palavrasChave: 'equipe funcionario permissao acesso financeiro dre relatorio',
    passos: [
      'No menu do seu perfil (canto superior direito), abra Equipe.',
      'Cadastre o e-mail do colaborador, cargo e marque exatamente quais módulos ele pode acessar.',
      'O funcionário faz login com o próprio e-mail e o Celebre bloqueia automaticamente os módulos não autorizados.'
    ]
  }
];

const CATEGORIAS = ['Todos', 'Primeiros Passos', 'Acervo & Locações', 'Catálogo & Contratos', 'Galpão & Equipe'];

const CentralAjudaModal = () => {
  const navigate = useNavigate();
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState('Todos');
  const [guiaAbertoId, setGuiaAbertoId] = useState('marca');

  useEffect(() => {
    if (!aberto) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setAberto(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [aberto]);

  const guiasFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return GUIAS_AJUDA.filter((g) => {
      if (categoria !== 'Todos' && g.categoria !== categoria) return false;
      if (!termo) return true;
      return (
        g.titulo.toLowerCase().includes(termo) ||
        g.resumo.toLowerCase().includes(termo) ||
        g.palavrasChave.toLowerCase().includes(termo) ||
        g.passos.some((p) => p.toLowerCase().includes(termo))
      );
    });
  }, [busca, categoria]);

  const abrirRota = (rota) => {
    setAberto(false);
    navigate(rota);
  };

  return (
    <>
      <button
        type="button"
        className="celebre-ajuda-trigger"
        onClick={() => setAberto(true)}
        title="Central de Ajuda & Guias Rápidos Celebre"
        aria-label="Abrir Central de Ajuda"
      >
        <i className="fas fa-question-circle" aria-hidden="true"></i>
        <span className="celebre-ajuda-trigger-label">Ajuda</span>
      </button>

      {aberto &&
        createPortal(
          <div
            className="celebre-ajuda-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="celebre-ajuda-heading"
            onClick={(e) => {
              if (e.target === e.currentTarget) setAberto(false);
            }}
          >
            <div className="celebre-ajuda-modal">
              <div className="celebre-ajuda-header">
                <div>
                  <span className="celebre-ajuda-eyebrow">Central de Ajuda Celebre</span>
                  <h2 id="celebre-ajuda-heading" className="celebre-ajuda-title">
                    Como podemos ajudar hoje?
                  </h2>
                </div>
                <button
                  type="button"
                  className="celebre-ajuda-close"
                  onClick={() => setAberto(false)}
                  aria-label="Fechar Central de Ajuda"
                >
                  <i className="fas fa-times" aria-hidden="true"></i>
                </button>
              </div>

              <div className="celebre-ajuda-controls">
                <div className="celebre-ajuda-search-box">
                  <i className="fas fa-search" aria-hidden="true"></i>
                  <input
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar dúvida... (ex.: contrato, catálogo, avaria, pix, equipe)"
                    aria-label="Buscar guias de ajuda"
                  />
                  {busca && (
                    <button
                      type="button"
                      className="celebre-ajuda-clear"
                      onClick={() => setBusca('')}
                      aria-label="Limpar busca"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="celebre-ajuda-cats" role="tablist" aria-label="Categorias de ajuda">
                  {CATEGORIAS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={categoria === cat}
                      className={`celebre-ajuda-cat-pill ${categoria === cat ? 'is-active' : ''}`}
                      onClick={() => setCategoria(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="celebre-ajuda-list">
                {guiasFiltrados.length === 0 ? (
                  <div className="celebre-ajuda-empty">
                    <i className="fas fa-search" aria-hidden="true"></i>
                    <p>Nenhum guia encontrado para &ldquo;{busca}&rdquo;.</p>
                    <button
                      type="button"
                      className="celebre-ajuda-reset"
                      onClick={() => {
                        setBusca('');
                        setCategoria('Todos');
                      }}
                    >
                      Ver todos os guias
                    </button>
                  </div>
                ) : (
                  guiasFiltrados.map((guia) => {
                    const expandido = guiaAbertoId === guia.id;
                    return (
                      <div key={guia.id} className={`celebre-ajuda-item ${expandido ? 'is-open' : ''}`}>
                        <button
                          type="button"
                          className="celebre-ajuda-item-head"
                          onClick={() => setGuiaAbertoId(expandido ? null : guia.id)}
                          aria-expanded={expandido}
                        >
                          <div className="celebre-ajuda-item-ico">
                            <i className={guia.icone} aria-hidden="true"></i>
                          </div>
                          <div className="celebre-ajuda-item-meta">
                            <span className="celebre-ajuda-item-cat">{guia.categoria}</span>
                            <strong>{guia.titulo}</strong>
                            <small>{guia.resumo}</small>
                          </div>
                          <i
                            className={`fas fa-chevron-${expandido ? 'up' : 'down'} celebre-ajuda-chevron`}
                            aria-hidden="true"
                          ></i>
                        </button>

                        {expandido && (
                          <div className="celebre-ajuda-item-body">
                            <ol className="celebre-ajuda-steps">
                              {guia.passos.map((passo, idx) => (
                                <li key={idx}>{passo}</li>
                              ))}
                            </ol>
                            <div className="celebre-ajuda-item-actions">
                              <button
                                type="button"
                                className="celebre-ajuda-go-btn"
                                onClick={() => abrirRota(guia.rota)}
                              >
                                {guia.labelBotao} <i className="fas fa-arrow-right" aria-hidden="true"></i>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="celebre-ajuda-footer">
                <span>Ainda precisa de ajuda da nossa equipe?</span>
                <a
                  href="mailto:suporte@celebrefesta.com.br?subject=Ajuda%20-%20Sistema%20Celebre"
                  className="celebre-ajuda-support-link"
                >
                  <i className="fas fa-envelope" aria-hidden="true"></i> suporte@celebrefesta.com.br
                </a>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default CentralAjudaModal;
