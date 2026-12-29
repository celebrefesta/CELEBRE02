# Lagune History

## Closed findings

### Unauthenticated administrative and destructive Cloud Functions

- **Classification:** Critical
- **Category:** Missing Authentication for Critical Function (CWE-306)
- **What it is:** Endpoints HTTPS administrativos e destrutivos — incluindo exclusão de usuários do Firebase Auth, cancelamento de assinaturas no Mercado Pago, sincronização em massa de contas e um endpoint temporário de auditoria de um cliente específico — executam ações privilegiadas sem exigir nem validar o Firebase ID Token de quem chama.
- **Closed:** 2026-12-28

### Unauthenticated open mail relay and HTML injection in email endpoints

- **Classification:** High
- **Category:** Missing Authentication and Improper Output Neutralization in Email Relay (CWE-306)
- **What it is:** Múltiplos endpoints HTTPS de disparo de e-mail aceitam requisições `POST` sem autenticação e enviam mensagens usando o remetente oficial `seguranca@celebrefesta.com.br`; o endpoint de notificação automática aceita destinatário, assunto e corpo HTML arbitrários no modo de disparo direto, e os demais templates interpolam campos vindos do cliente sem escape HTML.
- **Closed:** 2026-12-28

### Cross-tenant data hijack via writable tenant membership fields in Firestore rules

- **Classification:** High
- **Category:** Incorrect Authorization / Multi-Tenant Isolation Bypass (CWE-863)
- **What it is:** A função auxiliar `souDonoOuFuncionario` nas regras do Firestore autoriza acesso completo aos dados de qualquer empresa com base nos campos `usuarios/{uid}.tenantId` e `equipe/{uid}.empresaId`, mas as regras dessas duas coleções permitem que o próprio usuário logado escreva livremente em seu documento sem bloquear a alteração desses identificadores de empresa.
- **Closed:** 2026-12-28

### Client-side subscription self-promotion in Firestore user rules

- **Classification:** High
- **Category:** Improper Access Control / Privilege Escalation (CWE-269)
- **What it is:** As regras do Firestore permitem que qualquer usuário autenticado edite todos os campos do próprio documento em `usuarios`, incluindo campos financeiros e de controle de acesso como `plano`, `planoId`, `assinaturaAtiva`, `statusAssinatura`, `statusConta`, `dataFimTeste` e `dataProximaCobranca`, nos quais a proteção de rotas do frontend se baseia.
- **Closed:** 2026-12-28

### Cross-tenant exposure in unrestricted Firestore collections and re-signable contracts

- **Classification:** High
- **Category:** Missing Authorization / Broken Access Control (CWE-862)
- **What it is:** Algumas coleções do Firestore aceitam leitura ou escrita por qualquer usuário logado sem validar o dono da empresa (`financeiro_recorrentes`, `solicitacoes_lgpd` e leitura de `moodboard_elementos`), coleções públicas permitem criação anônima sem limites de esquema (`registros_documentos`, `locacoes` via catálogo público e `clientes` via auto-cadastro), a coleção `contratos` permite sobrescrever campos de assinatura anonimamente sem checar se o contrato já foi assinado, e a regra de `projetos_moodboard` está duplicada.
- **Closed:** 2026-12-28

### Client-controlled payment amount in checkout endpoint

- **Classification:** High
- **Category:** Reliance on Untrusted Inputs in a Security Decision (CWE-807)
- **What it is:** O endpoint de processamento de pagamento não exige autenticação do usuário logado, aceita `userId` diretamente do corpo da requisição e repassa o valor `transaction_amount` enviado pelo navegador diretamente para gerar cobranças PIX e Boleto no Mercado Pago, sem conferir o preço oficial do plano na coleção `planos`.
- **Closed:** 2026-12-28

### Unauthenticated user and login-provider enumeration endpoints

- **Classification:** Medium
- **Category:** Observable Discrepancy / Account Enumeration (CWE-204)
- **What it is:** Endpoints públicos permitem consultar sem autenticação se qualquer endereço de e-mail está cadastrado no Firebase Auth ou nas coleções `usuarios` e `equipe`, revelando também se a conta usa apenas login Google ou senha, além de disparar e-mails de redefinição sem limitação de taxa.
- **Closed:** 2026-12-28

### Unrestricted CORS and missing browser security headers

- **Classification:** Low
- **Category:** Permissive Cross-domain Policy and Missing Security Headers (CWE-942)
- **What it is:** Todas as Cloud Functions HTTPS usam `cors({ origin: true })`, permitindo requisições cross-origin de qualquer domínio da internet, enquanto a configuração do Firebase Hosting define apenas cabeçalhos de cache e `Content-Type` sem cabeçalhos defensivos (`Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` e `Content-Security-Policy`).
- **Closed:** 2026-12-28

### CSV formula injection in Excel spreadsheet exports

- **Classification:** Medium
- **Category:** Improper Neutralization of Formula Elements in a CSV File (CWE-1236)
- **What it is:** As rotinas de exportação de relatórios para arquivos `.csv` voltados ao Excel escrevem campos controlados por usuários (nomes de clientes, nomes de empresas, e-mails, categorias, descrições e detalhes) diretamente nas células sem neutralizar prefixos de fórmula (`=`, `+`, `-`, `@`, tabulação ou quebra de linha).
- **Closed:** 2026-12-28

### Polynomial and amplified regular expressions prone to ReDoS

