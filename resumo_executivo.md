# 🏆 RESUMO EXECUTIVO DO SISTEMA — CELEBRE FESTAS & DECORAÇÕES

> **Plataforma SaaS Multi-Tenant Especializada em Gestão de Locação de Acervo, Decoração e Pegue & Monte**  
> *Documento Executivo e Técnico Definitivo cobrindo Arquitetura, Módulos, Segurança, Workflows Operacionais, Blindagem de UI/UX e Histórico de Evolução.*  
> **Tecnologias**: React 19 / 18 + Vite 7 · Firebase Firestore & Auth · Mercado Pago SDK · Vanilla CSS Luxury Design System (`#c5a059`, Glassmorphism, Dark/Light Mode)  
> **Data de Referência**: 30 de Dezembro / 2026 — 13h47 BRT (Controle Geral & Moodboard Pro + Anti-Burla Data de Cadastro + Modal Gestão Financeira + Link de Pagamento Oficial Mercado Pago)  

---

## 📑 SUMÁRIO EXECUTIVO

1. [Visão Geral e Propósito do Negócio](#1-visão-geral-e-propósito-do-negócio)
2. [Arquitetura Tecnológica e Stack Executiva](#2-arquitetura-tecnológica-e-stack-executiva)
3. [Modelo de Segurança, RBAC & Multitenancy](#3-modelo-de-segurança-rbac--multitenancy)
4. [Modelagem de Dados & Coleções Firestore](#4-modelagem-de-dados--coleções-firestore)
5. [Workflow Operacional Integrado](#5-workflow-operacional-integrado)
6. [Detalhamento Completo dos Módulos do Sistema](#6-detalhamento-completo-dos-módulos-do-sistema)
7. [Regramento e Blindagem de Layout (Compliance AGENTS.md)](#7-regramento-e-blindagem-de-layout-compliance-agentsmd)
8. [Diferenciais Competitivos e Valor Agregado](#8-diferenciais-competitivos-e-valor-agregado)
9. [Histórico de Sessões de Desenvolvimento](#9-histórico-de-sessões-de-desenvolvimento)
10. [Roadmap Estratégico e Próximos Passos](#10-roadmap-estratégico-e-próximos-passos)

---

## 🎯 1. VISÃO GERAL E PROPÓSITO DO NEGÓCIO

O **Celebre Festas & Decorações** é uma plataforma SaaS (Software as a Service) de alta performance desenvolvida sob medida para atender acervos de festas, decoradores, galpões de locação e empresas no modelo **Pegue e Monte** ou **Eventos Completos**.

O sistema centraliza e otimiza todo o ciclo operacional de uma locadora:
- **Prospecção & Vitrine Digital**: Disponibilização de catálogo online interativo com auto-cadastro de clientes e envio de propostas comerciais via WhatsApp.
- **Prevenção Total de Overbooking**: Algoritmo inteligente de checagem de disponibilidade de acervo cruzando reservas por intervalo de datas (retirada, evento e devolução).
- **Gestão de Galpão & Expedição**: Emissão de romaneio de separação, conferência com leitor de código de barras/QR e registro visual de avarias com fotos.
- **Fechamento Comercial Acelerado**: Contratos com assinatura digital na tela do celular (Touch/Mouse) com validade e geração de PDF.
- **Controle Financeiro & Suprimentos**: Módulo de caixa, emissão de DRE, contas fixas recorrentes, gestão de fornecedores e ordens de compras integradas.

---

## 📦 2. ARQUITETURA TECNOLÓGICA E STACK EXECUTIVA

```
[ Frontend: React 19/18 + Vite 7 ] ──► [ React Router v7/v6 ] ──► [ Vanilla CSS Luxury System ]
                                            │
                                            ▼
                         [ BaaS: Firebase (Firestore, Auth, Storage) ]
                                            │
                                            ▼
                       [ Multitenancy: Isolamento por tenantId ]
```

| Camada | Tecnologia & Padrões | Descrição / Papel no Sistema |
|---|---|---|
| **Core Frontend** | React 19 / 18 + Vite 7 | Single Page Application (SPA) ultra-rápida com suporte a temas dinâmicos e build em ~12s |
| **Backend (BaaS)** | Firebase Firestore | Banco NoSQL em tempo real blindado por regras de segurança e isolamento por `tenantId` |
| **Autenticação** | Firebase Auth | Autenticação por E-mail/Senha com controle de sessões e hierarquia de acesso |
| **Mídia & Arquivos** | Firebase Storage | Armazenamento de fotos de produtos, fotos de avarias, comprovantes Pix e contratos |
| **Pagamentos & Pix** | Mercado Pago SDK + Pix | Gateway multi-tenant permitindo integração direta da conta bancária da locadora |
| **Assinatura Digital** | React Signature Canvas | Coleta de assinatura digital na tela (Touch/Mouse) vinculada ao contrato |
| **Relatórios & PDF** | jsPDF + AutoTable + Recharts | Emissão de comprovantes, romaneios, DRE gerencial e mapas de separação em PDF |
| **Sincronização de Calendários** | Google Calendar URL Generator + iCalendar RFC 5545 (`calendarSyncUtils.js`) | Sincronização 1-clique com Google Agenda, Apple Calendar e Outlook via arquivos `.ics` e links dinâmicos |
| **Estilização** | Vanilla CSS Luxury Design System | Paleta sofisticada Dourado Celebre (`#c5a059`), Glassmorphism, Light e Dark Modes |
| **Auditoria & Logs** | Firestore Audit Ledger | Registro centralizado (`logs_atividades`) para rastreamento de ações críticas e equipe |

---

## 🛡️ 3. MODELO DE SEGURANÇA, RBAC & MULTITENANCY

- **Isolamento Multi-Tenant Estrito**: Cada empresa possui um workspace 100% isolado. Todos os registros (clientes, peças, locações, lançamentos, compras) carregam o identificador obrigatorio `tenantId`. Consultas Firestore utilizam `where('tenantId', '==', tenantId)`.
- **Trava de Segurança em Tempo Real (`TravaSeguranca.jsx`)**:
  1. **Validação de Plano / Trial**: Checa se a empresa possui assinatura ativa ou se está no período de avaliação de 7 dias. Bloqueia acessos indevidos caso o plano expirante não seja renovado.
  2. **Permissões Granulares de Funcionários**: Restringe rotas sensíveis com base nos privilégios concedidos ao usuário da equipe (ex.: bloqueia Financeiro, Relatórios e Usuários para perfis operacionais).
- **Super Admin (`celebrefesta25@gmail.com`)**: Painel administrativo master (`/admin`) para acompanhamento global de empresas cadastradas, status de pagamentos e liberação de recursos.

---

## 🗂️ 4. MODELAGEM DE DADOS & COLEÇÕES FIRESTORE

O sistema opera sobre um ecossistema NoSQL organizado nas seguintes coleções principais:

1. **`locacoes`**: Dados de contratos, orçamentos, cliente atrelado, intervalo de datas (retirada, evento, devolução), modalidade (Pegue e Monte vs Decoração Completa), lista de peças locadas, valores (frete, desconto, sinal, caução, total), status e controle de devolução/avarias.
2. **`estoque`**: Catálogo de acervo com SKU, nome, categoria, quantidade total, disponível, quebrada/em manutenção, valor de locação, valor de reposição, dimensões, cor, estado e galeria de fotos.
3. **`clientes`**: Registro de clientes com nome, CPF/CNPJ, WhatsApp, e-mail, endereço completo com busca por CEP (ViaCEP) e histórico de locações.
4. **`financeiro`**: Registros de entradas (locações, vendas) e saídas (aluguel de galpão, pessoal, manutenção, compras), data de vencimento, pagamento, categoria, forma de pagamento e anexo de comprovante.
5. **`financeiro_recorrentes`**: Cadastro de despesas fixas e salários mensais recorrentes com lançamento automático em 1-click no caixa real.
6. **`compras`**: Aquisições de peças de acervo e insumos com vinculação a fornecedores, modalidade (Online vs Presencial) e rastreio de prazos de entrega (Mercado Livre Full, Sedex, Shopee, Compras Locais).
7. **`fornecedores`**: Cadastro de parceiros comerciais, e-commerces, marceneiros, pintores e freteiros.
8. **`contratos`**: Minutas de contratos e instâncias de contratos assinados digitalmente.
9. **`equipe` / `logs_atividades`**: Colaboradores, permissões por módulo e auditoria completa de ações.
10. **`configuracoes`**: Parâmetros da empresa (logomarca, chave PIX, token Mercado Pago, margem de bloqueio).
11. **`notificacoes`**: Alertas em tempo real sobre saídas do dia, devoluções pendentes e cobranças.

---

## 🔄 5. WORKFLOW OPERACIONAL INTEGRADO

```mermaid
graph TD
    A[Atendimento Inicial / Catálogo Virtual] --> B[Geração de Orçamento em Nova Locação]
    B --> C[Checagem Automática de Disponibilidade de Estoque]
    C --> D[Envio da Proposta Comercial via WhatsApp/PDF]
    D --> E[Aprovação do Cliente & Assinatura do Contrato Digital]
    E --> F[Locação Confirmada & Reserva de Estoque Efetuada]
    F --> G[Geração do Romaneio de Separação de Galpão]
    G --> H[Checkout / Registro de Saída das Peças]
    H --> I[Realização do Evento]
    I --> J[Checkin / Conferência de Retorno das Peças]
    J -->|Sem Avarias| K[Devolução de Caução & Finalização]
    J -->|Com Avarias| L[Lançamento Automático de Ressarcimento no Caixa]
```

---

## 🧩 6. DETALHAMENTO COMPLETO DOS MÓDULOS DO SISTEMA

### 🔐 6.1. Vitrine Comercial & Autenticação (`/src/pages/Auth/`, `/LandingPage/`)
- **Landing Page Comercial (`/`)**: Apresentação dos recursos do sistema, planos e formulário de conversão.
- **Login e Cadastro (`/login`, `/cadastro`)**: Registro instantâneo de novas empresas com provisionamento automático de tenant.
- **Recuperação de Acesso (`/redefinir-senha`, `/confirmar-email`)**: Fluxo seguro de gestão de credenciais via Firebase Auth.
- **Catálogo Digital Público (`/catalogo/:idEmpresa`)**: Vitrine online onde os clientes finais da locadora podem navegar pelas peças e temas da empresa.
- **Auto-Cadastro de Clientes (`/autocadastro/:idEmpresa`)**: Link compartilhável para preenchimento cadastral direto pelo cliente.

---

### 📊 6.2. Dashboard & Auditoria de Estoque (`/src/pages/Dashboard/`)
- **Painel Gerencial (`Dashboard.jsx`)**: KPIs em tempo real (Faturamento mensal, ticket médio, locações ativas, entregas pendentes), aniversariantes do mês e gráficos interativos.
- **Auditoria de Estoque (`AuditoriaEstoque.jsx`)**: Raio-X operacional do acervo (peças alugadas em trânsito, devoluções pendentes, itens em higienização e avarias registradas).

---

### 👥 6.3. Gestão de Clientes (`/src/pages/Clientes/`)
- **Cadastro Completo (`Clientes.jsx`, `CadastroCliente.jsx`)**: Dados pessoais/jurídicos, busca de CEP automática (ViaCEP), contato e notas comportamentais.
- **Histórico de Locações**: Visualização rápida de todos os contratos e orçamentos atrelados ao cliente.
- **Integração WhatsApp**: Envio direto de mensagens formatadas, propostas e links de cobrança em 1 clique.

---

### 📦 6.4. Controle de Acervo, Estoque & Manutenção (`/src/pages/Estoque/`)
- **Gestão de Peças e Kits (`Estoque.jsx`, `CadastroEstoque.jsx`)**:
  - Organização por categorias, SKU automático, valor de locação, valor de reposição e estado de conservação.
  - Upload de imagens para o Firebase Storage.
- **Cálculo de Disponibilidade Inteligente**:
  - Algoritmo que cruza o período desejado com as locações confirmadas, desconsiderando pedidos cancelados para evitar overbooking.
- **Módulo Avançado de Manutenção & Rastreabilidade de Kit/Decoração**:
  - **Validação de Conflito Manutenção x Locação**: Rastreia se peças avulsas ou **peças embutidas em receitas de Kits e Decorações Completas** possuem reservas ativas no período do conserto.
  - **Bloqueio e Ajuste Automático de Segurança**: Alerta se a manutenção deixar o estoque livre zerado, oferecendo limitar o reparo à quantidade livre segura.
  - **Ação em Lote de Manutenção**: Botão `✅ Concluir Reparo dos Selecionados` na barra de seleção em massa para liberar múltiplas peças reformadas de uma só vez.
  - **Insígnia de Conflito**: Tarja vermelha na tabela de acervo identificando o pedido e cliente afetados pelo atraso do reparo.

---

### 📑 6.5. Locações, Orçamentos e Matriz de Disponibilidade (`/src/pages/Locacoes/`)
- **Nova Locação / Editar (`NovaLocacao.jsx`, `EditarLocacao.jsx`)**:
  - **Modalidade Pegue e Monte vs Decoração Completa**: Seleção rápida que ajusta regras operacionais e taxas de frete/entregas.
  - **Desconto Flexível**: Alternância entre valor em Reais (**`R$`**) e Porcentagem (**`%`**).
  - **Catálogo Modal Luxury**: Modal visual estilo e-commerce para inclusão de peças ao pedido com 1 clique.
- **Página Matriz de Disponibilidade (`Disponibilidade.jsx`, `Disponibilidade.css`)**:
  - **Sincronia Milimétrica de Altura e Espaçamento com Locações**: Paddings equalizados (`12px 10px 80px 10px` mobile / `28px 36px` desktop) e botões superiores calibrados com `height: 42px !important;` e `font-size: 0.80rem !important;`, garantindo transição sem saltos verticais ("pulos") entre `/locacoes` e `/disponibilidade`.
  - **Navegador Mensal Estável**: Remoção do botão `[ Hoje ]` do centro, utilizando exclusivamente setas `<` e `>` para navegação, mantendo o título do mês permanentemente centralizado no mobile e desktop.
  - **Menu de Exportação Segmentado**: Dropdown estruturado em dois blocos (`1. MAPA DO ACERVO` e `2. ROMANEIO POR PEDIDO`), com títulos em linha única permanente (`white-space: nowrap !important;`), subtítulos recuados e contenção total dentro do card flutuante.
- **Motor Industrial de Mapa de Separação & Romaneio em PDF (`gerarMapaSeparacaoPDF.js`)**:
  - **Dois Modos de Exportação**: Emissão em Paisagem A4 agrupada **por Peça** (com caixas de conferência `[ ]`) ou **por Pedido** (romaneio completo de carga com cliente, horários de entrega e devolução).
  - **QR Code Dinâmico do Pedido**: Cada pedido do Romaneio possui QR Code gerado em tempo real para bipagem com leitor de código de barras ou smartphone pelo expedidor/motorista.
  - **Endereçamento Físico no Galpão**: Identificação de `[Local: Galpão | Prateleira | Setor]` junto a cada item.
  - **Protocolo Oficial de Assinaturas**: Rodapé com 3 colunas formais de inspeção e assinatura (`Separado por`, `Conferido por`, `Retirado por`).
  - **Compatibilidade 100% jsPDF**: Eliminação de caracteres corrompidos (`'þ`, `'`) através de codificação pura WinAnsi/Latin-1.
- **Matriz de Disponibilidade Modal & Timeline Gantt (`ModalCalendarioDisponibilidade.jsx`)**:
  - **Visão Quinzena no Mobile**: Divisão do mês em 1ª Quinzena (1-15) e 2ª Quinzena (16-fim), dobrando a largura útil de toque no celular.
  - **Seletor Compacto de Reservas (`📌 RESERVAS (X)`)**: Dropdown que agrupa clientes e pedidos do mês sob o card da peça sem poluir a tela.
  - **Navegação Direta 1-Click**: Botão `🔗 Abrir Pedido ➔` para saltar direto para a edição da locação.
  - **Filtro de Reforma & Substitutos**: Atalho `🛠️ Filtrar Peças em Reforma` e sugestão de substitutos da mesma categoria no dia do conflito.
- **Alertas Operacionais & Checklist de Galpão (`ModalRomaneioSeparacao.jsx` & `CheckoutPage.jsx`)**:
  - Alerta vermelho de emergência (`🚨 REPARO PENDENTE!`) na tabela de locações.
  - Impressão de Romaneio de Separação em formato A4/Térmico e checklist interativo com conferência por fotos.
  - **Ressarcimento Automático no Checkout**: Lançamento automático de avarias/faltas no módulo financeiro.

---

### 📝 6.6. Contratos e Assinatura Digital (`/src/pages/Contratos/`)
- **Modelos Customizáveis (`ModelosContrato.jsx`)**: Criação de cláusulas padronizadas e termos de responsabilidade.
- **Geração e Assinatura (`NovoContrato.jsx`, `AssinaturaContrato.jsx`)**: Vinculação automática dos dados da locação e coleta de assinatura digital na tela com armazenamento no sistema e emissão em PDF.

---

### 💵 6.7. Gestão Financeira, Comprovantes & Contas Fixas (`/src/pages/Financeiro/`)
- **Arquitetura Unificada de 3 Abas (`Financeiro.jsx`, `Financeiro.css`)**:
  - **Aba 1: 📊 Fluxo de Caixa**: 4 Cards KPI protegidos, barrinha de resumo por forma de pagamento (`⚡ Pix`, `💳 Cartão`, `💵 Dinheiro`, `📄 Boleto`), gráfico Donut de categorias e exportador CSV.
  - **Aba 2: 📎 Comprovantes Recebidos**: Central de auditoria para upload, ampliação em HD e download de comprovantes Pix anexados às locações.
  - **Aba 3: 🏢 Contas Fixas & Despesas Recorrentes**: Controle de salários e despesas de infraestrutura. Inclui **Modal Celebre VIP** renderizado no `document.body` via React Portal com `backdrop-filter: blur(14px)` e botão `⚡ Lançar no Caixa`.

---

### 🛒 6.8. Compras, Aquisições & Nova Compra Redesign (`/src/pages/Compras/`, `/Fornecedores/`)
- **Módulo Nova Compra (`NovaCompra.jsx`)**:
  - Dark Hero Header com gradiente dourado (`#0f172a` a `#1e293b`).
  - Stepper Workflow em 3 passos: `🎯 Para quem é esta compra?` (Reposição vs Evento Específico), `📦 O que será comprado?` e `🚚 Onde e como comprar?`.
  - Modal de fornecedores com atalhos rápidos para marketplaces (*Mercado Livre*, *Shopee*).
- **Gestão de Ordens de Compra (`Compras.jsx`)**:
  - **Ordenação Inteligente**: Mova automaticamente os itens concluídos (`No Acervo`) para o **rodapé da tabela** com opacidade reduzida (`opacity: 0.45`), texto riscado e fundo discreto.
  - Cards KPI e Abas estilizados com gradientes pastéis e sombras 3D elevadas.

---


### 🚚 6.9. Logística, Roteiro de Galpão & Vistoria de Campo (`/src/pages/Logistica/`, `/Agenda/`)
- **Agenda Operacional Integrada & Sincronização Inteligente (`Agenda.jsx`, `Agenda.css`, `calendarSyncUtils.js`)**:
  - **Calendário Multi-Visão & Painel do Dia**: Visualizações por Mês e por Lista com contadores reativos, gaveta de filtros mobile inline e chips de categoria desktop (Entregas 🚚, Devoluções 📦, Reuniões 🤝, Visitas Técnicas 📍, Cobranças 💰, Tarefas 📌 e Bloqueios 🚫).
  - **Sincronização 1-Clique com o Google Agenda**: Alternador inteligente *"Abrir no Google Agenda automaticamente ao salvar"* persistido em `localStorage`, gerando links diretos pré-preenchidos em UTC sem burocracia de OAuth.
  - **Exportação Universal `.ics` (RFC 5545)**: Motor de geração e download de arquivos de calendário universais para importação em lote no iPhone/Mac (Apple Agenda), Android e Outlook.
  - **Confirmação Instantânea via WhatsApp**: Disparo direto nos modais, nos cards de evento da grade mensal e no painel lateral diário, gerando mensagem com data, hora, local, responsável e assinatura da empresa.
  - **Atribuição de Responsável da Equipe**: Seleção dinâmica integrada aos colaboradores do Firestore (`equipe`), ao usuário autenticado e a nomes avulsos, com exibição de badges na grade e na listagem.
  - **Ergonomia e Simetria de Formulários**: Seletor de clientes em largura total com alternador segmentado `[ 👤 Cadastrado | ✨ Lead / Avulso ]` e linha simétrica em 2 colunas para Responsável e Local (`📍 Maps`).
  - **Controle de Visualização KPI**: Alternador de expansão/recolhimento dos cards de indicadores com persistência local, estritamente blindados em 1 linha horizontal no Desktop e 2 colunas no Mobile (Regras 1 e 2 do AGENTS.md).
- **Esteira Operacional de Galpão em 4 Etapas (`Logistica.jsx`, `Logistica.css`)**:
  - `1. A Separar`: Pedidos confirmados e aprovados aguardando início da conferência de saída.
  - `2. Em Separação`: Separação ativa no acervo com checklist de conferência e bipagem de código de barras.
  - `3. Na Rua / Evento`: Pedidos em trânsito, montagem ou durante o evento do cliente.
  - `4. Devolvidos`: Retorno ao galpão para vistoria de devolução, baixa definitiva no estoque e lançamento de avarias.
- **Sistema de Vistoria de Devolução & Saída (`ModalCheckinLocacao.jsx`, `ModalCheckinLocacao.css`)**:
  - Layout flutuante luxury com suporte a 2 colunas no Desktop (980px) e card responsivo no celular (`border-radius: 16px`).
  - Steppers de conferência fracionada `[-] 0 [+] [Max]` para cada peça e botões de status (`🟢 OK`, `🛠️ Avaria`, `❌ Falta`).
  - Câmera ao vivo para leitura instantânea de QR Code e Código de Barras dos caixotes/peças.
  - Máscara monetária BRL automática em tempo real para registro de custos de reparo/avaria.
  - Integração financeira automática com lançamento de cobrança de avarias no Caixa do Financeiro.
  - Anexo de fotos de vistoria e Canvas de Assinatura Digital Touch (`touch-action: none`) sem rolagem acidental.
- **Gestão de Transporte, Motorista & Embalagens Retornáveis (`ModalDesignarMotorista.jsx`)**:
  - Atribuição rápida de motorista/equipe e veículo designado.
  - Controle e contagem de embalagens retornáveis de galpão (Caixas Plásticas, Sacolas e Capas de Painel).
  - Campo de instruções de rota para motorista com impressão direta na Folha de Campo.
- **Ecossistema de Documentos & Relatórios em PDF da Logística**:
  - `gerarRomaneioPDF.js`: Romaneio de Carga & Rota do Motorista com resumo de entregas, coletas e saldo a receber.
  - `gerarFolhaSeparacaoGalpaoPDF.js`: Mapa Geral de Separação de Peças consolidado por período.
  - `gerarComprovanteCheckinPDF.js`: Comprovante oficial de vistoria e conferência de devolução/saída com dados do responsável e assinatura.
  - `gerarEtiquetasCaixotePDF.js`: Etiquetas de expedição para colar nos caixotes antes da saída do galpão.
- **Ações Inteligentes e Contextuais por Etapa**:
  - `Na Rua`: Exibe atalhos de `📍 Rota GPS` e `✍️ Assinar Entrega`.
  - `Expedição / Saída`: Exibe `🏷️ Etiqueta PDF` e `🚚 Transporte & Carga`.
  - `Devolvidos`: Exibe `📄 Vistoria PDF` e remove atalhos de GPS/etiquetas desnecessários.
- **Destravamento e Regularização em Lote de Pedidos Atrasados**:
  - Botão `⚡ Destravar Atrasados` para mover em 1-clique pedidos retroativos para a etapa de Devolvidos.

---

### 🎨 6.10. Celebre Studio Pro & Moodboard Digital 2D/3D (`/src/pages/Moodboard/`)
- **Estúdio de Cenografia 3D e Montagem de Projetos (`Moodboard.jsx`, `Moodboard.css`)**:
  - **Prancheta de Alta Performance a 120 FPS**: Motor de arraste e movimentação ultrarrápido com coordenadas absolutas e sincronização nativa via `requestAnimationFrame` (RAF), eliminando qualquer latência ou delay.
  - **Motor de Batching RAF para Cores e Sliders**: Agrupamento assíncrono de eventos de alta frequência gerados pelo seletor de cores nativo (`<input type="color">`), sincronizando atualizações no React com a taxa VSync da tela (60-120 FPS). Substituição da clonagem síncrona profunda por `agendarSaveSnapshot` (debounce de 300ms) nas trocas de cor de fundo, parede e piso.
  - **Memoização Integral dos Elementos Vetoriais (React.memo)**: Encapsulamento de mais de 26 componentes de cenografia 3D (Arco Romano, Painéis Wavy, Mesas Nuvem, Cilindros, Carruagens, Estantes), permitindo movimentação e zoom fluidos sem recalcular a árvore DOM dos demais elementos.
  - **Guirlandas de Balões Inteligentes (H e V)**: Guirlanda horizontal com curvatura dinâmica (`〰️`) e ondulação (`🌊`) operando em tempo real a 60 FPS com manípulos posicionados diretamente na espinha dorsal SVG e arraste sem atrito.
  - **Ajustes Consolidados no Painel Direito (Estilo Photoshop / Figma)**:
    - **Dimensões & Posição**: Inputs numéricos de precisão para Largura (W), Altura (H), X e Y.
    - **Filtros e Efeitos Visuais**: Sliders de Brilho (0-200%), Contraste (0-200%), Opacidade (0-100%), Sombra 3D (0-50px) e Rotação 360°.
    - **Estruturas & Mesas Cilindro 3D**: Upload de fotos de capa pelo computador, catálogo de tecidos sublimados prontos e seleção de acabamento de tampo (contínuo vs tampo liso colorido).
    - **Botões de Reset / Centralizar Minimalistas (`.btn-link-reset`)**: Ícones `↺` em squircle Celebre (`24x24px`, cantos suaves, brilho dourado e rotação no clique), sem poluição de texto.
    - **Ações Rápidas em Grid**: Centralizar, Alinhar no Chão, Espelhar, Duplicar, Trazer p/ Frente, Enviar p/ Trás, Bloquear e Excluir.
  - **Menu Lateral Esquerdo Clean de Inserção**:
    - 🛋️ **Acervo**: Peças físicas do próprio estoque com busca e contagem.
    - 👑 **Galeria**: Portfólio próprio e arcos de balões oficiais Celebre.
    - 🏛️ **Estruturas**: Painéis romanos, redondos e mesas cilindro 3D.
    - ✍️ **Texto**: Tipografia moderna com efeitos de Neon Glow.
    - 🎨 **Cenário**: Paredes, pisos, iluminação e ciclorama estúdio.
  - **Calculadora de Bexigas & Comercial Integrada**:
    - Pílula flutuante no rodapé com valor total do projeto e identificador de peças a comprar/sublocar.
    - Exportação da lista de compras de pacotes de bexigas formatada diretamente para o WhatsApp.
  - **Responsividade Mobile Completa**:
    - Botão "PAINEL PRO" exclusivo para smartphones (`isMobile`) para abrir a gaveta lateral off-canvas, ocultado no desktop onde o dock já é permanente.
    - Dock de zoom tátil (`[ (-) 37% (+) [ ] ]`) protegido contra fechamento acidental e oscilação de viewport (`z-index: 90`).
    - Gaveta retrátil de efeitos compacta (34px) para economia de espaço vertical.

---

### 🛍️ 6.11. Catálogo Boutique Online & Painel Minha Vitrine (`/src/pages/Catalago/`)

O módulo de Catálogo do Celebre opera em duas frentes complementares: o **Painel Administrativo da Vitrine** (gestão interna pela decoradora) e o **Catálogo Boutique de Luxo** (vitrine pública para os clientes finais).

- **1. Painel de Controle Oficial da Vitrine (`PainelMinhaVitrine.jsx` / `PainelMinhaVitrine.css`)**:
  - **Cards de Indicadores (KPIs) Blindados**: 1 linha no Desktop / 2 colunas no Mobile (`.clientes-stats-grid`):
    - *Status da Vitrine* (Ativa ou Pausada com badge em tempo real);
    - *Saúde da Vitrine (Health Score %)*: Diagnóstico automatizado da prontidão da loja (fotos, preços, contatos);
    - *Peças Publicadas* (total de itens visíveis no catálogo);
    - *Pedidos Recebidos* (volume gerado pela vitrine).
  - **Dock de Publicação & Compartilhamento**: Chave rápida de pausa/manutenção, link canônico oficial gerado com 1-click para cópia e botão para disparo direto de convite no WhatsApp.
  - **Customização de Identidade Visual**:
    - Seletor de **9 Paletas de Cores de Luxo** (*Dourado Real, Rosa Quartz, Pink Vibrante, Lilás Lavanda, Terracota Chic, Verde Botânico, Azul Celeste, Azul Royal e Ônix Minimal*);
    - Upload inteligente e comprimido (< 35KB) de **Logotipo** e **Banner de Capa**;
    - Título, subtítulo institucional e mensagem personalizada de manutenção.
  - **Políticas Comerciais & 6 Regras de Negócio**:
    - **Aviso de Sinal / Caução**: Políticas claras para reserva de data e garantia com atalhos de 1 clique (*50% Sinal*, *Caução Obrigatória*, etc.);
    - **Ocultar Preços (Modo Cotação "Sob Consulta")**: Alterna a vitrine para modelo sob medida sem exibir valores monetários;
    - **Cidades & Regiões Atendidas**: Delimitação clara do raio geográfico de atendimento;
    - **Template Dinâmico de WhatsApp**: Editor de mensagens com tags `{cliente}`, `{itens}`, `{data}`, `{total}`, `{empresa}` e `{condicoes}`;
    - **Destaques da Vitrine**: Criação de coleções especiais estreladas;
    - **Gerenciador de Peças na Vitrine**: Nova aba com busca, filtros por status e botões de 1 clique para ligar/desligar a visibilidade de itens no catálogo (`visivelCatalogo`) e eleger destaques (`destaqueCatalogo`).

- **2. Catálogo Boutique de Luxo Público (`Catalago.jsx` / `Catalago.css`)**:
  - **Menu Lateral Oficial (`.cat-sidebar`)**: Categorias consolidadas, modalidades (*Pegue & Monte*, *Decorações*) e abas de coleções exclusivas.
  - **Modo Cotação Inteligente**: Exibição harmônica de `Sob Consulta` nos cards, modal, carrinho e envio WhatsApp quando ativado.
  - **Badge de Regiões**: Destaque geográfico imediato `🚚 Atendemos: [...]` no topo da vitrine.
  - **Simulador de Cenários / Painel**: Montagem visual de acervo com exportação de imagem em alta resolução e compartilhamento direto.
  - **Carrinho Flutuante & Checkout WhatsApp**: Gaveta com checagem de disponibilidade por data, resumo financeiro, nota de caução e geração instantânea de link WhatsApp.

---

### 📊 6.12. Relatórios & Inteligência de Negócio / DRE (`/src/pages/Relatorios/`)
- **Central de Inteligência**: 4 Abas analíticas avançadas:
  1. `Pedidos`: Taxa de conversão, ticket médio e volume contratado.
  2. `Estoque`: Curva ABC de locações, valoração de acervo físico e peças ociosas.
  3. `Financeiro / DRE`: DRE gerencial, livro caixa auditado e alertas margem (`🟢 SAUDÁVEL`, `🟡 COMPRIMIDA`, `🚨 DÉFICIT`).
  4. `Clientes`: Recompra, LTV e ranking de cidades.

---

### ⚙️ 6.13. Configurações & Personalização Multi-Tenant (`/src/pages/Configuracoes/`)
- **Perfil da Empresa (`AbaEmpresa.jsx`)**: Dados cadastrais, upload de logomarca e assinatura oficial.
- **Gateway & Chave PIX**: Mercado Pago Access Token próprio da empresa e chave PIX oficial.
- **Customização de Tema**: Modo Claro, Escuro (Midnight/Gray), contraste e cor primária (`--dourado`).

---

### 🔔 6.14. Central de Notificações em Tempo Real & Topbar Sininho (`/src/pages/Notificacoes/`, `/src/components/SininhoNotificacoes.jsx`)
- **Topbar Sininho Inteligente (`SininhoNotificacoes.jsx`, `Topbar.jsx`)**:
  - Badge dinâmica reativa com contador numérico de alertas não lidos, alimentada em tempo real pela coleção `notificacoes` do Firestore.
  - Dropdown suspenso luxury com animação de entrada, permitindo ao usuário checar avisos recentes sem sair do módulo atual.
  - Ações rápidas de 1 clique: *"Marcar todas como lidas"* e link para a Central Completa.
- **Central Executiva de Alertas (`Notificacoes.jsx`, `Notificacoes.css`)**:
  - Abas segmentadas por nicho operacional: `Todas`, `Não Lidas`, `🚚 Logística`, `💰 Financeiro`, `👤 Clientes` e `⚙️ Sistema`.
  - Cards de notificação com status visual de severidade (Alta, Média, Baixa) e atalho de ação direta (ex.: abrir devolução atrasada ou parcela pendente).
  - Gestão de lote: marcação coletiva e expurgo de avisos obsoletos com confirmação.

---

### 👥 6.15. Gestão 360º de Clientes, Dossiê & Auto-Cadastro Boutique (`/src/pages/Clientes/`)
- **Fichário Dossiê 360º do Cliente (`Clientes.jsx`, `Clientes.css`)**:
  - Histórico integral de relacionamento comercial: total de locações celebradas, cálculo automático de LTV (Lifetime Value) e ticket médio.
  - **Trava de Inadimplência**: Detecção imediata de pendências financeiras e bloqueio preventivo de novas locações ou integração assistida com soma do débito anterior.
  - Ações rápidas de comunicação: botão de WhatsApp direto com mensagem pré-configurada, chamada telefônica e localização GPS no Google Maps.
  - Exportação gerencial para planilhas CSV e dossiê em PDF.
- **Cadastro Interno Estruturado (`CadastroCliente.jsx`, `CadastroCliente.css`)**:
  - Ergonomia semântica de formulário (Regra 4 do AGENTS.md) com blocos simétricos em 2 colunas no desktop e 1 coluna tátil no mobile.
  - Autopreenchimento de endereço via CEP (ViaCEP) e validação instantânea de CPF/CNPJ.
- **Auto-Cadastro de Clientes Boutique (`AutoCadastro.jsx`, `AutoCadastro.css`)**:
  - Interface pública de auto-atendimento (`/autocadastro`) integrada ao catálogo digital e vitrine virtual.
  - Visual nobre alinhado ao Celebre Luxury Design System, proporcionando experiência premium para o cliente final preencher seus dados sem intervenção da decoradora.

---

### 🏢 6.16. Motor Universal de Consulta de CNPJ & Autopreenchimento (`/src/utils/consultaCnpj.js`)
- **Integração Gratuita com a Receita Federal via BrasilAPI & ReceitaWS**:
  - Consulta automática em 1 clique ao digitar o CNPJ, higienizando caracteres especiais.
  - Preenchimento simultâneo de: Razão Social, Nome Fantasia, CEP, Logradouro, Número, Bairro, Cidade, UF, Telefone e E-mail.
  - Integrado de forma transparente em `NovoFornecedor.jsx`, `AbaEmpresa.jsx` e `CadastroCliente.jsx`.

---

### ⚙️ 6.17. Governança de Perfil, Foto Google & Credenciais (`/src/pages/Configuracoes/`)
- **Aba Meu Perfil (`AbaMeuPerfil.jsx`)**:
  - Gestão de dados cadastrais do operador (Nome, Celular, Cargo).
  - Sincronização e aplicação da foto de perfil da Conta Google autenticada diretamente no perfil local do Firestore e Firebase Auth.
  - Redefinição e alteração segura de senhas de acesso.
- **Aba Empresa (`AbaEmpresa.jsx`)**:
  - Cadastro de sede corporativa para ancoragem do motor de rotas e cálculo de frete por KM (OSRM / OpenStreetMap).
  - Upload de logomarca e chave Pix oficial da empresa para contratos e propostas.

---

### 👥 6.18. Equipe, Controle ASO & Monitoramento (`/src/Usuarios/`)
- **Controle de Usuários (`Usuarios.jsx`)**: Cadastro de colaboradores e atribuição de cargos.
- **Gestão ASO (`GestaoASO.jsx`)**: Controle de Atestados de Saúde Ocupacional da equipe.
- **Monitoramento (`Monitoramento.jsx`)**: Logs de auditoria operacional em tempo real.

---

### 💎 6.19. Planos, Assinaturas SaaS & Painel Admin (`/src/pages/Planos/`, `/Admin/`)
- **Matriz de Planos (`Planos.jsx`, `PaginaUpgrade.jsx`)**: Apresentação de planos (Teste, Starter, Pro, Enterprise) e upgrade.
- **Painel Admin Master (`ControleGeral.jsx`, `AdminPlanos.jsx`)**: Controle global de empresas, pagamentos e liberação de acessos.

---

### 🎨 6.20. Moodboard & Estúdio 3D de Cenografia Visual (`/src/pages/Moodboard/`)
- **Estúdio de Criação Visual Interativo**: Ferramenta completa de design de festas onde decoradores montam o cenário real com painéis, mesas cilindro 3D, arcos de balões orgânicos, acervo fotográfico da loja e iluminação.
- **Letreiros & Tipografia de Alta Performance (60–120 FPS)**:
  - Efeitos realistas de Neon LED, Acrílico Espelhado Dourado/Rose Gold/Prata, MDF 3D Madeirado a Laser e Glitter.
  - Curvatura precisa em arco Bézier (SVG nativo ultra-leve acelerado por GPU).
  - Digitação instantânea com 0ms de latência, atualização síncrona visual no DOM e histórico desacoplado.
  - Memoização estrita (`areTextPropsEqual`) isolando os letreiros contra re-renders desnecessários durante movimentação de outros itens no canvas.
  - Redimensionamento suave nas alças de quina com suporte a `scale()` para SVG e `fontSize` direto no DOM para texto normal.
- **Galeria de Projetos Salvos**:
  - Salva versões de projetos vinculadas a clientes e contratos, com geração automática de miniaturas e orçamento comercial automático em Reais (R$).
  - Layout limpo, minimalista e responsivo no desktop e celular, sem barras de rolagem duplicadas e com tratamento refinado para estado vazio.

---

## 🔒 7. REGRAMENTO E BLINDAGEM DE LAYOUT (COMPLIANCE AGENTS.MD)

O projeto possui regras de layout estritas e ativas para garantir estabilidade visual contínua em todos os dispositivos:

1. **Layout dos Cards KPI no Desktop (1 Única Linha)**:
   - A classe `.clientes-stats-grid` em **TODAS** as páginas (`Locacoes`, `Clientes`, `Estoque`, `Compras`, `Financeiro`) **DEVE PERMANECER OBRIGATORIAMENTE EM 1 SÓ LINHA HORIZONTAL (`flex-wrap: nowrap !important; display: flex !important;`)** no desktop (`> 900px`).
   - **NUNCA** permitir que os cards de KPI dobrem para 2 linhas no desktop. Todos os cards ajustam-se proporcionalmente lado a lado.
2. **Layout dos Cards KPI no Celular (2 Colunas)**:
   - A classe `.clientes-stats-grid` em **TODAS** as páginas **DEVE PERMANECER OBRIGATORIAMENTE EM 2 COLUNAS** no celular (`<= 900px`).
   - **NUNCA** alterar para `grid-template-columns: 1fr` em visualizações mobile. A regra utilizara `repeat(2, 1fr) !important`.
3. **Preservação de CSS e Estilos Visuais**:
   - Arquivos CSS (`Locacoes.css`, `Clientes.css`, `Estoque.css`, `Compras.css`, `ModalCalendarioDisponibilidade.css`) estão **BLINDADOS**.
   - Qualquer modificação de grid deve ser testada globalmente.

---

## 📈 8. DIFERENCIAIS COMPETITIVOS E VALOR AGREGADO

1. **Foco Total no Segmento de Festas**: Solução desenvolvida para resolver as dores reais do modelo *Pegue e Monte* e *Eventos Completos*.
2. **Autonomia Financeira Multi-Tenant**: Recebimento direto na conta bancária do cliente via integração nativa Mercado Pago ou Pix.
3. **Agilidade no Fechamento Comercial**: Catálogo digital, orçamento instantâneo, WhatsApp 1-click e assinatura digital de contratos.
4. **Segurança Operacional**: Prevenção de duplicidade de aluguel no acervo, controle de acesso de funcionários e rastreamento de peças em manutenção.

---

## 📅 9. HISTÓRICO DE SESSÕES DE DESENVOLVIMENTO

### 🗓️ Sessões: 19/12/2026 a 28/12/2026 — Publicação Organizacional Play Store, AssetLinks & Governança
- ✅ **🔗 Validação de Links Diretos Android TWA (`public/.well-known/assetlinks.json`)**:
  - Adicionada a 3ª assinatura `SHA-256` (`DC:E0:C5:D6:...`) para `br.com.celebrefesta.app`, executada nova compilação (`npm run build`) e publicação no Firebase Hosting.
  - Status confirmado em verde no Google Play Console: **`Todos os links estão a funcionar` (`celebrefesta.com.br` — Com link direto)**.
- ✅ **🏢 Conta de Organização Google Play (`CVPD Tecnologia & Sistemas`) & Novo App Sem Trava de Testadores**:
  - Conta oficial de Organização (`cvpdtecnologiaesistemas@gmail.com`) verificada com D-U-N-S **`917758107`**, Website `https://celebrefesta.com.br/` verificado e estatuto de Comerciante ativo.
  - Transferência do app legado concluída em 21/12/2026; criado novo aplicativo nativo dentro da conta de Organização (`Celebre - Gestão de Festas`), eliminando a obrigatoriedade de 12 testadores por 14 dias e desbloqueando a faixa de **Produção**.
  - Configuração inicial no Play Console **12/12 concluída** para **`br.com.celebre.app`** (Política de Privacidade `/privacidade`, Classificação `L`, Público-alvo `18+`, Segurança dos Dados com `/excluir-conta`, credenciais de revisão `Demo Admin Account` em inglês, Definições e Ficha da Loja completa), liberando os cadeados da faixa **Produção**.
  - Gerado novo pacote oficial Android (`.aab` + `signing.keystore`) para **`br.com.celebre.app`** em `playstore-bundle-org/`, versão `1 (1.0.0.0)` (SDK 36, 849 KB, 177 países) carregada na faixa **Produção** e adicionadas as assinaturas `SHA-256` de upload (`45:BC:7B:EF:...`) e **Play App Signing** (clássica `F3:A1:A6:E4:...` + pós-quântica `E1:A8:9D:76:...`) em `public/.well-known/assetlinks.json` com build, deploy e commit.
- ✅ **📚 Atualização da Documentação Executiva (`resumo.md` & `resumo_executivo.md`)**:
  - Consolidação integral das entregas de Novembro e Dezembro/2026, build validado, deploy em produção e sincronização Git.

### 🗓️ Sessão: 16/12/2026 — 10h45 às 12h30 (BRT)
- ✅ **🏢 Atualização Oficial do CNPJ (`29.385.979/0001-45`) & Sede (`Vargem Grande do Sul - SP`)**:
  - Substituição integral do CNPJ fictício antigo (`54.839.293/0001-42`) e de `São Paulo - SP` pelo CNPJ oficial **`29.385.979/0001-45`** e **`Vargem Grande do Sul - SP`** em `LandingPage.jsx`, `TermosDeUso.jsx` (incluindo Foro da Comarca), `PoliticaPrivacidade.jsx` e `functions/index.js`.
- ✅ **🌐 Canonicalização Total para `https://celebrefesta.com.br` (`notificacoesDispatchService.js`)**:
  - Removidas todas as ocorrências de `celebre-9f5c9.web.app` dos links de assinatura de contrato em `notificacoesDispatchService.js`, garantindo exibição exclusiva do domínio oficial `https://celebrefesta.com.br` (em conjunto com o redirecionamento automático de `index.html`).
- ✅ **🚀 Criação da Conta Organizacional no Google Play Console com D-U-N-S `917758107`**:
  - Abertura da conta corporativa limpa em `cvpdtecnologiaesistemas@gmail.com`, vínculo automático do Perfil de Pagamentos via base oficial da Dun & Bradstreet (`917758107` — `CAMILA VICHINHSK PARRA DOMINGOS`).
- ✅ **Build, Deploy & Git**: `npm run build` aprovado com **0 erros**, publicado no Firebase Hosting e commitado em `origin/main` (`63da3c3`).

### 🗓️ Sessões: 02/11/2026 e 05/11/2026 — Padronização Visual Luxury de Bloqueios, Inatividade & Filtro de E-mails
- ✅ **✉️ Roteamento Inteligente de E-mails de Suporte (`+suporte`)**:
  - Atualizados todos os links `mailto:` e `reply_to` do sistema (`LandingPage.jsx`, `TermosDeUso.jsx`, `PoliticaPrivacidade.jsx`, `ExcluirConta.jsx`, serviços de e-mail transacional e `functions/index.js`) para **`celebrefesta25+suporte@gmail.com`**, permitindo filtragem seletiva no Gmail sem respostas automáticas indevidas a Google Play, Stripe ou Mercado Pago.
- ✅ **🎨 Padronização Visual Celebre Luxury das Telas de Status e Bloqueio (`Dashboard.jsx`, `Dashboard.css`, `ContaSuspensa.jsx`, `ContaSuspensa.css`, `Configuracoes.jsx`, `Usuarios.jsx`)**:
  - Unificados os 4 avisos de bloqueio/suspensão (*Período de Teste Expirado*, *Conta Suspensa por Inatividade*, *Acesso da Equipe Suspenso* e `/conta-suspensa`) sob o mesmo card Dark Luxury (`#0f172a`, borda dourada `#c5a059`, cabeçalho com logotipo, badge pílula âmbar, caixa de preservação com escudo dourado e botão principal dourado).
  - Corrigida quebra de linha indevida na tag `<strong>30 dias</strong>` (`display: inline !important`).
- ✅ **🛡️ Prevenção de Falso-Positivo de Inatividade (`Login.jsx`, `App.jsx`, `RotaProtegida.jsx`, `Dashboard.jsx`)**:
  - Implementado registro automático de `ultimoAcesso` no login e leitura de `metadata.lastSignInTime` do Firebase Auth na checagem de 180 dias, impedindo suspensões indevidas em contas ativas.
- ✅ **Build, Deploy & Git**: `npm run build` aprovado com **0 erros**, publicado no Firebase Hosting e sincronizado em `origin/main` (`b9a1c5b`).

### 🗓️ Sessão: 30/09/2026 — 14h00 às 18h30 (BRT)
- ✅ **🔔 Central de Notificações em Tempo Real & Topbar Sininho (`Notificacoes.jsx`, `Notificacoes.css`, `SininhoNotificacoes.jsx`, `SininhoNotificacoes.css`, `Topbar.jsx`)**:
  - **Sininho no Topbar com Badge Reativo**: Ícone de notificação na barra superior com contador pulsante de não lidas e dropdown de acesso rápido.
  - **Central Executiva de Alertas (`/notificacoes`)**: Filtros segmentados por `Todas`, `Não Lidas`, `Logística`, `Financeiro`, `Clientes` e `Sistema`, com marcação em lote, expurgo e redirecionamento direto aos pedidos.
  - **Estilização Blindada**: Padrão luxury com cards responsivos, sem vazamento de CSS e suporte pleno a Dark Mode.
- ✅ **👥 Gestão 360º de Clientes, Fichário Dossiê & Auto-Cadastro Boutique (`Clientes.jsx`, `Clientes.css`, `CadastroCliente.jsx`, `CadastroCliente.css`, `AutoCadastro.jsx`, `AutoCadastro.css`)**:
  - **Fichário 360º & Trava de Inadimplência**: Painel com histórico completo de locações, LTV, ticket médio e detecção automática de débitos pendentes com trava de segurança em novas locações.
  - **Auto-Cadastro Boutique**: Portal público responsivo (`/autocadastro`) integrado ao catálogo digital de luxo, permitindo auto-atendimento limpo com validação de CPF/CNPJ e busca por CEP.
  - **Ergonomia Semântica**: Formulários internos em 2 colunas com campos emparelhados e máscaras automáticas.
- ✅ **🏢 Motor Universal de Consulta de CNPJ Gratuita (`consultaCnpj.js`)**:
  - Integração assíncrona com BrasilAPI e fallback para ReceitaWS.
  - Preenchimento instantâneo em 1 clique de Razão Social, Nome Fantasia, Endereço completo, Telefone e E-mail comercial.
  - Incorporado a Fornecedores (`NovoFornecedor.jsx`), Dados da Empresa (`AbaEmpresa.jsx`) e Clientes PJ (`CadastroCliente.jsx`).
- ✅ **⚙️ Aba Meu Perfil com Foto da Conta Google & Governança (`AbaMeuPerfil.jsx`, `Configuracoes.css`)**:
  - Sincronização direta da foto de perfil da Conta Google autenticada para o Firestore e Firebase Auth.
  - Alteração de senha, controle de permissões e dados cadastrais.
- ✅ **📊 BI Analítico & Dashboard Executivo Refinado (`Dashboard.jsx`, `Dashboard.css`)**:
  - Cards de KPI em 1 linha horizontal no desktop e 2 colunas no celular. Gráficos analíticos de faturamento e locações via Recharts, Termômetro de Meta Financeira e BI por categorias.
- ✅ **Auditoria & Build de Produção Verificado**:
  - `npm run build` aprovado com **0 erros** (`✓ built in 18.18s`).

### 🗓️ Sessão: 28/09/2026 — 14h20 às 15h10 (BRT)
- ✅ **📅 Agenda Operacional — Sincronização Google Agenda, Automação 1-Clique, WhatsApp & Atribuição de Equipe (`Agenda.jsx`, `Agenda.css`, `calendarSyncUtils.js`)**:
  - **Refinamento Visual & Simetria de Formulário**:
    - Grupo `👤 CLIENTE` posicionado em linha de largura total (100%), permitindo que o seletor segmentado `[ 👤 Cadastrado | ✨ Lead / Avulso ]` fique perfeitamente alinhado ao rótulo sem quebrar linha.
    - Campos `👥 RESPONSÁVEL` e `📍 LOCAL / ENDEREÇO` dispostos lado a lado em 2 colunas simétricas (`1fr 1fr`), com mesma altura e adaptação em 1 coluna no mobile (`.form-row-resp-local`).
  - **Automação de 1-Clique no Google Agenda**:
    - Checkbox estilizado com preferência persistida em `localStorage` para abrir a guia oficial do Google Agenda já preenchida no ato de salvar o compromisso.
    - Utilitário universal `calendarSyncUtils.js` com conversão de datas para o padrão UTC `YYYYMMDDTHHmmssZ`.
  - **Exportação Universal de Calendário (`.ics`)**:
    - Geração de arquivos `.ics` no padrão iCalendar RFC 5545 para sincronização em lote com Apple Agenda, Outlook e Google Calendar.
    - Menu dropdown no topo com opções de Relatório PDF, Arquivo `.ics` e acesso direto ao painel web do Google Agenda.
  - **Disparo de Confirmação via WhatsApp**:
    - Botões rápidos de WhatsApp no rodapé do modal, no card de cliente vinculado, nos cards de evento da grade do calendário e no painel lateral de detalhes do dia.
    - Gerador de mensagem profissional com formatação automática de data, horário, local, responsável e nome da empresa.
  - **Campo "Responsável / Atribuído a"**:
    - Integração de `datalist` carregando membros da coleção `equipe` do Firestore do tenant, o usuário logado atualmente e suporte a digitação livre.
    - Exibição de badge com o nome do responsável nos cards da grade e no painel lateral.
  - **Controle Dinâmico de Cards KPI**:
    - Botão de expansão/recolhimento dos cards de indicadores com persistência em `localStorage: celebre_agenda_kpi_visible`.
    - Blindagem em 1 linha horizontal no Desktop e 2 colunas no Mobile (Regras 1 e 2 do AGENTS.md).
- ✅ **🔒 Blindagem e Isolamento CSS**:
  - Estilos rigorosamente escopados sob `.agenda-container` e `.agenda-modal-overlay` em `Agenda.css`, com suporte nativo a Dark Mode (`[data-theme^='dark']`).
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`✓ built in 13.50s`).

### 🗓️ Sessão: 25/09/2026 — 15h15 às 16h55 (BRT)
- ✅ **📱 Google Play Store — Estratégia de Migração para Conta Organizacional (CNPJ) & D-U-N-S**:
  - **Diagnóstico da Política de Testes**: Identificada a retenção do Google Play Console solicitando mais 14 dias com 12 testadores ativos para contas de Pessoa Física (CPF).
  - **Transição para Conta Organizacional (CNPJ)**: Decisão estratégica de converter a conta para Pessoa Jurídica, modalidade que **elimina em definitivo** a exigência de 14 dias de teste fechado, permitindo publicação direta no canal de Produção.
  - **Verificação Oficial do Domínio no Google Search Console**:
    - Geração e publicação do arquivo HTML de verificação: `public/google0cd890e1480ced68.html` com o token oficial.
    - Inclusão da metatag de verificação de propriedade no cabeçalho `<head>` de `index.html`: `<meta name="google-site-verification" content="GeZsEtfFNMxr-RFSsVMq3bcXstIS4lO5UnbJDrtSKA8" />`.
    - Execução de build e deploy no Firebase Hosting (`npx firebase deploy --only hosting`).
    - Propriedade do domínio `https://celebrefesta.com.br` **verificada com sucesso (status verde)** no Google Search Console.
    - Desbloqueio imediato da tela oficial de transição de tipo de conta no Google Play Console.
  - **Solicitação do Número D-U-N-S (9 dígitos)**:
    - Encaminhada solicitação formal no portal da CIAL Dun & Bradstreet América Latina / Brasil, direcionada para a categoria oficial de desenvolvedores do Google Play. Aguardando retorno da emissão para inclusão no console.
- ✅ **🎨 Estúdio Moodboard — Correção Crítica de Runtime no Letreiro (`Moodboard.jsx`)**:
  - **Diagnóstico**: Erro `Uncaught ReferenceError: itensDomRef is not defined at onChange (Moodboard.jsx:7699:43)` disparado durante a digitação de novos textos ou frases no campo de letreiro.
  - **Declaração e Inicialização da Ref**: Adicionada a declaração `const itensDomRef = useRef(new Map())` no topo do componente.
  - **Mapeamento Direto no Canvas**: Vinculado o callback `ref` na renderização das peças na prancheta para manter o mapa atualizado em tempo real com complexidade $O(1)$.
  - **Fallbacks Defensivos**: Implementada proteção resiliente com busca condicional via `boardRef.current?.querySelector?.(...)` nos 3 pontos de manipulação de texto (digitação `onChange`, atalho `📋 Colar` e limpeza `✕ Limpar`), prevenindo qualquer travamento de tela.
- ✅ **🛠️ Auditoria de Build e Deploy**:
  - `npm run build` aprovado com **0 erros** (`✓ built in 18.09s`).
  - Deploy no Firebase Hosting concluído com sucesso.

### 🗓️ Sessão: 24/09/2026 — 15h30 às 16h35 (BRT)
- ✅ **🎨 Estúdio Moodboard — Eliminação Total de Travamentos em Letreiros, Texto Curvo SVG & Otimização da Galeria de Projetos (`Moodboard.jsx`, `Moodboard.css`)**:
  - **Zero Input Lag na Digitação de Letreiros**:
    - Desacoplamento da gravação contínua no histórico (`agendarSaveSnapshotTexto`) via debounce de 450ms e persistência no `onBlur`, impedindo a clonagem profunda do array de objetos a cada caractere digitado.
    - Atualização síncrona visual imediata no DOM do elemento na prancheta, garantindo resposta visual em 0ms.
  - **Editor Inline Direto no Canvas (`InlineTextareaEditor`)**:
    - Subcomponente isolado com estado local reativo para duplo clique no cenário, eliminando layout thrashing (`scrollWidth`/`scrollHeight` em cascata) e travamento de cursor.
  - **Memoização Estrita com `areTextPropsEqual`**:
    - Comparador dedicado para `React.memo` que bloqueia re-renders dos letreiros quando outros elementos (balões, mesas, painéis) são movidos ou manipulados no canvas.
    - Vinculação de callbacks estáveis via `useCallback` (`handleTextDoubleClick`, `handleTextChange`, `handleTextBlur`).
  - **Aceleração por Hardware de GPU no CSS**:
    - Adição de `contain: layout style`, `will-change: transform`, `transform: translateZ(0)` e `-webkit-backface-visibility: hidden` em `Moodboard.css` para a classe `.text-render-element`.
    - Eliminação do empilhamento redundante de multi-camadas de `text-shadow` pesadas combinadas com `filter: drop-shadow` sobre o SVG (`<textPath>`), transferindo a carga inteiramente para a GPU nativa.
  - **Redimensionamento Fluido a 60–120 FPS**:
    - Suporte a escalonamento por `scale()` para SVG curvo e `fontSize` direto no DOM para texto normal durante o arraste das alças de canto.
    - Otimização de sliders (Escala, Curvatura, Contorno e Espaçamento) com `deveSalvarHistorico = false` durante o arraste e gravação no `onPointerUp`.
  - **Refinamento da Galeria de Projetos Salvos**:
    - Remoção de barras de rolagem duplicadas que poluíam a visualização.
    - Eliminação do botão redundante de criação no topo quando já existia na base.
    - Tratamento amigável e limpo para estado vazio quando não há projetos salvos.
- ✅ **🛡️ Auditoria Anti-Churn & Faturamento Master (`AbaAuditoriaAntiChurn.jsx`, `AbaFaturamentoAdmin.jsx`)**:
  - Central de auditoria e saúde de assinaturas, monitoramento de clientes inativos, mudanças de plano e faturas em risco.
  - Trancamento e blindagem de regras em `design-lock.css`.
- ✅ **Build de Produção Verificado**: `npx vite build` aprovado com **0 erros** (`built in 14.35s`).

### 🗓️ Sessão: 23/09/2026 — 16h00 às 18h30 (BRT)
- ✅ **👑 Painel Minha Vitrine & 6 Novas Regras Comerciais do Catálogo Boutique (`PainelMinhaVitrine.jsx`, `PainelMinhaVitrine.css`, `Catalago.jsx`, `Catalago.css`)**:
  - **Novo Painel de Controle Oficial da Vitrine (`/minha-vitrine`)**:
    - Acessível diretamente pelo item "Catálogo" do menu lateral, com proteção de permissão por `TravaSeguranca`.
    - **Cards KPI Blindados**: *Status da Vitrine*, *Saúde da Vitrine (Health Score)*, *Peças Publicadas* e *Pedidos Recebidos* (1 linha no Desktop / 2 colunas no Mobile).
    - **Dock de Compartilhamento Canônico**: Link oficial gerado dinamicamente para o domínio oficial `celebrefesta.com.br`, botão de cópia de 1 clique e botão de disparo de convite direto no WhatsApp.
    - **Identidade da Marca**: 9 paletas exclusivas de cores de luxo, upload inteligente de logotipo e banner, títulos, descrições e mensagem personalizada de manutenção.
  - **6 Novas Regras Comerciais & Funcionalidades da Vitrine**:
    1. **🛡️ Aviso de Sinal / Caução**: Campo com atalhos de 1 clique (`50% Sinal`, `Caução Obrigatória`, etc.) que renderiza um card estilizado com ícone de escudo no carrinho do catálogo.
    2. **🏷️ Ocultar Preços / Modo Cotação "Sob Consulta"**: Chave para vitrines sob medida, substituindo valores monetários pelo selo sofisticado `Sob Consulta` nos cards, modal, carrinho e resumo do WhatsApp.
    3. **🚚 Cidades & Regiões Atendidas**: Delimitação de atendimento com exibição de badge `🚚 Atendemos: [...]` no topo do catálogo e no carrinho.
    4. **📲 Personalização da Mensagem do WhatsApp com Tags Dinâmicas**: Editor visual de templates com tags `{cliente}`, `{itens}`, `{data}`, `{total}`, `{empresa}` e `{condicoes}`, além de botão de restauração do modelo padrão.
    5. **⭐ Destaques da Vitrine (Coleções Especiais)**: Criação de abas exclusivas no menu lateral do catálogo, badge dourado na foto do item e ordenação prioritária na vitrine.
    6. **📦 Gerenciador de Visibilidade do Acervo na Vitrine**: Nova aba com busca, filtros por status e botões de alternância instantânea de visibilidade (`[ 👁️ Visível / 🚫 Oculta ]`) e destaque (`[ ⭐ Destaque / ☆ Normal ]`) com atualização no Firestore.
  - **Blindagem e Escopo Total de CSS**: Estilos 100% isolados sob `.minha-vitrine-container` e `.catalogo-luxury-page` sem afetar nenhuma outra tela.
  - **Deploy & Homologação de Produção**: `npm run build` aprovado com 0 erros (15.20s), sincronizado no GitHub e publicado no Firebase Hosting com suporte ao domínio oficial `celebrefesta.com.br`.

---

# 🚨 ATENÇÃO: ROTEIRO PRÁTICO DE HOMOLOGAÇÃO E TESTES DA ÚLTIMA ATUALIZAÇÃO DO CATÁLOGO

Para testar e homologar a última versão do Catálogo e do Painel Minha Vitrine, siga o roteiro passo a passo:

1. **Acesso ao Painel**: No menu lateral esquerdo, clique em **Catálogo** (redireciona para `/minha-vitrine`). Confira os 4 KPIs no topo e as 2 abas centrais.
2. **Aviso de Sinal / Caução**: Na aba *Identidade, Regras & Comunicação*, role até *Políticas Comerciais*, clique no atalho `50% de Sinal`, salve e abra o catálogo. Adicione uma peça e confira o card `🛡️ Condição de Reserva` no carrinho.
3. **Modo Ocultar Preços**: Ative o botão *Ocultar Preços das Peças*, salve e recarregue o catálogo. Verifique se o texto `Sob Consulta` substituiu os preços nos cards, no modal da peça, no carrinho e no total.
4. **Cidades Atendidas**: Preencha o campo *Cidades e Regiões Atendidas*, salve e confira o badge `🚚 Atendemos: [...]` no cabeçalho do catálogo.
5. **Mensagem do WhatsApp**: Edite o texto usando as tags dinâmicas (`{cliente}`, `{itens}`, `{total}`), salve e faça uma simulação de envio de pedido pelo carrinho.
6. **Destaques da Vitrine**: Na aba *[ 📦 Gerenciar Peças na Vitrine ]*, marque 2 peças com o botão `[ ⭐ Destaque ]`. Abra o catálogo e veja o filtro `⭐ Destaques` no menu lateral e os selos dourados nas fotos.
7. **Visibilidade do Acervo**: Desative uma peça clicando em `[ 🚫 Oculta ]`. Abra a vitrine e confirme que a peça não aparece na listagem dos clientes.
8. **Validação de Domínio**: Confirme que tudo está rodando sob `https://celebrefesta.com.br` com links canônicos perfeitos.

---

### 🗓️ Sessão: 22/09/2026 — 08h30 às 10h15 (BRT)
- ✅ **🖼️ Compactação dos Cards de Acervo do Moodboard no Controle Geral (`ControleGeral.jsx`, `ControleGeral.css`)**:
  - **Mobile em 2 Colunas Simétricas (`repeat(2, 1fr)`)**: Substituído o layout vertical de 1 card por linha que consumia 100% da tela por uma grade equilibrada de 2 colunas com `gap: 8px`.
  - **Redução Proporcional da Miniatura**: Altura reduzida de 180px para **110px** no mobile e **140px** no desktop (`minmax(190px, 1fr)`).
  - **Suavização Tipográfica**: Redução de peso excessivo (`font-weight: 800` para `550`) e calibragem de tamanho do título para `10.5px` no mobile.
  - **Micro-Badges e Botões Slim (27px)**: Badges de status e categoria reduzidos para formato micro (`7.5px - 8px`) e botões de ação compactos com texto responsivo (*"Oficializar"* no mobile e *"Tornar Oficial"* no desktop).
- ✅ **🚫 Eliminação de "Bordas Pretas Grossas" nos Cenários (`ControleGeral.jsx`, `ControleGeral.css`)**:
  - **Identificação da Causa Raiz**: Remoção da classe `.is-photo-mode` que injetava `background-color: #0f172a` escuro por trás de fotos de Parede, Piso e Ambiente.
  - **Padronização Visual Completa**: Todos os elementos agora compartilham o mesmo fundo quadriculado translúcido claro de luxo (`#f8fafc` / `#f1f5f9`), sem faixas escuras.
  - **Botão Oficial Refinado**: Substituído o fundo preto sólido (`#0f172a`) do botão de itens oficiais por um acabamento ouro nobre translúcido (`#fbf8f1` com borda dourada `#e6d3a7` e texto `#9a7328`).
- ✅ **📐 Correção de Ordem do Botão "Limpar Filtros" no Mobile (`ControleGeral.jsx`, `ControleGeral.css`)**:
  - **Correção de Flex Order**: O botão de limpeza não possuía `order` no media query mobile e subia para `order: 0` acima das pílulas de status.
  - **Alinhamento na Linha 4 (`order: 6`)**: Botão acoplado ao lado do seletor de ordenação em proporção simétrica 50%/50%, com altura padronizada de 36px, cantos de 8px e tom suave `#fef2f2`.
- ✅ **🧠 Seleção Inteligente de Status & Clareza de Acervo Vazio (`ControleGeral.jsx`)**:
  - **Resolução de Conflito de Filtros**: Ao tocar em `[ 👑 Oficiais ]` ou no card de KPI, o sistema detecta se a categoria ativa possui itens oficiais; se não possuir, redefine automaticamente a categoria para *"Todas as Categorias"*, garantindo que os 7 itens oficiais apareçam instantaneamente.
  - **Mensagem Explicativa de Estado Vazio**: Substituição da mensagem confusa por um diagnóstico exato: *"Existem X itens oficiais cadastrados no acervo, mas nenhum corresponde aos filtros atuais."*, acompanhado do botão direto `[ ⟲ Limpar Filtros e Ver Todos ]`.
- ✅ **📊 Otimização Visual da Aba Faturamento & KPI Cards (`AbaFaturamentoAdmin.jsx`, `AbaFaturamentoAdmin.css`)**:
  - Layout dos cards KPI reorganizados em grade compacta de 3 colunas e 2 linhas.
  - Eliminação de barras de rolagem excessivas e refinamento do drawer de filtros.
  - Suavização de tipografia em negrito para acabamento executivo suave.
- ✅ **🛠️ Auditoria de Build de Produção**:
  - `npm run build` executado com sucesso e **zero erros** (`built in 14.05s - 14.48s`).

### 🗓️ Sessão: 21/09/2026 — 09h00 às 18h30 (BRT)
- ✅ **📄 Relatório Mensal Financeiro em PDF Completo (`ModalRelatorioMensalAdmin.jsx`, `gerarRelatorioFaturamentoAdminPDF.js`)**:
  - Exportação executiva com métricas de Faturamento Quitado, MRR, Ticket Médio, Taxa de Aprovação e Tabela Analítica de Transações.
- ✅ **⏱️ Expiração no Horário Exato de Cortesias e Períodos de Teste (`periodoTesteUtils.js`)**:
  - Validação milissegundo a milissegundo (`Date.now() >= dataVencimento.getTime()`), eliminando o atraso por truncamento de horário (`zerarHorario`).
- ✅ **🩹 Correção da Linha Divisória da Tabela de Clientes (`ControleGeral.jsx`, `ControleGeral.css`)**:
  - Desvinculação de `display: flex` da tag `<td>` para `.cg-cell-name-inner`, restaurando a borda contínua de ponta a ponta.
- ✅ **🛡️ Correção do Critério de Inatividade & Mecanismo de Auto-Cura de Suspensão (`Dashboard.jsx`, `ContaSuspensa.jsx`, `App.jsx`)**:
  - Cálculo de inatividade baseado na data mais recente entre pagamentos, cortesias, acessos e cadastro (limite real de 180 dias).
  - Auto-recuperação de contas bloqueadas indevidamente como suspensas.
- ✅ **🛠️ Auditoria de Build de Produção**:
  - `npm run build` executado com sucesso e **zero erros** (`built in 14.83s`).

### 🗓️ Sessão: 11/09/2026 — 16h30 às 18h00 (BRT)
- ✅ **📐 Repaginação da Matriz de Disponibilidade & Sincronia de Altura com Locações (`Disponibilidade.jsx`, `Disponibilidade.css`)**:
  - **Transição de Telas Sem Saltos Visuais**: Equalização milimétrica de paddings com `Locacoes.css` (`12px 10px 80px 10px` mobile e `28px 36px` desktop) e botões superiores com `height: 42px !important;` e `font-size: 0.80rem !important;`.
  - **Subtítulo Canônico em 1 Linha**: Ajustado para `"Consulte o estoque disponível e reservas."` (41 caracteres, sem quebras no mobile).
  - **Navegador Mensal Estável**: Remoção do botão `[ Hoje ]` do centro, utilizando exclusivamente setas `<` e `>` para navegação, mantendo o título do mês permanentemente centralizado.
- ✅ **🚀 Upgrade Industrial do Mapa de Separação em PDF (`gerarMapaSeparacaoPDF.js`)**:
  - Implementação dos **6 pilares de logística industrial e galpão de eventos**:
    1. **Tratamento Profissional de Estado Vazio**: Mensagem executiva sem reservas no período sem quebrar tabelas.
    2. **Endereçamento Físico no Galpão**: Identificação de `[Local: Galpão | Prateleira | Setor]` em cada item.
    3. **Protocolo Oficial de Assinaturas e Conferência**: Rodapé nobre com 3 colunas pontilhadas formais com data e hora (`Separado por`, `Conferido por`, `Retirado por`).
    4. **Identificação da Modalidade de Saída**: Badges visuais indicando `[BALCÃO: PEGUE & MONTE]` e `[CARREGAMENTO: DECORAÇÃO COMPLETA]`.
    5. **Dois Modos de Exportação Segmentados**: **1. Mapa do Acervo (por Peça)** e **2. Romaneio de Carga (por Pedido / Festa)**.
    6. **QR Code Dinâmico do Pedido**: Cada pedido do Romaneio recebe QR Code gerado em tempo real (`qrcode`) para bipagem e abertura rápida no smartphone pelo motorista/separador.
- ✅ **🎨 Otimização Tipográfica e Quebra de Escrita no Menu Suspenso de Exportação (`Disponibilidade.jsx`, `Disponibilidade.css`)**:
  - Reestruturação em dois blocos organizados (`1. MAPA DO ACERVO` e `2. ROMANEIO POR PEDIDO`).
  - Títulos em linha única permanente (`white-space: nowrap !important;`), eliminando quebras feias de parênteses como `(com` e `(Imediato)`.
  - Subtítulo descritivo fluido posicionado na 2ª linha com recuo harmônico de `22px`.
  - Isolamento estrito de seletores (`.header-actions > button` em `Disponibilidade.css` e `Locacoes.css`) para impedir contaminação de estilos.
- ✅ **🔤 Correção de Codificação no jsPDF (Eliminação de Emojis Corrompidos)**:
  - Substituição de emojis Unicode 4-byte (`✍️`, `✓`, `📍`, `📦`, `✨`, `🚚`, `📅`, `↩`, `➔`) por marcações executivas limpas (`[ OK ]`, `Local:`, `->`, `SAÍDA:`, `DEVOLUÇÃO:`), eliminando caracteres estranhos (`'þ`, `'`) na impressão.
- ✅ **🛠️ Auditoria de Build de Produção**:
  - `npm run build` executado com sucesso e **zero erros** (`built in 16.11s - 17.43s`).

### 🗓️ Sessão: 09/09/2026 — 10h15 às 14h35 (BRT)
- ✅ **💎 Centralização & Redesign Luxury dos Estados Vazios (Empty States) em Clientes (`Clientes.jsx`, `Clientes.css`, `design-lock.css`)**:
  - **Diagnóstico do Desalinhamento**: O elemento de estado vazio mobile (`.empty-state-mobile`) não possuía estilização CSS própria, herdando o comportamento de bloco com alinhamento à esquerda padrão dos navegadores e sem margens ou enquadramento.
  - **Centralização Geométrica Total**: Aplicado `display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;` com card em borda tracejada, padding respirável de `44px 20px` e cantos arredondados de `18px`.
  - **Medalhão Circular Ouro Celebre**: Inclusão de container circular (`.clientes-empty-icon-circle`) com tom dourado translúcido e borda sutil (`rgba(197, 160, 89, 0.12)`).
  - **Tipografia Refinada & Ações Contextuais**: Título com peso equilibrado (`font-weight: 650`) e descrição explicativa contextual (`clientes-empty-desc`). Inclusão do botão de ação inteligente **`🧹 Limpar Filtros`** (quando houver busca ativa) ou **`+ Novo Cliente`** (quando a base estiver vazia).
  - **Unificação para Desktop & Histórico do Fichário**: O mesmo padrão foi aplicado à célula vazia da tabela tradicional (`.empty-table-cell`) e ao histórico vazio do fichário (`.empty-history`).
- ✅ **📱 Otimização Responsiva & Despoluição de Filtros em Clientes (`Clientes.jsx`, `Clientes.css`)**:
  - **Eliminação de Truncamento com Reticências**: Encurtamento de labels dos seletores mobile (ex.: `👥 Todos (0)`, `⏳ Pendentes (0)`), impedindo quebras indevidas de layout no smartphone.
  - **Alívio Tipográfico Geral**: Substituição de fontes pesadas e agressivas (`font-weight: 850 / 800`) por pesos modernos e suaves (`600`, `650`, `700`).
  - **Barra Retrátil Opcional de Indicadores (KPIs Mobile)**: Implementado alternador expansível/recolhível para os cards de estatísticas (`Resumo de Indicadores [ ▼ Recolher / ▲ Expandir ]`) com persistência em `localStorage`, iniciando recolhido por padrão no celular para navegação leve e fluida.
  - **Repaginação de Botões de Ação**: Botões `Link Auto-Cadastro` e `Exportar` reprojetados com bordas arredondadas de `12px`, ícones realçados e micro-sombras.
- ✅ **👤 Redesign Moderno da Tela Novo Cliente (`CadastroCliente.jsx`, `CadastroCliente.css`, `design-lock.css`)**:
  - **Segmented Control iOS/Luxury para Tipo de Pessoa**: O antigo alternador de abas retangulares foi transformado em um autêntico controle segmentado moderno (`.tabs-container` e `.tab-btn`) com cantos arredondados, fundo cinza acetinado e pílula de seleção ativa flutuante.
  - **Harmonização de Rótulos & Campos**: Suavização de títulos de seção, espaçamentos simétricos, redução do peso de labels para `font-weight: 600` e badges de tags refinados.
  - **Blindagem de Escopo Total**: Inclusão da classe raiz `.cadastro-cliente-container` garantindo 100% de isolamento CSS sem vazamentos para outras páginas.
- ✅ **📆 Aprimoramento Tipográfico & Visual da Agenda de Eventos (`Agenda.jsx`, `Agenda.css`, `design-lock.css`)**:
  - **Correção da Visualização Desktop**: Eliminação de quebra irregular de colunas e isolamento do card de data no topo da grade.
  - **Suavização Tipográfica**: Redução de pesos bold pesados para tipografia executiva contemporânea (`600` a `700`).
  - **KPIs Mobile Retráteis**: Controle de exibição recolhida/expandida adicionado com persistência local.
- ✅ **🔒 Blindagem Geral & Design Lock System (`src/styles/design-lock.css`)**:
  - Sincronização e travamento definitivo dos blocos `🔒 PÁGINA: CLIENTES`, `🔒 PÁGINA: CADASTRO CLIENTE` e `🔒 PÁGINA: AGENDA` no arquivo sagrado de design.
- ✅ **🛠️ Auditoria de Build de Produção**:
  - `npm run build` executado com sucesso e **zero erros** (`built in 14.41s`).

### 🗓️ Sessão: 08/09/2026 — 18h20 às 20h45 (BRT)
- ✅ **🎨 Otimização do Topbar do Moodboard & Botão "PAINEL PRO" (`Moodboard.jsx`, `Moodboard.css`)**:
  - **Eliminação de Redundância no Desktop**: O botão `PAINEL PRO` foi removido da prancheta de computador (`!isMobile`), pois o desktop já conta com o painel lateral de propriedades e ferramentas permanentemente aberto e integrado.
  - **Exclusividade Mobile**: O botão agora renderiza estritamente em dispositivos móveis (`isMobile`) com a classe `.btn-header-pro-mobile`, acionando a gaveta off-canvas (`abrirAbaMobile('pro')`).
  - **Blindagem CSS**: Aplicada media query `@media (min-width: 901px) { .moodboard-wrapper .btn-header-pro-mobile { display: none !important; } }`, impedindo reaparecimento acidental em telas largas.
- ✅ **🎈 Guirlanda em H (Horizontal) — Eliminação de Travamento & Arraste a 60 FPS (`Moodboard.jsx`, `Moodboard.css`)**:
  - **Diagnóstico**: Ao arrastar os manípulos interativos de Curvatura (`〰️`) e Ondulação (`🌊`), a movimentação sofria congelamento visual, atualizando apenas ao soltar o mouse (`pointerup`). Além disso, o CSS `.balloon-curve-handle` continha `transition: transform 0.15s`, atrasando a resposta mecânica em 150ms.
  - **Correção em Alta Performance**: Implementado loop de atualização contínua via `requestAnimationFrame` em `renderDragMove`, recalculando `curvatura` e `ondulacao` a 60 FPS estáveis.
  - **Posicionamento Relativo no SVG**: Manípulos dinamicamente alinhados na curvatura da espinha dorsal do arco (`50 - ((item.curvatura ?? 30) * 0.38)%`).
  - **Acabamento CSS**: Removida a transição interpolada e configurado `cursor: grab` com clique ativo `cursor: grabbing !important; transition: none !important;`.
- ✅ **✨ Redesign Minimalista Luxury dos Botões de Reset / Centralizar (`Moodboard.jsx`, `Moodboard.css`)**:
  - **Limpeza Visual**: Removida a palavra escrita "Centralizar" de todos os 4 pontos de controle (Parede, Piso, Ambiente 360° e Capa de Imagem), eliminando caixas volumosas e quebras de linha em telas pequenas.
  - **Ícone Puro**: Mantido apenas o símbolo de recarga `↺` com atributos de acessibilidade completos (`title="Restaurar alinhamento central"` e `aria-label`).
  - **Design Squircle Celebre**: Reestilizado no `Moodboard.css` como badge de luxo (`24px x 24px`, cantos arredondados `border-radius: 6px`, sombra suave, fundo translúcido neutro).
  - **Micro-Interações**: Efeito hover com brilho em ouro Celebre (`rgba(197, 160, 89, 0.15)`) e inclinação a `-35deg`; clique com rotação elástica de `-90deg`, compatível com temas claro e escuro.
- ✅ **⚡ Motor de Batching RAF para Cores e Sliders — Fim do Lag no Color Picker (`Moodboard.jsx`)**:
  - **Diagnóstico Crítico de IPC**: O seletor nativo `<input type="color">` do Windows/Chromium dispara de 60 a 120 eventos `input`/`change` por segundo ao deslizar a paleta. Cada micro-mudança disparava `atualizarItem`, forçando re-renderizações completas e síncronas do mega-componente `Moodboard.jsx` de 13 mil linhas, congestionando o processo de renderização e travando a janela de cores do Windows. Além disso, as alterações de cor de Parede, Chão e Ambiente invocavam diretamente `saveSnapshot` (que executa clonagem profunda pesada via `JSON.parse(JSON.stringify)`).
  - **Arquitetura de Alta Performance**:
    1. Criada fila de mutações assíncronas via `requestAnimationFrame` (`pendingItemUpdatesRef` e `rafItemUpdateRef`) em `atualizarItem`.
    2. A referência em memória `itensCanvasRef.current` é atualizada síncronamente (garantindo precisão imediata nos ponteiros de arraste), enquanto a notificação de renderização do React é agrupada em lote e disparada no máximo uma vez por quadro de exibição (VSync a 60–120 Hz).
    3. Adicionado cancelamento seguro no desmonte com `cancelAnimationFrame(rafItemUpdateRef.current)`.
    4. Nos seletores de cores de Parede, Chão e Fundo Global, substituído o `saveSnapshot` síncrono pelo agendamento com debounce inteligente `agendarSaveSnapshot()` (300ms).
  - **Resultado**: Resposta instantânea, suave e sem nenhum congelamento na troca de cores de painéis, mesas, cilindros, tecidos, paredes e pisos.
- ✅ **🛠️ Auditoria de Build de Produção**:
  - `npm run build` executado com sucesso e **zero erros** (`built in 12.93s`). 1.178 módulos compilados perfeitamente.

### 🗓️ Sessão: 06/09/2026 — 08h40 às 09h35 (BRT)
- ✅ **📱 Refinamento Completo do Modo Galpão & PWA Mobile (`ModalBipagemGalpao.jsx`, `ModalBipagemGalpao.css`, `public/manifest.json`)**:
  - **Atalho PWA no Smartphone**: Adição do shortcut oficial **"Logística & Galpão"** (`/logistica`) no `manifest.json`, permitindo acesso instantâneo na tela inicial do celular com 1 toque no ícone do aplicativo.
  - **📳 Feedback Háptico (Vibração)**: Implementação de vibração via `navigator.vibrate` com feedback tátil diferenciado: 80ms para bip bem-sucedido, vibração dupla (100ms - 60ms - 100ms) para alertas/itens não encontrados e padrão comemorativo na conclusão de pedidos.
  - **🔦 Lanterna (Torch / Flash da Câmera)**: Botão dedicado `🔦 Lanterna` acionando diretamente o LED da câmera traseira através de `MediaStreamTrack.applyConstraints({ advanced: [{ torch: true }] })` para leitura ágil em cantos escuros de prateleiras, caixas e baú de caminhão.
  - **🔊 Alternador de Áudio (Mudo / Ativo)**: Controle rápido de áudio no cabeçalho do scanner com persistência local em `localStorage`.
  - **⏱️ Debounce Anti-Duplo Bip**: Intervalo de proteção de 1.300ms impedindo leituras repetidas acidentais enquanto o operador movimenta a peça na frente da lente.
  - **🔢 Suporte a Quantidades Fracionadas & Botão `+1`**: Peças múltiplas (ex.: 5x Cadeiras) incrementam progressivamente a cada bip (`1/5`, `2/5`...) e bloqueiam over-bipagem, com botão tátil `+1` direto no card da peça.
  - **🚚 Conclusão & Avanço Rápido 100%**: Ao atingir 100% dos itens conferidos, exibição de banner comemorativo com botão direto `🚚 Mover para "Na Rua / Pronto"` no Firestore.
  - **Ergonomia PWA Mobile**: Layout tela cheia imersivo (`100dvh`), sem margens perdidas no smartphone e botões táteis ampliados (`min-height: 44px` a `48px`).
- ✅ **🚚 Integração Oficial na Esteira de Logística (`Logistica.jsx` e `Logistica.css`)**:
  - **Botão Superior de Ações**: Inclusão de `⚡ Bipar Carga` no topo da tela de Logística, junto aos botões de PDF de Romaneio e Folha de Separação.
  - **Bipagem Individual no Kanban**: Botão `⚡ Bipar` nos cards das colunas `1. A Separar` e `2. Em Separação`, abrindo o scanner já focado no pedido selecionado.
  - **Sincronização em Tempo Real**: Atualização instantânea dos dados do pedido no Kanban ao bipar cada peça.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 20.04s`).

### 🗓️ Sessão: 04/09/2026 — 13h00 às 14h35 (BRT)
- ✅ **🛍️ Catálogo Online — Transformação Boutique de Luxo (`Catalago.jsx` & `Catalago.css`)**:
  - **Hero Header de Alto Padrão**: Banner nobre escuro com logotipo emoldurado a ouro, badges de autoridade (*"Peças 100% Higienizadas"*, endereço integrado ao Maps, link oficial do Instagram) e botão VIP de WhatsApp (*"Falar com a Cenógrafa"*).
  - **Transferência do Acesso Administrativo**: Link restrito de login transferido com discrição e segurança para o rodapé institucional (`/login`).
  - **Barra Flutuante de Carrinho ("Estilo iFood / E-commerce de Luxo")**: Pill flutuante fixa na base inferior (`.cat-floating-cart-pill`), com totalizador de valor em tempo real e abertura de gaveta lateral (Drawer) de finalização rápida.
  - **Tratamento Visual dos Cards**: Títulos formatados em *Title Case*, placeholders nobres de foto em produção e sanitização de dados operacionais internos (o cliente público vê apenas status de disponibilidade real, sem ruídos de oficina).
- ✅ **🧹 Despoluição Visual & Eliminação de Redundâncias**:
  - Eliminação completa da barra superior duplicada de pílulas horizontais (`cat-modalidades-tabs-bar`), liberando espaço vertical e acabando com a rolagem horizontal indesejada.
  - A vitrine inicia de forma direta e objetiva na Barra de Busca + Checagem de Data de Disponibilidade em Tempo Real + Ordenação por Preço/Popularidade.
- ✅ **🧭 Unificação da Navegação sob o Padrão "Categorias"**:
  - Menu lateral (`cat-sidebar`) oficializado como ponto central de navegação: Todo o Acervo, Formatos (*Pegue & Monte*, *Decorações Completas*) e Categorias reais com contadores dinâmicos.
  - Alinhamento de todos os botões no mobile para **`🧭 Categorias`** e **`☰ Categorias`** com fechamento automático e suave ao clicar.
- ✅ **🏷️ Bipagem de Galpão Individualizada por Locação (`Locacoes.jsx`)**:
  - Remoção do botão de bipagem global e inserção do botão "Bipar" exclusivo por linha de locação.
- ✅ **🔒 Regras Operacionais de Estoque e Continuidade em Atrasados**:
  - Trava de devolução e vistoria: peças retidas em pedidos não finalizados permanecem indisponíveis para evitar overbooking real até o check-in integral.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 15.83s`).

### 🗓️ Sessão: 30/08/2026 — 13h00 às 16h40 (BRT)
- ✅ **📱 Arquitetura Dual Desktop / Mobile & Eliminação de Espaço Fantasma (`Compras.jsx`, `Compras.css`)**:
  - Implementação do padrão dual: visualização em tabela no desktop (`.compras-desktop-table-view`) e visualização semântica em cartões no mobile (`.compras-mobile-cards-view`).
  - Identificada e eliminada a causa raiz do espaço vazio de 440px no mobile (`flex: 2 1 440px`), travando a barra de filtros em altura estável (`42px`).
- ✅ **🔍 Filtros Ergonômicos & Fim do Corte de Texto em Telas Pequenas (`Compras.css`)**:
  - Reorganização dos dropdowns de **Tipo** e **Status** em 2 colunas simétricas (`repeat(2, 1fr)`), com 50% de largura cada (~170px úteis), eliminando palavras cortadas.
  - Botão de ordenação alocado em largura total (`grid-column: span 2`) com altura de `38px` exibindo textos completos (`Mais Recentes`, `Ordem: A - Z`, `Ordem: Z - A`).
  - Refinamento tipográfico reduzindo o peso da fonte de `750/800` para `500/550`.
- ✅ **🎯 Busca Estrita por Nome do Produto com Normalização de Acentos (`Compras.jsx`)**:
  - Busca refatorada para filtrar estritamente pelo Nome do Produto (`item.nome`), ignorando dados secundários de fornecedor ou vínculos internos.
  - Normalização NFD (`normalize("NFD")`) para compatibilidade total com caracteres acentuados.
- ✅ **🛠️ Correção dos Botões de Ação e Filtro de Reposição de Acervo (`Compras.jsx`)**:
  - Adicionado o import de `getDoc` do Firestore, corrigindo o erro `ReferenceError: getDoc is not defined` que travava as funções `somarManualAoEstoque` e `executarTrocaStatus`.
  - Filtro de "Reposição Acervo" expandido para reconhecer variações de origem e categoria (`acervo`, `reposição`, `reposicao_estoque`, `reposicao_decoracao_kit`, `estoque geral`).
- ✅ **🛑 Estabilização Completa de Layout ao Digitar na Busca (`Compras.css`)**:
  - Configurado `font-size: 16px !important;` no campo de busca mobile para impedir que navegadores móveis deem auto-zoom e desloquem o viewport.
  - Aplicado `contain: layout style !important;` nos contêineres de cards e tabela para isolar 100% o reflow da lista.
  - Adicionado `scrollbar-gutter: stable;` e `min-height` estável para eliminar saltos horizontais e verticais de scrollbar.
  - Removido `transform: translateY(8px)` de `@keyframes fadeInCelebre`.
- ✅ **🌙 Alto Contraste & Acabamento Premium no Modo Escuro (`Compras.css`)**:
  - Botão `+ ADICIONAR ITEM` com texto e ícone em branco nítido de alto contraste (`#ffffff`, peso `850`) sobre degradê dourado.
  - Aba ativa `Minha Lista` com texto e badge em preto nobre (`#0f172a`, peso `850`) sobre fundo dourado.
  - Cores semânticas vibrantes para `Exportar WhatsApp` (`#4ade80`), `Imprimir PDF` (`#ffffff`), títulos e descrições.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 13.31s - 13.85s`).

### 🗓️ Sessão: 22/08/2026 — 08h00 às 11h35 (BRT)
- ✅ **📸 Upload Rápido de Imagem & Remoção de Fundo por IA WASM (`Moodboard.jsx`, `Moodboard.css`)**:
  - Botão de upload dedicado na barra lateral esquerda com suporte a formatos `.png`, `.jpg`, `.webp`.
  - Processamento em tempo real com `@imgly/background-removal` via WebAssembly (100% offline, sem custos de API).
  - Opções para inserção imediata no palco ou salvamento no portfólio permanente da empresa.
- ✅ **⚙️ Gerenciamento Dinâmico de Categorias do Moodboard no Controle Geral (`ControleGeral.jsx`, `ControleGeral.css`, `Moodboard.jsx`)**:
  - Interface administrativa completa no Controle Geral para o Super Admin cadastrar, editar emojis, renomear e excluir categorias da galeria de cenografia.
  - Sincronização em tempo real via Firestore integrada com fallback para categorias padrão.
- ✅ **🏷️ Filtro de Categorias Compacto em Dropdown Select (`Moodboard.jsx`, `Moodboard.css`)**:
  - Substituição de listas horizontais com quebras de layout por um Dropdown Select de 1 linha (`.mb-category-select-modern`).
  - Exibição de ícones, nomes completos e contagem dinâmica de itens disponíveis tanto para o Catálogo PNG quanto para o Meu Estoque.
- ✅ **✨ Reestruturação de Efeitos & Iluminação no Painel Direito (`Moodboard.jsx`, `Moodboard.css`)**:
  - Remoção da aba de efeitos da barra lateral esquerda, mantendo a esquerda focada exclusivamente na criação/inserção de elementos.
  - Integração da atmosfera de cena na aba `Propriedades` (quando nada estiver selecionado) e nova aba dedicada `✨ Iluminação` no topo do Estúdio Pro.
  - Novo design Dark Luxury com sliders dourados (`#c5a059`), tipografia de alto contraste (`#0f172a`) e paletas circulares para atmosfera diurna e noturna.
- ✅ **📌 Estúdio Pro com Dock Lateral Recolhido em Ícones Slim (`Moodboard.jsx`, `Moodboard.css`)**:
  - Modo recolhido (`52px`) ativado pelo botão `Recolher ▶`, liberando 100% do espaço de tela para a prancheta.
  - Ícones diretos com tooltips (`Camadas`, `Props`, `Luz`, `Bexigas`) que expandem o painel instantaneamente na ferramenta clicada.
  - Ajuste harmonioso das 4 abas no cabeçalho expandido em 1 única linha sem vazamento ou cortes de texto.
- ✅ **👁️ Correção e Aprimoramento do Botão Olhinho (Visibilidade de Camadas 👁️ / 👁️‍🗨️)**:
  - Correção da lógica de ocultação de elementos no canvas (`hidden: true / false`), permitindo ocultar e reexibir itens instantaneamente com 1 clique para comparar o cenário.
  - Feedback visual nítido na lista de camadas: ícone `EyeOff` em vermelho suave, card translúcido com borda tracejada e identificação de `👁️‍🗨️ Camada Oculta`.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 16.48s - 20.21s`).

### 🗓️ Sessão: 17/08/2026 — 13h00 às 14h45 (BRT)
- ✅ **Motor de Interação e Arraste a 120 FPS (`Moodboard.jsx`)**:
  - Eliminação de delay e latência através de cálculo com coordenadas de origem absolutas (`startPointerPos` / `startItemPos`) e renderização sincronizada com a taxa do monitor via `requestAnimationFrame` (RAF).
  - Aceleração por GPU (`will-change: left, top, transform;`) e remoção de transições interpoladas no canvas (`transition: none !important;`).
- ✅ **Consolidação dos Ajustes no Painel Direito Estilo Photoshop/Figma (`Moodboard.jsx`)**:
  - Remoção da aba redundante de ajustes do menu esquerdo e centralização completa de controles visuais, dimensões, rotação, capas e ações rápidas na aba `Propriedades` do painel direito.
- ✅ **Responsividade Mobile & Drawer Lateral Flutuante (`Moodboard.css`)**:
  - Painel direito transformado em gaveta lateral deslizante com backdrop no mobile (≤ 900px), sem comprimir nem quebrar o canvas.
- ✅ **Blindagem e Resolução de Erros de Runtime e Console**:
  - Correção do warning `src=""` em tags `<img>`, remoção do caractere fantasma `))}` na galeria e resolução do `ReferenceError: handlePointerMove is not defined`.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 10.77s`).

### 🗓️ Sessão: 16/08/2026 — 13h55 às 18h15 (BRT)
- ✅ **💰 Registro da Rota `/novo-lancamento` no Roteador Global (`App.jsx`)**:
  - Resolvido o erro de rota não mapeada (`No routes matched location "/novo-lancamento"`). Agora atalhos rápidos do menu de 3 pontinhos em Locações, Clientes, Estoque e Agenda abrem diretamente o formulário financeiro pré-preenchido.
- ✅ **📈 Integração dos Custos Logísticos (Gasolina + Desgaste) no Lucro Real da Festa (`Locacoes.jsx` e `NovaLocacao.jsx`)**:
  - **Causa Identificada**: O sistema considerava apenas compras de peças novas e lançamentos manuais como custos, ignorando o custo de combustível e manutenção do deslocamento até a festa.
  - **Novo Cálculo Contábil**:
    $$\text{Gastos Totais} = \text{Compras de Peças} + \text{Despesas Vinculadas} + \text{Custo de Transporte (Gasolina + Desgaste)}$$
    $$\text{Lucro Líquido Real} = \text{Faturamento} - \text{Gastos Totais}$$
  - **Novo Card no Modal `Raio-X de Lucro Real da Festa`**:
    - Exibe detalhadamente: `🚚 Custo Logístico (Transporte & Frota): - R$ XX,XX (X km · ⛽ Gasolina: R$ XX,XX · 🛠️ Desgaste: R$ XX,XX)`;
    - A margem percentual e o lucro líquido passam a refletir o retorno limpo real da decoração considerando o trajeto.
- ✅ **🛡️ Geocodificação Silenciosa e Resiliente**:
  - Eliminado o popup/alerta invasivo durante a digitação de endereços, usando busca em cascata (Rua + Bairro + Cidade + CEP) e deixando o alerta apenas se o usuário clicar ativamente no botão manual.
- ✅ **🚚 Unificação da Calculadora de Frete dentro da Seção de Logística & Entrega (`NovaLocacao.jsx`)**:
  - A calculadora de frete por KM foi movida da barra lateral para dentro do card principal **`🚚 LOGÍSTICA & ENTREGA`**, onde o endereço, CEP e transporte são definidos.
  - A barra lateral de **Resumo Financeiro** agora exibe somente a linha limpa de `Frete: R$ XX,XX` (com botão de zerar).
- ✅ **📍 Cálculo Automático de Distância (Sede da Empresa $\leftrightarrow$ Local do Evento)**:
  - **Disparo Automático no CEP**: Ao digitar o CEP de entrega (ou quando o cliente selecionado já tiver endereço cadastrado), o sistema busca os dados via ViaCEP e **calcula a distância rodoviária exata automaticamente** através de geolocalização e rotas abertas (OpenStreetMap + OSRM).
  - **Botão Sob Demanda**: Botão **`📍 Calcular Distância Automática`** disponível para recalcular a rota a qualquer momento com base na sede cadastrada da empresa em *Configurações > Empresa*.
  - **Integração com Google Maps**: Adicionado link direto **`🗺️ Abrir no Google Maps`** para que o atendente visualize a rota visual em tempo real.
  - **Aplicação Flexível**: Após a estimativa em KM, o atendente escolhe o veículo/trajeto e clica em **`➕ Aplicar este Frete (R$ XX,XX)`** ou **`Frete Grátis / Zerar`**.
- ✅ **🗑️ Remoção do Valor de Reposição/Garantia (`NovaLocacao.jsx`)**:
  - Removida a linha de "Valor Reposição (Garantia)" do card financeiro, alinhado à diretriz de que avarias são regidas pelo contrato de locação com cobrança direta em caso de quebra.
- ✅ **🛡️ Blindagem do Checador de Conflitos de Estoque (`NovaLocacao.jsx`)**:
  - Corrigido o verificador em tempo real de estoque/sobrelocação para **ignorar itens de regularização financeira de débitos anteriores**, checando exclusivamente peças físicas do acervo.
- ✅ **💳 Sugestão Inteligente & Incorporação de Débito Anterior na Nova Locação (`NovaLocacao.jsx`)**:
  - Ao disparar o **Modal de Trava de Segurança**, o gestor conta com duas opções inteligentes de liberação:
    1. **`➕ Autorizar e SOMAR Débito Anterior (+ R$ X,XX) no Pedido`** (Botão Verde Destaque):
       - Insere automaticamente uma linha no carrinho: `💳 Regularização: Saldo Devedor Anterior (Pedido #2026-032)` com o valor exato pendente;
       - Soma o valor de forma unificada no subtotal e valor final da nova locação;
       - Adiciona automaticamente nota nas observações internas do pedido: `[REGULARIZAÇÃO FINANCEIRA]: Incluído valor de R$ X,XX referente ao saldo devedor de locações anteriores para quitação unificada nesta locação.`;
       - Exibe linha destacada em vermelho/ouro no carrinho com botão de remoção caso decida retirar.
    2. **`⚠️ Autorizar Sem Somar (Cobrar Débito Separadamente)`** (Botão Âmbar):
       - Permite ao atendente realizar a locação sem somar o débito, mantendo o histórico de cobrança separado.
- ✅ **🚨 Trava de Segurança & Alerta de Inadimplência em Nova Locação (`Clientes.jsx` e `NovaLocacao.jsx`)**:
  - **Detecção Automática**: O sistema identifica em tempo real se o cliente possui status `inadimplente` ou pedidos anteriores com saldo devedor em aberto / não quitados.
  - **Bloqueio & Alerta em Clientes**: Ao clicar em `Nova Locação` (no menu 3 pontinhos ou no Fichário/Perfil do Cliente), se o cliente possuir pendências, abre o **Modal de Trava de Segurança** destacando em vermelho o valor total devido (`R$ X,XX`) e os pedidos pendentes.
  - **Modal Centralizado**: Estilizado como overlay flutuante com *backdrop blur* escuro no centro da tela.
- ✅ **⚡ Filtragem Estrita por Cliente & Regra Temporal de Contrato (`NovoContrato.jsx`)**:
  - **Correção da Correspondência de Clientes**: Eliminado o erro de correspondência que causava o vazamento de pedidos de outros clientes. Agora a lista filtra estritamente por `clienteId` ou `nomeCliente === clienteSelecionado`.
  - **Regra de Elegibilidade Jurídica de Contratos**: Orçamentos em aberto e locações confirmadas cuja data da celebração ainda não passou. Pedidos passados, devolvidos ou cancelados são sumariamente excluídos.
  - **Rodapé de Ações**: Botões fixos com `Cancelar` e `💾 Salvar e Gerar Contrato ➔`.
  - **Modal de Importação Rápida Padronizado**: Abas de filtro (`Todos Ativos`, `Locações`, `Orçamentos`), busca instantânea e cards informativos.
- ✅ **🔒 Regras de Segurança do Firestore Publicadas (`firestore.rules`)**:
  - Adicionadas regras com isolamento multi-empresa para as coleções `contratos`, `modelosContrato` e `relatorio_avarias`.
  - Liberada leitura pública por ID (`allow get: if true`) para assinatura digital de contratos pelos clientes via WhatsApp (`/assinatura/:id`).
  - Deploy executado e publicado com sucesso no Firebase (`released rules firestore.rules to cloud.firestore`).
- ✅ **📜 Filtragem Inteligente de Contratos (Orçamentos & Locações Ativas)**:
  - Exclusão rigorosa de pedidos finalizados, devolvidos ou cancelados da listagem de importação.
  - Abas segmentadas no modal: `⚡ Todos Ativos`, `🎉 Locações Confirmadas`, `📝 Orçamentos`.
  - Badges visuais com cores distintas identificando claramente o status do pedido (`⚡ Locação Confirmada` vs `📝 Orçamento`).
  - Botão de atalho direto **`📜 Gerar Contrato (1 Clique)`** adicionado no menu de ações rápidas de cada pedido na página de Locações.
  - 🛠️ **Correção de Estado & Sessão**: `onAuthStateChanged` integrado de forma segura para garantir que as consultas ao Firestore ocorram apenas com usuário autenticado e `tenantId` válido, eliminando alertas de permissão.
- ✅ **📜 Reformulação Completa da Gestão de Contratos (`Contratos.jsx`, `Contratos.css`, `NovoContrato.jsx`, `Locacoes.jsx`)**:
  - 📊 **1. Cards de Indicadores (KPIs) Blindados no Topo**: 1 linha no Desktop / 2 colunas no Mobile (`.clientes-stats-grid`) com Total de Contratos, Assinados, Aguardando Assinatura e Volume Financeiro Contratado (R$).
  - 🔍 **2. Barra de Busca & Filtros Rápidos (Padrão Celebre)**: Input instantâneo por cliente, tema, CPF ou endereço + Abas segmentadas (`Todos`, `✍️ Assinados`, `⏳ Pendentes`, `📆 Este Mês`).
  - ⚡ **3. Geração de Contrato a partir de um Pedido (1 Clique)**: Botão `⚡ Gerar de uma Locação` e modal interativo que preenche automaticamente dados do cliente, data, acervo/itens e valores.
  - 📱 **4. Envio Rápido de Assinatura via WhatsApp**: Botão direto `💬` que gera a URL pública `/assinatura/:id` e abre mensagem formatada para o cliente assinar no celular.
  - 🎨 **5. Repaginação Visual, Empty State Luxury & Ações Rápidas**: Visualizador nativo de PDF em nova aba (`window.open`), tabela com avatares dourados e cards responsivos no mobile.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 13.10s`).

### 🗓️ Sessão: 15/08/2026 — 08h30 às 13h15 (BRT)
- ✅ **🚚 Reformulação Completa da Esteira Logística & Operação de Galpão (`Logistica.jsx`, `Logistica.css`)**:
  - Organização da esteira em **4 Etapas Operacionais Reais**: `1. A Separar`, `2. Em Separação`, `3. Na Rua / Evento`, `4. Devolvidos`.
  - Remoção da coluna de orçamentos da esteira para evitar separação precoce de propostas comerciais não fechadas.
  - Implementação do validador `verificarSeEhEntrega(loc)` com detecção de todos os formatos de frete.
  - Botão **`📦 Mapa de Separação (PDF)`** no topo consolidando todas as peças a separar para a equipe de galpão (`gerarFolhaSeparacaoGalpaoPDF.js`).
  - Botão **`📋 Romaneio da Rota (PDF)`** para o motorista com lista de entregas, coletas e saldo a receber (`gerarRomaneioPDF.js`).
  - Sincronização direta: clicar em `Receber ➔` na etapa "Na Rua" abre imediatamente o modal de Vistoria de Devolução.
- ✅ **💎 Modal de Vistoria de Devolução & Saída (`ModalCheckinLocacao.jsx`, `ModalCheckinLocacao.css`)**:
  - Modal flutuante luxury com bordas arredondadas (`border-radius: 16px`), margens e sombra.
  - Steppers fracionados `[-] 0 [+] [Max]`, botões de status (`🟢 OK`, `🛠️ Avaria`, `❌ Falta`), câmera de leitura de QR Code/Barcode ao vivo.
  - Máscara monetária BRL automática (`R$ 25,00`) e lançamento financeiro automático de avarias no Caixa.
  - Canvas de Assinatura Digital Touch (`touch-action: none`) e eliminação de caracteres corrompidos no PDF oficial (`gerarComprovanteCheckinPDF.js`).
- ✅ **🚗 Modal de Gestão de Transporte & Embalagens (`ModalDesignarMotorista.jsx`)**:
  - Designação de motorista/veículo, contagem de embalagens retornáveis (Caixas Plásticas, Sacolas, Capas) e instruções de rota.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 11.57s - 12.78s`).

### 🗓️ Sessão: 28/12/2026 — 14h10 às 15h00 (BRT) — Auditoria de Segurança & Blindagem Geral com Lagune AI
- ✅ **🪼 Instalação Oficial do Lagune AI v0.23.1 no Antigravity**:
  - Plugin oficial instalado com 9 skills (`/lagune`, `/lagune-charter`, `/lagune-detect`, `/lagune-plan`, `/lagune-harden`, `/lagune-verify`) e MCP `lagune_lagune`.
  - Charter de segurança v1.0.0 criado em `.lagune/memory/charter.md` (9 princípios) e varredura completa das 23 especializações concluída.
- ✅ **🔒 Blindagem Crítica de Backend (`functions/index.js`) e Regras (`firestore.rules` / `storage.rules`)**:
  - Autenticação obrigatória (`verifyIdToken`) em todas as funções administrativas, de pagamento e de e-mail; remoção do endpoint temporário `consultarAssinaturaThiago`; cálculo oficial de preço no servidor; validação HMAC-SHA256 + idempotência atômica (`pagamentos_processados`) no webhook Mercado Pago; CORS por allowlist explícita; protocolos LGPD com `crypto.randomBytes`.
  - Bloqueio de *Tenant Hijacking* (`usuarios`/`equipe`), bloqueio de auto-promoção de plano/assinatura, isolamento multi-tenant de `financeiro_recorrentes`, `solicitacoes_lgpd` e `moodboard_elementos`, trava de imutabilidade em `contratos` assinados e criação de `storage.rules` + headers HTTP de segurança no `firebase.json`.
- ✅ **🛡️ Blindagem Frontend, Mensageria Server-Side, Segredos & Git (`securityUtils.js`)**:
  - Remoção de 100% das chaves Resend e Mercado Pago do frontend (`src/utils/*`, remoção de `src/plano.js`, remoção do proxy `/api-resend`).
  - Migração completa dos disparos de WhatsApp API (Z-API, Evolution, Twilio) e SMS (Twilio) para `enviarNotificacaoAutomatica` no backend autenticado com filtro anti-SSRF, encerrando **15/20 achados no Lagune (100% das pendências de código zeradas)**.
  - Remoção do fallback JSONP de `consultaCnpj.js` (mantendo apenas `fetch` JSON em BrasilAPI, MinhaReceita e CNPJ.ws) e remoção dos arquivos obsoletos `SUBIR_PLAYSTORE_AMANHA.md` e `public/celebre.apk`.
  - Eliminação total das 14 expressões regulares ReDoS (`lagune regex` zerado), neutralização de CSV Formula Injection, sanitização de SVGs (`dangerouslySetInnerHTML`) e escape completo em todas as janelas de impressão (`document.write`), validação de uploads (`MIME`/tamanho/nome seguro), SRI SHA-512 no Font Awesome e remoção de `.keystore`/`scratch/` do rastreamento Git (`git rm --cached`, arquivos locais preservados).
- ✅ **☁️ Secret Manager & Deploy Completo em Produção (21h56 BRT)**:
  - Segredos `RESEND_API_KEY` e `MERCADOPAGO_ACCESS_TOKEN` criados no Google Secret Manager e vinculados via `defineSecret` (`firebase-functions/params`) em todas as Cloud Functions Gen 2.
  - Deploy completo publicado com sucesso (`firebase deploy --only hosting,functions,firestore:rules,storage --force`): `storage.rules`, `firestore.rules`, 16 Cloud Functions (Node.js 22 2nd Gen), exclusão definitiva da função legada `consultarAssinaturaThiago` e `hosting` com cabeçalhos HTTP de segurança.
  - **Placar Lagune:** **16 de 20** vulnerabilidades fechadas e arquivadas em `.lagune/memory/history.md`.
- ✅ **📦 Patch de Dependências (`npm audit fix`) & Verificação Ao Vivo em Produção (29/12/2026 — 09h45 BRT)**:
  - Aplicado `npm audit fix` seguro (sem `--force`) no frontend (60 pacotes atualizados, **0 vulnerabilidades críticas**) e nas Cloud Functions (19 pacotes atualizados, **0 críticas e 0 altas**), com `npm run build` aprovado (`0 erros`) e todas as 16 Cloud Functions validadas.
  - Verificação ao vivo em `https://celebrefesta.com.br` 100% aprovada: `200 OK`, 5 cabeçalhos HTTP de segurança ativos, `/.well-known/assetlinks.json` com as 4 chaves SHA-256 de `br.com.celebre.app`, `consultarAssinaturaThiago` retornando `404` e funções protegidas bloqueando acessos sem token (`401`/`403`).
  - Removido completamente o banner flutuante `<InstallAppPrompt />` (`Instale o App Celebre` / `Baixar APK`) de `App.jsx` e `InstallAppPrompt.jsx`, mantendo a interface limpa para o lançamento do aplicativo oficial `br.com.celebre.app` na Google Play Store.
- ✅ **🛡️ Dupla Auditoria de Segurança (Lagune + Antigravity) & Blindagem da Vitrine/Contratos Públicos (29/12/2026 — 10h08 BRT)**:
  - **Assinatura Digital & Auto-Cadastro (`firestore.rules`)**: Corrigidos os campos reais de assinatura (`assinaturaCliente`, `assinaturaAgape`), imutabilidade para `'Assinado'`/`'assinado'`, origem `'Auto-Cadastro (Link Público)'` com `statusAprovacao == 'pendente'` e trava `status == 'orcamento'` em orçamentos públicos de `locacoes`.
  - **Vitrine Pública Zero-Vazamento (`obterVitrinePublica` / `/api/vitrine-publica`)**: Nova Cloud Function somente-leitura com rate limiting que alimenta `Catalago.jsx`, `AutoCadastro.jsx` e `AssinaturaContrato.jsx` para visitantes sem login retornando apenas dados públicos e bloqueios anonimizados de datas (sem jamais expor tokens de `configuracoes_empresa` nem PII de `locacoes`).
  - **Storage, CSP & Git**: Fechada escrita anônima em `/assinaturas/` no `storage.rules`; adicionado `Content-Security-Policy` em `firebase.json`; adicionado `noopener,noreferrer` nas aberturas externas e removidos 8 binários `.apk`/`.aab` legados do índice Git (`git rm --cached`, arquivos locais preservados).
  - **Site 1 — MDN HTTP Observatory (`A+` / `120/100` — `12/12`) & SecurityHeaders (`A+` — `6/6` verdes):** Extraídos todos os scripts inline de `index.html` para `public/boot-init.js` e `public/sw-register.js` (`sw.js` `v6`), ativado `Content-Security-Policy` estrito sem `'unsafe-inline'` em `script-src` + `Cross-Origin-Opener-Policy: same-origin-allow-popups` em `firebase.json`.
  - **Site 2 — Google PageSpeed Insights (Desktop 99/95→100/96/100 + Navegação Agêntica 4/4):** Viewport acessível, carregamento assíncrono CSP-safe de fontes, imagens otimizadas (`-213 KB`), `<link rel="preload">` do hero LCP + `LandingPage` imediata em `App.jsx`, `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt`, `public/.well-known/ard.json`, `public/favicon.ico` válido, `height: auto` em `.dashboard-img`, avatares `&size=128` HD, contraste WCAG AA total (inclusive card Popular e estrelas) e áreas de toque `28×28` no mobile.
  - **Site 3 — Qualys SSL Labs & GitHub CI/Dependabot Contínuo:** SSL Labs validado (TLS 1.3 + Forward Secrecy ROBUST + HSTS preload + 0 CVEs); criados `.github/workflows/ci-seguranca.yml` (CI automático de build, 17 Functions, anti-vazamento de segredos, `npm audit`, 7 cabeçalhos HTTP e regras Firebase), `.github/dependabot.yml` (frontend, functions e actions) e `.github/SECURITY.md`.
  - **Monitoramento 24h Sentry (LGPD-Safe):** Instalado `@sentry/react`, criado `src/instrument.js` ativo apenas em `celebrefesta.com.br` com `sendDefaultPii: false`, `tracesSampleRate: 0.2` e sanitização `beforeSend` (bloqueia CPFs/CNPJs/tokens/Authorization), além de `Sentry.reactErrorHandler()` (React 19) e `<Sentry.ErrorBoundary>` com tela de recuperação em `src/main.jsx`.
  - **Rotação Completa de Chaves & Lagune `19/20` (12h25 BRT):** Criadas versões rotacionadas no Firebase Secret Manager (`RESEND_API_KEY` v2, `MERCADOPAGO_ACCESS_TOKEN` v2 e `MERCADOPAGO_WEBHOOK_SECRET` v1), atualizada a nova `Public Key` do Mercado Pago no frontend (`Checkout.jsx`, `AbaAssinaturaUso.jsx`, `GerenciarPagamento.jsx`), ativada validação fail-closed HMAC-SHA256 com `defineSecret` no `webhookMercadoPago`, dado baixa oficial em 3 achados no Lagune (**19/20 fechados**) e publicado deploy completo (`hosting` + 17 `functions` Gen 2).
  - **Qualidade Contínua no Editor (13h14 BRT):** Instaladas as extensões **SonarQube for IDE** e **Snyk Security** no Antigravity e VS Code + registradas em `.vscode/extensions.json`.
  - **UptimeRobot 24h & Firebase App Check (14h02 BRT):** Monitoramento externo UptimeRobot ativado em `celebrefesta.com.br` (100% UP) e `initializeAppCheck` (`ReCaptchaEnterpriseProvider` / Google Cloud Fraud Defense) integrado em `src/firebaseConfig.js`, publicado em produção e registrado no Firebase Console (`Celebre-Web → Fraud Defense ✓ Registrado`, em monitoramento 24–48h antes do Enforce).
  - **Blindagem Automatizada de Arquitetura, Regras & E2E (14h24 BRT):** Instalados **Vitest**, **Firebase Emulator Suite (`@firebase/rules-unit-testing`)** e **Playwright** com **43/43 testes aprovados** — 25 testes unitários (`securityUtils`, `validadores`, `periodoTesteUtils`), 12 testes reais de invasão multi-tenant contra `firestore.rules` e `storage.rules` e 6 smoke tests E2E em Chromium real (`/` Landing Page, `/login`, `/cadastro`, proteção de `/dashboard`, páginas LGPD e `robots.txt`/`llms.txt`/`ard.json`/`assetlinks.json`), todos integrados em **4 jobs paralelos** no `.github/workflows/ci-seguranca.yml`.
  - Novo deploy completo (`firestore:rules`, `storage`, 17 `functions` Gen 2, `hosting`) publicado em produção.

### 🗓️ Sessão: 11/08/2026 — 13h56 às 14h20 (BRT)
- ✅ **📱 Refatoração Definitiva da Responsividade Mobile (`Locacoes.jsx` & `Locacoes.css`)**:
  - Alinhamento dos botões `+ NOVA LOCAÇÃO` e `📅 DISPONIBILIDADE` em 2 colunas simétricas de 50%.
  - Igualdade rigorosa de altura nos cards KPI com CSS Grid (`align-items: stretch`) e `height: 100%`.
  - Chips operacionais compactos (`🚚 SAEM`, `📦 ENTRAM`, `⚠️ ATRASADOS`) encaixados em 3 colunas em qualquer celular.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 15.38s`).

### 🗓️ Sessão: 11/08/2026 — 08h43 às 11h37 (BRT)
- ✅ **💎 Refinamento no Painel de Filtros Mobile (`Locacoes.css`)**:
  - Caixa de pesquisa encostada no topo com altura ultra-compacta (`42px`).
  - Grade de 3 colunas dos chips operacionais sem vazamento lateral no smartphone.
  - Pílulas de status em 2 colunas de 50% de largura.
- ✅ **📋 Modal de Romaneio de Separação & Checklist de Galpão (`ModalRomaneioSeparacao.jsx`)**:
  - Checklist interativo, barra de progresso, impressão A4/térmica e envio formatado via WhatsApp.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 14.19s`).

### 🗓️ Sessão: 10/08/2026 — 10h30 às 10h37 (BRT)
- ✅ **💵 Lançamento Automático de Ressarcimento no Módulo Financeiro (`CheckoutPage.jsx`)**:
  - Integração da devolução com `financeiro_lancamentos` e `logs_atividades` quando `totalRessarcimento > 0`.
- ✅ **📄 Exportação PDF do Mapa de Separação em Paisagem (`gerarMapaSeparacaoPDF.js`)**:
  - Gerador PDF Landscape A4 com o Celebre Luxury Design System.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 16.91s`).

### 🗓️ Sessão: 09/08/2026 — 17h30 às 20h18 (BRT)
- ✅ **Timeline Gantt Responsiva & 2 Quinzenas no Mobile (`ModalCalendarioDisponibilidade.jsx`)**:
  - Divisão de dias em 1ª Quinzena (1-15) e 2ª Quinzena (16-31) no celular.
- ✅ **Rastreabilidade de Composição em Manutenção (`Estoque.jsx`)**:
  - Validação de peças embutidas em Kits/Decorações com insígnia vermelha de conflito no acervo.
- ✅ **Redesign Módulo de Compras (`Compras.jsx` / `Compras.css`)**:
  - Itens `No Acervo` movidos para o rodapé da tabela com opacidade de 45% e texto riscado.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 12.57s - 13.68s`).

### 🗓️ Sessão: 08/08/2026 — 18h00 às 19h35 (BRT)
- ✅ **🎨 Redesign do Cadastro de Acervo (`CadastroEstoque.jsx`)**:
  - Substituição de topo escuro por cabeçalho clean e pílulas douradas `.ce-badge-gold`.
- ✅ **⚡ Gerador de SKU Automático & Regras Pegue e Monte**:
  - Sequenciador automático (`DEC-001`, `KIT-001`, `PEC-001`) e definição da foto principal única no catálogo público.
- ✅ **Build de Produção Verificado**: `npm run build` aprovado com **0 erros** (`built in 14.41s`).

---

## 🔮 10. ROADMAP ESTRATÉGICO E PRÓXIMOS PASSOS

1. **💬 Notificação Financeira Integrada (WhatsApp em 1 Clique)**:
   - Atalho 1-click no Financeiro para envio de cobrança amigável via WhatsApp de lançamentos gerados por avarias, atrasos ou faltas apontadas no check-in/checkout.
2. **🔔 Lembretes Operacionais Automáticos de Retirada/Devolução**:
   - Disparo de alertas via WhatsApp 24h antes da data de retirada ou devolução do acervo, informando horários e endereço do galpão.
3. **🧹 Módulo de Limpeza Automática de Mídia (Cron / Cloud Function)**:
   - Execução de rotina de limpeza para remover fotos temporárias cuja data `expirarFotosEm` seja anterior a hoje.
4. **📱 App Mobile PWA de Galpão & Scanner Contínuo**:
   - 🟢 **Concluído e Entregue (06/09/2026)**: Atalho PWA no celular (`manifest.json`), feedback háptico por vibração, lanterna/torch, áudio mudo/ligado, debounce anti-duplo bip, quantidades fracionadas e integração na esteira Kanban de Logística.

---

  - **Varredura Final Completa & Fechamento do Dia (14h32 BRT):** Executada auditoria completa simultânea com todas as ferramentas: **Lagune** (10/10 verificadores + `validate: no template drift` + `network https://celebrefesta.com.br: safe` + `19/20` encerrados), **Vitest (`25/25`)**, **Firebase Emulator Suite (`12/12` ataques multi-tenant bloqueados)**, **Playwright E2E (`6/6`)**, **Vite Build (`0 erros`)**, **Cloud Functions (`17/17`)** e **`npm audit`** (`0 críticas` frontend / `0 críticas e 0 altas` backend). Lembrete de 48h para ativação do **App Check Enforce** registrado em `resumo.md` e em automação agendada (`Lembrete App Check Enforce (48h)`).

  - **Fechamento 20/20 no Lagune & Correção Snyk (0 Critical) (14h52 BRT):** Criados `.npmrc` na raiz e `functions/.npmrc` com `ignore-scripts=true` (CWE-829 / OWASP A06), zerando `lagune dependency` (`no dependency risks found`) e encerrando oficialmente o 20º e último achado no Lagune (**20/20 fechados**, ciclo em repouso). Adicionados overrides semver-seguros (`@grpc/grpc-js: ^1.14.7` no frontend e `qs: ^6.17.2` nas Cloud Functions), eliminando **6 de 12 alertas do Snyk** (incluindo o único **Critical** e 1 High) com **43/43 testes automatizados** (`Vitest`, `Firebase Emulator Suite`, `Playwright`), `Vite Build` (`0 erros`) e `17` Cloud Functions validados.

  - **Blindagem de Infraestrutura Google Cloud & CI 4/4 Verde (16h45 BRT):** GitHub Actions estabilizado (`firebase-tools@15` + Java 21 LTS + `demo-celebre-rules-test`) com **4/4 jobs 🟢**; Web API Key (`AIza...`) restrita a 6 HTTP Referrers oficiais + 26 APIs (incluindo `reCAPTCHA Enterprise API`); Contatos Essenciais configurados (`celebrefesta25@gmail.com`); **Alerta Mensal de Orçamento** criado (`R$ 100` — avisos em 50%/90%/100%); **Recuperação de Desastres do Firestore** ativada (**PITR 7 dias** + **Backup Automático Diário com retenção de 14 dias**).

  - **Diferenciais Pré-Lançamento Web & App Android (16h52 BRT):** Criados **Banner Inteligente de Conexão (`BannerStatusConexao`)** para avisar quedas de internet/reconexão no galpão e app TWA Android + **Guia Interativo de Onboarding "Primeiros 5 Passos" (`CardOnboardingPassos`)** no Dashboard para acelerar ativação de novas contas no trial de 7 dias (zero consultas extras ao Firestore, CSS 100% escopado, zero arquivos CSS congelados alterados), validado com **44/44 testes automatizados** (`25` Vitest + `12` Firebase Rules + `7` Playwright E2E incluindo simulação real offline/online) e publicado em produção (`firebase deploy --only hosting`).

  - **Central de Ajuda Interativa na Topbar (17h03 BRT):** Criado modal `CentralAjudaModal` (100% escopado, Light/Dark Mode e `createPortal`) acoplado ao botão `? Ajuda` em `Topbar.jsx` com busca instantânea, filtros por categoria, 8 guias práticos passo a passo com navegação direta para os módulos e canal oficial de suporte (`suporte@celebrefesta.com.br`), publicado em produção (`firebase deploy --only hosting`) com **44/44 testes automatizados** verdes.

  - **Auditoria & Correção Pré-Teste de Pagamentos (`functions/index.js` — 17h12 BRT):** Encontrados e corrigidos 3 bugs reais antes do teste de produção: removido nome hardcoded em PIX/Boleto (agora envia nome real do pagador), substituído `preapproval_plan_id` fixo por `auto_recurring` dinâmico com o `valorOficial` exato do plano escolhido (mensal/anual) no Cartão de Crédito e adicionado `assinaturaAtiva: true` explícito no `webhookMercadoPago`, com redeploy imediato de `processarPagamento` e `webhookMercadoPago`.

  - **Teste Real Ponta a Ponta & Correção de E-mail de Boas-Vindas + Topbar (17h25 BRT):** Durante o teste real de cadastro em produção, identificado e corrigido mismatch de `tipo` entre `emailTrialService.js` (`boas_vindas_7_dias`) e `enviarEmailTrial` (`boas_vindas`) que retornava `400` e impedia a entrega via Resend (normalização aplicada no backend + nomes canônicos no frontend), além de corrigir `Topbar.jsx` para exibir o nome real do usuário (`nomeExibicao`/`nomeCompleto`) em vez de `"Admin Celebre"`, com deploy imediato (`hosting` + `functions:enviarEmailTrial`).

  - **Correção Aba Assinatura e Uso (Período de Teste) & Autofill Cadastro (18h02 BRT):** Corrigido bug de desestruturação de `obterMelhorContaPorEmail` em `AbaAssinaturaUso.jsx` que fazia contas em teste gratuito exibirem fallback de "Plano Premium R$ 99,90 — Cobrança automática no cartão" e e-mail "-"; agora exibe **Degustação Gratuita VIP (7 dias) — R$ 0,00**, `Nenhum método cadastrado`, `TESTE-7DIAS` e aviso transparente de zero cobrança automática; removidos os 4 cards de consumo do topo da aba a pedido da usuária; blindados `Cadastro.jsx` (`autoComplete` + filtro anti-e-mail em `nomeExibicao`) e `Topbar.jsx`, com deploy em produção (`firebase deploy --only hosting`).

  - **Auditoria & Reconstrução Completa do Ciclo de Assinaturas + Separação Oficial Cortesia VIP vs Pagante Real (19h15 BRT):** Implementada diferenciação completa ponta a ponta entre **🎁 Cortesia VIP / Presente (Admin)** (`R$ 0,00`, sem cobrança automática, sem cartão fictício, excluído do KPI `PAGANTES` e do MRR) e **💳 Assinatura Paga Real (Mercado Pago)** (`idPagamento`/`subscriptionId` + `isCortesia: false, origemAssinatura: 'mercadopago'`) em `periodoTesteUtils.js` (`verificarSeEhCortesia` — **27/27 testes Vitest**), `ControleGeral.jsx`, `AbaFaturamentoAdmin.jsx`, `AbaAssinaturaUso.jsx`, `GerenciarPagamento.jsx` e `functions/index.js`; além de restauração automática de datas antigas cruzando Firebase Auth + `configuracoes_empresa` + equipe vinculada em `sincronizarContasAuth` e `ControleGeral.jsx`.

### 📍 Ponto de Retomada para a Próxima Sessão
- **Página para continuar trabalhando:** **Controle Geral & Moderação Master** (`src/pages/Admin/ControleGeral.jsx`) — ainda existem ajustes e melhorias pendentes para finalizarmos nesta tela e no fluxo de assinaturas/cortesias.
- **Próximos passos na sequência:**
  1. Concluir os ajustes pendentes na página **Controle Geral** junto com a usuária.
  2. Executar o **teste real ponta a ponta** de criação de nova conta (validar chegada do e-mail de boas-vindas Resend) + pagamento PIX/Cartão Mercado Pago + e-mail de confirmação.
  3. **A partir de 31/12/2026 (48h):** Conferir tráfego verificado em **Firebase Console → App Check → APIs** e ativar **Aplicar (Enforce)** no Firestore e Storage.

  - **Redesign Executivo Slim, Calmo & Matemática Exata no Controle Geral (30/12/2026 — 09h47 BRT):** Refatoração completa de `ControleGeral.jsx` e `ControleGeral.css` (100% escopado em `.cg-wrapper`, 0 CSS congelados alterados): economizados `~220px` verticais no topo (header slim de 1 linha com `Sincronizar Auth` + `Atualizar` agrupados, removida a barra redundante de toggle KPI, toolbar de busca+filtros em 1 linha única), eliminados conflitos visuais de cor com temas dinâmicos, matemática 100% fechada separando empresas reais de Super Admin e funcionários vinculados (`+X eq.` / `+X VIP`), limpeza automática de `idPagamento`/`subscriptionId` ao conceder Cortesia VIP e tabela 6 colunas `table-layout: fixed` zero-overflow, publicado em produção (`https://celebrefesta.com.br`).

  - **Unificação Pixel-a-Pixel das 3 Abas do Controle Geral & Nova Galeria Boutique do Moodboard (30/12/2026 — 10h15 BRT):** Todas as 3 abas (**Empresas & Assinaturas**, **Faturas & Auditoria** e **Acervo Global do Moodboard**) agora compartilham a mesma geometria exata (`60px` KPIs em `repeat(6, minmax(0, 1fr))`, toolbar única `58px` com busca generosa + bandeja segmentada tátil, ações primárias no mesmo slot do header superior e zero animação/salto na transição). Na aba **Moodboard**, eliminada a barra dupla de sub-abas, integrado o filtro `Privados` e `Ícones SVG` na mesma bandeja e criada uma galeria boutique respirável (`minmax(225px, 1fr)`, preview `162px` clicável para edição rápida com zoom suave, badges glassmorphism e cards dark-dourados para vetores SVG), publicado em produção (`https://celebrefesta.com.br`).

  - **Moodboard Estúdio Pro, Upload em Lote Multi-PNG, Removedor de Fundo com IA & Portais Mobile (30/12/2026 — 11h10 BRT):** Todos os modais do Controle Geral foram portados para `document.body` dentro de `.cg-portal-root` (centralização real e responsividade mobile completa). Adicionados **Upload em Lote (até 25 PNGs)** com detecção automática de cor predominante, **Removedor de Fundo com IA (`@imgly/background-removal` WASM lazy-loaded + Desfazer)** no Estúdio e no Lote, **Ações em Lote com Checkboxes** (dock flutuante para Tornar Oficial, Mudar Categoria ou Excluir) e **Filtro de Curadoria** (itens sem cor, em `Outros` ou com nomes brutos). Também removido o warning de preload do `/landingpage-hero.jpg` fora da Home (`public/boot-init.js`).

  - **Consistência Cortesia VIP vs Pagante Real + Data de Cadastro Inalterável & Cartório Anti-Burla (30/12/2026 — 12h15 BRT):** Corrigida a leitura de `obterMelhorContaPorEmail` e removidos fallbacks falsos de `"Cartão de Crédito"` / `"Cobrança Recorrente Mercado Pago"` em `Configuracoes.jsx` e `AbaAssinaturaUso.jsx`. Blindada a `Data de Cadastro` como `🔒 Inalterável` no admin e no `firestore.rules` (`dataCadastro`, `criadoEm`, `createdAt`, `isCortesia`, `origemAssinatura`, `dataAtivacaoVip` bloqueados contra edição pelo cliente + cartório permanente imutável `registros_emails` e `registros_documentos` impedindo burlar 7 dias de teste recriando conta com mesmo E-mail ou CPF/CNPJ — **14/14 testes verdes** no Firebase Rules Emulator).

  - **Novo Modal "Gestão Financeira & Planos" & Gerador de Link de Pagamento Oficial Mercado Pago (30/12/2026 — 13h47 BRT):** Redesenhado o modal do cliente no Controle Geral para foco 100% financeiro sem barra de rolagem nem espaço vazio (faixa superior compacta de identidade + 4 modos exclusivos `Cortesia VIP / Pagante Real / Em Teste / Bloqueado` + seletor explícito de plano na Cortesia VIP com chip `Manter anterior` + resumo financeiro e nota interna alinhados + gaveta opcional recolhida para dados cadastrais). Implementada a Cloud Function Gen 2 **`gerarLinkPagamentoAdmin`** (autenticação Super Admin via `verificarAuth` + `isSuperAdminToken`, preço oficial do servidor, expiração em 7 dias `-03:00`, Checkout Pro com PIX/Cartão/Boleto e ativação automática via `webhookMercadoPago`) com botões **Copiar Link**, **Enviar no WhatsApp** e **Abrir**, publicada e sincronizada no GitHub (`origin/main`).

### 📍 Ponto de Retomada para a Próxima Sessão
- **Página para continuar trabalhando:** **Controle Geral & Moderação Master** (`src/pages/Admin/ControleGeral.jsx`)
- **Próximos passos na sequência:**
  1. Testar o botão **`⚡ Gerar Link`** já corrigido em produção (`https://celebrefesta.com.br`) e confirmar o salvamento da linha titular do `Teste Celebre` (`testecelebre@hotmail.com`) como Cortesia VIP.
  2. Executar o **teste real ponta a ponta** de criação de nova conta (validar chegada do e-mail de boas-vindas Resend) + pagamento PIX/Cartão Mercado Pago + e-mail de confirmação.
  3. **⏰ Lembrete a partir de 31/12/2026 (14h30 BRT — 48h):** Conferir tráfego verificado em **Firebase Console → App Check → APIs** e ativar **Aplicar (Enforce)** no Firestore e Storage.

> **⏱️ Última atualização:** 30/12/2026 — 13h47 (BRT)  
> **✍️ Consolidação e Fusão Executiva por:** Antigravity AI — Workspace CELEBRE02  
