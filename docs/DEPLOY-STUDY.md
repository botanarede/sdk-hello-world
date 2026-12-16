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

> **Validation correction (2026-12-16, owner direction):** item 2 above is
> superseded. The owner decided that the whole deploy capability (pure
> generators **and** the three host adapters) lives in `botanarede/sdk`,
> under its own subpath `@botanarede/sdk/deploy`; there is no
> `@botanarede/deploy` package. This is exactly the "change the API rule with
> an ADR" case of the paragraph above, so that ADR is now a prerequisite
> (Story 0). See §6.1.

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
   > **Validation correction:** "zero touch" is not literally possible. A new
   > subpath must change `package.json` (`exports`, `files`),
   > `tsdown.config.ts` (new entry), `scripts/verify-package.mjs`
   > (`PACKAGE_FILES`, `PACK_ALLOW_LIST`, signature scan),
   > `scripts/verify-boundaries.mjs` (`ENTRY_PATHS`, `SDK_SUBPATHS`, rules),
   > `.github/workflows/ci.yml` (negative checks), `README.md` and
   > `AGENTS.md` (API rule). The rule should read: no existing export,
   > runtime module or test changes behaviour; the files listed above change
   > only to add `deploy`. See §6.2.
2. **Gate de fronteira estendido:** `pnpm verify` ganha
   `verify-deploy-boundary` provando que o subpath novo não importa rede,
   `fs` de escrita fora do plano, nem credencial — a regra de API continua
   imposta por máquina, não por revisão.
   > **Validation correction:** with the adapters inside the SDK, `deploy`
   > does spawn processes (the host CLIs). The gate becomes: process spawn
   > allowed only under `dist/deploy/`, no other entry reaches `deploy`, and
   > `deploy` reads no environment and holds no credential. Extend the two
   > existing scripts instead of adding a third one. See §6.2.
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
   > **Validation correction:** story PRs carry no version bump. A bump is a
   > separate release PR (as `chore(release): 0.1.2 (#11)` on SDK `main`),
   > made only with the owner's explicit approval of the version and the file
   > list. No `v*` tag is pushed (it triggers `.github/workflows/release.yml`).
7. **Credenciais fora da SDK e fora do `site.json`:** nomes padronizados de
   secrets no CI do consumidor; GitHub Pages sem segredo (OIDC); token
   Cloudflare escopado e com expiração; PAT Netlify em usuário robô dedicado.
8. **Delegação com o mesmo protocolo:** Hermes implementa story por vez, em
   branch `agent/<issue>-<slug>`, PR revisado, nunca merge. Acesso dele à
   `botanarede/sdk` só é concedido quando a primeira story da SDK for
   delegada, e retirado se a delegação deixar de ser recorrente.
   > **Validation correction:** the agent works from a fork with Read access,
   > not from a branch with Write access, because branch protection and
   > rulesets are not available on these private repositories (§6.4).

## 4. Plano por stories (BMAD: persona por task)

- **Story 0 — ADR e contrato** *(Architect + PM)*: ADR "deploy lateral atrás
  de contrato", tipos `DeployAdapter`/capacidades/plano/resultado, matriz de
  capacidades dos três alvos. Gate: revisão do dono; nenhum código de rede.
  > **Validation correction:** the ADR now amends the SDK API rule
  > (`README.md` "API rule", `AGENTS.md` "API rule (absolute)", the doc
  > comment of `src/contracts/render/host-adapter.ts`, the comments in
  > `scripts/verify-package.mjs`) and adds the matching cms boundary rule
  > (§6.2). Story 0 also carries the `verify-package.mjs` /
  > `verify-boundaries.mjs` changes, so the gate exists before any adapter
  > code.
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
- ~~Se `@botanarede/deploy` nasce em repo próprio ou como pacote irmão.~~
  **Decided by the owner (2026-12-16):** neither; it lives in
  `botanarede/sdk` as `@botanarede/sdk/deploy` (§6.1).
- Endurecer o usuário do Hermes (sudo/docker) antes da primeira delegação
  com escrita na SDK.

## 6. Validation and answers (Architect + PM, 2026-12-16)

Scope: the owner's four questions of 2026-12-16, checked against the SDK at
`main` `e9759ca` (release 0.1.2) and the platform `botanarede/cms` at `main`
`ec57f75`. Inline corrections above are marked **Validation correction**.
Open owner questions are collected in §6.5.

