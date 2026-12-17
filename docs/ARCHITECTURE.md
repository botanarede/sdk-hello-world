# Arquitetura e categorias de tecnologia

Desenho para um ambiente saudável e sustentável de evolução da SDK, com
agente contribuidor delegado e exposição segura do playground.
Pesquisa de práticas de mercado feita em 2026-12-16.

## Categorias

### 1. Orquestração de agentes (transporte assíncrono)
- O orquestrador aceita a tarefa rápido e devolve um id de run; o cliente
  faz polling do estado a cada 20–30s com deadline total. Nenhuma conexão
  fica aberta tempo suficiente para o timeout de ~120s de um proxy na frente
  (por exemplo o 524 do Cloudflare).
- Approval gates aprovam uma ação vinculada (diff/comando exato, destino,
  expiração), nunca um "sim" genérico. Merge e deploy de produção nunca são
  automáticos.
- Idempotência por tarefa (repo + issue + tentativa) e 1 run ativo por
  issue/branch, para retry não duplicar PR.

### 2. Sandbox e credenciais do agente
- A fronteira é o ambiente, não o prompt: usuário/container dedicado por run,
  worktree descartável, egress por allowlist (GitHub, registry, provedor de
  LLM), sem credenciais ambientes herdadas.
- A conta do agente é identidade de serviço: 2FA, sem admin, acesso só aos repos
  da tarefa e pelo tempo da tarefa. Médio prazo: GitHub App próprio, com
  permissões finas e tokens de instalação curtos.
- Conteúdo de issue/repo é entrada não confiável (prompt injection): o pacote
  da tarefa é montado pelo orquestrador, não pelo agente.

### 3. Colaboração GitHub
- `main` com ruleset: PR obrigatório, aprovação de outra pessoa que não o
  último pusher, CODEOWNERS, status checks obrigatórios, sem force-push.
  Verificar entitlement do plano para repo privado antes de depender disso.
- Agente como colaborador externo com Write só no repo da tarefa; branches
  `agent/<issue>-<slug>`; nunca aprova o próprio PR nem faz merge.
- PR para `botanarede/sdk` exige motivação, impacto nos clientes existentes,
  testes e nota de compatibilidade/semver.

### 4. Distribuição da SDK para o consumidor
- Alvo: `@botanarede/sdk` publicado no GitHub Packages (privado) pela CI da
  SDK em tag de release; consumidor com pin exato e lockfile commitado.
- Hoje o pacote é `private: true`, não publicado e sem `prepare`: o fluxo é
  build + `pnpm pack` de checkout irmão no commit pinado (ver README).
  Dependência git por branch/tag móvel é proibida; por SHA, só como ponte.
- Este repo é o canário/contrato vivo: smoke build, fixtures de `site.json` e
  bump de SDK em PR separado. Breaking pré-1.0 exige changelog explícito e
  depreciação anunciada antes de remover.

### 5. CI/CD e supply chain
- Actions pinadas por SHA completo, `permissions` mínimas por job, sem
  secrets em CI de PR, deploy só de `main`/tag em environment com aprovação.
- Build do site na CI, artefato imutável identificado por SHA; o host só
  serve arquivos, não builda código de PR.
- Dependabot, secret scanning com push protection e dependency review.

### 6. Hosting em servidor próprio via Cloudflare (alternativa)
- O plano atual publica em hosts estáticos, GitHub Pages primeiro
  (`docs/DEPLOY-STUDY.md` §6.6). Esta seção vale só se um servidor próprio
  voltar a ser opção.
- Cloudflare Tunnel outbound-only (`cloudflared` disca para fora, nenhuma
  porta inbound aberta), origem escutando só em `127.0.0.1`.
- Cloudflare Access na frente enquanto for playground privado; tunnel sem
  Access é site público para quem souber a URL. Tornar público é decisão
  explícita e separada.
- Só arquivos estáticos, usuário read-only separado do agente e do tunnel,
  headers de segurança (CSP, `nosniff`, `Referrer-Policy`,
  `frame-ancestors`), cache longo só em assets com hash e `no-cache` no HTML.
- Releases imutáveis `releases/<sha>` + symlink atômico: rollback em segundos.
  Preview por PR em subdomínio atrás de Access, artefato vindo da CI.

### 7. Operação sustentável
- Infra como código versionada (units systemd/compose, config do tunnel sem
  token, scripts de deploy/rollback), hardening systemd, logs com `run_id` e
  SHA, healthcheck, backup com restauração testada e runbook curto.
- `out/version.json` expõe SDK + commit servidos, para diagnóstico rápido.

## Fases

0. Verificações: plano GitHub, domínio, inventário do ambiente do agente.
1. Repo consumidor + CI de build/smoke com SDK pinada. Gate: build verde do zero.
2. Hosting: estático read-only + Tunnel + Access + rollback testado.
   Gate: anônimo negado, inbound fechado, `version.json` correto.
3. Delegação piloto: Write temporário à conta do agente só aqui, 1 issue
   pequena via orquestrador assíncrono, PR revisado. Gate: diff limpo, testes verdes.
4. SDK: repetir em `botanarede/sdk` com checks reforçados; canário verde com
   a versão candidata antes do merge.
5. Sustentação: rotação de tokens, revisão mensal de acessos, migração para
   GitHub App e publicação com provenance quando a SDK sair do privado.
