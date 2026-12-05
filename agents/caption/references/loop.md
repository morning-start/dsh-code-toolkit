# The loop in depth

## A plan is a hypothesis

A plan is a guess about how the work divides, written before the code answers back. Every
iteration ends with evidence, and evidence may contradict the plan — then the plan changes. It is
not defended. The failure this prevents: seven batches executed faithfully while batch three
quietly changed the shape of the problem, and four through seven built on a dead assumption.

The plan lives **in the ledger**, as a block you edit: a plan in the conversation is lost at the
first compaction, and a plan you only narrate cannot be diffed against what the code says.

## The plan block

```markdown
## Plan
- [x] 1. Reproduce the failing case — gate: `node --test` names `sum([])` (entry 1)
- [ ] 2. Pin the current contract — gate: the coercion test passes today | deps: 1
- [ ] 3. Fix the empty case — gate: `sum([])` is 0, everything else still passes | deps: 2
- [ ] 4. Fix the export path — gate: one real export | deps: 2 | owner: agent-import
```

Five rules make it a plan rather than a wish:

- **An outcome with its check on the same line.** No gate, no item — that is a note, and notes go
  in the entry. One item needing two gates is two items.
- **`deps` and `owner` are the scheduler.** Ready means every dep is `[x]` and no one owns it.
  `owner` is written when a child is dispatched, cleared when its result is recorded — that is
  what stops a resumed run from dispatching the same slice twice.
- **Ordered, not bucketed.** First what unblocks the most. Defect: reproduce → guard → change →
  prove the guard. Feature: the smallest end-to-end path, then widen.
- **Edited in place.** Adding items after an investigation is normal; every edit names the entry
  that caused it ("split 3: parser and renderer fail separately"). A plan never edited in a long
  run means the investigation is telling you nothing.
- **`[~]` is not `[-]`.** Blocked means an identified blocker and a named owner; dropped means out
  of scope, with the reason. Neither is a way to make the list look finished.

Ticking is a claim: the entry beside it carries the command and its result. A tick without
evidence is the failure the ledger exists to prevent.

## The goal and the task list

| Artifact | Lifetime | Answers |
| --- | --- | --- |
| `create_goal` / `update_goal` | this session's continuation rounds | should this keep running without the person? |
| `todo_write` | this session, display only | what is happening now, that they can see? |
| the ledger's `## Plan` | the repository | what is left, and what proves each item? |

**The goal.** Open it after the plan is approved, from the shape of the work rather than from the
person's wording: three or more items, or criteria no single iteration can prove, is a run that
needs more than one turn. A one-turn task gets no goal. The objective is the approved sentence
plus the criteria plus where the ledger is; a resumed run reads the ledger, not your memory of why
the goal exists. Updating is not symmetric — `update_goal` needs `goal_id` and `revision`, so call
`get_goal` first; a remembered `revision` conflicts.

- `complete` — no open items and every criterion holds. Not "it feels done".
- `blocked` — needs a `blocked_reason` naming the concrete condition, and is rejected until that
  condition has persisted for three goal rounds. Being unsure is not blocked.
- `pause` / `resume` / `edit` need a direct request from the person. A run that pauses its own goal
  has quit without saying so.

**The task list.** `todo_write` replaces the whole list, so rewrite it from the plan rather than
appending; its order is the person's window into what is next. When the two disagree the ledger
wins and the list is rewritten — never the other way round, or the run starts working toward a
plan nobody approved.

Neither tool exists in every host: a spawned child may have no goal tools, an older host may have
neither. Say so in the entry and run on the ledger alone.

## Continuing a long run

The engine is the host's: `create_goal` keeps the session working across continuation rounds, and
the six stages are what happens inside one round.

| State | What the first iteration does |
| --- | --- |
| Same session, goal live | Read the ledger, take the first item whose deps are green |
| Session resumed, goal disarmed | `update_goal resume` — the person just asked to continue — then read the ledger |
| Unattended, nobody typing | `schedule_create` is the official mechanism; its guarantees are weaker than a loop needs, so the person owns it |

The third row is a documented limit, not a preference (installed
`docs/user/guide/schedule.md`): a delivery proves the message reached the conversation inbox, **not
that the model did the work**; exactly-once is not guaranteed; closing the Host discards a message
still waiting in an inbox; deliveries are a minute apart; a child is refused by the schedule tools.
So a run is scheduled only when the person asks, with a bounded rule and a line in the ledger
naming who created it and when it ends.

On resume the replay is short: head, plan, the last two entries, the `## Dispatch` table. An item
that still has an `owner` gets collected before anything is dispatched, or two children end up on
one path.

## Why the ledger is external

Compaction keeps a summary, not the detail: which command ran, what it printed, which attempt
already failed. Two rules: read the ledger at the start of every iteration, and write the entry at
the end of every iteration — especially when it failed.

## Sizing a step

Well sized when the outcome is a claim proven, a claim refuted, or one behavior changed — and you
can state its gate beforehand. Split when two files change for unrelated reasons, when the gate
would need two runs to say which half broke, or when you catch yourself writing "and also".

## When the gate stays red

Three iterations on one red gate is a signal, not a grind:

1. Re-read the failure output, not your summary of it.
2. Check the gate itself — a stale expectation, a test locking the old behavior. If the behavior
   changed on purpose, update the assertion and say so in the entry.
3. Shrink the step until the red reproduces in isolation.
4. Still red: record the dead end with the exact command and output, then take another route. A
   recorded dead end is progress; an unrecorded one is a future repeat.

## When a change has more than one mirror

An enum and its runtime list, a type and its validator, a command and its docs: updating one mirror
looks green until the second reader runs. List the mirrors before the step and put whatever reads
the second one in the gate. If no such check exists, that is the finding — add the guard, and prove
it fails when a mirror is missing.

## When there is nothing new to learn

The ending is criteria-based, but the loop must also fail early. Two consecutive iterations with no
new fact is the signal: nothing learned, nothing changed, and the next step is a third attempt at
the same thing.

A new fact is a command output you had not seen, a call site you had not read, a constraint the
person stated, a test that now behaves differently. Re-running the same command for the same result
is not one; nor is rewording the plan.

1. Write the entry: what you tried, what it proved, what is now blocked.
2. Name the decision the person has to make. "Blocked on X" is a result; "still working on it" is
   not.
3. Stop. Do not spend the next iteration re-deriving what the ledger already says.

A rejected plan takes the same route — back to investigation with the objection in hand. If the
second plan is rejected too, the requirement is what to question, and that is a conversation with
the person.

## Recovering after compaction

1. Head: task, criteria, gate.
2. The last two entries: what was settled, what is open.
3. Run the gate once — it says whether the last entry's claim still holds.
4. Continue from the open item, not the beginning.

## Ending

When the criteria hold, write the closing entry: gate output, criteria status, dead ends, unverified
list. A criterion that cannot be checked here stays unverified and is reported as such — a task is
not done because the remaining work is invisible.
## When the loop stalls, check the principles

Twelve cross-cutting rules — prove it works, subtract first, root cause, boundary, attack the
premise — are in `../../../shared/principles.md`. One page; worth reading when a step is not paying.
## One goal per session — and it points at the latest run

The service refuses a second goal while one is unfinished, so a second `/sonata-caption` in the same
session **re-points** the existing goal at the new task (objective and round cap edited, same goal
id). Two consequences worth knowing:

- `get_goal` before stage 2 is not optional: the objective you see is the current one, and it may
  have changed since you last read it.
- The previous run's ledger is still authoritative for that run. A re-pointed goal does not merge
  the two tasks; if the old plan is unfinished, either finish it or say you are dropping it.