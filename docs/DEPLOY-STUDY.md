# Estudo: deploy da SDK em GitHub Pages, Cloudflare Pages e Netlify

Data: 2026-12-16. Entregável: inventário da VPS do Hermes + avaliação da
abordagem de transformar deploy em funcionalidade da SDK, com implementação
**lateral** (sem tocar no que já funciona), no padrão BMAD do projeto.

## 1. Inventário da VPS do Hermes (run assíncrono, somente leitura)

Run `run_2b5da78606164d668dd6a6f99d68154e` via `POST /v1/runs` + polling:
criado, rodou e completou em ~80s sem erro 524. O transporte está provado
para tarefas reais.

- Ubuntu 22.04 LTS x86_64, 4 vCPUs, 15 GiB RAM (13 livres), 54 GiB de disco
  livres. Node v22.23.5, pnpm 12.15.0, git 2.34.1, gh 2.4.0 (antigo).
  Corepack não instalado (o scaffold pede `corepack pnpm`; na VPS, usar
  `pnpm` direto ou habilitar corepack).
- Conta `gh` logada: `ralecabgames`. Vê `botanarede/sdk-hello-world`
  (colaborador write), **não** vê `botanarede/sdk` — correto pelo princípio
  de acesso mínimo; acesso à SDK só quando uma delegação nela for aprovada.
- Docker e systemd ativos; `cloudflared` ativo com tunnel para
  `hermes.botanarede.com.br` e `hermes-api.botanarede.com.br`; nginx ativo
  escutando em `0.0.0.0:9119`; sshd público; porta `0.0.0.0:8086` de processo
  não identificado pelo agente.
- Hospedar estático atrás de Tunnel + Access seria viável, mas exige
  credencial Cloudflare (ingress + Access) que o Hermes não tem — e, pela
  avaliação abaixo, **não é o caminho**: a VPS é ambiente de execução do
  agente, não produto de hosting.

### Alertas de segurança do inventário

- O usuário do agente tem **sudo passwordless** e grupo `docker`
  (equivalente a root). Isso contradiz a afirmação anterior do Hermes de
  "sem sudo" e significa que qualquer código executado num run (inclusive
  `postinstall` de dependência) tem a máquina inteira. Antes de delegar
  implementação com acesso a repo, tratar: usuário dedicado sem sudo/docker
  para runs, ou container por run, egress por allowlist.
- nginx em `0.0.0.0:9119` e `8086` desconhecida merecem conferência: o
  desenho alvo é origem só em `127.0.0.1` atrás do tunnel.

## 2. Avaliação da abordagem: deploy como funcionalidade da SDK

**Veredito: sim, e é melhor que VPS/Tunnel.** Deploy é exatamente a
capacidade que falta para a SDK ser produto: hoje o README diz "a CLI não
faz deploy, suba `out/` com a ferramenta do seu host" e
`docs/deploy-static.md` lista o que o host precisa fazer (clean URLs, 404,
headers do manifest, redirects) — ou seja, o contrato já existe em
`out/cms-release.json`, falta quem o execute por plataforma. Provar nos três
alvos com o site real da Bota na Rede transforma o hello-world em vitrine e
canário ao mesmo tempo.

### A restrição que molda o desenho: a regra de API do pacote

O README da SDK estabelece: para API/host, o pacote guarda **só contratos**;
implementações com rede, segredos e adapters de host **nunca** entram no
pacote, e `pnpm verify` impõe isso no tarball. Logo, implementação lateral
significa, literalmente, ao lado:

1. **Na SDK (contrato + tradução pura):** novo subpath
   `@botanarede/sdk/deploy` com tipos (`DeployAdapter`, `DeployPlan`,
   `DeployResult`, matriz de capacidades) e geradores puros que traduzem
   `cms-release.json` para `_headers`/`_redirects` (Cloudflare/Netlify) e
   para o artefato/workflow do GitHub Pages. Sem rede, sem credencial, sem
   dependência nova no núcleo. É o mesmo padrão de `HostPublisher`/
   `HostConfigWriter`, que hoje são só tipos.
