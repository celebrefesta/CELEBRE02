# Celebre Security Charter

## Principles

### I. Segredos e chaves nunca vivem no código, no navegador ou no histórico Git

Nunca armazene chaves de API, tokens de pagamento, credenciais de provedores externos ou chaves de assinatura Android (`.keystore` e senhas) no código-fonte, no bundle enviado ao navegador ou no histórico do Git. Sempre carregue segredos exclusivamente no servidor a partir de um gerenciador de segredos seguro (como o Firebase Secret Manager) e rotacione imediatamente qualquer credencial exposta.

- Why: Qualquer chave embutida no frontend ou versionada no Git pode ser extraída em segundos, permitindo cobranças indevidas, envio de e-mails fraudulentos em nome do domínio oficial, comprometimento de assinatura do aplicativo ou invasão total das contas integradas.

### II. Isolamento rigoroso entre empresas (Multi-Tenant) garantido no servidor

Sempre valide no servidor (regras do Firestore, Storage e Cloud Functions) que cada usuário autenticado acessa, cria, edita ou remove apenas dados pertencentes à própria empresa (`tenantId` / `empresaId`). Nunca permita que um usuário altere por conta própria seu vínculo de empresa (`tenantId`, `empresaId`) ou papel (`role`), e nunca confie apenas em filtros feitos na tela.

- Why: Sem travas no servidor sobre vínculos de empresa e permissões por coleção, um usuário comum pode redirecionar sua própria conta para outro `tenantId` e ler, adulterar ou apagar acervo, clientes, contratos e registros financeiros de empresas concorrentes.

### III. Toda ação sensível ou administrativa verifica identidade e autoridade no servidor

Sempre exija e valide no servidor o token de autenticação (Firebase ID Token) e o nível de autorização (dono do recurso ou Super Admin) em todos os endpoints HTTPS que criam, consultam, modificam ou excluem contas, assinaturas, configurações ou notificações. Nunca confie em `uid`, `userId`, `tenantId` ou e-mail enviados livremente no corpo da requisição para autorizar uma ação.

- Why: Endpoints públicos sem verificação real de identidade permitem que qualquer pessoa na internet exclua contas de clientes ou administradores, cancele assinaturas de terceiros ou extraia listas de usuários cadastrados.

### IV. Preços, assinaturas, cupons e webhooks são decididos exclusivamente pelo servidor

Nunca aceite preços, valores de transação, status de pagamento, prazos de validade ou liberação de planos vindos do navegador ou de escritas diretas do cliente no banco de dados. Sempre consulte o valor oficial do plano no servidor, valide a autenticidade das notificações de pagamento (webhooks) e garanta idempotência para que um mesmo pagamento nunca seja contabilizado mais de uma vez.

- Why: Confiar em valores enviados pelo navegador ou permitir que o cliente altere campos de assinatura possibilita pagar centavos por planos completos, obter acesso gratuito permanente ou estender vencimentos indefinidamente reenviando o mesmo evento de pagamento.

### V. Toda entrada de usuário, vitrine pública ou terceiro é não confiável até ser validada e escapada

Trate todo dado vindo de formulários, catálogo público, auto-cadastro, contratos, uploads, URLs ou serviços externos como potencialmente hostil. Sempre valide formato, limites e esquema antes de persistir, e sempre sanitize ou escape conteúdo antes de renderizar HTML/SVG no navegador, montar janelas de impressão ou compor e-mails.

- Why: Entradas sem validação ou escape abrem brechas para injeção de scripts maliciosos (XSS), falsificação de conteúdo em e-mails oficiais, poluição do banco de dados e sequestro de sessões de administradores ou clientes.

### VI. Superfícies públicas e anônimas têm escopo mínimo, proteção contra abuso e imutabilidade pós-assinatura

Sempre restrinja rotas e coleções acessíveis sem login (catálogo público, auto-cadastro, verificação de conta, redefinição de senha e assinatura digital de contratos) ao estritamente necessário, com proteção contra abuso automatizado (como App Check e limitação de taxa) e respostas que não revelem informações privadas de contas. Contratos digitais nunca podem ter seus dados de assinatura sobrescritos após concluídos.

