import React, { useState, useEffect, useMemo } from 'react';
import './Logistica.css';
import { db } from '../../firebaseConfig';
import { collection, getDocs, doc, updateDoc, getDoc, query, where, addDoc, serverTimestamp } from 'firebase/firestore'; 
import { useNavigate } from 'react-router-dom';
import { getAuth } from 'firebase/auth';
import ModalCheckinLocacao from '../Locacoes/ModalCheckinLocacao';
import { gerarEtiquetasCaixotePDF } from '../../utils/gerarEtiquetasCaixotePDF';
import { gerarComprovanteCheckinPDF } from '../../utils/gerarComprovanteCheckinPDF';
import { gerarRomaneioPDF } from './gerarRomaneioPDF';
import { gerarFolhaSeparacaoGalpaoPDF } from './gerarFolhaSeparacaoGalpaoPDF';
import { ModalAssinaturaEntrega } from './ModalAssinaturaEntrega';
import { ModalDesignarMotorista } from './ModalDesignarMotorista';
import TimelineLogistica from './TimelineLogistica';
import ModalLightboxFotos from './ModalLightboxFotos';
import ModalBipagemGalpao from './ModalBipagemGalpao';
import { processarDisparoAutomatico } from '../../utils/notificacoesDispatchService';
import { escapeHtml, sanitizarUrlSegura } from '../../utils/securityUtils';

// 🟢 ÍCONE OFICIAL DO WHATSAPP VETORIAL
export const IconeWhatsApp = ({ size = 16, color = "#25D366" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}>
    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
  </svg>
);

