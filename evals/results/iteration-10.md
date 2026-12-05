# Iteration 10 — caption, goals, and the task list

The diagnosis came from a question: caption was supposed to design goals and tasks with
DSH's goal tools and task-list tool, and never did. The cause was not a permission.

## Evidence

- `git log -S'create_goal' --all` and `git log -S'todo_write' --all` both return nothing.
  No version of any persona has ever named them, so this is not a regression from the
  size pass in iteration 9.
- The plugin's only tool restriction is `src/runtime.js`'s `DELEGATE_TOOLS` deny list
  (`subagent`, `workflow`, `send_message`, `summon_expert*`, `list_experts`). Goal and
  todo tools were never on it; the host's tool inspector confirms `todo_write` and
  `update_goal` are callable in the session caption injects into.
- caption had a **competing mechanism**, described in far more detail: the ledger's
  `## Plan`. A model follows the plan it was told to keep.

So the failure was an instruction gap, and the interesting part is that the gap was in
the *right* place for the wrong tool: the ledger is durable and reviewable, but it does
not make DSH keep working. Goals do.

## What changed

| Layer | Role now |
| --- | --- |
| `create_goal` / `update_goal` | opened after approval **only** when the person asked for the work to run to completion; closed with `complete` when the plan is empty and the criteria hold, or `blocked` with a concrete reason |
| ledger `## Plan` | unchanged, and still the source of truth |
| `todo_write` | rewritten from the plan every iteration, as a projection for the person watching |

The persona moved 7 652 → 8 433 characters (cap 9 000). The mechanics — the `get_goal`
first because `update_goal` needs `goal_id` and `revision`, the three-round floor on
`blocked`, why `pause` is the agent quitting quietly — went into
`agents/caption/references/loop.md` rather than the persona.

## The shape, as specified

The round ended by making the order explicit rather than implied, because the order was
the thing being asked for:

| Stage | What it produces | Its refusal |
| --- | --- | --- |
| 1. 方案 — the approach | what changes, where, why, what is not done | too vague to state? ask the two or three questions, or name the command that answers it first (`/code-design`, `/sonata-audit`) and say what you would do |
| 2. goal | one objective sentence + the criteria | not asked to run to completion → do not open a goal |
| 3. small tasks | ordered outcomes, each with its check | an item needing two gates is two items |
| 4. one item at a time | observe → act → verify → record → commit | a red gate is data, not a reason to skip ahead |
| 5. incremental updates | ticked items, rewritten todo list, edited plan | an edit with no reason is drift |
| 6. until the goal is met | `update_goal complete`, or `blocked` + reason | "I am unsure" is not blocked |

Stage 1 is the one that was missing in every earlier version: caption would take any input
and open a ledger, so a vague request became a ledger of activity. Now a task it cannot
state is refused, with the handoff named. That also closes the loop with `/code-design`,
which ends by handing approved batches to `/sonata-caption`.

## The shared spine

The six stages are caption's version of a rule that now covers every command that edits:
**propose, then act**. Encoded three ways so it cannot rot:

- `AGENTS.md` #11 states it as a project constraint, naming each command's plan artifact.
- Each acting persona carries its own sentence: review "Every fix has a written finding
  behind it", simplify "the plan comes first and in writing", scrub "the plan first: the
  dry-run JSON", caption "Write it so someone else could execute it without you".
- One test reads all four personas plus `AGENTS.md` and fails if a marker disappears.

Read-only commands are explicitly outside it: audit's product *is* the report, design's
product *is* the proposal, status and cancel have no proposal at all.

## What is tested

Markers in the persona: the goal rules (`create_goal`, `update_goal`), the projection rule
(`todo_write`, `The ledger wins`), the routing rule (`/code-design`, `/sonata-audit`,
`Never write a ledger for a task you cannot state`), the approval gate, and the two
governance rules from iteration 8. In the reference: `## The plan block`, `## The goal and
the task list`, `get_goal`, `blocked_reason`. 134 checks still pass; the persona is 8 337
characters.

**Nothing here proves the model calls the tools.** A marker test proves the instruction
exists, not that it is followed. That distinction is the whole risk of this round: the
previous state also "worked" by the same standard.

## The next measurement

Run the same task twice — one with "finish it" in the prompt, one without — and read the
transcript for three things: a `create_goal` call before the first edit, a `todo_write`
whose items match the ledger's plan, and an `update_goal complete` only after the gate
went green. If the first run skips the goal or the second one opens one anyway, the
instruction is wrong in a way no marker can catch.