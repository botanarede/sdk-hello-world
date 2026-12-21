# Study: deploying the SDK to GitHub Pages, Cloudflare Pages and Netlify

Date: 2026-12-16. Deliverable: assessment of the agent execution environment +
assessment of the approach of turning deploy into an SDK feature, with a
**side-by-side** implementation (without touching what already works).

Convention: paths such as `AGENTS.md`, `README.md` (when cited as an SDK rule),
`docs/deploy-static.md`, `scripts/*.mjs`, `src/...` and `tsdown.config.ts`
are files in the SDK repository (`botanarede/sdk`), not in this repository.

## 1. Agent execution environment requirements

- The environment must complete real asynchronous tasks (create the run,
  poll, read the result) without a proxy timeout.
- The agent account sees only the task repository. Access to the SDK only
  when a delegation in it is approved (least access).
- The scaffold asks for `corepack pnpm`; where corepack is not enabled,
  enable it or use `pnpm` directly at the pinned version.
- The agent execution environment is not a hosting product: sites go to
  the targets in section 2.

### Security requirements before delegating

- The user that runs the runs must not have sudo or the `docker` group
  (equivalent to root): any code executed in a run (including a
  dependency's `postinstall`) would own the whole machine. Use a dedicated
  unprivileged user or a container per run, with egress by allowlist.
- Local services listen only on `127.0.0.1`; no public port beyond what is
  necessary.

## 2. Assessment of the approach: deploy as an SDK feature

**Verdict: yes, and it is better than hosting on your own server with a tunnel.** Deploy is exactly the
capability the SDK is missing to be a product: today the README says "the CLI does not
deploy, upload `out/` with your host's tool" and
`docs/deploy-static.md` lists what the host must do (clean URLs, 404,
manifest headers, redirects) — in other words, the contract already exists in
`out/cms-release.json`, what is missing is something to execute it per platform. Proving it on the three
targets with the real Bota na Rede site turns the hello-world into a showcase and
a canary at the same time.

### The constraint that shapes the design: the package API rule

The SDK README states: for API/host, the package holds **only contracts**;
implementations with networking, secrets and host adapters **never** enter the
package, and `pnpm verify` enforces this on the tarball. So a side-by-side implementation
means, literally, alongside:

1. **In the SDK (contract + pure translation):** a new subpath
   `@botanarede/sdk/deploy` with types (`DeployAdapter`, `DeployPlan`,
   `DeployResult`, capability matrix) and pure generators that translate
   `cms-release.json` into `_headers`/`_redirects` (Cloudflare/Netlify) and
   into the GitHub Pages artifact/workflow. No networking, no credentials, no
   new dependency in the core. It is the same pattern as `HostPublisher`/
   `HostConfigWriter`, which today are only types.
2. **Outside the SDK (execution):** a sibling package `@botanarede/deploy` (its own
   repo or `packages/` outside the published tarball) with the three adapters
   that talk to the platforms and a `botanarede-deploy` command (or a CLI
   plugin). Credentials live only in CI secrets, referenced by name.
3. **In the consumer (this repo, becoming the Bota na Rede site):** `site.json`
   is the tenant document; `deploy.json` declares targets/domains; CI builds
   **once** and publishes the same artifact to all three, with a post-deploy smoke test.
   The home page references the features and links the three deploys — living proof.

If one day the maintainer wants deploy inside the main CLI, that is a decision to change the
API rule with an ADR — it is not a prerequisite for anything here.

> **Validation correction (2026-12-16, maintainer direction):** item 2 above is
> superseded. The maintainer decided that the whole deploy capability (pure
> generators **and** the three host adapters) lives in `botanarede/sdk`,
> under its own subpath `@botanarede/sdk/deploy`; there is no
> `@botanarede/deploy` package. This is exactly the "change the API rule with
> an ADR" case of the paragraph above, so that ADR is now a prerequisite
> (Story 0). See §6.1.

### Target comparison (official sources, Dec 2026)

| Criterion | GitHub Pages | Cloudflare Pages | Netlify |
|---|---|---|---|
| Deploy in CI | Official Actions + OIDC, **no secret** | Wrangler + scoped Pages:Edit token | CLI + broad PAT (weak link) |
| Preview per PR | ✗ | ✓ branch + alias + optional Access | ✓ preview/alias |
| `_headers` (manifest CSP) | ✗ (partial meta only) | ✓ | ✓ |
| Redirects | ✗ | ✓ | ✓ (richer) |
| Custom 404 | ✓ | ✓ | ✓ |
| Base path | `/<repo>/` without a domain | `/` | `/` |
| Rollback | redeploy | instant (30d retention) | instant, atomic |
| Free | 1GB/100GB soft; site always public; clause against commercial SaaS | 500 deploys/month | 300 credits; production = 15/deploy (~20/month) |
| Role | showcase/proof | **main production** | mirror and portability proof |

Practical consequences:

- **Same artifact, with one variant:** with a custom domain on all three, the
  artifact is identical. Without a domain, GitHub Pages requires the base `/sdk-hello-world/`
  and a per-destination build `baseUrl` (sitemap/canonical) — a build parameter,
  never a constant in `site.json`.
- **Capabilities declared, never faked:** on GitHub Pages the manifest security
  headers are not applied; the deploy plan warns about this instead of
  pretending. CSP via `<meta>` is a partial fallback.
- **Preview only on Cloudflare/Netlify**; GitHub Pages is production only.
- **Role and order are separate things:** the "Role" column describes the intended
  use of each target; the adapter implementation order (GitHub
  Pages first) is in §4 and §6.6.
- **Netlify punishes CI that publishes on every merge** (credits): production on it can
  be on tag/release or behind a manual gate, keeping preview on PRs.
- **Post-deploy smoke is part of the contract:** `/` 200, `/version.json` with the expected SHA
  and SDK version, hashed asset + immutable cache, a real 404 with a
  custom page, headers where supported. A production failure triggers
  rollback where there is one and an alert where there is not.

## 3. Anti-regression guarantees (SDK PRs do not get in the way of the other stories)

1. **New surface, zero touch on what exists:** a new subpath
   `@botanarede/sdk/deploy`; no current export changes, no render/schemas/registry/components
   file is changed. A PR that touches those
   paths is outside the epic's scope and goes back.
   > **Validation correction:** "zero touch" is not literally possible. A new
   > subpath must change `package.json` (`exports`, `files`),
   > `tsdown.config.ts` (new entry), `scripts/verify-package.mjs`
   > (`PACKAGE_FILES`, `PACK_ALLOW_LIST`, signature scan),
   > `scripts/verify-boundaries.mjs` (`ENTRY_PATHS`, `SDK_SUBPATHS`, rules),
   > `.github/workflows/ci.yml` (negative checks), `README.md` and
   > `AGENTS.md` (API rule). The rule should read: no existing export,
   > runtime module or test changes behaviour; the files listed above change
   > only to add `deploy`. See §6.2.
2. **Extended boundary gate:** `pnpm verify` gains
   `verify-deploy-boundary` proving that the new subpath does not import networking,
   write `fs` outside the plan, or credentials — the API rule stays
   machine-enforced, not review-enforced.
   > **Validation correction:** with the adapters inside the SDK, `deploy`
   > does spawn processes (the host CLIs). The gate becomes: process spawn
   > allowed only under `dist/deploy/`, no other entry reaches `deploy`, and
   > `deploy` reads no environment and holds no credential. Extend the two
   > existing scripts instead of adding a third one. See §6.2.
3. **Golden tests of the artifact:** `cms-release.json` fixtures →
   expected `_headers`/`_redirects`, byte for byte. And a snapshot of the canary's
   `out/` before/after: if deploy changes one byte of the generated site, the test
   catches it.
4. **Consumer canary:** this repo, pinned to the candidate version, builds and runs
   smoke before the merge in the SDK; an SDK bump here is a separate PR.
5. **Small, stackable PRs per story**, an `epic/deploy` branch with child PRs
   or small direct PRs to `main` with required checks
   (typecheck, lint, test, build, verify) and human review. No runtime
   flag: new code only runs for whoever imports the new subpath.
6. **House versioning:** patch bump + a CHANGELOG line, no breaking change.
   Reverting is a `git revert` of the story PR — nothing else depends on it.
   > **Validation correction:** story PRs carry no version bump. A bump is a
   > separate release PR in the SDK repository,
   > made only with the maintainer's explicit approval of the version and the file
   > list. No `v*` tag is pushed (it triggers `.github/workflows/release.yml`).
7. **Credentials outside the SDK and outside `site.json`:** standardized secret
   names in the consumer's CI; GitHub Pages with no secret (OIDC); a scoped
   Cloudflare token with expiration; a Netlify PAT on a dedicated robot user.
8. **Delegation under the same protocol:** the contributing agent implements one story at a time, on
   branch `agent/<issue>-<slug>`, reviewed PR, never a merge. Its access to
   `botanarede/sdk` is only granted when the first SDK story is
   delegated, and withdrawn if the delegation stops being recurring.
   > **Validation correction:** the agent works from a fork with Read access,
   > not from a branch with Write access, because branch protection and
   > rulesets are not available on these private repositories (§6.4).

## 4. Plan by stories (roles per story)

- **Story 0 — ADR and contract** *(Architect + PM)*: ADR "side-by-side deploy behind
  a contract", `DeployAdapter`/capabilities/plan/result types, capability matrix of
  the three targets. Gate: maintainer review; no networking code.
  > **Validation correction:** the ADR now amends the SDK API rule
  > (`README.md` "API rule", `AGENTS.md` "API rule (absolute)", the doc
  > comment of `src/contracts/render/host-adapter.ts`, the comments in
  > `scripts/verify-package.mjs`). Story 0 also carries the `verify-package.mjs` /
  > `verify-boundaries.mjs` changes, so the gate exists before any adapter
  > code.
- **Story 1 — Pure generators** *(Dev + QA)*: `cms-release.json` →
  `_headers`/`_redirects`/GitHub Pages plan, golden tests,
  `verify-deploy-boundary`. Gate: verify green, canary snapshot intact.
- **Story 2 — GitHub Pages adapter** *(Dev + DevOps)*: generated workflow,
  OIDC, `github-pages` environment, warning about unsupported headers.
  Gate: site live from this repo's CI, smoke green.
- **Story 3 — Cloudflare Pages adapter** *(Dev + DevOps)*: Wrangler,
  preview per PR with alias, `_headers`/`_redirects`, rollback.
  Gate: preview on a PR + production with manifest headers checked.
- **Story 4 — Netlify adapter** *(Dev + DevOps)*: CLI, draft/alias on PRs,
  production behind a gate (credits), rollback. Gate: same, with cost recorded.
- **Story 5 — Three-target CI + smoke** *(DevOps + QA)*: single build, parallel
  deploy per environment, concurrency per target, smoke and a record of the three
  URLs/IDs, partial failure re-runnable. Gate: a merge publishes to all three.
- **Story 6 — Bota na Rede site** *(UX + Tech Writer + Dev)*: institutional
  `site.json` (features, deploy with links to all three, self-managed
  tenant), main domain on Cloudflare Pages. Gate: the three
  links live on the home page, smoke green on all three.
- **Story 7 — Docs and operations** *(Tech Writer + DevOps)*: a deploy guide in the
  SDK replacing "upload with your own tool", token rotation, rollback
  runbook, plan limits. Gate: a new consumer publishes following
  only the guide.

Order designed to prove things early with minimal risk: contract and generators do not
touch the runtime; GitHub Pages needs no secret; Cloudflare becomes production;
Netlify comes in already knowing the cost.

## 5. What this study does not decide (needs the maintainer)

- Domains/hostnames for each target and which one is the canonical Bota na Rede one.
- Cloudflare/Netlify accounts: do they already exist? Who creates the project/site and tokens.
- Netlify production on every merge, on tag, or behind a manual gate (credits).
- ~~Whether `@botanarede/deploy` is born in its own repo or as a sibling package.~~
  **Decided by the maintainer (2026-12-16):** neither; it lives in
  `botanarede/sdk` as `@botanarede/sdk/deploy` (§6.1).
- Harden the agent execution user (no sudo/docker) before the
  first delegation with write access to the SDK.

## 6. Validation and answers (Architect + PM, 2026-12-16)

Scope: the maintainer's four questions of 2026-12-16, checked against the SDK
at `main` `e9759ca` (release 0.1.2). Inline corrections above are marked
**Validation correction**. Open maintainer questions are collected in §6.5.

**Verdict:** the plan holds with the deploy capability inside the SDK, on
two conditions. (1) It needs an ADR that amends the SDK API rule, because
the rule today names host adapters as never part of the package. (2) The
isolation must be enforced by the SDK's own gates, not by review.
For remote agents, use the vendored tarball with its SHA-256 committed in the
consumer repository, and SDK changes through fork PRs.

### 6.1 Deploy implemented in the SDK (not a separate package, not in the platform)

Premise: `@botanarede/sdk/deploy` is an SDK feature for self-hosting users.
The managed platform never uses it.

**The conflict to resolve first.** Today the SDK forbids this in four places:

- `AGENTS.md` "API rule (absolute)" and `README.md` "API rule" list "host
  adapters" among implementations that never live in the package.
- `README.md` says "The CLI does not deploy", and the `/operations` row says
  "no host deploy".
- `src/contracts/render/host-adapter.ts`: "host writers and publishers
  implement them outside the SDK".
- `scripts/verify-package.mjs`: API implementations (server builds, platform
  host builds, host deploy) never ship; an earlier CLI `deploy` command was
  removed for the same reason.

So Story 0 is an ADR (maintainer decision) that narrows, not removes, the rule:
*self-host static deploy adapters that run with the user's own credentials,
under `./deploy` only, never used by the platform, are allowed in the SDK.
Everything else in the API rule stands* (handlers, auth, tenant resolution,
rate limits, secrets, data and mail stay out).

**What changes in the study**

| Study item | Under the new assumption |
|---|---|
| §2 item 2, separate `@botanarede/deploy` | Dropped. Adapters live in `src/deploy` of the SDK, shipped as `dist/deploy`. |
| §2 item 1, pure generators | Same content, now in the same subpath `./deploy`, next to the adapters. |
| §2 "deploy in the main CLI needs an ADR" | Now required (Story 0). |
| §3.1 "zero touch" | Corrected inline: the gate and manifest files change to add `deploy`. |
| §3.2 `verify-deploy-boundary` "no network" | Corrected inline: spawn allowed only in `dist/deploy`; extend the existing verify scripts. |
| §3.6 patch bump per story | Corrected inline: no bump in story PRs; release PR with maintainer approval. |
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
  `HostPublisher` itself stays in the SDK is a separate question (§6.5).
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
  subcommand ships in the first release is a maintainer choice (§6.5).

**What cannot live in the SDK, and why**

- Credentials and their storage: they belong to the user's environment or CI
  secrets; the SDK must not read, hold or log them (project rule: no SDK value
  is a security control).
- The consumer's `deploy.json` values (project names, domains, environments)
  and the consumer's workflow secrets: tenant data, kept out by neutrality
  (`scripts/verify-neutrality.mjs`, `TENANT_DENYLIST`).
- Account/project creation and token issuing on Cloudflare/Netlify/GitHub:
  actions for the account holder, not for the SDK.
- The OIDC token exchange for GitHub Pages: it happens inside the consumer's
  Actions run, not in a package.

### 6.2 Isolation of `./deploy`, with no new security risk

`./deploy` acts only on the user's own static output with the user's own
credentials; it is not a security control and must not claim to be one
(SDK `README.md` "Security").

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
   - `checkPackedPaths`: keep the existing named rejections, such as
     `dist/server` and the platform-host build paths.
   - `IMPLEMENTATION_SIGNATURES`: unchanged and still applied to
     `dist/deploy` (no platform host deploy command or host SDK, no other
     `@botanarede/*` package). The platform's host is never a self-host
     target.
   - `node:child_process` rule: allowed paths become
     `^dist\/(?:operations|cli|deploy)\/`.
   - `process.env` rule: unchanged, so `dist/deploy` may **not** read the
     environment. The spawned host CLI reads its own token variable from the
     inherited environment (the process adapter already passes
     `{ ...process.env, ...options.env }`), so credentials never pass through
     SDK code.
4. **CI negative checks** (`.github/workflows/ci.yml`). Keep the existing step
   (an implementation file importing a platform host SDK in
   `dist/operations` must fail). Add the same file placed in `dist/deploy` (must fail), a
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

**Platform side.** The managed platform never imports `./deploy` and enforces
that in its own gate.

**Dependency footprint.** `./deploy` adds no `dependencies`,
`peerDependencies` or `optionalDependencies` (today only `csstype`, plus
optional React/zod peers). `wrangler` and `netlify-cli` are not declared even
as optional peers: the adapter checks the binary through the executor and
returns a typed "tool missing" result.

**Supply chain.** SDK: `pnpm install --frozen-lockfile` (already in CI),
`--ignore-scripts` and `--provenance` on publish (already in
`release.yml`, used once npm publish resumes), and a recommendation to pin
third-party actions by commit SHA (today `@v4` tags). Consumer: host CLIs
pinned to exact versions in its own lockfile; the SDK tarball verified by
SHA-256 (§6.3).

### 6.3 Making the SDK tarball available to remote agents

Facts at the time of writing (2026-12-16; later state is recorded in §6.6):
`botanarede/sdk` is private; npm publish is paused; `v*` tags must not be
pushed (they trigger the SDK's `release.yml`); the SDK repository has no tags
and no GitHub Releases; SDK CI was blocked by billing (SDK issue 14). This
repository then pinned `file:./vendor/botanarede-sdk-0.1.2.tgz` but
**ignored** it in Git (`.gitignore`: `vendor/*.tgz`), so a remote agent without
SDK access could not install.

| Option | Works now? | Needs SDK read access for the consumer? | Notes |
|---|---|---|---|
| GitHub Release asset of a release PR, no tag | No | — | A release is always attached to a tag. |
| Non-`v` tag `sdk-snapshot-*` + workflow uploading the tarball | No (CI blocked) | Yes (Contents: read on `botanarede/sdk`) | Release assets of a private repo need repo read, which also exposes the source. |
| GitHub Packages npm registry, read token | Uncertain | Packages read token (classic PAT `read:packages`) | It is a publish while npm publish is paused; private package storage and transfer count against the account billing that blocked CI; npm provenance does not apply there. |
| Private npm dist-tag | No | npm token | A publish (paused); restricted packages need a paid npm org. |
| **Vendored tarball + `.sha256` committed in the consumer** | **Yes** | **No** | Integrity pinned by a committed hash; no registry or token. |

**Recommendation: vendored tarball + SHA-256 committed in the consumer
repository.** It needs no CI, no token for the consumer and no access to the
SDK source.

Steps (a maintainer with SDK read access, on the merged commit):

```bash
git -C <sdk-clone> fetch origin && git -C <sdk-clone> checkout --detach <merged-sha>
pnpm install --frozen-lockfile
pnpm typecheck && pnpm test && pnpm build && pnpm verify
pnpm pack --pack-destination <consumer>/vendor
cd <consumer>/vendor && sha256sum botanarede-sdk-<version>.tgz > botanarede-sdk-<version>.tgz.sha256
```

Then, in the consumer, one PR `chore(deps): SDK <version> (<merged-sha>)`
with the `.tgz`, the `.sha256`, `package.json`
(`file:./vendor/botanarede-sdk-<version>.tgz`), `pnpm-lock.yaml` (pnpm records
the tarball `integrity`) and the commit line in
`README.md`. This repository must first stop ignoring `vendor/*.tgz` (a
separate PR here; not done in this change).

Consumers verify before install and in their smoke:

```bash
(cd vendor && sha256sum -c botanarede-sdk-<version>.tgz.sha256)
pnpm install --frozen-lockfile
```

Token scopes: none for the consumer or the remote agent. The maintainer
needs only read on `botanarede/sdk` (fine-grained token: Contents read, or the
existing `gh` login). If the maintainer later prefers the GitHub Packages route,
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
  pull requests without secrets (organization settings, §6.5). `ci.yml` already runs
  with `permissions: contents: read` and no secrets; `release.yml` runs only
  on `v*` tags, so fork PRs never reach it.
- No token, secret or `TENANT_DENYLIST` value is ever given to the agent.

PR checklist (proposed content for a future
`.github/pull_request_template.md` in the SDK; not created here):

- [ ] Issue and story linked; scope matches; no file outside the story.
- [ ] Canonical docs checked and updated first (`README.md`, `docs/`).
- [ ] `pnpm typecheck && pnpm test && pnpm build && pnpm verify` output pasted.
- [ ] `pnpm pack --dry-run` file list unchanged, or the change is named.
- [ ] No version change in `package.json`; no tag; no `CHANGELOG` release entry.
- [ ] No credential, tenant identifier or platform endpoint
      (`TENANT_DENYLIST` set locally).
- [ ] API rule respected; deploy code only under `src/deploy`.
- [ ] Consumer canary (this repository) built against the PR tarball, smoke green.

Merge rule: implementation, then an independent review, then CI green
(`gh pr checks`); the agent never merges or approves. While SDK CI is
blocked, no PR is green, so none merges. No `v*` tags. No version bump
without the maintainer's approval of the version and the file list.

After merge, the consumer pins and updates the tarball as in §6.3: pack from
the merged commit, commit `.tgz` + `.sha256`, update `package.json`,
lockfile and README commit line in one `chore(deps)` PR; its CI or smoke
runs `sha256sum -c` before install. A bump of the SDK in a consumer is always
its own PR (§3.4).

### 6.5 Open questions for the maintainer

1. Approve the ADR that narrows the SDK API rule for `./deploy` (§6.1), and
   where it lives.
2. Do `HostPublisher` / `HostConfigWriter` stay in the SDK? `./deploy` does not depend on `HostPublisher` either way.
3. Ship `botanarede deploy` in the CLI in the first release, or only the
   library subpath first?
4. Allow private forks in the organization and fork-PR workflows for
   `botanarede/sdk` (§6.4)?
5. Vendored tarball (recommended) versus GitHub Packages, which counts as a
   publish while npm publish is paused (§6.3).
6. Snapshot naming before a release PR: keep the release file name and rely
   on SHA-256 + commit, or ask for a release PR (version bump) for each
   tarball a consumer pins (§6.3).
7. Stop ignoring `vendor/*.tgz` in this repository (separate PR here).
8. Restore SDK CI before the first deploy story; until then no SDK PR can
   merge.

### 6.6 Maintainer decisions and execution rules (2026-12-16, adapter order 2026-12-17)

The maintainer approved the order and the answers to §6.5 proposed in review,
with the adjustments in this section. Question 8 is resolved: SDK CI runs
again, and the SDK release 0.1.3 is merged
(SDK `main` `147f15b`). No `v*` tag exists and npm publish stays paused.

Decisions:

1. The ADR narrowing the SDK API rule for `./deploy` is approved and lives
   in the SDK repository under `docs/adr/`.
2. `HostPublisher` stays untouched by this work; its future is a separate
   story. `./deploy` does not depend on it.
3. No `botanarede deploy` CLI subcommand in the first release: library
   subpath first, proven from this consumer.
4. Private forks are allowed for SDK changes, but fork pull-request
   workflows never run automatically: a maintainer
   reads the diff first and approves each run manually, especially when a
   workflow file changes.
5. Vendored tarball, not GitHub Packages. No npm dist-tag, no GitHub
   Release and no `v*` tag: each counts as a publish or triggers
   `release.yml`.
6. Snapshot tarballs are named `botanarede-sdk-<version>-<shortsha>.tgz`,
   so two builds of one version are told apart by name, SHA-256 and commit.
7. This repository stops ignoring `vendor/*.tgz` as part of the tarball
   pull request below.
8. CI is restored, as recorded above.
9. **Adapter order (maintainer decision, 2026-12-17):** GitHub Pages is the first
   deploy adapter, then Cloudflare Pages, then Netlify last. This replaces the
   earlier order (Cloudflare first). Why: GitHub Pages needs no SDK network
   code and no process spawn. The SDK only generates the workflow and the
   artifact; the upload runs in the consumer's own Actions job with OIDC
   (`id-token: write`, `pages: write`), so no secret exists and
   `dist/deploy` needs no `node:child_process` for this first adapter. The
   spawn gate of §6.2 is first exercised by the Cloudflare adapter.

Order of work: (1) this record; (2) the current tarball and its `.sha256` committed in this repository, with a smoke check of the hash, as a pull request; (3) Story 0 in `botanarede/sdk` — the ADR plus a contract-only `./deploy` entry — as a draft pull request. Then pure generators with golden tests, then one adapter at a time: GitHub Pages first, then Cloudflare Pages, Netlify last because of credits.

**Tarball handling.** Source of truth is `botanarede/sdk` `main`; version
0.1.3 is at commit `147f15b`. A consumer without other access packs from a
pinned commit with the following exact steps to reproduce the vendored tarball:

```bash
pnpm install --frozen-lockfile && pnpm build && pnpm pack
```

The resulting file is renamed as in decision 6, the `.sha256` is written next
to it in `sha256sum` output format, and both are committed under `vendor/`,
pinned with a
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

**Agent trials.** Implementation trials by a contributing agent run in its
own clone or scratch directory, never with CI runner identity or
credentials.

**Pull-request flow.** One story per pull request, branch
`agent/<issue>-<slug>` from the latest `origin/main`, opened as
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
