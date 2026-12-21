# Architecture and technology categories

Design for a healthy, sustainable environment for evolving the SDK, with a
delegated contributing agent and safe exposure of the playground.
Market-practice research done on 2026-12-16.

## Categories

### 1. Orchestration of agent tasks (asynchronous transport)
- The orchestrator accepts the task quickly and returns a run ID; the user
  polls the state every 20–30s with a total deadline. No connection
  stays open long enough for the ~120s timeout of a proxy in front
  (for example the 524 of Cloudflare).
- Approval gates approve a linked action (diff/exact command, destination,
  expiration), never a generic "yes". Merge and production deploy are
  never automatic.
- Idempotence per task (repo + issue + attempt) and 1 active run per
  issue/branch, to prevent retry from duplicating a PR.

### 2. Agent sandbox and credentials
- The boundary is the environment, not the prompt: dedicated user/container
  per run, disposable worktree, egress by allowlist (GitHub, registry, LLM
  provider), no inherited ambient credentials.
- The agent account is a service identity: 2FA, no admin, access only to
  the task repos and only for the task duration. Medium term: a dedicated
  GitHub App, with fine-grained permissions and short installation tokens.
- Issue/repo content is untrusted input (prompt injection): the task packet
  is assembled by the orchestrator, not by the agent.

### 3. GitHub collaboration
- `main` with a ruleset: PR required, approval from someone other than the
  last pusher, CODEOWNERS, required status checks, no force-push.
  Verify plan entitlement for a private repo before depending on this.
- Agent as an external collaborator with Write only on the task repo;
  branches `agent/<issue>-<slug>`; never approves its own PR, never merges.
- A PR to `botanarede/sdk` requires motivation, tests and a
  compatibility/semver note.

### 4. SDK distribution to the consumer
- Target: `@botanarede/sdk` published to GitHub Packages (private) by SDK
  CI on a release tag; consumer with an exact pin and a committed lockfile.
- Today the package is `private: true`, unpublished and without `prepare`:
  the flow is build + `pnpm pack` from a sibling checkout at the pinned
  commit (see README). A git dependency on a moving branch/tag is forbidden;
  by SHA, only as a bridge.
- This repo is the canary/living contract: smoke build, `site.json` fixtures
  and SDK bumps in separate PRs. A pre-1.0 breaking change requires an
  explicit changelog and announced deprecation before removal.

### 5. CI/CD and supply chain
- Actions pinned by full SHA, minimum `permissions` per job, no secrets in
  PR CI, deploy only from `main`/tag in an environment with approval.
- Site build in CI, immutable artifact identified by SHA; the host only
  serves files, it does not build PR code.
- Dependabot, secret scanning with push protection and dependency review.

### 6. Hosting on a dedicated server via Cloudflare (alternative)
- The current plan publishes to static hosts, GitHub Pages first
  (`docs/DEPLOY-STUDY.md` §6.6). This section applies only if a dedicated
  server becomes an option again.
- Outbound-only Cloudflare Tunnel (`cloudflared` dials out, no inbound port
  open), origin listening only on `127.0.0.1`.
- Cloudflare Access in front while it is a private playground; a tunnel
  without Access is a public site for anyone who knows the URL. Going
  public is an explicit, separate decision.
- Static files only, a read-only user separate from the agent and the
  tunnel, security headers (CSP, `nosniff`, `Referrer-Policy`,
  `frame-ancestors`), long cache only on hashed assets and `no-cache` on
  HTML.
- Immutable releases `releases/<sha>` + atomic symlink: rollback in seconds.
  PR previews on a subdomain behind Access, artifact coming from CI.

### 7. Sustainable operation
- Versioned infrastructure as code (systemd units/compose, tunnel config
  without tokens, deploy/rollback scripts), systemd hardening, logs with
  `run_id` and SHA, healthcheck, tested backup/restore and a short runbook.
- `out/version.json` exposes the served SDK + commit, for quick diagnosis.

## Phases

0. Checks: GitHub plan, domain, inventory of the agent environment.
1. Consumer repo + build/smoke CI with a pinned SDK. Gate: green build from
   scratch.
2. Hosting: read-only static + Tunnel + Access + tested rollback.
   Gate: anonymous denied, inbound closed, correct `version.json`.
3. Pilot delegation: temporary Write for the agent account here only, 1 small
   issue via the asynchronous orchestrator, reviewed PR. Gate: clean diff,
   green tests.
4. SDK: repeat in `botanarede/sdk` with reinforced checks; green canary with
   the candidate version before merge.
5. Sustaining: token rotation, monthly access review, migration to a GitHub
   App and publication with provenance when the SDK leaves private status.