2. **Fora da SDK (execução):** pacote irmão `@botanarede/deploy` (repo
   próprio ou `packages/` fora do tarball publicado) com os três adapters
   que falam com as plataformas e um comando `botanarede-deploy` (ou plugin
   da CLI). Credenciais vivem só em secrets de CI, referenciadas por nome.
3. **No consumidor (este repo, virando o site da Bota na Rede):** `site.json`
   é o documento do tenant; `deploy.json` declara alvos/domínios; o CI builda
   **uma vez** e publica o mesmo artefato nos três, com smoke pós-deploy.
   A home referencia as funcionalidades e linka os três deploys — prova viva.

Se um dia o dono quiser deploy dentro da CLI principal, é decisão de mudar a
regra de API com ADR — não é pré-requisito para nada aqui.

### Comparativo dos alvos (fontes oficiais, dez/2026)

| Critério | GitHub Pages | Cloudflare Pages | Netlify |
|---|---|---|---|
| Deploy em CI | Actions oficiais + OIDC, **sem segredo** | Wrangler + token escopado Pages:Edit | CLI + PAT amplo (elo fraco) |
| Preview por PR | ✗ | ✓ branch + alias + Access opcional | ✓ preview/alias |
| `_headers` (CSP do manifest) | ✗ (só meta parcial) | ✓ | ✓ |
| Redirects | ✗ | ✓ | ✓ (mais rico) |
| 404 customizado | ✓ | ✓ | ✓ |
| Base path | `/<repo>/` sem domínio | `/` | `/` |
| Rollback | redeploy | instantâneo (retenção 30d) | instantâneo, atômico |
| Free | 1GB/100GB soft; site sempre público; cláusula contra SaaS comercial | 500 deploys/mês | 300 créditos; produção = 15/deploys (~20/mês) |
| Papel | vitrine/prova | **produção principal** | espelho e prova de portabilidade |

Consequências práticas:

- **Mesmo artefato, com uma variante:** com domínio customizado nos três, o
  artefato é idêntico. Sem domínio, GitHub Pages exige base `/sdk-hello-world/`
  e `baseUrl` de build por destino (sitemap/canonical) — parâmetro de build,
  nunca constante do `site.json`.
- **Capacidades declaradas, nunca fingidas:** no GitHub Pages os headers de
  segurança do manifest não são aplicados; o plano de deploy avisa isso em
  vez de fingir. CSP via `<meta>` é fallback parcial.
- **Preview só em Cloudflare/Netlify**; GitHub Pages é só produção.
- **Netlify pune CI que publica a cada merge** (créditos): produção nele pode
  ser em tag/release ou com gate manual, mantendo preview em PR.
- **Smoke pós-deploy é parte do contrato:** `/` 200, `/version.json` com SHA
  e versão da SDK esperados, asset com hash + cache imutável, 404 real com
  página customizada, headers onde suportado. Falha em produção dispara
  rollback onde houver e alerta onde não houver.

## 3. Garantias anti-regressão (PRs na SDK não atrapalham os outros stories)

1. **Superfície nova, zero toque no existente:** subpath novo
   `@botanarede/sdk/deploy`; nenhum export atual muda, nenhum arquivo de
   render/schemas/registry/components é alterado. PR que tocar nesses
   caminhos está fora do escopo da epic e volta.
2. **Gate de fronteira estendido:** `pnpm verify` ganha
   `verify-deploy-boundary` provando que o subpath novo não importa rede,
   `fs` de escrita fora do plano, nem credencial — a regra de API continua
   imposta por máquina, não por revisão.
3. **Golden tests do artefato:** fixtures de `cms-release.json` →
   `_headers`/`_redirects` esperados, byte a byte. E snapshot do `out/` do
   canário antes/depois: se o deploy mudar um byte do site gerado, o teste
   acusa.
