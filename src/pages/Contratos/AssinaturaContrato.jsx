import React, { useRef, useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { db } from "../../firebaseConfig";
import { doc, getDoc, updateDoc, collection, addDoc, serverTimestamp } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import SignatureCanvas from "react-signature-canvas";
import { processarDisparoAutomatico } from "../../utils/notificacoesDispatchService";
import { gerarLinkPublico } from "../../utils/urlUtils";
import "./AssinaturaContrato.css";

const AssinaturaContrato = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  // 🔥 Autenticação e Chave Mestra
  const auth = getAuth();
  const usuarioLogado = auth.currentUser;
  
  const [searchParams] = useSearchParams();
  const isExternal = searchParams.get("external") === "true"; 
  
  // 🔥 IDENTIFICAÇÃO CORPORATIVA
  const tenantId = localStorage.getItem('tenantId') || usuarioLogado?.uid;
  
  const sigCliente = useRef(null);
  const sigAgape = useRef(null);
  
  const [contrato, setContrato] = useState(null);
  const [assinaturaGlobal, setAssinaturaGlobal] = useState(null); 
  const [nomeEmpresa, setNomeEmpresa] = useState("Nossa Empresa");

  const [carregando, setCarregando] = useState(true);
  const [status, setStatus] = useState("pronto");

  // 🔥 SISTEMA DE AUDITORIA (ESPIÃO DE ASSINATURAS VINCULADO À EMPRESA)
  const registrarLog = async (acao, detalhes, dadosContrato) => {
    try {
      const nomeResponsavel = isExternal ? (dadosContrato?.cliente || "Cliente Externo") : (localStorage.getItem('funcName') || usuarioLogado?.displayName || usuarioLogado?.email || "Equipa");
      const donoDoContratoId = dadosContrato?.userId || tenantId;

      if (!donoDoContratoId) return;
      
      await addDoc(collection(db, "logs_atividades"), {
        empresaId: donoDoContratoId,
        userId: donoDoContratoId,
        funcionarioId: usuarioLogado?.uid || "externo",
        nomeFuncionario: nomeResponsavel,
        usuarioEmail: usuarioLogado?.email || "N/A",
        acao: acao.toUpperCase(),
        detalhes: detalhes,
        dataHora: new Date().toISOString(),
        criadoEm: serverTimestamp()
      });
    } catch (error) {
      console.error("Erro ao gravar log da assinatura:", error);
    }
  };

  useEffect(() => {
    const buscarDados = async () => {
      try {
        const docSnap = await getDoc(doc(db, "contratos", id));
        if (docSnap.exists()) {
          const data = docSnap.data();

          // 🔥 BLINDAGEM MULTI-EMPRESA INTELIGENTE
          if (!isExternal) {
              if (!usuarioLogado) {
                  navigate('/login');
                  return;
              }
              // Bloqueia se o usuário logado tentar ver um contrato que não é da sua empresa
              if (data.userId && data.userId !== tenantId) {
                  alert("Acesso negado: Este contrato pertence a outra empresa.");
                  navigate("/contratos");
                  return;
              }
          }

          setContrato(data);

          // 🔥 BUSCA O COFRE CERTO PARA A LOGO E ASSINATURA DA EMPRESA
          const donoId = data.userId || tenantId;
          
          if (donoId) {
              const carregarAssinaturaPublica = async () => {
                  try {
                      const qs = `tenantId=${encodeURIComponent(donoId)}&modo=assinatura&contratoId=${encodeURIComponent(id)}`;
                      let resp = await fetch(`/api/vitrine-publica?${qs}`).catch(() => null);
                      if (!resp || !resp.ok) {
                          resp = await fetch(`https://us-central1-celebre-9f5c9.cloudfunctions.net/obterVitrinePublica?${qs}`).catch(() => null);
                      }
                      if (resp && resp.ok) {
                          const payload = await resp.json();
                          if (payload?.empresa?.assinatura) setAssinaturaGlobal(payload.empresa.assinatura);
                          if (payload?.empresa?.nome) setNomeEmpresa(payload.empresa.nome);
                      }
                  } catch (_) {}
              };

              if (isExternal || !usuarioLogado) {
                  await carregarAssinaturaPublica();
              } else {
                  try {
                      const configRef = doc(db, "configuracoes_empresa", donoId);
                      const configSnap = await getDoc(configRef);
                      if (configSnap.exists()) {
                          const dadosConfig = configSnap.data();
                          if (dadosConfig.assinatura) setAssinaturaGlobal(dadosConfig.assinatura);
                          if (dadosConfig.nomeEmpresa || dadosConfig.nome) setNomeEmpresa(dadosConfig.nomeEmpresa || dadosConfig.nome);
                      }
                  } catch (_) {
                      await carregarAssinaturaPublica();
                  }
              }
          }
        } else {
          alert("Contrato não encontrado");
          if (!isExternal) navigate("/contratos");
        }
      } catch (err) { 
        console.error("Erro ao buscar dados:", err);
      } finally { 
        setCarregando(false); 
      }
    };

    buscarDados();
  }, [id, navigate, isExternal, usuarioLogado, tenantId]);

  const enviarWhatsapp = () => {
    const linkAssinatura = gerarLinkPublico(`/assinatura/${id}?external=true`);
    const textoBruto = `Olá ${contrato.cliente}!\n\nAqui está o link para a assinatura digital do seu contrato da *${nomeEmpresa}*:\n\n👉 ${linkAssinatura}\n\nÉ só clicar, desenhar sua assinatura na tela e salvar!`;
    const mensagem = encodeURIComponent(textoBruto);
    const fone = contrato.telefone ? String(contrato.telefone).replace(/\D/g, "") : "";
    
    let urlZap;
    if (fone.length >= 10) {
        urlZap = `https://api.whatsapp.com/send?phone=55${fone}&text=${mensagem}`;
    } else {
        urlZap = `https://api.whatsapp.com/send?text=${mensagem}`;
    }

    window.open(urlZap, "_blank", "noopener,noreferrer");
  };

  const limparCliente = () => { 
      if(sigCliente.current && typeof sigCliente.current.clear === 'function') sigCliente.current.clear();
  };

  const limparAgape = () => { 
      if(sigAgape.current && typeof sigAgape.current.clear === 'function') sigAgape.current.clear();
  };

  const salvarAssinaturas = async () => {
    let novaAssinaturaCliente = null;
    let novaAssinaturaAgape = null;

    if (sigCliente.current && typeof sigCliente.current.isEmpty === 'function' && !sigCliente.current.isEmpty()) {
        novaAssinaturaCliente = sigCliente.current.getCanvas().toDataURL("image/png");
    }

    if (sigAgape.current && typeof sigAgape.current.isEmpty === 'function' && !sigAgape.current.isEmpty()) {
        novaAssinaturaAgape = sigAgape.current.getCanvas().toDataURL("image/png");
    }

    if (!novaAssinaturaCliente && !novaAssinaturaAgape) {
        alert("⚠️ Faça sua assinatura antes de salvar!");
        return;
    }

    setStatus("salvando");

    try {
      const docRef = doc(db, "contratos", id);
      const atualizacao = {};

      if (novaAssinaturaCliente) atualizacao.assinaturaCliente = novaAssinaturaCliente;
      if (novaAssinaturaAgape) atualizacao.assinaturaAgape = novaAssinaturaAgape;
      
      if (!contrato.assinaturaAgape && assinaturaGlobal) {
          atualizacao.assinaturaAgape = assinaturaGlobal;
      }

      const temCliente = contrato.assinaturaCliente || novaAssinaturaCliente;
      const temAgape = contrato.assinaturaAgape || novaAssinaturaAgape || assinaturaGlobal;
      
      if (temCliente && temAgape) {
          atualizacao.status = "Assinado";
          atualizacao.dataAssinatura = new Date().toISOString();
      }

      await updateDoc(docRef, atualizacao);

      // 🔥 CHAMA O ESPIÃO APÓS SALVAR A ASSINATURA
      let quemAssinou = [];
      if (novaAssinaturaCliente) quemAssinou.push("Cliente");
      if (novaAssinaturaAgape) quemAssinou.push("Empresa");

      await registrarLog(
        "COLETA DE ASSINATURA DIGITAL",
        `Assinatura(s) recolhida(s) no documento: ${quemAssinou.join(" e ")}. O contrato de ${contrato?.cliente} agora está no status: ${atualizacao.status || contrato?.status}.`,
        contrato
      );

      // 🔔 Disparo automático de notificação de contrato assinado (Gestor + Cliente)
      const idTenantAlvo = contrato?.userId || tenantId;
      if (idTenantAlvo) {
        processarDisparoAutomatico({
          tenantId: idTenantAlvo,
          evento: 'contrato_assinado',
          destinatario: 'ambos',
          dados: {
            nomeCliente: contrato?.cliente || 'Cliente',
            clienteEmail: contrato?.email || '',
            clienteTelefone: contrato?.telefone || '',
            numeroPedido: contrato?.id || id,
            linkContrato: gerarLinkPublico(`/assinatura/${id}?external=true`),
            nomeEmpresa: nomeEmpresa || 'Celebre Festas',
            telefoneEmpresa: ''
          }
        }).catch(eNotif => console.warn("Aviso ao disparar notificação contrato assinado:", eNotif));
      }

      setStatus("sucesso");
      setTimeout(() => {
        alert("✅ Assinatura salva com sucesso!");
        window.location.reload(); 
      }, 500);
      
    } catch (error) {
      console.error(error);
      setStatus("erro");
      alert("❌ Erro ao salvar.");
    }
  };

  if (carregando) return <div className="loading-screen">Carregando dados...</div>;

  const imagemAgape = contrato?.assinaturaAgape || assinaturaGlobal;

  return (
    <div className="assinatura-container">
      <div className="assinatura-card">
        
        {!isExternal && (
          <div className="topo-card-acoes">
            <button className="btn-voltar-assinatura" onClick={() => navigate("/contratos")}>
              ← Voltar
            </button>
            
            {(imagemAgape && !contrato?.assinaturaCliente) && (
              <button className="btn-whatsapp-direto" onClick={enviarWhatsapp}>
                <span>Enviar Link</span> <i style={{fontStyle: 'normal'}}>📱</i>
              </button>
            )}
          </div>
        )}

        <header className="assinatura-header">
          <h1>Assinatura Digital 🖋️</h1>
          <p>Contrato de <strong>{contrato?.cliente}</strong></p>
        </header>

        <div className="resumo-contrato">
          <p><strong>Evento:</strong> {contrato?.tema || "---"}</p>
          <p><strong>Data:</strong> {contrato?.dataEvento ? contrato.dataEvento.split('-').reverse().join('/') : "--/--/----"}</p>
          <p><strong>Total:</strong> R$ {Number(contrato?.valorTotal || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</p>
        </div>

        <div className="canvas-wrapper">
          <label className="label-assinatura">✍️ ASSINATURA DO CLIENTE ({contrato?.cliente}):</label>
          {contrato?.assinaturaCliente ? (
             <div className="assinatura-trancada">
                 <div className="selo-ok">✅ ASSINADO E TRAVADO</div>
                 <img src={contrato.assinaturaCliente} alt="Assinatura Cliente" />
             </div>
          ) : (
            <>
              <div className="canvas-border">
                <SignatureCanvas ref={sigCliente} penColor="#0f172a" canvasProps={{ className: "sigCanvas" }} backgroundColor="transparent" />
              </div>
              <button className="btn-limpar" onClick={limparCliente}>Limpar / Refazer</button>
            </>
          )}
        </div>

        <div className="canvas-wrapper agape-wrapper">
          <label className="label-assinatura ouro">✍️ ASSINATURA {nomeEmpresa.toUpperCase()}:</label>
          {imagemAgape ? (
             <div className="assinatura-trancada ouro-border">
                 <div className="selo-ok">✅ ASSINATURA PADRÃO</div>
                 <img src={imagemAgape} alt="Assinatura da Empresa" />
             </div>
          ) : (
            <>
              <div className="canvas-border ouro-border">
                <SignatureCanvas ref={sigAgape} penColor="#b48a3c" canvasProps={{ className: "sigCanvas" }} backgroundColor="transparent" />
              </div>
              <button className="btn-limpar" onClick={limparAgape}>Limpar / Refazer</button>
            </>
          )}
        </div>

        {!contrato?.assinaturaCliente ? (
            <button 
              className="btn-confirmar-assinatura" 
              onClick={salvarAssinaturas}
              disabled={status !== "pronto" && status !== "erro"}
              style={{ backgroundColor: status === "sucesso" ? "#22c55e" : "#0f172a", opacity: status === "salvando" ? 0.7 : 1 }}
            >
              {status === "pronto" && "SALVAR ASSINATURA DO CLIENTE"}
              {status === "salvando" && "⏳ SALVANDO..."}
              {status === "sucesso" && "✅ SUCESSO!"}
              {status === "erro" && "ERRO - TENTE NOVAMENTE"}
            </button>
        ) : (
            <div className="contrato-finalizado-alerta">🎉 Contrato 100% Finalizado e Assinado!</div>
        )}
      </div>
    </div>
  );
};

export default AssinaturaContrato;