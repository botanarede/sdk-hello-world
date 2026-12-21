# Botanarede SDK — Hello World

Live consumer, playground and canary of the **Botanarede SDK**
(`botanarede/sdk`, main product, with production deployments).

This repository exists to:

1. **Customize and test** SDK features as a real consumer would — using only declarative `site.json`, no internal shortcuts.
2. **Expose** the result safely as a static site (GitHub Pages first, then Cloudflare Pages and Netlify; see
   [docs/DEPLOY-STUDY.md](docs/DEPLOY-STUDY.md)).
3. **Propose new SDK features** from real-world friction, via issue
   and PR in `botanarede/sdk` — never modifying the SDK from here.

## How it works

- Content lives in `site.json` (the tenant document): the SDK validates it,
  resolves components and renders a static `out/` folder through the
  `botanarede` CLI.
- The render engine embeds React/react-dom (server render + browser
  hydration). The consumer project declares only `@botanarede/sdk` and `zod`.
- The SDK version is **pinned exactly** (currently `0.1.3`, commit
  `147f15b`). An SDK bump is a separate, reviewable PR, so the canary points
  at regressions precisely.

## Distribution status (important)

The `@botanarede/sdk` package is still `private: true` and is not published
to any registry. The supported flow is a vendored tarball with its SHA-256
committed in this repository (no GitHub Packages, no npm dist-tag, no `v*`
tag):

```bash
# 1. install and build the site (the tarball is already in vendor/)
corepack pnpm install --frozen-lockfile
corepack pnpm build   # botanarede build -> out/ + out/version.json
corepack pnpm smoke   # checks minimum artifacts + tarball hash
corepack pnpm dev     # serves locally for customization
```

**Tarball origin**: SDK commit `147f15bf767df6d15923e05e3df01e095b652eb8`
(version 0.1.3), packed in the `botanarede/sdk` repository with
`pnpm install --frozen-lockfile && pnpm build && pnpm pack`, and the
resulting `botanarede-sdk-0.1.3.tgz` renamed to
`botanarede-sdk-0.1.3-147f15b.tgz`. Tarball SHA-256:
`58f7e10205446b0b3c636a7dd2100b743127566d6bd7e1b793c4963c6085fbac`.

**SDK refresh**: packed from `botanarede/sdk` main commit `6b69fd5a755b52426f2a6de394d94884264cbb2d` with `pnpm pack`, resulting in `botanarede-sdk-0.1.3-6b69fd5.tgz`. Tarball SHA-256: `db896c64747c085915ec428235f534ea3fe69e9e029e617ba1d0f05c78202daf`.

Requirements: Node >= 22.12, pnpm 10.13.1 (via corepack).

## Governance

- Protected `main`: changes land by PR with green CI and human review.
- Contributing agents work on `agent/<issue>-<slug>` branches, open PRs and
  **never** merge or deploy; merging is the maintainer's job.
- A deploy is an immutable artifact per SHA, published with approval;
  rollback is republishing the previous release.
- No secrets in this repo: tokens live in the environment/CI, minimum scope.

Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the delegation
protocol in [docs/AGENT-PROTOCOL.md](docs/AGENT-PROTOCOL.md).
