# Política de Segurança — Celebre Festas & Decorações

## Relatando uma Vulnerabilidade

A segurança dos dados das locadoras e de seus clientes é prioridade máxima na **Celebre Tecnologia e Sistemas LTDA** (CNPJ 29.385.979/0001-45).

Se você identificar qualquer vulnerabilidade de segurança ou exposição indevida de dados:

- **Não** abra uma *issue* pública no repositório.
- Envie um relato detalhado para **celebrefesta25+suporte@gmail.com** com o assunto `[SEGURANÇA] Relato de Vulnerabilidade`.
- Inclua os passos para reprodução, impacto estimado e URLs afetadas.

## Escopo de Proteção Ativa

- Isolamento multi-tenant via `firestore.rules` e `storage.rules` (bloqueio padrão *deny-by-default*).
- Autenticação obrigatória (`verifyIdToken`) e segredos gerenciados exclusivamente via Google Secret Manager nas Cloud Functions Gen 2.
- Cabeçalhos HTTP de blindagem (`CSP` estrito sem `unsafe-inline` em scripts, `HSTS preload`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`).
- Verificação contínua via GitHub Actions CI, Dependabot e Lagune AI.