**Verdict:** the plan holds with the deploy capability inside the SDK, on
two conditions. (1) It needs an ADR that amends the SDK API rule, because
the rule today names host adapters as never part of the package. (2) The
isolation must be enforced by the gates in both repositories, not by review.
For remote agents, use the vendored tarball with its SHA-256 committed in the
consumer repository (the cms pattern), and SDK changes through fork PRs.

### 6.1 Deploy implemented in the SDK (not a separate package, not in cms)

Premise: `@botanarede/sdk/deploy` is an SDK feature for self-hosting users.
The platform never uses it: `botanarede/cms` keeps publishing through its own
private API and release service (Firebase host adapter in the private
`packages/cms-hosting`, per AD-36 in
`_bmad-output/planning-artifacts/architecture/architecture-cms-2026-07-15/ARCHITECTURE-SPINE.md`).

**The conflict to resolve first.** Today the SDK forbids this in four places:

- `AGENTS.md` "API rule (absolute)" and `README.md` "API rule" list "host
  adapters" among implementations that never live in the package.
- `README.md` says "The CLI does not deploy", and the `/operations` row says
  "no host deploy".
- `src/contracts/render/host-adapter.ts`: "host writers and publishers
  implement them outside the SDK".
- `scripts/verify-package.mjs`: "API implementations (`dist/server`,
  `dist/firebase`, host deploy) never ship"; AD-36 also removed `deploy` from
  the old `cms` bin.

So Story 0 is an ADR (owner decision) that narrows, not removes, the rule:
*self-host static deploy adapters that run with the user's own credentials,
under `./deploy` only, never used by the platform, are allowed in the SDK.
Everything else in the API rule stands* (handlers, auth, tenant resolution,
rate limits, secrets, data, mail and the platform host adapters stay out).

**What changes in the study**

| Study item | Under the new assumption |
|---|---|
| §2 item 2, separate `@botanarede/deploy` | Dropped. Adapters live in `src/deploy` of the SDK, shipped as `dist/deploy`. |
| §2 item 1, pure generators | Same content, now in the same subpath `./deploy`, next to the adapters. |
| §2 "deploy in the main CLI needs an ADR" | Now required (Story 0). |
| §3.1 "zero touch" | Corrected inline: the gate and manifest files change to add `deploy`. |
| §3.2 `verify-deploy-boundary` "no network" | Corrected inline: spawn allowed only in `dist/deploy`; extend the existing verify scripts. |
| §3.6 patch bump per story | Corrected inline: no bump in story PRs; release PR with owner approval. |
| §5 "own repo or sibling package" | Answered: neither. |

**What stays:** the comparison table, "same artifact" and "capabilities
declared, never faked", preview only on Cloudflare/Netlify, Netlify credit
gate, post-deploy smoke, golden tests, consumer canary, small stacked PRs,
credentials outside `site.json`, the story order.

**Design recommendations inside the SDK**

- Contract: a small `DeployAdapter` in `src/deploy` (plan, capabilities,
  typed result, never throw), fed by the release manifest
  (`cms-release.json`) that `botanarede build` already writes. Do **not**
  extend `HostPublisher`: its `publishData`, `live` and `HostTarget` (resolved
  "from the tenant record") are the platform's publish shape. Whether
  `HostPublisher` itself stays in the SDK is a Story 22.5 question (§6.5).
- Adapters drive the host's own CLI through the existing `ProcessExecutor`
  port and `node-process-executor` adapter from `/operations`
  (`src/operations/process-executor.ts`), not through `fetch` or a vendor
  SDK. The user installs and pins `wrangler` / `netlify-cli` in their project.
  The SDK adds no dependency (see §6.2).
- GitHub Pages has no SDK network code at all: the SDK generates the
  workflow and the artifact; the upload runs in the consumer's Actions job
  with OIDC (`id-token: write`, `pages: write`).
- CLI: `botanarede deploy` as a subcommand that loads `@botanarede/sdk/deploy`
  with a dynamic import only when invoked, so the `cli` entry graph never
  reaches `deploy` statically (the bin is already excluded from the boundary
  scan, `EXCLUDED_PATHS` in `scripts/verify-boundaries.mjs`). Whether the
  subcommand ships in the first release is an owner choice (§6.5).

**What cannot live in the SDK, and why**

