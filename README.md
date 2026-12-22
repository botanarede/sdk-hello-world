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
- The SDK version is **pinned exactly** (currently `0.1.4`, from the npm
  registry). An SDK bump is a separate, reviewable PR, so the canary points
  at regressions precisely.

## Distribution

`@botanarede/sdk` is published on the npm registry. This repository pins an
exact version in `package.json`, and `pnpm-lock.yaml` records its integrity
hash:

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm build   # botanarede build -> out/ + out/version.json
corepack pnpm smoke   # checks minimum artifacts + installed SDK version
corepack pnpm dev     # serves locally for customization
```

To move to another SDK version, in its own PR:

```bash
corepack pnpm add --save-exact @botanarede/sdk@0.1.4
```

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
