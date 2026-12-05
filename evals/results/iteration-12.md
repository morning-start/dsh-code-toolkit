# Iteration 12 — the plugin's modules against the host's services

The question: scan every feature, split it into modules, model the whole as a pipeline, then look
at what DSH already provides — and where an official tool exists, drop our description and use the
tool.

The scan is `docs/tooling-map.md`. This is what came out of it.

## The pipeline, and the two kinds of substitution

```text
/code-<name> → SessionCommand → scope → lane (session | child) → persona → work → report/journal
```

Two substitutions, and they are not interchangeable:

- **(S) service** — the plugin's code does what the Host already does. Replace the code.
- **(T) tool** — the model does what the Host has a tool for. Replace the prose with the tool's
  name, and stop explaining how.

Most of the plugin was already (S): `ctx.commands`, `ctx.subagents.startActivation`,
`ctx.systemPrompt.section`, `ctx.tools.restrict`. The gap was almost entirely (T): five of seven
personas never named a single host tool.

## Applied

| Persona | Was | Now |
| --- | --- | --- |
| `design` | "ask only three questions" (prose, no mechanism) | one `ask_user_question` call carrying the three, with real options |
| `simplify` | "apply one item or file group at a time" | the same, plus `todo_write` mirroring the plan so the person can see which item is running |
| `scrub` | "the redaction list" | the same, plus `todo_write` per secret |
| `caption` | approval gate in prose | `ask_user_question` with approve / amend / reject |
| `review` | — | nothing: its findings already are the list, and its fixes are one pass |

## The corollary that mattered more than the substitutions

**Never tell a persona to spawn when the plugin already spawned for it.** `review sub`,
`simplify sub` and `scrub sub` are spawned by `src/runtime.js`; a persona that names `subagent`
would make the child fan out from inside the isolation the plugin just built. Only `/sonata-caption`
runs in the person's session and therefore dispatches. A test now fails if `review`, `simplify` or
`scrub` mentions `subagent` at all.

## Refused, with reasons

Five candidates looked like wins and were not (full argument in `docs/tooling-map.md`):

- `ctx.approval` for the plan gate — it applies a session policy to a permission request; a plan
  needs a decision with three outcomes, which is `userQuestions`.
- `ctx.workspaceChanges` for scope — it serves the recorder's per-turn diffs; our scopes name a
  branch, a commit or a count.
- `ctx.actionCards` for `/sonata-status` — a UI projection with verbs, for text that is already
  readable.
- `ctx.agentTeams` for the caption plan — a board keyed to the Lead session; the ledger is a file
  in a repository.
- `ctx.workflowEngine` for the six stages — the engine under the `workflow` tool, i.e. a scripted
  fan-out, not a protocol a person steers.

## 局限

- **No service call was replaced this round.** All (S) items were already official; the only new
  (S) item is `ctx.workingDirectory`, and it is on the backlog, not done.
- **Nothing here was measured with a model.** Naming a tool in a persona proves the instruction
  exists. Whether `design` actually asks with options, or `simplify` keeps the list current, is
  unknown until a run is read.
- The map's verdicts rest on the service catalogue and on `docs/user/guide/schedule.md`; a
  service's *description* is not its contract, so a deeper read of `userQuestions` and
  `workingDirectory` may change the backlog order.

## 下一轮的那一件事

Replace the session-header cwd read with `ctx.workingDirectory.get(session)` — one line in
`src/selection.js`, one test that a session which switched directories gets the switched one.