- Credentials and their storage: they belong to the user's environment or CI
  secrets; the SDK must not read, hold or log them (owner rule: no SDK value is
  a security control).
- The consumer's `deploy.json` values (project names, domains, environments)
  and the consumer's workflow secrets: tenant data, kept out by neutrality
  (`scripts/verify-neutrality.mjs`, `TENANT_DENYLIST`).
- Account/project creation and token issuing on Cloudflare/Netlify/GitHub:
  owner-only actions.
- The platform's release, data-release and preview path, its Firebase host
  adapter and every guard detail: they stay in `botanarede/cms` (AD-36 and the
  2026-12-10 platform-contracts note in the same spine file).
- The OIDC token exchange for GitHub Pages: it happens inside the consumer's
  Actions run, not in a package.

### 6.2 Isolation from the platform, with no new security risk

Security stays entirely in the backend (private cms API: auth, tenant
resolution, `can()`, attestation). `./deploy` acts only on the user's own
static output with the user's own credentials; it is not a security control
and must not claim to be one (`README.md` "Security").

**SDK side (all in Story 0, before any adapter code)**

1. **Own subpath.** `package.json`: add `"./deploy"` to `exports` and
   `"dist/deploy"` to `files`; `tsdown.config.ts`: one new entry
   `deploy/index`. This widening of `files` and `PACK_ALLOW_LIST` is made by
   the ADR, in its own reviewed PR; the AGENTS.md rule "never widen the
   `files` list or the allow-list to make it pass" still forbids any other
   widening.
2. **Boundaries** (`scripts/verify-boundaries.mjs`): add `deploy` to
   `ENTRY_PATHS` and `@botanarede/sdk/deploy` to `SDK_SUBPATHS`; add
   `"deploy"` to the forbidden list of every existing rule (root, contracts,
   react, theme, components, operations, cli, render); `deploy` itself may
   reach only `contracts` and `operations`. Shared chunks: the gate must also
   prove that no `dist/*-*.mjs` chunk imported by another entry contains
   deploy code (the `dist/*-*.mjs` allow-list pattern would otherwise accept a
   hoisted chunk).
3. **Pack gate** (`scripts/verify-package.mjs`):
   - `PACKAGE_FILES` and `PACK_ALLOW_LIST`: exact names only, e.g.
     `^dist\/deploy\/index\.(?:mjs|d\.ts)$` plus one pattern per adapter
     file; no `dist/deploy/**` wildcard.
   - `checkPackedPaths`: keep `dist/server` and `dist/firebase` as named
     rejections.
   - `IMPLEMENTATION_SIGNATURES`: unchanged and still applied to
     `dist/deploy` (no `firebase deploy`, no `firebase-admin` /
     `@google-cloud/storage`, no other `@botanarede/*` package). The platform's
     host is never a self-host target.
   - `node:child_process` rule: allowed paths become
     `^dist\/(?:operations|cli|deploy)\/`.
   - `process.env` rule: unchanged, so `dist/deploy` may **not** read the
     environment. The spawned host CLI reads its own token variable from the
     inherited environment (the process adapter already passes
     `{ ...process.env, ...options.env }`), so credentials never pass through
     SDK code.
4. **CI negative checks** (`.github/workflows/ci.yml`). Keep the existing step
   (an implementation file with `firebase-admin` in `dist/operations` must
   fail). Add the same file placed in `dist/deploy` (must fail), a
   `node:child_process` import placed in `dist/render/index.mjs` (must fail),
   a `process.env` read placed in `dist/deploy/index.mjs` (must fail), an
   unlisted `dist/deploy/extra.mjs` (must fail), and a source import of
   `../deploy` from `src/operations` (must fail `verify-boundaries`).
5. **No platform values.** No platform endpoint, header name, tenant id,
   project id or secret in `src/deploy`; covered by `verify-neutrality.mjs`
   (`TENANT_DENYLIST`, credential patterns) and `PACKAGE_DENYLIST`.
6. **No secrets in output.** Adapters return host ids and URLs only; process
   output that is surfaced is redacted with the same credential patterns as
   `CREDENTIAL_PATTERNS` in `scripts/verify-neutrality.mjs` (a copy in
   `src/deploy`, since scripts do not ship) before it reaches a result or log.
   Shortcut: redaction by pattern, upgrade if a host CLI prints a token
   format not covered.

**cms side (one story in `botanarede/cms`, owner-approved)**

