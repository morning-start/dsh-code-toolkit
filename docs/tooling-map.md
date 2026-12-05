# What the plugin owns, and what the host already owns

A map of this plugin's functional modules against the services and tools the running DSH
installation provides. Written after the caption round, when it turned out that most of caption's
"loop" was already an official mechanism described in our own words.

## The pipeline

Every command goes through the same shell; what differs is the contract inside it.

```text
/code-<name> "input"
  │
  ├─ SessionCommand (shell)            src/command.js
  │    register · parse flags · resolve scope · single-flight · timeout · journal
  │
  ├─ scope                             src/selection.js   → git → a sentence telling the model
  │                                                          what to read
  ├─ lane
  │    session  → agent.steer(userMessage)      (the person's own agent)
  │    child    → ctx.subagents.startActivation (isolated, empty context)
  │
  ├─ persona                           agent.ctx.systemPrompt.section
  │    AGENT.md + references/ + examples/
  │
  ├─ tool policy (children only)       agent.ctx.tools.restrict  (delegation denied)
  │
  ├─ work — the model, using host tools it already has
  │
  └─ report → $DSH_HOME/code-toolkit/journal   src/journal.js
```

Two kinds of substitution follow from that shape, and they are not interchangeable:

- **(S) service** — the *plugin* does something the Host already does. Replace our code with a
  service call.
- **(T) tool** — the *model* does something the Host already has a tool for. Replace our prose
  with the tool's name, and stop describing how to do it.

## Modules

| Module | Ours | Host | Verdict |
| --- | --- | --- | --- |
| Command registration | `SessionCommand` wrapper | `ctx.commands` | S · already official |
| Isolated agent run | `runIsolatedAgent` | `ctx.subagents.startActivation` | S · already official |
| Persona delivery | `loadPersona` + `systemPrompt.section` | `ctx.systemPrompt` | S · already official |
| Child tool policy | `DELEGATE_TOOLS` deny list | `ctx.tools.restrict` | S · already official |
| Working directory | read from `session.header.cwd` | `ctx.workingDirectory.get(session)` | S · **candidate**: the service resolves the effective directory; we read the header |
| Scope (branch / commit / count) | `src/selection.js` → `git` | `ctx.workspaceChanges` (turn diffs only) | N · keep: host records per-turn changes, not "everything on this branch vs origin/main" |
| Report schema | `src/report.js` | — | N · ours |
| i18n | `src/i18n.js` + `ctx.get('settings')` | `ctx.get('settings')` for locale | S · already official |
| Journal / status | files under `$DSH_HOME` | — | N · ours (survives a session, which is the point) |
| Caption ledger | `docs/caption/*.md` | — (no cross-session plan store) | N · ours |
| Caption plan → next item | `deps` / `owner` fields | `todo_write` (no deps) | T · ours computes, todo mirrors |
| Caption continuation | six stages | `create_goal` / `update_goal` | T · official |
| Caption progress | ledger head | `todo_write` | T · official |
| Caption dispatch | waves | `subagent` / `wait_agent` / `list_agents` / `send_message` | T · official |
| Caption large fan-out | wave cap | `workflow` | T · official, with its bar |
| Caption unattended | — | `schedule_create` | T · official; person-owned because delivery ≠ execution |
| Caption approval gate | prose | `userQuestions` / `ask_user_question` | T · **partly done** |
| Design interview | prose ("ask only three questions") | `ask_user_question` | T · **done in this round** |
| Simplify / scrub item loop | prose | `todo_write` | T · **done in this round** |
| Review findings | report schema | — | N · ours |
| Cancellation | `AbortController` + run slot | — | N · ours |

## Candidates not taken, and why

- **`ctx.approval` for the plan gate.** It exists, and at first sight "方案 → 人批" looks like an
  approval. It is not: the approval service applies a *session policy* to a permission request and
  logs the ask/outcome pair. A plan needs a decision with three outcomes and a reason, which is
  `userQuestions`. Using `approval` would have made "approve my plan" indistinguishable from
  "approve this shell command".
- **`ctx.actionCards` for `/code-status`.** A card is a UI projection with verbs; status is a
  one-line answer. The card would add a client-side kind, a session projection and a verb handler
  to show text that is already readable.
- **`ctx.agentTeams` for the caption plan.** It is a task board for Agent Teams, keyed to the Lead
  session. A caption ledger is a file in the repository, reviewable in a diff. Different lifetime,
  different audience.
- **`ctx.workflowEngine` for the six stages.** It is the engine under the `workflow` tool: a
  scripted fan-out with phases, not a protocol a person starts and steers. Caption's stages stay
  a persona; its *fan-out* uses `workflow` at the bar documented in `dispatch.md`.
- **`ctx.workspaceChanges` for scope.** It serves the recorder's per-turn summaries. Our scopes
  name a branch, a commit or a count, which the recorder does not track.

## The rule this map produced

**A tool is added to a persona when the tool's own contract matches the module's job, not because
the tool exists.** And the corollary, which is easy to get backwards:

**Never tell a persona to spawn when the plugin already spawned for it.** `review sub`,
`simplify sub` and `scrub sub` are spawned by `src/runtime.js`; their personas must not name
`subagent`, or a child will try to fan out from inside the isolation the plugin just built. Only
`/code-caption`, which runs in the person's own session, dispatches.

## Backlog, in order of payoff

1. `ctx.workingDirectory.get(session)` instead of the session header — one line, correct for
   sessions that switched directories. `src/selection.js`, `src/command.js`.
2. A `userQuestions`-backed approval at the end of `/code-product` and `/code-caption`, so a plan
   is approved by clicking rather than by typing "行".
3. `todo_write` in `audit` for its area sweep, if the sweep ever grows past a handful of files.