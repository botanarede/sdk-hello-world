# Agent delegation protocol

How an issue becomes a delegated implementation without losing governance.
Applies to any contributing agent, current or future.

## Task packet (self-contained)

Each run starts a new conversation, with no memory. The packet sent includes:

- Repo, base branch and work branch `agent/<issue>-<slug>`.
- Issue with verifiable acceptance criteria and exact test commands.
- Closed scope: what may be touched, what may not, and what to do if blocked
  (stop and report, never improvise access or secrets).
- Return format: summary, changed files, tests run with output, risks and
  what was left out.

## Rules

1. Human approval before each run and before each consequential step
   (push, opening a PR, deploy). The approval shows the exact diff/command.
2. Changes land only by PR. An agent never merges, never approves its own
   PR, never changes `main` directly, never receives secrets in prompt/log.
   Merging is the maintainer's job.
3. Access is minimum and temporary: only the task repo, removed at the end
   when there is no agreed recurring delegation.
4. A PR opened by an agent is reviewed by a human (or by an independent
   reviewer at the maintainer's request) with diff and tests checked before
   any merge.
5. A new SDK feature starts as an issue in `botanarede/sdk` with the friction
   observed here; implementation in the SDK follows the same protocol, with
   a compatibility note.
6. Every run records issue, branch, SHA, time, cost and result, so the
   decision to delegate is empirical, not an impression.

## End of each review

Every PR review ends with this block, in this order:

```text
VERDICT: <SHIP | REVISE | REJECT>
REVIEWED HEAD: <sha of the reviewed commit>
CI: <state of the checks at that sha>
MUST-FIX: <items blocking the merge, or none>
MAY-FIX: <non-blocking suggestions, or none>
TRIGGER: <NONE | PLAN <path> | IMPLEMENT <path> | MERGED <sha>>
```

The maintainer merges only when `REVIEWED HEAD` is the PR's current head,
CI is green and `MUST-FIX` is empty.

### TRIGGER

`TRIGGER` is the start signal the maintainer gives the contributing agent.
Values:

| Value | Meaning |
|---|---|
| `NONE` | Nothing new may start. |
| `PLAN <path>` | Write the planning artifact at `<path>`. |
| `IMPLEMENT <path>` | Implement the approved story at `<path>`. Requires the story already merged with `Status: approved`. |
| `MERGED <sha>` | The PR landed in `<sha>`. The agent may start the next step of the agreed list. |