- `scripts/verify-boundaries.mjs` in cms already rejects any SDK specifier
  outside `SDK_SUBPATHS` ("reaches the SDK outside its public subpaths"), so
  an import of `@botanarede/sdk/deploy` fails today. Make it explicit: a named
  rule "the self-host deploy subpath is never used by the platform" plus a
  test, so nobody adds `deploy` to that set when syncing it with the SDK
  `exports`.
- With `--frontend-bundles`, also reject `dist/deploy` code in built bundles.

**Dependency footprint.** `./deploy` adds no `dependencies`,
`peerDependencies` or `optionalDependencies` (today only `csstype`, plus
optional React/zod peers). `wrangler` and `netlify-cli` are not declared even
as optional peers: the adapter checks the binary through the executor and
returns a typed "tool missing" result. The cms install and lockfile do not
change, apart from the new tarball integrity line.

**Supply chain.** SDK: `pnpm install --frozen-lockfile` (already in CI),
`--ignore-scripts` and `--provenance` on publish (already in
`release.yml`, used once npm publish resumes), and a recommendation to pin
third-party actions by commit SHA (today `@v4` tags). Consumer: host CLIs
pinned to exact versions in its own lockfile; the SDK tarball verified by
SHA-256 (§6.3).

### 6.3 Making the SDK tarball available to remote agents