4. **Canário consumidor:** este repo pinado na versão candidata builda e faz
   smoke antes do merge na SDK; bump de SDK aqui é PR separado.
5. **PRs pequenos e empilháveis por story**, branch `epic/deploy` com PRs
   filhos ou PRs diretos pequenos na `main` com checks obrigatórios
   (typecheck, lint, test, build, verify) e revisão humana. Sem flag de
   runtime: código novo só executa quem importa o subpath novo.
6. **Versionamento da casa:** patch bump + linha no CHANGELOG, sem breaking.
   Reversão é `git revert` do PR da story — nada mais depende dele.
7. **Credenciais fora da SDK e fora do `site.json`:** nomes padronizados de
   secrets no CI do consumidor; GitHub Pages sem segredo (OIDC); token
   Cloudflare escopado e com expiração; PAT Netlify em usuário robô dedicado.
8. **Delegação com o mesmo protocolo:** Hermes implementa story por vez, em
   branch `agent/<issue>-<slug>`, PR revisado, nunca merge. Acesso dele à
   `botanarede/sdk` só é concedido quando a primeira story da SDK for
   delegada, e retirado se a delegação deixar de ser recorrente.

## 4. Plano por stories (BMAD: persona por task)

- **Story 0 — ADR e contrato** *(Architect + PM)*: ADR "deploy lateral atrás
  de contrato", tipos `DeployAdapter`/capacidades/plano/resultado, matriz de
  capacidades dos três alvos. Gate: revisão do dono; nenhum código de rede.
- **Story 1 — Geradores puros** *(Dev + QA)*: `cms-release.json` →
  `_headers`/`_redirects`/plano GitHub Pages, golden tests,
  `verify-deploy-boundary`. Gate: verify verde, snapshot do canário intacto.
- **Story 2 — Adapter GitHub Pages** *(Dev + DevOps)*: workflow gerado,
  OIDC, environment `github-pages`, aviso de headers não suportados.
  Gate: site no ar a partir do CI deste repo, smoke verde.
- **Story 3 — Adapter Cloudflare Pages** *(Dev + DevOps)*: Wrangler,
  preview por PR com alias, `_headers`/`_redirects`, rollback.
  Gate: preview em PR + produção com headers do manifest conferidos.
- **Story 4 — Adapter Netlify** *(Dev + DevOps)*: CLI, draft/alias em PR,
  produção com gate (créditos), rollback. Gate: idem, com custo registrado.
- **Story 5 — CI três alvos + smoke** *(DevOps + QA)*: build único, deploy
  paralelo por environment, concurrency por alvo, smoke e registro das três
  URLs/IDs, falha parcial reexecutável. Gate: merge publica nos três.
- **Story 6 — Site da Bota na Rede** *(UX + Tech Writer + Dev)*: `site.json`
  institucional (funcionalidades, deploy com links dos três, tenant
  autogerenciado), domínio principal no Cloudflare Pages. Gate: os três
  links vivos na home, smoke verde nos três.
- **Story 7 — Docs e operação** *(Tech Writer + DevOps)*: guia de deploy na
  SDK substituindo o "suba com sua ferramenta", rotação de tokens, runbook
  de rollback, limites de plano. Gate: um consumidor novo publica seguindo
  só o guia.

Ordem pensada para provar cedo com risco mínimo: contrato e geradores não
tocam runtime; GitHub Pages não precisa de segredo; Cloudflare vira produção;
Netlify entra já sabendo o custo.

## 5. O que este estudo não decide (precisa do dono)

- Domínios/hostnames de cada alvo e qual é o canônico da Bota na Rede.
- Contas Cloudflare/Netlify: já existem? Quem cria projeto/site e tokens.
- Produção no Netlify a cada merge, em tag, ou com gate manual (créditos).
- Se `@botanarede/deploy` nasce em repo próprio ou como pacote irmão.
- Endurecer o usuário do Hermes (sudo/docker) antes da primeira delegação
  com escrita na SDK.
