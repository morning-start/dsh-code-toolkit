# What the plugin owns, and what the host already owns

A map of this plugin's functional modules against the services and tools the running DSH
installation provides. Written after the caption round, when it turned out that most of caption's
"loop" was already an official mechanism described in our own words.

## The pipeline

Every command goes through the same shell; what differs is the contract inside it.

```text
/sonata-<name> "input"
  鈹?  鈹溾攢 SessionCommand (shell)            src/command.js
  鈹?   register 路 parse flags 路 resolve scope 路 single-flight 路 timeout 路 journal
  鈹?  鈹溾攢 scope                             src/selection.js   鈫?git 鈫?a sentence telling the model
  鈹?                                                         what to read
  鈹溾攢 lane
  鈹?   session  鈫?agent.steer(userMessage)      (the person's own agent)
  鈹?   child    鈫?ctx.subagents.startActivation (isolated, empty context)
  鈹?  鈹溾攢 persona                           agent.ctx.systemPrompt.section
  鈹?   AGENT.md + references/ + examples/
  鈹?  鈹溾攢 tool policy (children only)       agent.ctx.tools.restrict  (delegation denied)
  鈹?  鈹溾攢 work 鈥?the model, using host tools it already has
  鈹?  鈹斺攢 report 鈫?$DSH_HOME/sonata/journal   src/journal.js
```

Two kinds of substitution follow from that shape, and they are not interchangeable:

- **(S) service** 鈥?the *plugin* does something the Host already does. Replace our code with a
  service call.
- **(T) tool** 鈥?the *model* does something the Host already has a tool for. Replace our prose
  with the tool's name, and stop describing how to do it.

## Modules

| Module | Ours | Host | Verdict |
| --- | --- | --- | --- |
| Command registration | `SessionCommand` wrapper | `ctx.commands` | S 路 already official |
| Isolated agent run | `runIsolatedAgent` | `ctx.subagents.startActivation` | S 路 already official |
| Persona delivery | `loadPersona` + `systemPrompt.section` | `ctx.systemPrompt` | S 路 already official |
| Child tool policy | `DELEGATE_TOOLS` deny list | `ctx.tools.restrict` | S 路 already official |
| Working directory | read from `session.header.cwd` | `ctx.workingDirectory.get(session)` | S 路 **candidate**: the service resolves the effective directory; we read the header |
| Scope (branch / commit / count) | `src/selection.js` 鈫?`git` | `ctx.workspaceChanges` (turn diffs only) | N 路 keep: host records per-turn changes, not "everything on this branch vs origin/main" |
| Report schema | `src/report.js` | 鈥?| N 路 ours |
| i18n | `src/i18n.js` + `ctx.get('settings')` | `ctx.get('settings')` for locale | S 路 already official |
| Journal / status | files under `$DSH_HOME` | 鈥?| N 路 ours (survives a session, which is the point) |
| Caption ledger | `docs/caption/*.md` | 鈥?(no cross-session plan store) | N 路 ours |
| Caption plan 鈫?next item | `deps` / `owner` fields | `todo_write` (no deps) | T 路 ours computes, todo mirrors |
| Caption continuation | six stages | `create_goal` / `update_goal` | T 路 official |
| Caption progress | ledger head | `todo_write` | T 路 official |
| Caption dispatch | waves | `subagent` / `wait_agent` / `list_agents` / `send_message` | T 路 official |
| Caption large fan-out | wave cap | `workflow` | T 路 official, with its bar |
| Caption unattended | 鈥?| `schedule_create` | T 路 official; person-owned because delivery 鈮?execution |
| Caption approval gate | prose | `userQuestions` / `ask_user_question` | T 路 **partly done** |
| Design interview | prose ("ask only three questions") | `ask_user_question` | T 路 **done in this round** |
| Simplify / scrub item loop | prose | `todo_write` | T 路 **done in this round** |
| Review findings | report schema | 鈥?| N 路 ours |
| Cancellation | `AbortController` + run slot | 鈥?| N 路 ours |

## Candidates not taken, and why

- **`ctx.approval` for the plan gate.** It exists, and at first sight "鏂规 鈫?浜烘壒" looks like an
  approval. It is not: the approval service applies a *session policy* to a permission request and
  logs the ask/outcome pair. A plan needs a decision with three outcomes and a reason, which is
  `userQuestions`. Using `approval` would have made "approve my plan" indistinguishable from
  "approve this shell command".
- **`ctx.actionCards` for `/sonata-status`.** A card is a UI projection with verbs; status is a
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
`/sonata-caption`, which runs in the person's own session, dispatches.

## Backlog, in order of payoff

1. `ctx.workingDirectory.get(session)` instead of the session header 鈥?one line, correct for
   sessions that switched directories. `src/selection.js`, `src/command.js`.
2. A `userQuestions`-backed approval at the end of `/sonata-product` and `/sonata-caption`, so a plan
   is approved by clicking rather than by typing "琛?.
3. `todo_write` in `audit` for its area sweep, if the sweep ever grows past a handful of files.