Facts: `botanarede/sdk` is private; npm publish (Story 22.4) is paused;
`v*` tags must not be pushed (they trigger `release.yml`); the repository has
no tags and no GitHub Releases; CI is blocked by billing
([sdk#14](https://github.com/botanarede/sdk/issues/14)). This repository
pins `file:./vendor/botanarede-sdk-0.1.2.tgz` but **ignores** it in Git
(`.gitignore`: `vendor/*.tgz`), so a remote agent without SDK access cannot
install today.

| Option | Works now? | Needs SDK read access for the consumer? | Notes |
|---|---|---|---|
| GitHub Release asset of a release PR, no tag | No | — | A release is always attached to a tag. |
| Non-`v` tag `sdk-snapshot-*` + workflow uploading the tarball | No (CI blocked, #14) | Yes (Contents: read on `botanarede/sdk`) | Release assets of a private repo need repo read, which also exposes the source. |
| GitHub Packages npm registry, read token | Uncertain | Packages read token (classic PAT `read:packages`) | It is a publish while 22.4 is paused; private package storage and transfer count against the account billing blocked by #14; npm provenance does not apply there. |
| Private npm dist-tag | No | npm token | A publish (22.4 paused); restricted packages need a paid npm org. |
| **Vendored tarball + `.sha256` committed in the consumer** | **Yes** | **No** | The cms pattern (`docs/operations.md`, `scripts/verify-dependencies.mjs`). |

**Recommendation: vendored tarball + SHA-256 committed in the consumer
repository.** It needs no CI, no token for the consumer and no access to the
SDK source, and it is the pattern the platform already runs.

Steps (a maintainer with SDK read access, on the merged commit):

```bash
git -C <sdk-clone> fetch origin && git -C <sdk-clone> checkout --detach <merged-sha>
pnpm install --frozen-lockfile
pnpm typecheck && pnpm test && pnpm build && pnpm verify
npm pack --pack-destination <consumer>/vendor
cd <consumer>/vendor && sha256sum botanarede-sdk-<version>.tgz > botanarede-sdk-<version>.tgz.sha256
```

Then, in the consumer, one PR `chore(deps): SDK <version> (<merged-sha>)`
with the `.tgz`, the `.sha256`, `package.json`
(`file:./vendor/botanarede-sdk-<version>.tgz`), `pnpm-lock.yaml` (pnpm records
the tarball `integrity`, as in cms `pnpm-lock.yaml`) and the commit line in
`README.md`. This repository must first stop ignoring `vendor/*.tgz` (a
separate PR here; not done in this change).

Consumers verify before install and in their smoke:

```bash
(cd vendor && sha256sum -c botanarede-sdk-<version>.tgz.sha256)
pnpm install --frozen-lockfile
```

Token scopes: none for the consumer or the remote agent. The maintainer
needs only read on `botanarede/sdk` (fine-grained token: Contents read, or the
existing `gh` login). If the owner later prefers the GitHub Packages route,
it needs `write:packages` for one publisher and `read:packages` per consumer,
and it counts as a publish (§6.5).

Limit: until a release PR bumps the version, two different builds can carry
the same file name `botanarede-sdk-0.1.2.tgz`. The `.sha256` plus the SDK
commit recorded in the consumer's README tell them apart; the name does not
(§6.5).

### 6.4 Remote agents changing the SDK by pull request

**Fork, not branch access.** Branch protection and rulesets are not available
on these private repositories on the current plan (the API answers 403
"Upgrade to GitHub Pro or make this repository public" for both
`sdk-hello-world` and `sdk`). An agent with Write could therefore push `main`
or a `v*` tag. With **Read** on `botanarede/sdk` and a private fork, the agent
cannot push to the SDK at all, cannot create tags there and cannot merge.

Least privilege:

- Remote agent account: Read on `botanarede/sdk` only, granted per
  delegation and removed at its end (private forks go with the access);
  pushes only to its fork, branch `agent/<issue>-<slug>`
  (`docs/AGENT-PROTOCOL.md`).
- Needs the organization setting that allows forking private repositories,
  and, for CI on fork PRs, the Actions setting that runs workflows from fork
  pull requests without secrets (owner settings, §6.5). `ci.yml` already runs
  with `permissions: contents: read` and no secrets; `release.yml` runs only
  on `v*` tags, so fork PRs never reach it.
- No token, secret or `TENANT_DENYLIST` value is ever given to the agent.

PR checklist (proposed content for a future
`.github/pull_request_template.md` in the SDK; not created here):

- [ ] Issue and story linked; scope matches; no file outside the story.
- [ ] Canonical docs checked and updated first (`README.md`, `docs/`).
- [ ] `pnpm typecheck && pnpm test && pnpm build && pnpm verify` output pasted.
- [ ] `npm pack --dry-run` file list unchanged, or the change is named.
- [ ] No version change in `package.json`; no tag; no `CHANGELOG` release entry.
- [ ] No credential, tenant identifier or platform endpoint
      (`TENANT_DENYLIST` set locally).
- [ ] API rule respected; deploy code only under `src/deploy`.
- [ ] Consumer canary (this repository) built against the PR tarball, smoke green.

Merge rule: implementation, then an independent review, then CI green
(`gh pr checks`); the agent never merges or approves. While #14 blocks CI,
no PR is green, so none merges (as PR 13 today). No `v*` tags. No version
bump without the owner's approval of the version and the file list.

After merge, the consumer pins and updates the tarball as in §6.3: pack from
the merged commit, commit `.tgz` + `.sha256`, update `package.json`,
lockfile and README commit line in one `chore(deps)` PR; its CI or smoke
runs `sha256sum -c` before install. A bump of the SDK in a consumer is always
its own PR (§3.4).

### 6.5 Open questions for the owner

1. Approve the ADR that narrows the SDK API rule for `./deploy` (§6.1), and
   where it lives (SDK repository or the cms planning artifacts next to AD-36).
2. Does `HostPublisher` / `HostConfigWriter` stay in the SDK or move to cms
   with Story 22.5? `./deploy` does not depend on `HostPublisher` either way.
3. Ship `botanarede deploy` in the CLI in the first release, or only the
   library subpath first?
4. Allow private forks in the organization and fork-PR workflows for
   `botanarede/sdk` (§6.4)?
5. Vendored tarball (recommended) versus GitHub Packages, which counts as a
   publish while Story 22.4 is paused (§6.3).
6. Snapshot naming before a release PR: keep the release file name and rely
   on SHA-256 + commit, or ask for a release PR (version bump) for each
   tarball a consumer pins (§6.3).
7. Stop ignoring `vendor/*.tgz` in this repository (separate PR here).
8. Restore CI ([sdk#14](https://github.com/botanarede/sdk/issues/14)) before
   the first deploy story; until then no SDK PR can merge.

### 6.6 Owner decisions and execution rules (2026-12-16)

The owner approved the order and the answers to §6.5 proposed in review,
with the adjustments in this section. Question 8 is resolved:
`botanarede/sdk` CI runs on the self-hosted runner `botanarede-vps-1`
(sdk PR 15 merged), Story 21.5 is merged (sdk PR 13), and release 0.1.3 is
merged (sdk PR 16, `main` `2057cf6`). No `v*` tag exists and npm publish
stays paused (Story 22.4).

Decisions:

1. The ADR narrowing the SDK API rule for `./deploy` is approved and lives
   in the SDK repository under `docs/adr/`.
2. `HostPublisher` stays untouched by this work; its future is a separate
   story. `./deploy` does not depend on it.
3. No `botanarede deploy` CLI subcommand in the first release: library
   subpath first, proven from this consumer.
4. Private forks are allowed for SDK changes, but fork pull-request
   workflows never run automatically on the self-hosted runner. A maintainer
   reads the diff first and approves each run manually, especially when a
   workflow file changes.
5. Vendored tarball, not GitHub Packages. No npm dist-tag, no GitHub
   Release and no `v*` tag: each counts as a publish or triggers
   `release.yml`.
6. Snapshot tarballs are named `botanarede-sdk-<version>-<shortsha>.tgz`,
   so two builds of one version are told apart by name, SHA-256 and commit.
7. This repository stops ignoring `vendor/*.tgz` as part of the tarball
   pull request below.
8. CI is restored on the self-hosted runner, as recorded above.

Order of work: (1) this record; (2) the current tarball and its `.sha256`
committed in this repository, with a smoke check of the hash, as a pull
request; (3) Story 0 in `botanarede/sdk` — the ADR plus a contract-only
`./deploy` entry — as a draft pull request. Then pure generators with
golden tests, then one adapter at a time (Cloudflare, GitHub Pages, Netlify
last because of credits). The platform-side boundary rule is needed only
before that consumer takes a tarball that contains `deploy`.

**Tarball handling.** Source of truth is `botanarede/sdk` `main`; version
0.1.3 is at commit `2057cf6`. A consumer without other access builds from a
pinned commit (`pnpm install --frozen-lockfile`, `pnpm build`, `npm pack`),
renames the file as in decision 6, writes the `.sha256` next to it in
`sha256sum` output format, and commits both under `vendor/`, pinned with a
`file:` dependency and the pnpm lockfile integrity. The build is not
byte-reproducible today: declaration member order varies between builds
while runtime files are identical. The committed `.sha256` therefore pins
the committed file; consumers verify with `sha256sum -c` and never compare
against a fresh rebuild. Deterministic declarations are a later SDK fix.

**Security boundary (absolute, also for the future public repository).**
The SDK holds only contracts and the non-API engine parts. No platform
details of any kind go into the SDK, this repository, docs, tests,
fixtures, commit messages or pull-request text. `./deploy` is for
self-hosting users only and is never imported by the platform. Credentials
come only from the user's own environment and are read by the host CLIs
themselves, never by SDK code. Synthetic data only (for example `tenant-a`
and `example.com`). If a task seems to need a platform detail, stop and ask
in the pull request; do not guess or copy from elsewhere. Host CLIs are
spawned without a shell, with validated arguments, from the consumer's
pinned dependency, and with an allowlisted environment so unrelated job
secrets are not inherited.

**VPS pre-flight.** The VPS user `ralecabgames` already has access to
`botanarede/sdk`. Implementation trials with kiro-cli through Hermes may run
in a clone under that user's home or a scratch directory — never as the
`gh-runner` user, inside the runner directories, or with runner
credentials. Nothing else on the VPS changes: no firewall rules, no system
services, no runner configuration.

**Pull-request flow.** One story per pull request, branch
`agent/ralecab/<story-id>-<slug>` from the latest `origin/main`, opened as
a draft. Maintainers review (independent review plus CI green on the
runner) and merge; the agent never merges, approves or re-runs workflows,
never pushes to `main` and never creates tags. Deploy scope is only new
files under `src/deploy`, `tests/deploy` and `docs/adr`, plus the single
`./deploy` entry in `package.json` exports and the allow-list lines it
needs in `scripts/verify-package.mjs`; existing `src/render`, `src/schema`,
`src/theme`, `src/components`, `src/contracts` and `src/cli` files are not
edited, and `.github/workflows` is never touched. No version bump, no
CHANGELOG version line (Unreleased only), no lockfile change unless a story
needs a dependency, and deploy adds no runtime dependency. Before a pull
request is marked ready: `pnpm typecheck`, `lint`, `test`, `build` and
`verify` pass, every negative check exists as a failing-case test, and the
branch is rebased on `main` (naming any overlap in the description). The
description states the story, files changed, tests run with results, and:
"no platform details; synthetic data only".
