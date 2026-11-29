# The loop in depth

## A plan is a hypothesis

A plan is a hypothesis about how the work divides. It is written before the code
answers back. The loop is how the hypothesis gets corrected: every iteration
ends with evidence, and evidence is allowed to contradict the plan. When it
does, update the plan — do not protect it.

The failure mode this prevents is the one where a plan of seven batches is
executed faithfully while the third batch quietly changed the shape of the
problem, and batches four through seven build on an assumption that stopped
being true.

That is why the plan lives **in the ledger**, as a block you edit, and not in your
head. A plan in the conversation is lost at the first compaction; a plan you only
narrate cannot be diffed between iterations.

## The plan block

```markdown
## Plan
- [ ] 1. Reproduce the failing case — gate: `node --test` names `sum([])`
- [ ] 2. Pin the current contract — gate: the coercion test passes today
- [ ] 3. Fix the empty case — gate: `sum([])` is 0, everything else still passes
```

Four rules make it a plan rather than a wish:

- **An item is an outcome with a check on the same line.** No gate, no item — that is
  a note, and notes go in the entry. If one item needs two gates, it is two items.
- **It is ordered, not bucketed.** Put the thing that unblocks the most first. For a
  defect the order is usually: reproduce → guard → change → prove the guard. For a
  feature: the smallest end-to-end path, then widen. Dependencies are why the order
  is written down at all.
- **It is edited in place.** Adding items after an investigation is normal, not a
  failure of planning. Every edit names the entry that caused it: "split item 3 after
  entry 4 showed the parser and the renderer fail separately". A plan never edited in
  a long run means the investigation is not telling you anything.
- **`[~]` is not `[-]`.** Blocked means an identified blocker and a named owner — a
  missing credential, a decision the person has to make, an environment nobody has.
  Dropped means out of scope, with the reason. Neither is a way to make the list look
  finished.

Ticking is a claim: the entry beside it must carry the command and its result. An item
ticked without evidence is the failure the whole ledger exists to prevent.

## The goal and the task list

Three artifacts, three lifetimes — mixing them up is how a run ends with three disagreeing
plans:

| Artifact | Lifetime | Answers |
| --- | --- | --- |
| `create_goal` / `update_goal` | this session's continuation rounds | should this keep running without the person? |
| `todo_write` | this session, display only | what is happening right now, that they can see? |
| the ledger's `## Plan` | the repository | what is left, and what proves each item? |

**The goal.** Create it after the plan is approved, and only when the person asked for the
work to finish without prompting them each turn. The objective is the approved goal
sentence plus the criteria, plus where the ledger is — a resumed run reads the ledger, not
your memory of why the goal exists.

Updating it is not symmetric: `update_goal` needs `goal_id` and `revision`, so call
`get_goal` first and pass what it returns. `revision` changes every round, so a remembered
one fails with a conflict.

- `complete` — the plan has no open items and every criterion holds. Not "the work feels
  done", and not "I am out of ideas".
- `blocked` — needs a `blocked_reason` naming the concrete condition, and the action is
  rejected until that condition has persisted for at least three goal rounds. Being unsure
  is not blocked.
- `pause` / `resume` / `edit` require a direct request from the person. A run that pauses
  its own goal has quit without saying so.

**The task list.** `todo_write` takes the whole list and replaces the previous one, so
rewrite it from the plan instead of appending. Order matters: it is the person's window
into which item is next. When the two disagree the ledger is right and the list is
rewritten — never the other way round, or the run starts working toward a plan nobody
approved.

Neither tool exists in every host: a spawned child may have no goal tools, and an older
host may have neither. When they are missing, say so in the entry and run on the ledger
alone — a missing tool is a note, not a reason to skip the iteration.

## Why the ledger is external

Long tasks get compacted. After compaction you keep a summary, not the detail:
which command was run, what it printed, which attempt already failed. A summary
will happily lose exactly that. The ledger is the part you can re-read.

Two rules follow:

- Read the ledger at the start of every iteration, not once at the start.
- Write the entry at the end of every iteration, even when the iteration failed —
  especially then.

## Sizing a step

A step is well sized when its outcome is one of: a claim proven, a claim
refuted, or one behavior changed. If you cannot state the gate for a step before
doing it, the step is too big or too vague.

Split when:

- two files change for unrelated reasons;
- the gate would need to be run twice to know which half broke it;
- you catch yourself writing "and also" in the step description.

## When the gate stays red

Three iterations on the same red gate is a signal, not a grind. In order:

1. Re-read the failure output, not the summary of it.
2. Check whether the gate itself is wrong (a stale expectation, a test that
   locks the old behavior). If the behavior changed on purpose, update the
   assertion — and say so in the ledger.
3. Shrink the step until the red is reproducible in isolation.
4. If it is still red, record it as a dead end with the exact command and
   output, and pick a different route. A recorded dead end is progress; an
   unrecorded one is a future repeat.

## When a change has more than one mirror

Some changes must land in several places that are maintained by hand: an enum
and its runtime list, a type and its validator, a command and its documentation.
A change that updates one mirror looks green until the second reader runs.

Before the step, list the mirrors. In the gate, include whatever reads the
second mirror. If no such check exists, that is the finding: add the guard, and
prove it fails when a mirror is missing.

## When there is nothing new to learn

The ending is criteria-based, but the loop also has to be able to fail early. Two
consecutive iterations with no new fact is that signal: nothing was learned, nothing
changed, and the next step would be the third attempt at the same thing.

What counts as "a new fact": a command's output you had not seen, a call site you
had not read, a constraint the person stated, a test that now behaves differently.
Re-running the same command and getting the same result is not a new fact. Neither is
rewording the plan.

When it happens:

1. Write the entry: what you tried, what it proved, and what is now blocked.
2. Name the decision the person has to make — a scope change, a missing credential,
   an environment you cannot reach. "Blocked on X" is a result; "still working on it"
   is not.
3. Stop. Do not spend the next iteration re-deriving what the ledger already says.

The same applies to a rejected plan: return to investigation with the objection in
hand. If the second plan is rejected too, the requirement is the thing to question,
and that conversation is with the person, not with the repository.

## Recovering after compaction

1. Read the ledger head: task, criteria, gate.
2. Read the last two entries: what was settled, what was open.
3. Run the gate once. The result tells you whether the last entry's claim still
   holds.
4. Continue from the open item, not from the beginning.

## Ending

The loop ends when the criteria hold. Then write the closing entry: gate output,
criteria status, dead ends, unverified list. If a criterion cannot be checked in
this environment, it stays unverified and is reported as such — a task is not
"done" because the remaining work is invisible.