const Logistica = () => {
  const navigate = useNavigate();

  // 🔥 Autenticação e Chave Mestra
  const auth = getAuth();
  const usuarioLogado = auth.currentUser;
  const tenantId = localStorage.getItem('tenantId') || usuarioLogado?.uid;

  const [locacoes, setLocacoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [termoBusca, setTermoBusca] = useState('');
  const [filtroTempo, setFiltroTempo] = useState('tudo'); // 'hoje' | 'mes_atual' | 'tudo' | 'atrasados'
  const [filtroMotorista, setFiltroMotorista] = useState('todos');
  const [vistaAtual, setVistaAtual] = useState('kanban'); // 'kanban' | 'lista' | 'timeline'
  const [etapaMobileAtiva, setEtapaMobileAtiva] = useState('confirmado'); // 'confirmado' | 'preparacao' | 'entregue' | 'finalizado'
  
  const [checklistModalId, setChecklistModalId] = useState(null);
  const [relatorioModalLoc, setRelatorioModalLoc] = useState(null);
  const [modalAssinaturaLoc, setModalAssinaturaLoc] = useState(null);
  const [modalDesignarLoc, setModalDesignarLoc] = useState(null);
  const [modalEmbalagensAberta, setModalEmbalagensAberta] = useState(false);
  const [modalBipagemAberta, setModalBipagemAberta] = useState(false);
  const [pedidoBipagemSelecionado, setPedidoBipagemSelecionado] = useState(null);
  const [parametros, setParametros] = useState(null);
  const [textoRelatorio, setTextoRelatorio] = useState('');

  // ⚡ ABRIR SCANNER DE BIPAGEM CONTÍNUA DE GALPÃO
  const abrirBipagemGalpao = (loc = null) => {
    setPedidoBipagemSelecionado(loc);
    setModalBipagemAberta(true);
  };

  // 📸 LIGHTBOX FULLSCREEN DE FOTOS DE VISTORIA
  const [lightboxState, setLightboxState] = useState({
    isOpen: false,
    fotos: [],
    titulo: '',
    initialIndex: 0
  });

  const abrirLightboxFotos = (fotos, initialIndex = 0, titulo = 'Fotos da Vistoria') => {
    setLightboxState({
      isOpen: true,
      fotos,
      titulo,
      initialIndex
    });
  };

  // 📄 ABERTURA DIRETA DE VISUALIZAÇÃO DE PDF EM NOVA ABA (VISUALIZADOR NATIVO COM DOWNLOAD & IMPRESSÃO)
  const abrirPDFEmNovaAba = (res) => {
    if (!res) return;
    const url = typeof res === 'string' ? res : res.url;
    if (url) {
      window.open(url, '_blank');
    }
  };

  // 🛫🛬 MODAL DE CHECK-IN DE IDA E VOLTA
  const [modalCheckinAberta, setModalCheckinAberta] = useState(false);
  const [locacaoCheckin, setLocacaoCheckin] = useState(null);
  const [modoCheckin, setModoCheckin] = useState('IDA');

  const abrirCheckin = (loc, modo) => {
    setLocacaoCheckin(loc);
    setModoCheckin(modo);
    setModalCheckinAberta(true);
  };

  // 🔥 SISTEMA DE AUDITORIA (ESPIÃO CORPORATIVO)
  const registrarLog = async (acao, detalhes, pedidoId = "S/N", numeroPedido = "S/N") => {
    try {
      const nomeEquipa = localStorage.getItem('funcName') || usuarioLogado?.displayName || usuarioLogado?.email || "Equipe";
      await addDoc(collection(db, "logs_atividades"), {
        empresaId: tenantId,
        userId: tenantId,
        funcionarioId: usuarioLogado?.uid,
        nomeFuncionario: nomeEquipa,
        usuarioEmail: usuarioLogado?.email || "Desconhecido",
        acao: acao.toUpperCase(),
        detalhes: detalhes,
        pedidoId: pedidoId,
        numeroPedido: numeroPedido,
        dataHora: new Date().toISOString(),
        criadoEm: serverTimestamp()
      });
    } catch (error) {
      console.error("Erro ao gravar log da auditoria:", error);
    }
  };

  const carregarDados = async () => {
    setLoading(true);
    try {
      const qLocacoes = query(collection(db, "locacoes"), where("userId", "==", tenantId));
      const snap = await getDocs(qLocacoes);
      const dados = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const ordenados = dados.sort((a, b) => (a.dataRetirada || '').localeCompare(b.dataRetirada || ''));
      setLocacoes(ordenados);

      // Busca parâmetros da empresa para o PDF (Logo, Nome, etc)
      const docRef = doc(db, "configuracoes_empresa", tenantId);
      const docSnap = await getDoc(docRef).catch(() => ({ exists: () => false }));
      if (docSnap && docSnap.exists()) {
        setParametros(docSnap.data());
      }

      // Busca texto base do relatório de avarias da empresa
      const contratoRef = doc(db, "relatorio_avarias", tenantId);
      const contratoSnap = await getDoc(contratoRef).catch(() => ({ exists: () => false }));
      if (contratoSnap && contratoSnap.exists()) {
        setTextoRelatorio(contratoSnap.data().conteudo || contratoSnap.data().texto || '');
      }

    } catch (e) {
      console.error("Erro ao carregar logística:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!usuarioLogado) {
        navigate('/login');
        return;
    }
    carregarDados();
  }, [usuarioLogado, navigate, tenantId]);

  const moverCard = async (id, novoStatus, forcar = false) => {
    const locacaoAlvo = locacoes.find(l => l.id === id);
    if (!locacaoAlvo) return;
    const hojeStr = new Date().toISOString().split('T')[0];

    if (novoStatus === 'finalizado' && !forcar) {
        if (locacaoAlvo.dataRetirada > hojeStr) {
            alert(`🚫 BLOQUEADO:\nA data do evento é ${locacaoAlvo.dataRetirada.split('-').reverse().join('/')}. Você não pode receber peças de volta de uma festa que ainda nem aconteceu!`);
            return; 
        }
        if (locacaoAlvo.dataDevolucao && locacaoAlvo.dataDevolucao > hojeStr) {
            const confAntecipada = window.confirm(`⚠️ DEVOLUÇÃO ANTECIPADA:\nA devolução estava marcada para ${locacaoAlvo.dataDevolucao.split('-').reverse().join('/')}, mas o cliente devolveu hoje. Confirmar o recebimento no galpão?`);
            if (!confAntecipada) return;
        } else {
            const confirmacao = window.confirm('O material chegou no galpão? Ele irá para a coluna de Devolvidos para conferência final.');
            if (!confirmacao) return;
        }
    }

    try {
      const statusAntigo = (locacaoAlvo.status || 'indefinido').toUpperCase();
      await updateDoc(doc(db, "locacoes", id), { status: novoStatus });
      setLocacoes(prev => prev.map(loc => loc.id === id ? { ...loc, status: novoStatus } : loc));
      
      // 🔥 Auditoria de movimento
      await registrarLog(
        "MOVIMENTAÇÃO DE ESTEIRA", 
        `Avançou o pedido #${locacaoAlvo.numeroPedido || id.substring(0,6).toUpperCase()} de ${statusAntigo} para ${novoStatus.toUpperCase()}${forcar ? ' (FORÇADO/REGULARIZAÇÃO)' : ''}.`,
        id,
        locacaoAlvo.numeroPedido
      );
    } catch (e) {
      alert("Erro ao atualizar o status.");
    }
  };

  // ⚡ FORÇAR AVANÇO DIRETO PARA PEDIDOS COM DATA PASSADA
  const forcarAvancar = async (id, destinoStatus = 'finalizado') => {
    const locacaoAlvo = locacoes.find(l => l.id === id);
    if (!locacaoAlvo) return;
    
    const conf = window.confirm(`⚡ REGULARIZAR PEDIDO #${locacaoAlvo.numeroPedido || id.substring(0,6).toUpperCase()}:\nDeseja forçar o avanço deste pedido diretamente para a etapa de "${destinoStatus.toUpperCase()}"?`);
    if (!conf) return;

    await moverCard(id, destinoStatus, true);
  };

  // ⚡ REGULARIZAR TODOS OS ATRASADOS EM LOTE
  const regularizarTodosAtrasados = async () => {
    const hojeStr = new Date().toISOString().split('T')[0];
    const atrasados = locacoes.filter(l => l.dataRetirada && l.dataRetirada < hojeStr && l.status !== 'finalizado');
    if (atrasados.length === 0) {
      alert("Nenhum pedido com data retroativa pendente.");
      return;
    }

    const conf = window.confirm(`⚡ REGULARIZAR ${atrasados.length} PEDIDOS ATRASADOS EM LOTE:\n\nExistem ${atrasados.length} pedidos cujas datas de eventos já passaram.\nDeseja mover todos eles diretamente para "5. Devolvidos" para liberar o fluxo de galpão?`);
    if (!conf) return;

    setLoading(true);
    try {
      for (const loc of atrasados) {
        await updateDoc(doc(db, "locacoes", loc.id), { status: 'finalizado' });
        await registrarLog("REGULARIZAÇÃO EM LOTE", `Regularizou pedido atrasado #${loc.numeroPedido || loc.id} movendo para FINALIZADO.`, loc.id, loc.numeroPedido);
      }
      setLocacoes(prev => prev.map(loc => {
        if (loc.dataRetirada && loc.dataRetirada < hojeStr && loc.status !== 'finalizado') {
          return { ...loc, status: 'finalizado' };
        }
        return loc;
      }));
      alert(`✅ Sucesso! ${atrasados.length} pedidos atrasados foram regularizados e movidos para Devolvidos.`);
    } catch (e) {
      console.error(e);
      alert("Erro ao regularizar pedidos.");
    } finally {
      setLoading(false);
    }
  };

  const toggleItemChecklist = async (locId, itemIndex, tipo) => {
    const locacao = locacoes.find(l => l.id === locId);
    if (!locacao || !locacao.itens) return;

    const itemAlvo = locacao.itens[itemIndex];
    const novosItens = locacao.itens.map((item, idx) => {
      if (idx === itemIndex) return { ...item, [tipo]: !item[tipo] };
      return item;
    });

    setLocacoes(prev => prev.map(loc => loc.id === locId ? { ...loc, itens: novosItens } : loc));
    
    try { 
      await updateDoc(doc(db, "locacoes", locId), { itens: novosItens });
      
      if (tipo === 'checkedSeparacao') {
        const acao = !itemAlvo.checkedSeparacao ? "ITEM SEPARADO" : "ITEM PENDENTE";
        registrarLog(
          acao, 
          `Checklist de Saída: Marcou "${itemAlvo.nome}" como ${!itemAlvo.checkedSeparacao ? 'CONFERIDO' : 'NÃO CONFERIDO'}.`, 
          locId, 
          locacao.numeroPedido
        );
      }
    } catch (e) {
        console.error("Erro no checklist", e);
    }
  };

  const registrarRetornoItem = async (locId, itemIndex, status) => {
    const locacao = locacoes.find(l => l.id === locId);
    if (!locacao || !locacao.itens) return;

    const itemAlvo = locacao.itens[itemIndex];
    const novosItens = locacao.itens.map((item, idx) => {
      if (idx === itemIndex) {
        if (status === 'ok') return { ...item, checkedDevolucao: true, avaria: false, faltou: false };
        if (status === 'avaria') return { ...item, checkedDevolucao: true, avaria: true, faltou: false };
        if (status === 'faltou') return { ...item, checkedDevolucao: true, avaria: false, faltou: true };
        if (status === 'desmarcar') return { ...item, checkedDevolucao: false, avaria: false, faltou: false };
      }
      return item;
    });

    setLocacoes(prev => prev.map(loc => loc.id === locId ? { ...loc, itens: novosItens } : loc));
    
    try { 
      await updateDoc(doc(db, "locacoes", locId), { itens: novosItens });
      
      let txtStatus = status === 'ok' ? 'DEVOLVIDO OK' : status === 'avaria' ? 'COM AVARIA' : status === 'faltou' ? 'FALTANDO/EXTRAVIO' : 'DESMARCADO';
      registrarLog("CONFERÊNCIA DE RETORNO", `Marcou o item "${itemAlvo.nome}" como ${txtStatus}.`, locId, locacao.numeroPedido);
    } catch (e) {
      console.error("Erro no registro de retorno", e);
    }
  };

  // 🚚 HELPER DE DETECÇÃO ROBUSTA DE ENTREGA VS RETIRADA NA LOJA
  const verificarSeEhEntrega = (loc) => {
    if (!loc) return false;
    const freteTipo = String(
      loc.tipoFrete || 
      loc.modalidadeFrete || 
      loc.tipoEnvio || 
      loc.logistica?.tipo || 
      loc.logistica?.tipoFrete || 
      ''
    ).toLowerCase().trim();

    if (freteTipo.includes('entrega') || freteTipo.includes('frete') || freteTipo.includes('transport') || freteTipo.includes('levar')) {
      return true;
    }
    if (freteTipo.includes('loja') || freteTipo.includes('retirada') || freteTipo.includes('balcao') || freteTipo.includes('pegue')) {
      return false;
    }
    if (loc.modalidadeServico === 'decoracao_completa' || loc.modalidadeServico === 'decoracao') {
      return true;
    }
    if (Number(loc.taxaEntrega || loc.valorFrete || loc.frete || 0) > 0) {
      return true;
    }
    const end = loc.logistica?.endereco || loc.endereco || '';
    if (end.trim() && !end.toLowerCase().includes('retirada') && !end.toLowerCase().includes('balcão') && !end.toLowerCase().includes('loja')) {
      return true;
    }
    return false;
  };

  // 📍 HELPER DE ENDEREÇO COMPLETO PARA GPS
  const obterEnderecoCompleto = (loc) => {
    if (!loc) return '';
    const partes = [
      loc.logistica?.endereco || loc.endereco,
      loc.logistica?.numero || loc.numero,
      loc.logistica?.bairro || loc.bairro,
      loc.logistica?.cidade || loc.cidade,
      loc.logistica?.estado || loc.estado || 'Brasil'
    ].filter(Boolean);
    return partes.join(', ');
  };

  // Ações de Campo (GPS / WhatsApp)
  const abrirGPS = (loc) => {
    const enderecoCompleto = obterEnderecoCompleto(loc);
    if (!enderecoCompleto.trim()) {
      alert("Nenhum endereço cadastrado para esta locação.");
      return;
    }
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoCompleto)}`;
    window.open(url, '_blank');
  };

  const abrirWhatsApp = (loc) => {
    const fone = String(loc.clienteTelefone || loc.telefone || '').replace(/\D/g, '');
    if (!fone) {
      alert("Telefone do cliente não cadastrado.");
      return;
    }
    const numLimpo = fone.length <= 11 ? `55${fone}` : fone;
    const nome = loc.clienteNome || 'Cliente';
    const msg = encodeURIComponent(`Olá ${nome}! Aqui é da equipe Celebre Decorações. Estamos cuidando da logística do seu pedido #${loc.numeroPedido || ''}. Qualquer dúvida, estamos à disposição! 🎉`);
    window.open(`https://wa.me/${numLimpo}?text=${msg}`, '_blank');
  };

  // ✍️ SALVAR ASSINATURA DIGITAL DE ENTREGA
  const salvarAssinaturaEntrega = async (locId, dadosAssinatura) => {
    const locAlvo = locacoes.find(l => l.id === locId);
    if (!locAlvo) return;
    
    const novaLogistica = {
      ...(locAlvo.logistica || {}),
      ...dadosAssinatura
    };

    setLocacoes(prev => prev.map(loc => loc.id === locId ? { ...loc, logistica: novaLogistica } : loc));
    
    try {
      await updateDoc(doc(db, "locacoes", locId), { logistica: novaLogistica });
      await registrarLog(
        "ASSINATURA DIGITAL",
        `Comprovante de entrega assinado digitalmente por "${dadosAssinatura.recebidoPor}".`,
        locId,
        locAlvo.numeroPedido
      );
      alert(`✅ Comprovante de entrega assinado por ${dadosAssinatura.recebidoPor} gravado com sucesso!`);
    } catch (e) {
      console.error(e);
      alert("Erro ao salvar assinatura.");
    }
  };

  // 🚗 SALVAR DESIGNAÇÃO DE MOTORISTA E EMBALAGENS
  const salvarDesignacaoMotorista = async (locId, dados) => {
    const locAlvo = locacoes.find(l => l.id === locId);
    if (!locAlvo) return;

    setLocacoes(prev => prev.map(loc => loc.id === locId ? { ...loc, logistica: dados.logistica, embalagens: dados.embalagens } : loc));

    try {
      await updateDoc(doc(db, "locacoes", locId), {
        logistica: dados.logistica,
        embalagens: dados.embalagens
      });
      await registrarLog(
        "DESIGNAÇÃO DE TRANSPORTE",
        `Definiu motorista: "${dados.logistica.motoristaNome || 'Nenhum'}" (${dados.logistica.veiculo || 'S/V'}) e caixas: ${dados.embalagens.caixas}.`,
        locId,
        locAlvo.numeroPedido
      );
      alert(`✅ Motorista e embalagens atualizados com sucesso!`);
    } catch (e) {
      console.error(e);
      alert("Erro ao salvar transporte.");
    }
  };

  // Filtragem Inteligente com Busca, Período e Motorista
  const hojeStr = new Date().toISOString().split('T')[0];
  const mesAtual = hojeStr.substring(0, 7);
  
  // Lista única de motoristas cadastrados
  const listaMotoristas = useMemo(() => {
    const todos = locacoes.map(l => l.logistica?.motoristaNome).filter(Boolean);
    return Array.from(new Set(todos));
  }, [locacoes]);

  const locacoesFiltradas = useMemo(() => {
    return locacoes.filter(loc => {
      // 1. Excluir Orçamentos e Cancelados da Esteira Logística (Galpão só opera pedidos confirmados/pagos)
      const st = String(loc.status || '').toLowerCase().trim();
      if (st.includes('orcam') || st.includes('cancel') || loc.isOrcamentoVencido) return false;

      // 2. Busca Textual
      if (termoBusca.trim() !== '') {
        const busca = termoBusca.toLowerCase();
        const match = 
          (loc.clienteNome || '').toLowerCase().includes(busca) ||
          String(loc.numeroPedido || '').toLowerCase().includes(busca) ||
          (loc.tema || loc.temaFesta || '').toLowerCase().includes(busca) ||
          (loc.clienteTelefone || loc.telefone || '').includes(busca) ||
          (loc.logistica?.cidade || loc.cidade || '').toLowerCase().includes(busca) ||
          (loc.logistica?.endereco || loc.endereco || '').toLowerCase().includes(busca) ||
          (loc.logistica?.motoristaNome || '').toLowerCase().includes(busca);
        if (!match) return false;
      }

      // 3. Filtro de Tempo
      if (loc.dataRetirada || loc.dataDevolucao) {
        if (filtroTempo === 'hoje' && !(loc.dataRetirada === hojeStr || (loc.dataDevolucao === hojeStr && loc.status === 'entregue'))) return false;
        if (filtroTempo === 'mes_atual') {
          const isDoMes = (loc.dataRetirada && loc.dataRetirada.startsWith(mesAtual)) || (loc.dataDevolucao && loc.dataDevolucao.startsWith(mesAtual));
          const isFinalizado = st.includes('finaliz') || st.includes('devolv');
          if (!isDoMes && isFinalizado) return false;
        }
        if (filtroTempo === 'atrasados') {
          const dataRef = loc.dataDevolucao || loc.dataRetirada;
          const isFinalizado = st.includes('finaliz') || st.includes('devolv');
          const isAtrasado = dataRef && dataRef < hojeStr && !isFinalizado;
          if (!isAtrasado) return false;
        }
      }

      // 4. Filtro por Motorista
      if (filtroMotorista !== 'todos') {
        const mot = loc.logistica?.motoristaNome || '';
        if (mot.toLowerCase() !== filtroMotorista.toLowerCase()) return false;
      }

      return true; 
    });
  }, [locacoes, termoBusca, filtroTempo, filtroMotorista, hojeStr, mesAtual]);

  // 📦 ESTEIRA OPERACIONAL DE GALPÃO (4 ETAPAS REAIS COM REGRA DE DATAS BLINDADA)
  const colunas = useMemo(() => {
    const list = locacoesFiltradas;

    return {
      confirmado: list.filter(l => {
        const st = String(l.status || '').toLowerCase().trim();
        if (st.includes('finaliz') || st.includes('devolv') || st.includes('concluid')) return false;
        if (st === 'entregue' || st === 'em_transito' || st.includes('transito') || st.includes('entreg') || st.includes('rua')) return false;
        if (st === 'preparacao' || st === 'em_preparacao' || st.includes('prepar') || st.includes('separ')) return false;
        
        // 🚨 SE A FESTA JÁ PASSOU, NÃO PODE MAIS FICAR EM 'A SEPARAR' (O processo parou no passado)
        const dataSaida = l.dataRetirada || l.dataEvento;
        if (dataSaida && dataSaida < hojeStr) return false;

        return true;
      }),
      preparacao: list.filter(l => {
        const st = String(l.status || '').toLowerCase().trim();
        if (st.includes('finaliz') || st.includes('devolv') || st.includes('concluid')) return false;
        if (st === 'entregue' || st === 'em_transito' || st.includes('transito') || st.includes('entreg') || st.includes('rua')) return false;
        
        const isEmPrep = st === 'preparacao' || st === 'em_preparacao' || st.includes('prepar') || st.includes('separ');
        const dataSaida = l.dataRetirada || l.dataEvento;
        if (isEmPrep && dataSaida && dataSaida < hojeStr) return false;

        return isEmPrep;
      }),
      entregue: list.filter(l => {
        const st = String(l.status || '').toLowerCase().trim();
        if (st.includes('finaliz') || st.includes('devolv') || st.includes('concluid')) return false;
        
        const isNaRua = st === 'entregue' || st === 'em_transito' || st.includes('transito') || st.includes('entreg') || st.includes('rua');
        
        // 🚨 Se a data da festa JÁ PASSOU e o pedido ainda não foi finalizado, ele é alocado em 'Na Rua / Evento Realizado' com alerta crítico de esteira parada!
        const dataSaida = l.dataRetirada || l.dataEvento;
        const festaJaOcorreuNoPassado = Boolean(dataSaida && dataSaida < hojeStr);

        return isNaRua || festaJaOcorreuNoPassado;
      }),
      finalizado: list.filter(l => {
        const st = String(l.status || '').toLowerCase().trim();
        return st === 'finalizado' || st === 'devolvido' || st.includes('finaliz') || st.includes('devolv') || st.includes('concluid');
      }),
    };
  }, [locacoesFiltradas, hojeStr]);

  // Se a etapa ativa mobile não tiver itens e outra tiver, seleciona automaticamente a etapa com itens
  useEffect(() => {
    if (colunas[etapaMobileAtiva]?.length === 0) {
      if (colunas.confirmado.length > 0) setEtapaMobileAtiva('confirmado');
      else if (colunas.preparacao.length > 0) setEtapaMobileAtiva('preparacao');
      else if (colunas.entregue.length > 0) setEtapaMobileAtiva('entregue');
      else if (colunas.finalizado.length > 0) setEtapaMobileAtiva('finalizado');
    }
  }, [colunas, etapaMobileAtiva]);

  const locacaoModalAtiva = locacoes.find(l => l.id === checklistModalId);

  // Contagem de pedidos atrasados não finalizados
  const pedidosAtrasados = useMemo(() => {
    return locacoes.filter(l => {
      if (l.status === 'finalizado' || l.status === 'devolvido' || l.status === 'cancelado' || l.status === 'orcamento') return false;
      const dataRef = l.dataDevolucao || l.dataRetirada;
      return dataRef && dataRef < hojeStr;
    });
  }, [locacoes, hojeStr]);

  // 🧺 CÁLCULO DE SALDO DE EMBALAGENS RETORNÁVEIS EM CAMPO
  const saldoEmbalagens = useMemo(() => {
    let caixas = 0;
    let sacolas = 0;
    let capas = 0;
    const pedidos = [];

    locacoes.forEach(loc => {
      if (loc.status === 'preparacao' || loc.status === 'entregue' || loc.status === 'em_transito') {
        const c = Number(loc.embalagens?.caixas || loc.embalagens?.caixasPlasticas || 0);
        const s = Number(loc.embalagens?.sacolas || loc.embalagens?.sacolasTecido || 0);
        const cp = Number(loc.embalagens?.capas || loc.embalagens?.capasPainel || 0);
        if (c > 0 || s > 0 || cp > 0) {
          caixas += c;
          sacolas += s;
          capas += cp;
          pedidos.push({ loc, caixas: c, sacolas: s, capas: cp });
        }
      }
    });

    return { caixas, sacolas, capas, total: caixas + sacolas + capas, pedidos };
  }, [locacoes]);

  if (loading) return <div className="carregando-kanban">Atualizando esteira logística e rotas... ⏳</div>;

  const etapasInfo = [
    { key: 'confirmado', nome: '1. A Separar', cor: '#3b82f6', badgeBg: '#eff6ff', badgeColor: '#1d4ed8', count: colunas.confirmado.length },
    { key: 'preparacao', nome: '2. Em Separação', cor: '#f59e0b', badgeBg: '#fef3c7', badgeColor: '#b45309', count: colunas.preparacao.length },
    { key: 'entregue', nome: '3. Na Rua / Evento', cor: '#8b5cf6', badgeBg: '#f5f3ff', badgeColor: '#6d28d9', count: colunas.entregue.length },
    { key: 'finalizado', nome: '4. Devolvidos', cor: '#10b981', badgeBg: '#f0fdf4', badgeColor: '#15803d', count: colunas.finalizado.length },
  ];

  return (
    <div className={`kanban-container fade-in ${vistaAtual === 'lista' ? 'modo-lista-ativa' : ''}`}>
      
      {/* CABEÇALHO EXECUTIVO DA LOGÍSTICA */}
      <header className="kanban-header-top">
        <div className="kanban-titles">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span className="logistica-badge-head">🚚 OPERAÇÃO &amp; FLUXO DE GALPÃO</span>
          </div>
          <h1>Logística &amp; Roteiro</h1>
          <p>Esteira operacional de separação, transporte, eventos em andamento e devoluções.</p>
        </div>

        <div className="kanban-header-actions">
          <div className="kanban-pdf-btn-group">
            {/* ⚡ BOTÃO PRIMÁRIO DE GALPÃO: SCANNER DE BIPAGEM CONTÍNUA */}
            <button 
              type="button" 
              className="btn-log-bipar"
              onClick={() => abrirBipagemGalpao(null)}
              title="Abrir Scanner de Câmera ou Leitor USB de Bipagem Contínua de Peças"
            >
              ⚡ Bipar Carga
            </button>

            {/* 📄 BOTÃO SECUNDÁRIO: ROMANEIO DE ROTA */}
            <button 
              type="button" 
              className="btn-log-secondary"
              onClick={() => {
                const res = gerarRomaneioPDF(locacoesFiltradas, { data: filtroTempo === 'hoje' ? hojeStr : null, motorista: filtroMotorista !== 'todos' ? filtroMotorista : null }, parametros, 'preview');
                abrirPDFEmNovaAba(res);
              }}
              title="Visualizar e Imprimir Romaneio de Carga e Rota do Motorista em PDF"
            >
              📋 Romaneio (PDF)
            </button>

            {/* 📦 BOTÃO SECUNDÁRIO: MAPA GERAL DE SEPARAÇÃO */}
            <button 
              type="button" 
              className="btn-log-secondary"
              onClick={() => {
                const res = gerarFolhaSeparacaoGalpaoPDF(locacoesFiltradas, { data: filtroTempo === 'hoje' ? hojeStr : null }, parametros, 'preview');
                abrirPDFEmNovaAba(res);
              }}
              title="Visualizar e Imprimir Folha de Separação de Peças de Galpão em PDF"
            >
              📦 Mapa Separação (PDF)
            </button>
          </div>
        </div>
      </header>

      {/* 📊 CARDS DE ESTATÍSTICAS KPI (PADRÃO CELEBRE - 1 LINHA NO DESKTOP / 2 COLUNAS NO MOBILE) */}
      <div className="clientes-stats-grid">
        <div className="stat-card-pro border-blue">
          <div className="stat-icon-wrapper icon-blue">
            <span style={{ fontSize: '20px' }}>📦</span>
          </div>
          <div className="stat-content">
            <span className="stat-title">A SEPARAR</span>
            <span className="stat-value">{colunas.confirmado.length}</span>
            <span className="stat-sub">Prontos p/ galpão</span>
          </div>
        </div>

        <div className="stat-card-pro border-amber">
          <div className="stat-icon-wrapper icon-amber">
            <span style={{ fontSize: '20px' }}>⚙️</span>
          </div>
          <div className="stat-content">
            <span className="stat-title">EM SEPARAÇÃO</span>
            <span className="stat-value">{colunas.preparacao.length}</span>
            <span className="stat-sub">Na esteira de carga</span>
          </div>
        </div>

        <div className="stat-card-pro border-purple">
          <div className="stat-icon-wrapper icon-purple">
            <span style={{ fontSize: '20px' }}>🚚</span>
          </div>
          <div className="stat-content">
            <span className="stat-title">NA RUA / EVENTO</span>
            <span className="stat-value">{colunas.entregue.length}</span>
            <span className="stat-sub">Em trânsito e festas</span>
          </div>
        </div>

        <div className="stat-card-pro border-green">
          <div className="stat-icon-wrapper icon-green">
            <span style={{ fontSize: '20px' }}>✅</span>
          </div>
          <div className="stat-content">
            <span className="stat-title">DEVOLVIDOS</span>
            <span className="stat-value">{colunas.finalizado.length}</span>
            <span className="stat-sub">Retornados ao acervo</span>
          </div>
        </div>

        <div className="stat-card-pro border-red">
          <div className="stat-icon-wrapper icon-red">
            <span style={{ fontSize: '20px' }}>🚨</span>
          </div>
          <div className="stat-content">
            <span className="stat-title">ATRASADOS</span>
            <span className="stat-value" style={{ color: pedidosAtrasados.length > 0 ? '#e11d48' : 'inherit' }}>
              {pedidosAtrasados.length}
            </span>
            <span className="stat-sub">{pedidosAtrasados.length === 1 ? '1 devolução pendente' : `${pedidosAtrasados.length} pendentes`}</span>
          </div>
        </div>
      </div>

      {/* 🎛️ BARRA INTEGRADA DE BUSCA E CONTROLES (PADRÃO CELEBRE) */}
      <div className="logistica-filter-panel">
        
        {/* LADO ESQUERDO: BUSCA + MOTORISTA */}
        <div className="logistica-search-group">
          <div className="logistica-search-input-wrapper">
            <span className="search-icon-log">🔍</span>
            <input 
              type="text" 
              placeholder="Buscar por cliente, pedido #, motorista, tema ou endereço..." 
              value={termoBusca}
              onChange={e => setTermoBusca(e.target.value)}
              className="logistica-input-search"
            />
            {termoBusca && (
              <button 
                type="button" 
                onClick={() => setTermoBusca('')}
                className="btn-clear-search-log"
                title="Limpar busca"
              >
                ✕
              </button>
            )}
          </div>

          {/* FILTRO POR MOTORISTA */}
          {listaMotoristas.length > 0 && (
            <div className="logistica-driver-box">
              <span>🚗</span>
              <select 
                value={filtroMotorista} 
                onChange={e => setFiltroMotorista(e.target.value)}
                className="logistica-driver-select"
                title="Filtrar pedidos por motorista/equipe"
              >
                <option value="todos">Todos os Motoristas ({locacoes.length})</option>
                {listaMotoristas.map((m, i) => (
                  <option key={i} value={m}>{m}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* LADO DIREITO: SELETOR DE VISÃO + FILTROS DE TEMPO */}
        <div className="logistica-controls-group">
          
          {/* TABS DE VISUALIZAÇÃO SEGMENTADA */}
          <div className="segmented-tabs-log">
            <button 
              type="button" 
              className={`segmented-tab ${vistaAtual === 'kanban' ? 'active' : ''}`} 
              onClick={() => setVistaAtual('kanban')}
            >
              🖥️ Kanban
            </button>
            <button 
              type="button" 
              className={`segmented-tab ${vistaAtual === 'lista' ? 'active' : ''}`} 
              onClick={() => setVistaAtual('lista')}
            >
              📋 Roteiro
            </button>
            <button 
              type="button" 
              className={`segmented-tab ${vistaAtual === 'timeline' ? 'active' : ''}`} 
              onClick={() => setVistaAtual('timeline')}
            >
              ⏱️ Linha do Tempo
            </button>
          </div>

          {/* PÍLULAS DE FILTRO DE TEMPO */}
          <div className="segmented-tabs-log">
            <button 
              type="button" 
              className={`segmented-tab ${filtroTempo === 'hoje' ? 'active' : ''}`} 
              onClick={() => setFiltroTempo('hoje')}
            >
              Hoje
            </button>
            <button 
              type="button" 
              className={`segmented-tab ${filtroTempo === 'mes_atual' ? 'active' : ''}`} 
              onClick={() => setFiltroTempo('mes_atual')}
            >
              Este Mês
            </button>
            {pedidosAtrasados.length > 0 && (
              <button 
                type="button" 
                className={`segmented-tab tab-atrasados ${filtroTempo === 'atrasados' ? 'active' : ''}`} 
                onClick={() => setFiltroTempo(prev => prev === 'atrasados' ? 'tudo' : 'atrasados')}
                title="Filtrar pedidos com devolução ou saída atrasada"
              >
                🚨 Atrasados <span className="tab-badge-count">{pedidosAtrasados.length}</span>
              </button>
            )}
            <button 
              type="button" 
              className={`segmented-tab ${filtroTempo === 'tudo' ? 'active' : ''}`} 
              onClick={() => setFiltroTempo('tudo')}
            >
              Tudo
            </button>
          </div>

        </div>

      </div>

      {/* 🧺 BARRA DE SALDO DE EMBALAGENS RETORNÁVEIS EM CAMPO */}
      {saldoEmbalagens.total > 0 && (
        <div className="barra-embalagens-campo">
          <div className="embalagens-info-left">
            <span className="embalagens-badge">🧺 EMBALAGENS EM CAMPO ({saldoEmbalagens.pedidos.length} pedidos):</span>
            {saldoEmbalagens.caixas > 0 && <span className="embalagens-stat"><strong>{saldoEmbalagens.caixas}</strong> Caixas Plásticas</span>}
            {saldoEmbalagens.sacolas > 0 && <span className="embalagens-stat"><strong>{saldoEmbalagens.sacolas}</strong> Sacolas</span>}
            {saldoEmbalagens.capas > 0 && <span className="embalagens-stat"><strong>{saldoEmbalagens.capas}</strong> Capas de Painel</span>}
          </div>
          <button 
            type="button" 
            className="btn-ver-embalagens"
            onClick={() => setModalEmbalagensAberta(true)}
          >
            📋 Detalhes dos Clientes ➔
          </button>
        </div>
      )}

      {/* 📱 BANNER DE ALERTA DE ATRASADOS EXCLUSIVO PARA O CELULAR */}
      {pedidosAtrasados.length > 0 && (
        <div className="alerta-atrasados-mobile-banner">
          <div className="banner-txt">
            <span>🚨 <strong>{pedidosAtrasados.length}</strong> {pedidosAtrasados.length === 1 ? 'pedido com devolução atrasada pendente' : 'pedidos com devolução atrasada pendentes'}</span>
          </div>
          <button 
            type="button" 
            onClick={() => setFiltroTempo(prev => prev === 'atrasados' ? 'tudo' : 'atrasados')}
            className="banner-btn"
          >
            {filtroTempo === 'atrasados' ? 'Ver Todos' : 'Conferir Atrasados'}
          </button>
        </div>
      )}

      {/* ⏱️ RENDERIZAÇÃO CONDICIONAL: VISÃO TIMELINE (LINHA DO TEMPO) */}
      {vistaAtual === 'timeline' ? (
        <TimelineLogistica 
          locacoes={locacoesFiltradas}
          navigate={navigate}
          onAbrirCheckinIda={(loc) => abrirCheckin(loc, 'IDA')}
          onAbrirCheckinVolta={(loc) => abrirCheckin(loc, 'VOLTA')}
          onAbrirGPS={abrirGPS}
          onAbrirWhatsApp={abrirWhatsApp}
          verificarSeEhEntrega={verificarSeEhEntrega}
          obterEnderecoCompleto={obterEnderecoCompleto}
        />
      ) : vistaAtual === 'lista' ? (
        /* 📋 MODO ROTEIRO: TABELA EXECUTIVA E COMPACTA DE ENTREGAS & DEVOLUÇÕES */
        <div className="roteiro-table-card fade-in">
          <div className="roteiro-table-header">
            <div>
              <h3 className="roteiro-table-title">📋 Roteiro de Entregas &amp; Galpão</h3>
              <p className="roteiro-table-sub">Visão consolidada e compacta de todos os contratos em trânsito e devolução ({locacoesFiltradas.length} pedidos).</p>
            </div>
          </div>

          <div className="roteiro-table-responsive">
            <table className="roteiro-table">
              <thead>
                <tr>
                  <th style={{ width: '10%' }}>CONTRATO</th>
                  <th style={{ width: '22%' }}>CLIENTE &amp; TEMA</th>
                  <th style={{ width: '13%', textAlign: 'center' }}>ETAPA ATUAL</th>
                  <th style={{ width: '16%' }}>SAÍDA &amp; DEVOLUÇÃO</th>
                  <th style={{ width: '23%' }}>MODALIDADE &amp; ENDEREÇO</th>
                  <th style={{ width: '16%', textAlign: 'center' }}>AÇÃO</th>
                </tr>
              </thead>
              <tbody>
                {locacoesFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="roteiro-empty-cell">
                      🍃 Nenhum pedido localizado para os filtros selecionados.
                    </td>
                  </tr>
                ) : (
                  locacoesFiltradas.map(loc => {
                    const isEntrega = verificarSeEhEntrega ? verificarSeEhEntrega(loc) : (loc.logistica?.tipo === 'entrega');
                    const dataBr = loc.dataRetirada ? loc.dataRetirada.split('-').reverse().join('/') : '--/--/----';
                    const dataDevBr = loc.dataDevolucao ? loc.dataDevolucao.split('-').reverse().join('/') : '';
                    const enderecoFormatado = obterEnderecoCompleto ? obterEnderecoCompleto(loc) : (loc.logistica?.endereco || loc.endereco || '');

                    // Mapeamento da etapa
                    const st = String(loc.status || '').toLowerCase().trim();
                    const dataSaida = loc.dataRetirada || loc.dataEvento;
                    const eventoPassouSemFinalizar = Boolean(dataSaida && dataSaida < hojeStr && !st.includes('finaliz') && !st.includes('devolv'));

                    let etapaNome = '1. A Separar';
                    let etapaCor = '#3b82f6';
                    let etapaBg = '#eff6ff';
                    let acaoTxt = 'Separar ➔';
                    let proximoStatus = 'preparacao';

                    if (eventoPassouSemFinalizar) {
                      etapaNome = '🚨 Esteira Parada';
                      etapaCor = '#dc2626';
                      etapaBg = '#fee2e2';
                      acaoTxt = 'Devolver ➔';
                      proximoStatus = 'finalizado';
                    } else if (st === 'preparacao' || st === 'em_preparacao' || st.includes('prepar') || st.includes('separ')) {
                      etapaNome = '2. Em Separação';
                      etapaCor = '#f59e0b';
                      etapaBg = '#fef3c7';
                      acaoTxt = 'Enviar ➔';
                      proximoStatus = 'entregue';
                    } else if (st === 'entregue' || st === 'em_transito' || st.includes('transito') || st.includes('entreg') || st.includes('rua')) {
                      etapaNome = '3. Na Rua';
                      etapaCor = '#8b5cf6';
                      etapaBg = '#f5f3ff';
                      acaoTxt = 'Receber ➔';
                      proximoStatus = 'finalizado';
                    } else if (st === 'finalizado' || st === 'devolvido' || st.includes('finaliz') || st.includes('devolv')) {
                      etapaNome = '4. Devolvido';
                      etapaCor = '#10b981';
                      etapaBg = '#f0fdf4';
                      acaoTxt = 'Concluído';
                      proximoStatus = null;
                    }

                    return (
                      <tr key={loc.id} className={`roteiro-row ${eventoPassouSemFinalizar ? 'roteiro-row-esteira-parada' : ''}`}>
                        <td>
                          <span className="roteiro-badge-id">#{loc.numeroPedido || loc.id.substring(0, 5).toUpperCase()}</span>
                        </td>
                        <td>
                          <div className="roteiro-cliente-nome">{loc.clienteNome || 'Cliente'}</div>
                          <div className="roteiro-subtext">{loc.tema || 'Decoração'}</div>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span className="roteiro-etapa-pill" style={{ background: etapaBg, color: etapaCor, borderColor: etapaCor }}>
                            {etapaNome}
                          </span>
                        </td>
                        <td>
                          <div className="roteiro-data-text">📅 Saída: {dataBr} {loc.horarioRetirada ? `(${loc.horarioRetirada})` : ''}</div>
                          {dataDevBr && (
                            <div className="roteiro-subtext" style={{ marginTop: '2px', color: '#64748b' }}>
                              🔄 Devolução: {dataDevBr} {loc.horarioDevolucao ? `(${loc.horarioDevolucao})` : ''}
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="roteiro-modalidade-row">
                            <span className={`k-tag ${isEntrega ? 'tag-entrega' : 'tag-loja'}`}>
                              {isEntrega ? '🚚 Entrega' : '🏬 Loja'}
                            </span>
                            {loc.logistica?.motoristaNome && (
                              <span className="badge-micro badge-micro-motorista">
                                🚗 {loc.logistica.motoristaNome}
                              </span>
                            )}
                          </div>
                          {isEntrega && enderecoFormatado && (
                            <div className="roteiro-endereco-text" title={enderecoFormatado}>
                              📍 {enderecoFormatado}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div className="roteiro-acoes-group">
                            {proximoStatus ? (
                              <button
                                type="button"
                                className="btn-roteiro-acao"
                                style={{ background: etapaCor, color: '#ffffff' }}
                                onClick={() => {
                                  if (proximoStatus === 'finalizado') abrirCheckin(loc, 'VOLTA');
                                  else if (proximoStatus === 'entregue') moverCard(loc.id, 'entregue');
                                  else moverCard(loc.id, 'preparacao');
                                }}
                              >
                                {acaoTxt}
                              </button>
                            ) : (
                              <span className="roteiro-concluido-pill">
                                ✅ Concluído
                              </span>
                            )}
                            {isEntrega && (
                              <button type="button" onClick={() => abrirGPS(loc)} className="btn-roteiro-icon gps" title="Abrir no Google Maps">
                                📍
                              </button>
                            )}
                            <button type="button" onClick={() => abrirWhatsApp(loc)} className="btn-roteiro-icon wpp" title="Contatar no WhatsApp">
                              <IconeWhatsApp size={16} />
                            </button>
                            <button type="button" onClick={() => navigate(`/locacoes/editar/${loc.id}`)} className="btn-roteiro-icon det" title="Ver Detalhes do Pedido">
                              🔍
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* 🖥️ MODO KANBAN TRADICIONAL (MOBILE COM PÍLULAS E DESKTOP COM 4 COLUNAS VERTICAIS) */
        <>
          {/* 📱 SELETOR DE ETAPAS OPERACIONAIS EM GRID SIMÉTRICO NO CELULAR */}
          <div className="mobile-etapas-grid">
            {etapasInfo.map(et => {
              const isAtiva = etapaMobileAtiva === et.key;
              return (
                <button
                  key={et.key}
                  type="button"
                  className={`mobile-etapa-btn ${isAtiva ? 'ativa' : ''}`}
                  onClick={() => setEtapaMobileAtiva(et.key)}
                  style={{
                    '--etapa-border-cor': et.cor,
                    borderLeftColor: et.cor
                  }}
                >
                  <span className="mobile-etapa-nome">{et.nome}</span>
                  <span 
                    className="mobile-etapa-badge"
                    style={{ background: isAtiva ? et.cor : et.badgeBg, color: isAtiva ? '#ffffff' : et.badgeColor }}
                  >
                    {et.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 📱 MODO CELULAR: LISTAGEM DA ETAPA SELECIONADA */}
          <div className="mobile-only-col-view">
            <div className="mobile-col-body">
              {colunas[etapaMobileAtiva]?.length === 0 ? (
                <div className="coluna-vazia-aviso">
                  <span>🍃 Nenhum pedido nesta etapa no momento.</span>
                </div>
              ) : (
                colunas[etapaMobileAtiva]?.map(loc => (
                  <CartaoKanban 
                    key={loc.id} 
                    loc={loc} 
                    navigate={navigate} 
                    verificarSeEhEntrega={verificarSeEhEntrega}
                    obterEnderecoCompleto={obterEnderecoCompleto}
                    onAvancar={() => {
                      if (etapaMobileAtiva === 'confirmado') moverCard(loc.id, 'preparacao');
                      else if (etapaMobileAtiva === 'preparacao') moverCard(loc.id, 'entregue');
                      else if (etapaMobileAtiva === 'entregue') abrirCheckin(loc, 'VOLTA');
                    }}
                    onVoltar={() => moverCard(loc.id, 'entregue')}
                    onForcarAvanco={(destino) => forcarAvancar(loc.id, destino)}
                    onAbrirAssinatura={() => setModalAssinaturaLoc(loc)}
                    onAbrirDesignar={() => setModalDesignarLoc(loc)}
                    btnTxt={
                      etapaMobileAtiva === 'confirmado' ? 'Separar ➔' :
                      etapaMobileAtiva === 'preparacao' ? 'Enviar ➔' :
                      etapaMobileAtiva === 'entregue' ? 'Receber ➔' : 'Voltar'
                    } 
                    btnCor={etapasInfo.find(e => e.key === etapaMobileAtiva)?.cor || '#3b82f6'} 
                    isFinal={etapaMobileAtiva === 'finalizado'}
                    onAbrirChecklist={() => {
                      if (etapaMobileAtiva === 'preparacao') abrirCheckin(loc, 'IDA');
                      else if (etapaMobileAtiva === 'entregue' || etapaMobileAtiva === 'finalizado') abrirCheckin(loc, 'VOLTA');
                      else setChecklistModalId(loc.id);
                    }} 
                    onAbrirBipagem={() => abrirBipagemGalpao(loc)}
                    onAbrirRelatorio={() => setRelatorioModalLoc(loc)} 
                    onAbrirCheckinIda={() => abrirCheckin(loc, 'IDA')}
                    onAbrirCheckinVolta={() => abrirCheckin(loc, 'VOLTA')}
                    onAbrirGPS={() => abrirGPS(loc)}
                    onAbrirWhatsApp={() => abrirWhatsApp(loc)}
                    isModoLista={false} 
                    parametros={parametros}
                    onAbrirPreviewPDF={abrirPDFEmNovaAba}
                    onAbrirLightboxFotos={abrirLightboxFotos}
                  />
                ))
              )}
            </div>
          </div>

          {/* 🖥️ MODO DESKTOP (KANBAN POLIDO DE 4 COLUNAS VERTICAIS LADO A LADO) */}
          <div className="kanban-board desktop-only-board board-colunas">
            
            {/* COLUNA 1: A SEPARAR / CONFIRMADOS */}
            <div className="kanban-col">
              <div className="col-header">
                <span className="dot" style={{background: '#3b82f6'}}></span>
                <h3>1. A Separar</h3>
                <span className="badge-count">{colunas.confirmado.length}</span>
              </div>
              <div className="col-body">
                {colunas.confirmado.length === 0 ? (
                  <div className="coluna-vazia-placeholder">Nenhum pedido</div>
                ) : (
                  colunas.confirmado.map(loc => (
                    <CartaoKanban 
                      key={loc.id} loc={loc} navigate={navigate} 
                      verificarSeEhEntrega={verificarSeEhEntrega}
                      obterEnderecoCompleto={obterEnderecoCompleto}
                      onAvancar={() => moverCard(loc.id, 'preparacao')} 
                      onForcarAvanco={(destino) => forcarAvancar(loc.id, destino)}
                      onAbrirAssinatura={() => setModalAssinaturaLoc(loc)}
                      onAbrirDesignar={() => setModalDesignarLoc(loc)}
                      btnTxt="Separar ➔" btnCor="#3b82f6" 
                      onAbrirChecklist={() => setChecklistModalId(loc.id)} 
                      onAbrirBipagem={() => abrirBipagemGalpao(loc)}
                      onAbrirRelatorio={() => setRelatorioModalLoc(loc)} 
                      onAbrirCheckinIda={() => abrirCheckin(loc, 'IDA')}
                      onAbrirCheckinVolta={() => abrirCheckin(loc, 'VOLTA')}
                      onAbrirGPS={() => abrirGPS(loc)}
                      onAbrirWhatsApp={() => abrirWhatsApp(loc)}
                      isModoLista={false} 
                      parametros={parametros}
                      onAbrirPreviewPDF={abrirPDFEmNovaAba}
                      onAbrirLightboxFotos={abrirLightboxFotos}
                    />
                  ))
                )}
              </div>
            </div>

            {/* COLUNA 2: EM SEPARAÇÃO */}
            <div className="kanban-col">
              <div className="col-header">
                <span className="dot" style={{background: '#f59e0b'}}></span>
                <h3>2. Em Separação</h3>
                <span className="badge-count">{colunas.preparacao.length}</span>
              </div>
              <div className="col-body">
                {colunas.preparacao.length === 0 ? (
                  <div className="coluna-vazia-placeholder">Nenhum pedido</div>
                ) : (
                  colunas.preparacao.map(loc => (
                    <CartaoKanban 
                      key={loc.id} loc={loc} navigate={navigate} 
                      verificarSeEhEntrega={verificarSeEhEntrega}
                      obterEnderecoCompleto={obterEnderecoCompleto}
                      onAvancar={() => moverCard(loc.id, 'entregue')} 
                      onForcarAvanco={(destino) => forcarAvancar(loc.id, destino)}
                      onAbrirAssinatura={() => setModalAssinaturaLoc(loc)}
                      onAbrirDesignar={() => setModalDesignarLoc(loc)}
                      btnTxt="Enviar ➔" btnCor="#f59e0b" 
                      onAbrirChecklist={() => abrirCheckin(loc, 'IDA')} 
                      onAbrirBipagem={() => abrirBipagemGalpao(loc)}
                      onAbrirRelatorio={() => setRelatorioModalLoc(loc)} 
                      onAbrirCheckinIda={() => abrirCheckin(loc, 'IDA')}
                      onAbrirCheckinVolta={() => abrirCheckin(loc, 'VOLTA')}
                      onAbrirGPS={() => abrirGPS(loc)}
                      onAbrirWhatsApp={() => abrirWhatsApp(loc)}
                      isModoLista={false} 
                      parametros={parametros}
                      onAbrirPreviewPDF={abrirPDFEmNovaAba}
                      onAbrirLightboxFotos={abrirLightboxFotos}
                    />
                  ))
                )}
              </div>
            </div>

            {/* COLUNA 3: NA RUA / EVENTO */}
            <div className="kanban-col">
              <div className="col-header">
                <span className="dot" style={{background: '#8b5cf6'}}></span>
                <h3>3. Na Rua / Evento</h3>
                <span className="badge-count">{colunas.entregue.length}</span>
              </div>
              <div className="col-body">
                {colunas.entregue.length === 0 ? (
                  <div className="coluna-vazia-placeholder">Nenhum pedido</div>
                ) : (
                  colunas.entregue.map(loc => (
                    <CartaoKanban 
                      key={loc.id} loc={loc} navigate={navigate} 
                      verificarSeEhEntrega={verificarSeEhEntrega}
                      obterEnderecoCompleto={obterEnderecoCompleto}
                      onAvancar={() => abrirCheckin(loc, 'VOLTA')} 
                      onForcarAvanco={(destino) => forcarAvancar(loc.id, destino)}
                      onAbrirAssinatura={() => setModalAssinaturaLoc(loc)}
                      onAbrirDesignar={() => setModalDesignarLoc(loc)}
                      btnTxt="Receber ➔" btnCor="#8b5cf6" 
                      onAbrirChecklist={() => abrirCheckin(loc, 'VOLTA')} 
                      onAbrirRelatorio={() => setRelatorioModalLoc(loc)} 
                      onAbrirCheckinIda={() => abrirCheckin(loc, 'IDA')}
                      onAbrirCheckinVolta={() => abrirCheckin(loc, 'VOLTA')}
                      onAbrirGPS={() => abrirGPS(loc)}
                      onAbrirWhatsApp={() => abrirWhatsApp(loc)}
                      isModoLista={false} 
                      parametros={parametros}
                      onAbrirPreviewPDF={abrirPDFEmNovaAba}
                      onAbrirLightboxFotos={abrirLightboxFotos}
                    />
                  ))
                )}
              </div>
            </div>

            {/* COLUNA 4: DEVOLVIDOS */}
            <div className="kanban-col kanban-col-devolvidos">
              <div className="col-header">
                <span className="dot" style={{background: '#10b981'}}></span>
                <h3>4. Devolvidos</h3>
                <span className="badge-count badge-count-devolvidos">{colunas.finalizado.length}</span>
              </div>
              <div className="col-body">
                {colunas.finalizado.length === 0 ? (
                  <div className="coluna-vazia-placeholder">Nenhum pedido</div>
                ) : (
                  colunas.finalizado.slice(0, 20).map(loc => (
                    <CartaoKanban 
                      key={loc.id} loc={loc} navigate={navigate} isFinal={true} 
                      verificarSeEhEntrega={verificarSeEhEntrega}
                      obterEnderecoCompleto={obterEnderecoCompleto}
                      onVoltar={() => moverCard(loc.id, 'entregue')} 
                      onForcarAvanco={(destino) => forcarAvancar(loc.id, destino)}
                      onAbrirAssinatura={() => setModalAssinaturaLoc(loc)}
                      onAbrirDesignar={() => setModalDesignarLoc(loc)}
                      onAbrirChecklist={() => abrirCheckin(loc, 'VOLTA')} 
                      onAbrirRelatorio={() => setRelatorioModalLoc(loc)} 
                      onAbrirCheckinIda={() => abrirCheckin(loc, 'IDA')}
                      onAbrirCheckinVolta={() => abrirCheckin(loc, 'VOLTA')}
                      onAbrirGPS={() => abrirGPS(loc)}
                      onAbrirWhatsApp={() => abrirWhatsApp(loc)}
                      isModoLista={false} 
                      parametros={parametros}
                      onAbrirPreviewPDF={abrirPDFEmNovaAba}
                      onAbrirLightboxFotos={abrirLightboxFotos}
                    />
                  ))
                )}
                {colunas.finalizado.length > 20 && <p className="limite-aviso">+ {colunas.finalizado.length - 20} arquivados...</p>}
              </div>
            </div>

          </div>
        </>
      )}

      {/* 🛫🛬 MODAL CHECK-IN DE IDA E VOLTA */}
      <ModalCheckinLocacao 
        isOpen={modalCheckinAberta}
        onClose={() => setModalCheckinAberta(false)}
        locacao={locacaoCheckin}
        modo={modoCheckin}
        tenantId={tenantId}
        usuarioLogado={usuarioLogado}
        onSalvarSucesso={carregarDados}
      />

      {locacaoModalAtiva && (
        <ModalChecklist 
          loc={locacaoModalAtiva} 
          onClose={() => setChecklistModalId(null)} 
          onToggleChecklist={toggleItemChecklist} 
          onRegistrarRetorno={registrarRetornoItem} 
        />
      )}

      {relatorioModalLoc && (
        <ModalRelatorioAvarias 
          loc={relatorioModalLoc} 
          parametros={parametros} 
          textoBase={textoRelatorio} 
          onClose={() => setRelatorioModalLoc(null)} 
          tenantId={tenantId}
          registrarLog={registrarLog}
        />
      )}

      {/* ✍️ MODAL ASSINATURA DIGITAL NO CELULAR */}
      {modalAssinaturaLoc && (
        <ModalAssinaturaEntrega 
          loc={modalAssinaturaLoc}
          isOpen={!!modalAssinaturaLoc}
          onClose={() => setModalAssinaturaLoc(null)}
          onSalvarAssinatura={salvarAssinaturaEntrega}
        />
      )}

      {/* 🚗 MODAL DESIGNAR MOTORISTA, VEÍCULO & EMBALAGENS */}
      {modalDesignarLoc && (
        <ModalDesignarMotorista 
          loc={modalDesignarLoc}
          isOpen={!!modalDesignarLoc}
          onClose={() => setModalDesignarLoc(null)}
          onSalvar={salvarDesignacaoMotorista}
          listaMotoristasExistentes={listaMotoristas}
        />
      )}

      {/* 📸 MODAL LIGHTBOX DE FOTOS DE VISTORIA */}
      <ModalLightboxFotos 
        isOpen={lightboxState.isOpen}
        onClose={() => setLightboxState(prev => ({ ...prev, isOpen: false }))}
        fotos={lightboxState.fotos}
        titulo={lightboxState.titulo}
        initialIndex={lightboxState.initialIndex}
      />

      {/* ⚡ MODAL DE BIPAGEM CONTÍNUA DE GALPÃO (SCANNER & LEITOR USB) */}
      {modalBipagemAberta && (
        <ModalBipagemGalpao
          isOpen={modalBipagemAberta}
          onClose={() => {
            setModalBipagemAberta(false);
            setPedidoBipagemSelecionado(null);
          }}
          locacoes={locacoes}
          locacaoSelecionada={pedidoBipagemSelecionado}
          onAtualizarLocacoes={carregarDados}
          tenantId={tenantId}
        />
      )}

      {/* 🧺 MODAL DE DETALHES DE EMBALAGENS EM CAMPO */}
      {modalEmbalagensAberta && (
        <div className="modal-overlay" onClick={() => setModalEmbalagensAberta(false)}>
          <div className="modal-container-embalagens" onClick={e => e.stopPropagation()}>
            <div className="modal-embalagens-header">
              <h3>🧺 Embalagens em Circulação ({saldoEmbalagens.pedidos.length} Pedidos)</h3>
              <button type="button" className="btn-fechar-modal" onClick={() => setModalEmbalagensAberta(false)}>✕</button>
            </div>
            
            <div className="modal-embalagens-resumo">
              <span><strong>{saldoEmbalagens.caixas}</strong> Caixas</span>
              <span><strong>{saldoEmbalagens.sacolas}</strong> Sacolas</span>
              <span><strong>{saldoEmbalagens.capas}</strong> Capas</span>
            </div>

            <div className="modal-embalagens-lista">
              {saldoEmbalagens.pedidos.map((item, idx) => {
                const numPed = item.loc.numeroPedido ? `#${item.loc.numeroPedido}` : `#${item.loc.id.substring(0, 5)}`;
                return (
                  <div key={idx} className="embalagem-item-card">
                    <div className="embalagem-item-topo">
                      <strong>{numPed} — {item.loc.clienteNome}</strong>
                      <span className="embalagem-status-tag">{item.loc.status === 'entregue' ? 'Na Rua' : 'Em Preparação'}</span>
                    </div>
                    <div className="embalagem-item-detalhes">
                      <span>📦 {item.caixas} caixas | 🛍️ {item.sacolas} sacolas | 🛡️ {item.capas} capas</span>
                      {item.loc.dataDevolucao && <small>Retorno Previsto: {item.loc.dataDevolucao.split('-').reverse().join('/')}</small>}
                    </div>
                    <div className="embalagem-item-acoes">
                      <button type="button" onClick={() => abrirWhatsApp(item.loc)} className="btn-emb-wpp">💬 WhatsApp</button>
                      <button type="button" onClick={() => navigate(`/locacoes/editar/${item.loc.id}`)} className="btn-emb-det">🔍 Detalhes</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// 🎴 COMPONENTE CARTÃO KANBAN DE ALTA PERFORMANCE
// ═══════════════════════════════════════════════════════════════════════════
const CartaoKanban = ({ 
  loc, 
  navigate, 
  onAvancar, 
  onVoltar, 
  onForcarAvanco,
  onAbrirAssinatura,
  onAbrirDesignar,
  btnTxt, 
  btnCor, 
  isFinal, 
  onAbrirChecklist, 
  onAbrirBipagem,
  onAbrirRelatorio, 
  onAbrirCheckinIda,
  onAbrirCheckinVolta,
  onAbrirGPS,
  onAbrirWhatsApp,
  isModoLista, 
  parametros,
  verificarSeEhEntrega,
  obterEnderecoCompleto,
  onAbrirPreviewPDF,
  onAbrirLightboxFotos
}) => {
  const [expandido, setExpandido] = useState(false);
  const isEntrega = verificarSeEhEntrega ? verificarSeEhEntrega(loc) : (loc.logistica?.tipo === 'entrega');
  const dataBr = loc.dataRetirada ? loc.dataRetirada.split('-').reverse().join('/') : '--/--/----';
  const dataDevBr = loc.dataDevolucao ? loc.dataDevolucao.split('-').reverse().join('/') : '';
  
  const hojeStr = new Date().toISOString().split('T')[0];
  const eventoJaPassou = loc.dataRetirada && loc.dataRetirada < hojeStr;

  // 📸 FOTOS DA VISTORIA (SAÍDA + RETORNO)
  const todasFotosVistoria = useMemo(() => {
    const lista = [];
    if (Array.isArray(loc.fotosCheckinSaida)) {
      loc.fotosCheckinSaida.forEach(f => lista.push({ url: typeof f === 'string' ? f : f?.url || f?.dataUrl, tipo: 'Vistoria de Saída' }));
    }
    if (Array.isArray(loc.fotosCheckinRetorno)) {
      loc.fotosCheckinRetorno.forEach(f => lista.push({ url: typeof f === 'string' ? f : f?.url || f?.dataUrl, tipo: 'Vistoria de Devolução' }));
    }
    return lista;
  }, [loc.fotosCheckinSaida, loc.fotosCheckinRetorno]);

  // 🚨 CÁLCULO EXATO DE DIAS DE ATRASO PARA AVISO DE CONFERÊNCIA
  const dataRefDevolucao = loc.dataDevolucao || loc.dataRetirada;
  let diasAtrasoDevolucao = 0;
  let ehAtrasoDevolucao = false;

  if (dataRefDevolucao && !isFinal && loc.status !== 'orcamento' && loc.status !== 'cancelado') {
    const hojeDate = new Date();
    hojeDate.setHours(0, 0, 0, 0);
    const devDate = new Date(dataRefDevolucao + 'T00:00:00');
    const diffDev = Math.ceil((devDate.getTime() - hojeDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDev < 0) {
      diasAtrasoDevolucao = Math.abs(diffDev);
      ehAtrasoDevolucao = true;
    }
  }

  const handleAbrirVistoriaAtrasado = () => {
    if (loc.status === 'entregue' || loc.status === 'finalizado') {
      if (onAbrirCheckinVolta) onAbrirCheckinVolta();
      else if (onAbrirChecklist) onAbrirChecklist();
    } else {
      if (onAbrirCheckinIda) onAbrirCheckinIda();
      else if (onAbrirChecklist) onAbrirChecklist();
    }
  };

  const getAlertaUrgencia = () => {
    if (!loc.dataRetirada || isFinal || loc.status === 'orcamento') return null;
    
    const hojeDate = new Date(); 
    hojeDate.setHours(0,0,0,0);
    
    const locDate = new Date(loc.dataRetirada + 'T00:00:00'); 
    const diffTime = locDate.getTime() - hojeDate.getTime();
    const diffDias = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDias < 0 && loc.status !== 'entregue') return <div className="alerta-urgente atrasado">🔥 ATRASADO!</div>;
    
    if (diffDias <= 0 && loc.status === 'entregue' && loc.dataDevolucao) {
       const devolucaoDate = new Date(loc.dataDevolucao + 'T00:00:00');
       const diffDev = Math.ceil((devolucaoDate.getTime() - hojeDate.getTime()) / (1000 * 60 * 60 * 24));
       if (diffDev < 0) return <div className="alerta-urgente devolver">🚨 DEVOLUÇÃO ATRASADA</div>;
       if (diffDev === 0) return <div className="alerta-urgente devolver">⚠️ BUSCAR HOJE!</div>;
    }
    
    if (diffDias === 0 && loc.status !== 'entregue') return <div className="alerta-urgente hoje">🚨 ENTREGAR HOJE!</div>;
    if (diffDias === 1 && loc.status !== 'entregue') return <div className="alerta-urgente amanha">⚠️ FESTA É AMANHÃ!</div>;
    
    return null;
  };

  const isFaseSeparacao = loc.status === 'preparacao' || loc.status === 'a_separar' || loc.status === 'confirmado' || loc.status === 'aprovado';
  const isFaseTransito = loc.status === 'em_transito' || loc.status === 'entregue';
  const isFaseDevolucao = loc.status === 'finalizado' || loc.status === 'devolvido'; 
  const hasItens = loc.itens && loc.itens.length > 0;
  
  let totalItens = hasItens ? loc.itens.length : 0;
  let itensCheckados = 0;
  let checklistBloqueiaBotao = false;
  let temAvaria = false;
  let temFalta = false;

  if (hasItens) {
    temAvaria = loc.itens.some(i => i.avaria === true);
    temFalta = loc.itens.some(i => i.faltou === true);
    
    if (loc.status === 'preparacao') {
      itensCheckados = loc.itens.filter(i => i.checkedSeparacao).length;
      checklistBloqueiaBotao = itensCheckados < totalItens;
    } else if (isFaseDevolucao) {
      itensCheckados = loc.itens.filter(i => i.checkedDevolucao).length;
    }
  }

  const pctProgresso = totalItens > 0 ? Math.round((itensCheckados / totalItens) * 100) : 0;

  const handleAvancarClick = () => {
    if (checklistBloqueiaBotao) {
      if (eventoJaPassou) {
        const conf = window.confirm(`⚡ EVENTO COM DATA PASSADA (${dataBr}):\nAs peças ainda não foram marcadas no checklist, mas a festa já ocorreu.\n\nDeseja abrir a vistoria para conferir item por item?`);
        if (conf) {
          handleAbrirVistoriaAtrasado();
          return;
        }
      }
      onAbrirChecklist();
      alert(`⚠️ Você precisa conferir todas as peças no checklist antes de enviar.`);
    } else {
      onAvancar();
    }
  };

  let btnChecklistTxt = 'Ver Peças';
  if (loc.status === 'preparacao') btnChecklistTxt = `Separar (${itensCheckados}/${totalItens})`;
  if (isFaseDevolucao || loc.status === 'entregue') {
    if (isFinal) {
      btnChecklistTxt = `Ver Peças (${totalItens})`;
    } else {
      btnChecklistTxt = `Conferir (${itensCheckados}/${totalItens})`;
    }
  }

  const motoristaDesignado = loc.logistica?.motoristaNome;
  const veiculoDesignado = loc.logistica?.veiculo;
  const caixasQtd = loc.embalagens?.caixas || loc.embalagens?.caixasPlasticas || 0;
  const sacolasQtd = loc.embalagens?.sacolas || loc.embalagens?.sacolasTecido || 0;
  const temAssinatura = !!loc.logistica?.assinaturaEntrega;
  const enderecoFormatado = obterEnderecoCompleto ? obterEnderecoCompleto(loc) : (loc.logistica?.endereco || loc.endereco || '');

  const ehEsteiraParada = (ehAtrasoDevolucao || eventoJaPassou) && !isFinal;

  return (
    <div className={`k-card ${temAvaria ? 'card-com-avaria' : ''} ${temFalta ? 'card-com-falta' : ''} ${isModoLista ? 'card-modo-lista' : ''} ${ehEsteiraParada ? 'k-card-esteira-parada' : ''} ${isFinal ? 'k-card-finalizado' : ''}`}>
      {ehEsteiraParada ? (
        <div className="alerta-esteira-parada-topo">
          🚨 ESTEIRA PARADA (Festa em {dataBr})
        </div>
      ) : (
        getAlertaUrgencia()
      )}
      {temFalta && <div className="alerta-urgente falta-badge">❌ FALTAM PEÇAS</div>}
      {temAvaria && !temFalta && <div className="alerta-urgente avaria-badge">⚠️ AVARIAS</div>}

      {/* CABEÇALHO DO CARD */}
      <div className="k-card-header">
        <div className="k-card-cliente">
          <strong>{loc.clienteNome || 'Cliente'}</strong>
          <div className="k-card-sub-row">
            <span className="k-card-pedido">{loc.numeroPedido ? `#${loc.numeroPedido}` : ''}</span>
            {isFinal && (
              <span className="badge-micro-concluido">
                ✓ Devolvido
              </span>
            )}
            {loc.tema && <span className="k-card-tema">• {loc.tema}</span>}
          </div>
        </div>
        <span className={`k-tag ${isEntrega ? 'tag-entrega' : 'tag-loja'}`}>
          {isEntrega ? '🚚 Entrega' : '🏬 Loja'}
        </span>
      </div>

      {/* BADGES DE MOTORISTA, EMBALAGENS E ASSINATURA */}
      {(motoristaDesignado || caixasQtd > 0 || sacolasQtd > 0 || temAssinatura) && (
        <div className="k-card-badges-row">
          {motoristaDesignado && (
            <span className="badge-micro badge-micro-motorista" title={`Motorista: ${motoristaDesignado}`}>
              🚗 {motoristaDesignado} {veiculoDesignado ? `(${veiculoDesignado})` : ''}
            </span>
          )}
          {(caixasQtd > 0 || sacolasQtd > 0) && (
            <span className="badge-micro badge-micro-embalagens" title="Embalagens de transporte">
              📦 {caixasQtd > 0 ? `${caixasQtd}cx ` : ''}{sacolasQtd > 0 ? `${sacolasQtd}sc` : ''}
            </span>
          )}
          {temAssinatura && (
            <span className="badge-micro badge-micro-assinado" title={`Assinado por ${loc.logistica.recebidoPor} em ${loc.logistica.dataHoraAssinatura || ''}`}>
              ✍️ Assinado
            </span>
          )}
        </div>
      )}

      {/* BARRA DE PROGRESSO VISUAL DE CONFERÊNCIA (APENAS EM ANDAMENTO) */}
      {hasItens && !isFinal && (isFaseSeparacao || isFaseDevolucao) && (
        <div style={{ margin: '2px 0', background: '#f1f5f9', borderRadius: '6px', overflow: 'hidden', height: '5px', position: 'relative' }}>
          <div 
            style={{ 
              width: `${pctProgresso}%`, 
              height: '100%', 
              background: pctProgresso === 100 ? '#10b981' : '#f59e0b',
              transition: 'width 0.3s ease'
            }} 
          />
        </div>
      )}

      {/* LINHA DE METADADOS & DATA DO EVENTO */}
      <div className="k-card-info-meta">
        <span className="k-meta-chip">
          📅 {dataBr} {loc.horarioRetirada ? `às ${loc.horarioRetirada}` : ''}
        </span>
        {isEntrega && (loc.logistica?.bairro || loc.bairro || loc.logistica?.cidade || loc.cidade) && (
          <span className="k-meta-chip location">
            📍 {loc.logistica?.bairro || loc.bairro || loc.logistica?.cidade || loc.cidade}
          </span>
        )}
      </div>

      {/* 🚨 CARD DE AVISO DE ATRASO CRÍTICO & CONFERÊNCIA ITEM A ITEM (BOTÃO ÚNICO) */}
      {ehAtrasoDevolucao && !isFinal ? (
        <div className="card-aviso-atraso-critico">
          <div className="aviso-atraso-header">
            <span className="aviso-atraso-icone">🚨</span>
            <div className="aviso-atraso-info">
              <strong className="aviso-atraso-titulo">
                {loc.status === 'entregue' ? 'Devolução Atrasada' : 'Data de Evento Ultrapassada'} ({diasAtrasoDevolucao} {diasAtrasoDevolucao === 1 ? 'dia' : 'dias'})
              </strong>
              <span className="aviso-atraso-sub">
                {loc.status === 'entregue' ? `Devolução prevista: ${dataDevBr || dataBr}` : `Evento era em: ${dataBr}`}
              </span>
            </div>
          </div>
          <p className="aviso-atraso-texto">
            ⚠️ <strong>Conferência Obrigatória:</strong> As peças deste pedido devem ser conferidas <strong>item por item</strong> na vistoria para registrar eventuais avarias ou faltas antes de liberar o acervo.
          </p>

          {/* 🎯 BOTÃO ÚNICO DE AÇÃO */}
          {itensCheckados < totalItens ? (
            <button 
              type="button" 
              className="btn-vistoria-atrasado-destaque"
              onClick={handleAbrirVistoriaAtrasado}
              title="Abrir Vistoria Item por Item para Conferência"
            >
              📥 Iniciar Vistoria &amp; Conferir ({itensCheckados}/{totalItens}) ➔
            </button>
          ) : (
            <button 
              type="button" 
              className="btn-vistoria-atrasado-destaque"
              style={{ background: 'linear-gradient(135deg, #10b981, #059669)', borderColor: '#059669' }}
              onClick={handleAvancarClick}
              title="Todas as peças foram conferidas. Clique para finalizar recebimento"
            >
              ✅ Concluir Recebimento ➔
            </button>
          )}
        </div>
      ) : (
        /* AÇÕES PRINCIPAIS (QUANDO NÃO ESTÁ EM ATRASO CRÍTICO) */
        <div className="k-card-actions-main">
          {checklistBloqueiaBotao ? (
            /* BOTÃO DE CONFERÊNCIA OBRIGATÓRIA COM ATALHO DE BIPAGEM */
            <div style={{ display: 'flex', gap: '6px', width: '100%' }}>
              {onAbrirBipagem && (
                <button 
                  type="button"
                  className="k-btn-bipar" 
                  onClick={(e) => { e.stopPropagation(); onAbrirBipagem(); }}
                  title="Abrir Scanner de Bipagem Contínua deste Pedido"
                >
                  ⚡ Bipar
                </button>
              )}
              <button 
                type="button"
                className="k-btn-itens-toggle pulse-btn" 
                onClick={onAbrirChecklist}
                style={{ flex: 1, justifyContent: 'center' }}
              >
                📝 Conferir Itens ({itensCheckados}/{totalItens}) ➔
              </button>
            </div>
          ) : isFinal ? (
            /* 🌟 CARDS FINALIZADOS / DEVOLVIDOS: VISUAL ELEGANTE E EQUILIBRADO */
            <div className="k-card-actions-final">
              {hasItens && (
                <button 
                  type="button" 
                  className="k-btn-final-itens"
                  onClick={onAbrirChecklist}
                  title="Visualizar itens e checklist da devolução"
                >
                  🔍 {btnChecklistTxt}
                </button>
              )}
              <button 
                type="button" 
                className="k-btn-reverter-final" 
                onClick={onVoltar}
                title="Reverter este pedido de volta para a etapa anterior"
              >
                ↺ Reverter
              </button>
            </div>
          ) : (
            <>
              {hasItens && (isFaseSeparacao || isFaseDevolucao) && (
                <>
                  {onAbrirBipagem && isFaseSeparacao && (
                    <button 
                      type="button"
                      className="k-btn-bipar" 
                      onClick={(e) => { e.stopPropagation(); onAbrirBipagem(); }}
                      title="Abrir Scanner de Bipagem Contínua deste Pedido"
                    >
                      ⚡ Bipar
                    </button>
                  )}
                  <button 
                    type="button" 
                    className="k-btn-itens-toggle" 
                    onClick={onAbrirChecklist}
                  >
                    📝 {btnChecklistTxt}
                  </button>
                </>
              )}

              <button 
                type="button" 
                className="k-btn-move" 
                style={{ backgroundColor: btnCor, color: 'white', flex: (hasItens && (isFaseSeparacao || isFaseDevolucao)) ? 1 : '1 1 100%' }} 
                onClick={handleAvancarClick}
              >
                {btnTxt}
              </button>
            </>
          )}
        </div>
      )}

      {/* 🔽 BOTÃO SANFONA "VER MAIS / RECOLHER" */}
      <button 
        type="button" 
        className="k-btn-expandir-toggle"
        onClick={() => setExpandido(prev => !prev)}
        title={expandido ? "Ocultar detalhes adicionais" : "Expandir endereço, GPS, WhatsApp e etiquetas"}
      >
        <span>{expandido ? '▲ Menos Detalhes' : '▼ Mais Detalhes'}</span>
      </button>

      {/* 📦 DETALHES EXPANDIDOS (QUANDO O USUÁRIO CLICA EM VER MAIS) */}
      {expandido && (
        <div className="k-card-detalhes-expandidos fade-in">
          <div className="k-card-info">
            {dataDevBr && (
              <div className="info-linha">
                <span>🔄 Devolução:</span> 
                <strong>{dataDevBr} {loc.horarioDevolucao ? `às ${loc.horarioDevolucao}` : ''}</strong>
              </div>
            )}
            <div className="info-linha">
              <span>📍 Local:</span> 
              <strong style={{ fontSize: '0.74rem', color: '#0f172a' }}>
                {isEntrega ? (enderecoFormatado || 'Endereço cadastrado') : 'Retirada na Loja'}
              </strong>
            </div>

            {/* 📸 MINI GALERIA DE FOTOS DA VISTORIA */}
            {todasFotosVistoria.length > 0 && (
              <div className="card-mini-galeria-fotos">
                <div className="mini-galeria-topo">
                  <span>📸 Fotos da Vistoria ({todasFotosVistoria.length})</span>
                  <button 
                    type="button" 
                    className="btn-ver-todas-fotos"
                    onClick={() => onAbrirLightboxFotos(todasFotosVistoria, 0, `Vistoria #${loc.numeroPedido || loc.id.substring(0,5)}`)}
                  >
                    Ver Galeria ➔
                  </button>
                </div>
                <div className="mini-galeria-strip">
                  {todasFotosVistoria.slice(0, 4).map((f, fIdx) => (
                    <img
                      key={fIdx}
                      src={f.url}
                      alt=""
                      className="mini-galeria-thumb"
                      onClick={() => onAbrirLightboxFotos(todasFotosVistoria, fIdx, `Vistoria #${loc.numeroPedido || loc.id.substring(0,5)}`)}
                      title={`Clique para ampliar (${f.tipo})`}
                    />
                  ))}
                  {todasFotosVistoria.length > 4 && (
                    <div 
                      className="mini-galeria-mais"
                      onClick={() => onAbrirLightboxFotos(todasFotosVistoria, 4, `Vistoria #${loc.numeroPedido || loc.id.substring(0,5)}`)}
                      title="Ver mais fotos"
                    >
                      +{todasFotosVistoria.length - 4}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ═════════════════════════════════════════════════════════
              BOTÕES CONTEXTUAIS CONFORME A ETAPA DA LOGÍSTICA
             ═════════════════════════════════════════════════════════ */}
          {isFaseDevolucao ? (
            /* ═══ ABA 4. DEVOLVIDOS (GALPÃO / PÓS-EVENTO) ═══ */
            <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
              <button 
                type="button" 
                onClick={onAbrirWhatsApp}
                className="k-btn-view"
                style={{ flex: 1, padding: '7px 6px', fontSize: '0.74rem', backgroundColor: '#f0fdf4', color: '#16a34a', borderColor: '#bbf7d0', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                title="Chamar cliente no WhatsApp"
              >
                <IconeWhatsApp size={15} /> WhatsApp
              </button>

              <button 
                type="button"
                className="k-btn-view" 
                onClick={() => navigate(`/locacoes/editar/${loc.id}`)}
                style={{ flex: 1, padding: '7px 6px', fontSize: '0.74rem', fontWeight: '750' }}
              >
                🔍 Detalhes
              </button>

              {(loc.dataCheckinRetorno || loc.obsRetorno || loc.assinaturaRetornoUrl) && (
                <button 
                  type="button" 
                  className="k-btn-view" 
                  onClick={() => {
                    const res = gerarComprovanteCheckinPDF(
                      loc, 
                      'VOLTA', 
                      loc.itens || [], 
                      { 
                        responsavel: loc.responsavelRetorno || 'Equipe Galpão',
                        observacoes: loc.obsRetorno || '',
                        assinaturaUrl: loc.assinaturaRetornoUrl || null
                      }, 
                      parametros,
                      'preview'
                    );
                    if (onAbrirPreviewPDF) onAbrirPreviewPDF(res);
                  }}
                  style={{ flex: 1.2, padding: '7px 6px', backgroundColor: '#f8fafc', color: '#334155', borderColor: '#cbd5e1', fontWeight: '800', fontSize: '0.74rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  title="Visualizar Comprovante de Vistoria de Devolução em PDF"
                >
                  📄 Vistoria PDF
                </button>
              )}
            </div>
          ) : isFaseTransito ? (
            /* ═══ ABA 4. NA RUA / EM TRÂNSITO / ENTREGUE (CAMPO) ═══ */
            <>
              <div className="k-card-quick-actions">
                {isEntrega && (
                  <button 
                    type="button" 
                    onClick={onAbrirGPS}
                    className="k-quick-btn gps-btn"
                    title="Abrir rota no Google Maps / Waze"
                  >
                    📍 Rota GPS
                  </button>
                )}
                <button 
                  type="button" 
                  onClick={onAbrirWhatsApp}
                  className="k-quick-btn wpp-btn"
                  title="Chamar cliente no WhatsApp"
                >
                  <IconeWhatsApp size={15} /> WhatsApp
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '4px' }}>
                <button 
                  type="button"
                  className="k-btn-view"
                  onClick={onAbrirDesignar}
                  style={{ backgroundColor: motoristaDesignado ? '#eff6ff' : '#ffffff', color: motoristaDesignado ? '#1d4ed8' : '#334155', borderColor: motoristaDesignado ? '#bfdbfe' : '#cbd5e1', fontWeight: '800', fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  title="Definir motorista, veículo e contagem de caixas"
                >
                  🚚 {motoristaDesignado ? `Transporte (${motoristaDesignado})` : 'Transporte & Carga'}
                </button>

                <button 
                  type="button"
                  className="k-btn-view"
                  onClick={onAbrirAssinatura}
                  style={{ backgroundColor: temAssinatura ? '#f0fdf4' : '#ffffff', color: temAssinatura ? '#15803d' : '#334155', borderColor: temAssinatura ? '#86efac' : '#cbd5e1', fontWeight: '800', fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  title="Coletar ou visualizar assinatura do cliente no celular"
                >
                  ✍️ {temAssinatura ? 'Ver Assinatura' : 'Assinar Entrega'}
                </button>
              </div>

              <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                <button 
                  type="button" 
                  className="k-btn-view" 
                  onClick={() => navigate(`/locacoes/editar/${loc.id}`)}
                  style={{ width: '100%', padding: '6px', fontSize: '0.72rem' }}
                >
                  🔍 Detalhes do Pedido
                </button>
              </div>
            </>
          ) : (
            /* ═══ ABAS 1, 2, 3 (A FAZER, A SEPARAR, EM SEPARAÇÃO / EXPEDIÇÃO) ═══ */
            <>
              <div className="k-card-quick-actions">
                <button 
                  type="button" 
                  onClick={onAbrirWhatsApp}
                  className="k-quick-btn wpp-btn"
                  title="Chamar cliente no WhatsApp"
                >
                  <IconeWhatsApp size={15} /> WhatsApp
                </button>

                <button 
                  type="button" 
                  className="k-quick-btn"
                  onClick={onAbrirDesignar}
                  style={{ backgroundColor: motoristaDesignado ? '#eff6ff' : '#ffffff', color: motoristaDesignado ? '#1d4ed8' : '#334155', borderColor: motoristaDesignado ? '#bfdbfe' : '#cbd5e1', fontWeight: '800', fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  title="Definir motorista, veículo e contagem de caixas"
                >
                  🚚 {motoristaDesignado ? `Transporte (${motoristaDesignado})` : 'Transporte & Carga'}
                </button>
              </div>

              <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                <button 
                  type="button" 
                  className="k-btn-view" 
                  onClick={() => navigate(`/locacoes/editar/${loc.id}`)}
                  style={{ flex: 1, padding: '6px', fontSize: '0.72rem' }}
                >
                  🔍 Detalhes
                </button>

                <button 
                  type="button" 
                  className="k-btn-view" 
                  onClick={async () => {
                    const res = await gerarEtiquetasCaixotePDF(loc, parametros, 1, 1, 'preview');
                    if (onAbrirPreviewPDF) onAbrirPreviewPDF(res);
                  }} 
                  style={{ flex: 1.2, padding: '6px', backgroundColor: '#fefce8', color: '#b45309', borderColor: '#fde68a', fontWeight: 'bold', fontSize: '0.72rem' }}
                  title="Visualizar e Imprimir etiquetas de caixote em PDF"
                >
                  🏷️ Etiqueta PDF
                </button>
              </div>
            </>
          )}

          {/* 🔍 BOTÃO DE REGULARIZAÇÃO COM CONFERÊNCIA ITEM POR ITEM */}
          {eventoJaPassou && !isFinal && (
            <button 
              type="button"
              className="k-btn-view btn-regularizar-vistoria" 
              onClick={handleAbrirVistoriaAtrasado} 
              title="Realizar vistoria item por item para liberar as peças no acervo com segurança"
            >
              🔍 Vistoria &amp; Conferência (Item por Item)
            </button>
          )}

          {(temAvaria || temFalta) && (
            <button 
              type="button" 
              className="k-btn-view" 
              onClick={onAbrirRelatorio} 
              style={{ width: '100%', marginTop: '6px', backgroundColor: '#fef2f2', color: '#dc2626', borderColor: '#fca5a5', fontWeight: 'bold', fontSize: '0.72rem' }}
            >
              📄 Gerar Laudo de Avarias (PDF)
            </button>
          )}
        </div>
      )}

    </div>
  );
};

// ==========================================
// SUB-COMPONENTE: MODAL RELATÓRIO AVARIAS
// ==========================================
const ModalRelatorioAvarias = ({ loc, parametros, textoBase, onClose, tenantId, registrarLog }) => {
  const [itensProblema, setItensProblema] = useState([]);
  const [carregandoValores, setCarregandoValores] = useState(true);

  useEffect(() => {
    const buscarValoresNoEstoque = async () => {
      try {
        const qEstoque = query(collection(db, "estoque"), where("userId", "==", tenantId));
        const estoqueSnap = await getDocs(qEstoque);
        const estoqueData = estoqueSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        const itensBase = loc.itens.filter(i => i.avaria || i.faltou);

        const itensComValorNovo = itensBase.map((item) => {
          let precoEncontrado = 0;
          const nomePecaLimpo = (item.nome || '').trim().toUpperCase();
          let pecaNoEstoque = estoqueData.find(e => e.id === item.id || e.id === item.produtoId || e.id === item.pecaId);

          if (!pecaNoEstoque) {
            pecaNoEstoque = estoqueData.find(e => {
              const nomeEstoqueLimpo = (e.nome || e.titulo || '').trim().toUpperCase();
              return nomeEstoqueLimpo === nomePecaLimpo;
            });
          }

          if (pecaNoEstoque) {
            const valorBruto = pecaNoEstoque.financeiro?.valorReposicao || pecaNoEstoque.valorReposicao || 0;
            let valorString = String(valorBruto).replace(/[R$\s]/g, '');
            if (valorString.includes('.') && valorString.includes(',')) valorString = valorString.replace(/\./g, '');
            valorString = valorString.replace(',', '.');
            precoEncontrado = parseFloat(valorString);
          }

          const valorFinalValido = (!precoEncontrado || isNaN(precoEncontrado)) ? 0 : precoEncontrado;
          return {
            ...item,
            valorBaseEstoque: valorFinalValido, 
            valorCobrado: valorFinalValido > 0 ? valorFinalValido.toFixed(2) : '' 
          };
        });

        setItensProblema(itensComValorNovo);
        setCarregandoValores(false);
      } catch (erro) {
        console.error("Erro na busca inteligente de estoque:", erro);
        setCarregandoValores(false);
      }
    };
    buscarValoresNoEstoque();
  }, [loc, tenantId]);

  const handleValorChange = (index, value) => {
    const novosItens = [...itensProblema];
    novosItens[index].valorCobrado = value;
    setItensProblema(novosItens);
  };

  const totalCobrar = itensProblema.reduce((acc, item) => acc + (parseFloat(item.valorCobrado || 0) * (Number(item.quantidade) || Number(item.qtd) || 1)), 0);
  const formatarMoeda = (valor) => parseFloat(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  
  const gerarTermoPDF = () => {
    const nomeEmpresa = escapeHtml(parametros?.nomeFantasia || parametros?.razaoSocial || parametros?.nome || 'Celebre Festas');
    const logoEmpresaRaw = parametros?.logotipo || parametros?.logo || parametros?.logoUrl || null;
    const logoEmpresa = logoEmpresaRaw ? sanitizarUrlSegura(logoEmpresaRaw) : '';
    const telefoneEmpresa = escapeHtml(parametros?.telefone || parametros?.whatsapp || '');
    const clienteNomeSeguro = escapeHtml(loc.clienteNome || '');

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Termo de Ocorrência - ${clienteNomeSeguro}</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333; max-width: 800px; margin: 0 auto; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #1e293b; padding-bottom: 20px; margin-bottom: 30px; }
            .empresa-info { text-align: left; }
            .empresa-info img { max-height: 80px; object-fit: contain; margin-bottom: 8px; display: block; }
            .empresa-info h2 { margin: 0; font-size: 20px; color: #0f172a; font-weight: 900; text-transform: uppercase;}
            .empresa-info p { margin: 4px 0 0; font-size: 13px; color: #64748b; font-weight: bold; }
            .doc-titulo { text-align: right; }
            .doc-titulo h1 { margin: 0; font-size: 22px; color: #0f172a; text-transform: uppercase; letter-spacing: 1px;}
            .doc-titulo p { margin: 5px 0 0; color: #dc2626; font-size: 13px; font-weight: bold;}
            .info-box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 8px; margin-bottom: 30px; line-height: 1.8; }
            .table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
            .table th, .table td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; font-size: 14px; }
            .table th { background: #e2e8f0; color: #0f172a; font-weight: bold; }
            .valor-td { text-align: right !important; }
            .total-box { text-align: right; font-size: 18px; font-weight: bold; color: #0f172a; padding: 15px; background: #f1f5f9; border: 1px solid #cbd5e1; border-top: none; margin-bottom: 30px; border-radius: 0 0 8px 8px;}
            .total-box span { color: #dc2626; font-size: 22px; margin-left: 10px;}
            .assinaturas { margin-top: 80px; display: flex; justify-content: space-between; gap: 40px; }
            .assinaturas div { border-top: 1px solid #0f172a; flex: 1; text-align: center; padding-top: 10px; font-weight: bold; color: #0f172a;}
            .aviso-legal { font-size: 14px; color: #475569; line-height: 1.6; text-align: justify; margin-bottom: 50px; white-space: pre-wrap;}
          </style>
        </head>
        <body>
          <div class="header">
            <div class="empresa-info">
              ${logoEmpresa ? `<img src="${escapeHtml(logoEmpresa)}" alt="Logo Empresa" />` : ''}
              <h2>${nomeEmpresa}</h2>
              <p>Locação de Peças e Mobiliário ${telefoneEmpresa ? `| ${telefoneEmpresa}` : ''}</p>
            </div>
            <div class="doc-titulo">
              <h1>TERMO DE OCORRÊNCIA</h1>
              <p>Relatório de Avaria e/ou Extravio</p>
            </div>
          </div>
          <table class="table">
            <thead>
              <tr><th width="8%">Qtd</th><th width="35%">Produto</th><th width="27%">Ocorrência</th><th width="15%" class="valor-td">Valor Unit.</th><th width="15%" class="valor-td">Subtotal</th></tr>
            </thead>
            <tbody>
              ${itensProblema.map(i => `
                <tr>
                  <td>${escapeHtml(i.quantidade || i.qtd || 1)}x</td>
                  <td>${escapeHtml(i.nome)}</td>
                  <td>${i.avaria ? '⚠️ AVARIA' : '❌ EXTRAVIO'}</td>
                  <td class="valor-td">${formatarMoeda(i.valorCobrado)}</td>
                  <td class="valor-td" style="font-weight: bold;">${formatarMoeda(parseFloat(i.valorCobrado || 0) * (Number(i.quantidade) || Number(i.qtd) || 1))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="total-box"> VALOR TOTAL A PAGAR: <span>${formatarMoeda(totalCobrar)}</span> </div>
          <div class="aviso-legal">${escapeHtml(textoBase || 'Declaramos que os itens listados acima apresentaram avarias.\nNossa equipe entrará em contato.')}</div>
          <div class="assinaturas"><div>Equipe de Logística</div><div>Ciente: ${clienteNomeSeguro}</div></div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); }, 800);
    
    registrarLog("RELATÓRIO GERADO", `Gerou PDF de Ocorrências (Total: ${formatarMoeda(totalCobrar)}) para o cliente ${loc.clienteNome}.`, loc.id, loc.numeroPedido);

    // 🔔 Notificação Automática de Avarias / Acerto Financeiro (Cliente + Gestor)
    if (tenantId && totalCobrar > 0) {
      processarDisparoAutomatico({
        tenantId,
        evento: 'cobranca_avaria',
        destinatario: 'ambos',
        dados: {
          nomeCliente: loc.clienteNome,
          clienteEmail: loc.clienteEmail || loc.emailCliente || '',
          clienteTelefone: loc.clienteTelefone || loc.telefone || '',
          numeroPedido: loc.numeroPedido || loc.id,
          valorTotal: totalCobrar.toFixed(2),
          chavePix: parametros?.chavePix || parametros?.pix || '',
          nomeEmpresa: parametros?.nomeFantasia || parametros?.nomeEmpresa || 'Celebre Festas',
          telefoneEmpresa: parametros?.telefone || parametros?.whatsapp || ''
        }
      }).catch(eNotif => console.warn("Aviso ao disparar notificação de avarias:", eNotif));
    }

    onClose(); 
  };

  return (
    <div className="modal-overlay-v3" onClick={onClose}>
      <div className="modal-content-v3" style={{maxWidth: '750px', width: '95vw', padding: '0'}} onClick={e => e.stopPropagation()}>
        <div style={{padding: '20px 25px', borderBottom: '1px solid #e2e8f0', background: '#fef2f2', borderRadius: '12px 12px 0 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <h2 style={{margin: 0, color: '#dc2626'}}>🚨 Laudo de Ocorrências</h2>
          <button onClick={onClose} style={{background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#dc2626'}}>✖</button>
        </div>
 
        <div style={{padding: '20px 25px', maxHeight: '50vh', overflowY: 'auto'}}>
          {carregandoValores ? ( <div style={{textAlign: 'center', padding: '30px'}}> 🔄 Buscando valores no estoque... </div> ) : (
            itensProblema.map((it, idx) => (
              <div key={idx} className="config-valor-row">
                <div className="config-item-info">
                   <strong>{it.quantidade || it.qtd || 1}x {it.nome}</strong>
                   <span style={{fontSize: '0.8rem', color: '#64748b'}}> Base estoque: <strong style={{color: '#d97706'}}>{formatarMoeda(it.valorBaseEstoque)}</strong></span>
                </div>
                <div className="config-item-input">
                   <label>Cobrar (R$):</label>
                   <input type="number" step="0.01" value={it.valorCobrado} onChange={(e) => handleValorChange(idx, e.target.value)} />
                </div>
              </div>
            ))
          )}
        </div>
        <div style={{padding: '20px 25px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
           <div style={{fontWeight: 'bold'}}> Total: <span style={{color: '#dc2626', fontSize: '1.4rem'}}>{formatarMoeda(totalCobrar)}</span> </div>
           <button onClick={gerarTermoPDF} disabled={carregandoValores} style={{background: '#dc2626', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer'}}> 🖨️ Imprimir Laudo </button>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// SUB-COMPONENTE: MODAL CHECKLIST
// ==========================================
const ModalChecklist = ({ loc, onClose, onToggleChecklist, onRegistrarRetorno }) => {
  const isFaseSeparacao = loc.status === 'preparacao';
  const isFaseDevolucao = loc.status === 'finalizado'; 
  
  return (
    <div className="modal-overlay-v3" onClick={onClose}>
      <div className="modal-content-v3 modal-checklist-large" onClick={e => e.stopPropagation()}>
        <div className="modal-header-v3">
          <div>
            <h3 style={{marginBottom: '5px'}}>📝 Checklist de Conferência</h3>
            <p style={{fontSize: '0.85rem', color: '#64748b', margin: 0}}>{loc.clienteNome} • {loc.status.toUpperCase()}</p>
          </div>
          <button onClick={onClose} style={{fontSize: '1.5rem', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8'}}>✖</button>
        </div>
        
        <div className="modal-checklist-body">
          {loc.itens && loc.itens.length > 0 ? (
            loc.itens.map((it, idx) => {
              const qtdItem = it.quantidade || it.qtd || 1;
              if (isFaseSeparacao) {
                return (
                  <div key={idx} className={`checklist-row ${it.checkedSeparacao ? 'checked' : ''}`} onClick={() => onToggleChecklist(loc.id, idx, 'checkedSeparacao')}>
                    <input type="checkbox" checked={!!it.checkedSeparacao} readOnly className="chk-large" />
                    {it.foto ? <img src={it.foto} alt="" className="chk-foto" /> : <div className="chk-foto vazio">📷</div>}
                    <span className="chk-nome"><strong>{qtdItem}x</strong> {it.nome}</span>
                  </div>
                )
              }
              if (isFaseDevolucao) {
                return (
                  <div key={idx} className={`checklist-row dev-row ${it.avaria ? 'avaria' : ''} ${it.faltou ? 'faltou' : ''} ${it.checkedDevolucao && !it.avaria && !it.faltou ? 'checked' : ''}`}>
                    {it.foto ? <img src={it.foto} alt="" className="chk-foto" /> : <div className="chk-foto vazio">📷</div>}
                    <span className="chk-nome"><strong>{qtdItem}x</strong> {it.nome}</span>
                    
                    <div className="chk-botoes-volta">
                       <button 
                         className={`btn-volta ok ${it.checkedDevolucao && !it.avaria && !it.faltou ? 'ativo' : ''}`} 
                         onClick={(e) => { e.stopPropagation(); onRegistrarRetorno(loc.id, idx, (it.checkedDevolucao && !it.avaria && !it.faltou) ? 'desmarcar' : 'ok'); }}
                       >
                         ✔️ OK
                       </button>
                       <button 
                         className={`btn-volta bad ${it.avaria ? 'ativo' : ''}`} 
                         onClick={(e) => { e.stopPropagation(); onRegistrarRetorno(loc.id, idx, it.avaria ? 'desmarcar' : 'avaria'); }}
                       >
                         ⚠️ AVARIA
                       </button>
                       <button 
                         className={`btn-volta lost ${it.faltou ? 'ativo' : ''}`} 
                         onClick={(e) => { e.stopPropagation(); onRegistrarRetorno(loc.id, idx, it.faltou ? 'desmarcar' : 'faltou'); }}
                       >
                         ❌ SUMIU
                       </button>
                    </div>
                  </div>
                )
              }
              return (
                <div key={idx} className="checklist-row">
                  {it.foto ? <img src={it.foto} alt="" className="chk-foto" /> : <div className="chk-foto vazio">📷</div>}
                  <span className="chk-nome"><strong>{qtdItem}x</strong> {it.nome}</span>
                </div>
              )
            })
          ) : (<p style={{textAlign: 'center', padding: '30px', color: '#94a3b8'}}>Nenhuma peça neste pedido.</p>)}
        </div>
        
        <div style={{padding: '20px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end'}}>
           <button onClick={onClose} style={{background: '#0f172a', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer'}}>Concluído</button>
        </div>
      </div>
    </div>
  );
};

export default Logistica;