- Why: Superfícies públicas sem controle de abuso e travas de estado permitem inundação do banco de dados, enumeração de clientes cadastrados, disparo em massa de e-mails e adulteração posterior de contratos já assinados.

### VII. Canais de comunicação oficiais e uploads de arquivos são autenticados e limitados

Nunca exponha envio livre de e-mails (open relay) ou credenciais de mensageria (Resend, WhatsApp, SMS) no navegador. Sempre dispare notificações pelo servidor usando modelos controlados para usuários autorizados, e sempre imponha regras de segurança no armazenamento de arquivos (Storage) restringindo acesso por empresa, tipos permitidos e tamanho máximo.

- Why: Um disparador aberto permite campanhas de phishing usando a reputação do domínio oficial da plataforma (levando ao bloqueio do domínio), enquanto armazenamento sem regras expõe comprovantes, documentos e fotos privadas ou permite hospedagem abusiva de arquivos.

### VIII. Proteção de dados pessoais (LGPD) e defesa de transporte no navegador

Sempre proteja dados pessoais (clientes, solicitações LGPD, comprovantes e logs) com acesso restrito ao titular ou responsável autorizado, garantindo exclusão definitiva verificável quando solicitada. Sempre aplique cabeçalhos HTTP de segurança no Hosting e restrinja políticas de CORS exclusivamente às origens autorizadas da aplicação.

- Why: Exposição indevida de dados pessoais gera risco legal e perda de confiança (LGPD), enquanto a ausência de cabeçalhos de segurança e CORS aberto facilita ataques de clickjacking, roubo de sessão e chamadas indevidas a partir de sites maliciosos.

### IX. Endpoints de depuração, rotinas temporárias e artefatos internos nunca vão para produção

Nunca mantenha funções de suporte pontual, rotas de teste ou dados de depuração ativos em produção após sua finalidade imediata, e nunca suba arquivos temporários ou pacotes de assinatura ao controle de versão.

- Why: Código temporário esquecido em produção costuma ignorar autenticação e validações padrão, criando portas dos fundos silenciosas que expõem dados reais de clientes.

## Baseline discipline

Lagune holds this charter, every principle, every time. A principle is not suspended because a control looks small, familiar, or unlikely to be hit. This is not a judgement call.

### Only the controls the project needs

Lagune recommends and applies only the controls this project's context calls for. A control the project does not need is never added for completeness, and a generic checklist is not thoroughness. Every later phase acts on what the system actually does, never on what it might hypothetically do.

- Why: effort spent on risks the project does not have buries the risks it does have. Fewer, right-sized controls are easier to apply, prove, and keep true than a checklist no one finishes.

### Prefer the simplest vetted control

When a control is needed, reach for the safest option already proven, in order: a control this project already has, then a platform or framework built-in, then a well-maintained vetted library, and only then custom code. Never hand-roll a security primitive (cryptography, escaping, authentication, sessions) that a vetted standard already provides. A new dependency is new attack surface, justified and not assumed. Code, an endpoint, or a feature the project does not use is attack surface too, so removing it is itself a control.

- Why: hand-rolled security is where subtle, unaudited bugs live, and a second control duplicating an existing one is the one that gets forgotten and drifts. Boring, standard controls are easier to audit and harder to get wrong, and less surface is less to defend.

### When a control seems skippable

A control is held even when a reason to skip it feels reasonable:

- "Too small to need a control": small gaps are where breaches start.
- "Already handled elsewhere": assumed coverage is exactly how gaps hide.
- "Unlikely to be hit": attackers target the path no one is watching.
- "It works, ship it": working and safe are different claims, and the charter requires both.

## Governance

- Este charter orienta todas as decisões de segurança em cada fase do Lagune (`detect`, `plan`, `harden`, `verify` e `/lagune`), e toda alteração nos princípios deve ser revisada e aprovada pela responsável pelo sistema Celebre.
- Alterações de segurança que impactem autenticação, regras de banco ou produção só são aplicadas e publicadas com validação prévia, preservando a estabilidade do aplicativo em produção e a blindagem visual definida em `.agents/AGENTS.md`.
- O charter cobre apenas decisões e garantias de segurança que ferramentas determinísticas (como linters) não conseguem assegurar sozinhas.

Version: 1.0.0 | Ratified: 2026-12-28