- **Classification:** Medium
- **Category:** Inefficient Regular Expression Complexity / ReDoS (CWE-1333)
- **What it is:** O verificador determinístico de expressões regulares do Lagune comprovou padrões vulneráveis a retrocesso polinomial (grau 2) e amplificação acima do limite em validações, parsing de texto, endereços, limpeza de URLs e extração de SVG no frontend.
- **Closed:** 2026-12-28

### Predictable protocol identifier generation with non-cryptographic randomness

- **Classification:** Medium
- **Category:** Use of Insufficiently Random Values (CWE-330)
- **What it is:** A geração do número de protocolo oficial de exclusão de conta LGPD no backend utiliza `Math.random()` em vez de um gerador criptograficamente seguro (`crypto.randomInt` / `crypto.randomBytes`).
- **Closed:** 2026-12-28

### Android signing keystores and credentials tracked in Git

- **Classification:** Critical
- **Category:** Exposure of Private Personal Information / Sensitive Cryptographic Key in Version Control (CWE-312)
- **What it is:** Quatro arquivos de chave privada Android (`signing.keystore`) e seus respectivos arquivos de senhas e aliases (`signing-key-info.txt`), além de scripts auxiliares contendo credenciais literais de geração de pacote Android, estão rastreados no controle de versão Git.
- **Closed:** 2026-12-28

### Unsanitized SVG and print-window HTML injection sinks

- **Classification:** Medium
- **Category:** Cross-site Scripting (CWE-79)
- **What it is:** Componentes de Moodboard e do painel administrativo injetam strings SVG vindas do Firestore via `dangerouslySetInnerHTML` sem sanitização, e diversas telas montam janelas de impressão e visualização de comprovantes com `document.write`, interpolando diretamente nomes, títulos e URLs vindos de dados do banco.
- **Closed:** 2026-12-28

### Committed scratch build scripts invoking shell commands and third-party stylesheet without SRI

- **Classification:** Low
- **Category:** Inclusion of Functionality from Untrusted Control Sphere and Unneeded Build Scripts (CWE-829)
- **What it is:** Scripts temporários de geração e verificação de pacotes Android mantidos na pasta de rascunhos do repositório invocam `child_process.exec` com comandos de shell, e a página principal carrega a folha de estilo externa do Font Awesome via CDN pública (`cdnjs.cloudflare.com`) sem atributo de integridade criptográfica (`integrity`) nem `crossorigin`.
- **Closed:** 2026-12-28

### Client-side third-party messaging credentials and direct browser API calls

- **Classification:** High
- **Category:** Cleartext Exposure of Third-Party API Credentials to Client (CWE-522)
- **What it is:** O serviço de despacho de notificações no navegador lê credenciais de APIs externas de WhatsApp/SMS (como Account SID e Auth Token do Twilio ou chaves Z-API/Evolution) armazenadas nas configurações da empresa e realiza chamadas HTTP autenticadas diretamente do frontend.
- **Closed:** 2026-12-28

### Unbounded file uploads with raw filenames and missing versioned Storage rules

- **Classification:** Medium
- **Category:** Unrestricted Upload of File with Dangerous Type (CWE-434)
- **What it is:** Várias telas enviam arquivos do usuário diretamente para o Firebase Storage (`whatsapp_anexos`, `comprovantes`, `aso_pdfs` e imagens de acervo/perfil), em parte concatenando o nome original `file.name` sem sanitização uniforme de nome, tipo real ou tamanho, e não existe arquivo `storage.rules` versionado no projeto para garantir restrições no servidor.
- **Closed:** 2026-12-29

### Hardcoded Resend API key exposed in frontend bundle and backend fallbacks

- **Classification:** Critical
- **Category:** Use of Hard-coded Credentials (CWE-798)
- **What it is:** A chave de produção da API do Resend está codificada diretamente em seis serviços do frontend (reconstruída em tempo de execução e enviada no cabeçalho `Authorization` pelo navegador, inclusive via proxy local de desenvolvimento) e repetida como fallback fixo em múltiplos blocos do backend serverless.
- **Closed:** 2026-12-29

### Hardcoded Mercado Pago production token in backend and legacy frontend script

- **Classification:** Critical
- **Category:** Use of Hard-coded Credentials (CWE-798)
- **What it is:** O Access Token de produção do Mercado Pago (`APP_USR-...`) está gravado em texto puro diretamente na inicialização do cliente de pagamento no backend e também em um script auxiliar deixado dentro da pasta de código-fonte do frontend.
- **Closed:** 2026-12-29

### Unverified and non-idempotent Mercado Pago webhook processing

- **Classification:** High
- **Category:** Insufficient Verification of Data Authenticity and Replay Abuse (CWE-345)
- **What it is:** O endpoint de webhook do Mercado Pago não verifica a assinatura criptográfica `x-signature`, aceita a ação pública `sincronizar_manual` sem autenticação e não registra quais IDs de pagamento já foram processados; ao receber novamente um pagamento já aprovado cuja data de vencimento atual já esteja no futuro, o cálculo soma mais um mês ou ano sobre o vencimento existente.
- **Closed:** 2026-12-29

### Dependency lockfiles executing package install scripts

- **Classification:** Low
- **Category:** Supply Chain Hardening Advisory (CWE-829)
- **What it is:** Os arquivos de lock de dependências do frontend e das Cloud Functions incluem pacotes que executam scripts automáticos durante a instalação (`@firebase/util`, `core-js`, `esbuild`, `fsevents` e `protobufjs`).
- **Closed:** 2026-12-29
