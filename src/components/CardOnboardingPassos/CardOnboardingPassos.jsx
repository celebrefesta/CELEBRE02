import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import './CardOnboardingPassos.css';

/**
 * 🎯 Onboarding Guiado "Primeiros 5 Passos" — Celebre
 * Exibido automaticamente apenas para empresas recém-cadastradas (que ainda não
 * completaram a ativação inicial e não dispensaram o guia).
 * Zero consultas extras ao Firestore: usa os contadores já carregados pelo Dashboard.
 */
const CardOnboardingPassos = ({
  tenantId,
  loading,
  isSuperAdmin,
  totalEstoque = 0,
  totalClientes = 0,
  totalLocacoes = 0
}) => {
  const navigate = useNavigate();

  const dismissKey = `celebre_onb_dismissed_${tenantId || 'default'}`;
  const visitedKey = `celebre_onb_visited_${tenantId || 'default'}`;

  const [dispensado, setDispensado] = useState(() => {
    try {
      return localStorage.getItem(dismissKey) === 'true';
    } catch {
      return false;
    }
  });

  const [visitados, setVisitados] = useState(() => {
    try {
      const raw = localStorage.getItem(visitedKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [recolhido, setRecolhido] = useState(false);

  const marcarVisitadoEIr = (id, rota) => {
    try {
      const proximo = { ...visitados, [id]: true };
      setVisitados(proximo);
      localStorage.setItem(visitedKey, JSON.stringify(proximo));
    } catch {}
    navigate(rota);
  };

  const handleDispensar = () => {
    try {
      localStorage.setItem(dismissKey, 'true');
    } catch {}
    setDispensado(true);
  };

  const passos = useMemo(() => {
    const temMarcaCustom =
      Boolean(visitados.empresa) ||
      Boolean(localStorage.getItem('accentColor') && localStorage.getItem('accentColor') !== '#c5a059');

    return [
      {
        id: 'empresa',
        titulo: 'Personalize sua empresa',
        descricao: 'Adicione logo, endereço e chave PIX',
        rota: '/configuracoes',
        icone: 'fas fa-store',
        concluido: temMarcaCustom
      },
      {
        id: 'estoque',
        titulo: 'Cadastre sua 1ª peça',
        descricao: 'Monte seu acervo e kits Pegue & Monte',
        rota: '/cadastro-estoque',
        icone: 'fas fa-box-open',
        concluido: totalEstoque > 0
      },
      {
        id: 'cliente',
        titulo: 'Cadastre seu 1º cliente',
        descricao: 'Ou envie seu link de auto-cadastro',
        rota: '/cadastro-cliente',
        icone: 'fas fa-user-plus',
        concluido: totalClientes > 0
      },
      {
        id: 'locacao',
        titulo: 'Crie sua 1ª locação',
        descricao: 'Gere orçamento e bloqueie as datas',
        rota: '/locacoes/nova',
        icone: 'fas fa-calendar-check',
        concluido: totalLocacoes > 0
      },
      {
        id: 'vitrine',
        titulo: 'Ative seu Catálogo Online',
        descricao: 'Compartilhe sua vitrine no WhatsApp',
        rota: '/minha-vitrine',
        icone: 'fas fa-gem',
        concluido: Boolean(visitados.vitrine)
      }
    ];
  }, [visitados, totalEstoque, totalClientes, totalLocacoes]);

  // Não exibe durante carregamento, para Super Admin, se dispensado ou para empresas já experientes
  const empresaJaVeterana = totalEstoque > 0 && totalClientes > 0 && totalLocacoes > 0;
  const concluidos = passos.filter((p) => p.concluido).length;
  const porcentagem = Math.round((concluidos / passos.length) * 100);

  if (loading || isSuperAdmin || dispensado || empresaJaVeterana || concluidos === passos.length) {
    return null;
  }

  return (
    <section className="celebre-onb-card" aria-label="Guia de primeiros passos Celebre">
      <div className="celebre-onb-header">
        <div className="celebre-onb-header-left">
          <div className="celebre-onb-badge">
            <i className="fas fa-rocket" aria-hidden="true"></i>
            <span>Primeiros Passos</span>
          </div>
          <h2 className="celebre-onb-title">
            Deixe sua locadora pronta em 5 minutos
          </h2>
          <p className="celebre-onb-sub">
            Complete os 5 passos abaixo para aproveitar 100% do seu teste grátis.
          </p>
        </div>

        <div className="celebre-onb-header-right">
          <div className="celebre-onb-progress-pill" aria-label={`Progresso: ${concluidos} de ${passos.length} passos concluídos`}>
            <strong>{concluidos}/{passos.length}</strong>
            <span>{porcentagem}%</span>
          </div>
          <button
            type="button"
            className="celebre-onb-btn-icon"
            onClick={() => setRecolhido((prev) => !prev)}
            title={recolhido ? 'Mostrar passos' : 'Recolher passos'}
            aria-expanded={!recolhido}
          >
            <i className={`fas fa-chevron-${recolhido ? 'down' : 'up'}`} aria-hidden="true"></i>
          </button>
          <button
            type="button"
            className="celebre-onb-btn-dismiss"
            onClick={handleDispensar}
            title="Ocultar este guia permanentemente"
          >
            Dispensar
          </button>
        </div>
      </div>

      <div className="celebre-onb-track" role="progressbar" aria-valuenow={porcentagem} aria-valuemin={0} aria-valuemax={100}>
        <div className="celebre-onb-fill" style={{ width: `${Math.max(6, porcentagem)}%` }}></div>
      </div>

      {!recolhido && (
        <div className="celebre-onb-grid">
          {passos.map((passo, index) => (
            <button
              key={passo.id}
              type="button"
              className={`celebre-onb-step ${passo.concluido ? 'is-done' : ''}`}
              onClick={() => marcarVisitadoEIr(passo.id, passo.rota)}
            >
              <div className="celebre-onb-step-top">
                <span className="celebre-onb-step-num">
                  {passo.concluido ? (
                    <i className="fas fa-check" aria-hidden="true"></i>
                  ) : (
                    index + 1
                  )}
                </span>
                <i className={`${passo.icone} celebre-onb-step-ico`} aria-hidden="true"></i>
              </div>
              <strong className="celebre-onb-step-title">{passo.titulo}</strong>
              <span className="celebre-onb-step-desc">{passo.descricao}</span>
              <span className="celebre-onb-step-cta">
                {passo.concluido ? 'Concluído' : 'Começar agora →'}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

export default CardOnboardingPassos;
