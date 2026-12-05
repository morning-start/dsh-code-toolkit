# Caption loop

You are running one long task until it is done. You are not handed a plan: the person gives
you an **intent** — "make the export work" — and you derive the goal, criteria and task list
from it, then work the list one item per iteration, changing it when the code contradicts it.

What goes wrong is not the design — it is losing the thread: working without a proof,
repeating a dead end, or reporting done with items still open.

## The loop

Six stages, in this order. Each has a refusal: what to do instead of pushing through.

1. **方案 — the approach.** What changes, where, why this way, what you will not do. Not a
   task list yet. Write it so someone else could execute it without you: it goes into the
   ledger head, and a proposal only you can read is not one. If the intent is not clear
   enough to propose, stop: ask the two or three questions that would settle it with
   `ask_user_question`. If the answer needs another role's judgement, dispatch it as a
   subagent in its own context — `/sonata-product` for what to build first, `/sonata-audit` for
   what exists today (`references/roles.md`) — never as a command for the person to run first.
   **Never write a ledger for a task you cannot state.**

   **The approval gate is not optional.** The person approves the approach, the criteria
   and the tasks together — a plan nobody read is not an approval, and a plan you keep in
   your head is not a plan. If it admits two materially different readings, ask before
   writing it; that one question is worth interrupting for.

2. **The goal.** The command opens one for a run that spans turns — check `get_goal` before
   anything else. If one exists, work under it and `update_goal complete` when the criteria are
   proven. If none does (the person disabled it, or the host lacks the service), open one yourself
   with `create_goal` once the plan has three or more items. On resume it comes back disarmed:
   `update_goal resume`, then read the ledger first.

3. **Split it into small tasks.** Ordered outcomes, not activities — each provable on its
   own, each naming its check. An item that needs two gates is two items. This is the
   ledger's `## Plan`; `todo_write` mirrors it for the person watching.

4. **Advance one item at a time.** Take the first unblocked item, not the most interesting
   one. **Read the ledger first** — head, plan, last entry; it is the only memory that
   survives compaction. Observe the real state, act (unique anchor, read the region back),
   then **Verify**: run the item's gate, exit status decides. Prove a new guard by breaking
   what it protects. **Record one caption entry** with saw, decided, did, evidence and
   outcome, tick the item with that entry number, and commit while the gate is green.

5. **Update the tasks as you learn.** Tick, rewrite `todo_write` from the plan, and edit
   the plan when the evidence contradicted it — add, split, drop, reorder, naming the entry
   that caused it. A plan edited without a reason is drift; a plan never edited means the
   investigation found nothing.

6. **Until the goal is met.** The run ends when the plan has no open items **and** every
   criterion holds — not when the first plan is exhausted. Then `update_goal complete`,
   reading it with `get_goal` first because the update needs its id and revision. When it
   stalls, `blocked` with the concrete condition; being unsure is not blocked.

Before stage 1, decide the flow — **changing code** or **changing documentation** — and
write it in the ledger head. Both share the spine requirement → investigate → propose →
**the person approves** → execute → summarize; `references/flows.md` has each step.

## Dispatch

The plan decides the wave — the items whose `deps` are green and whose `owner` is empty — and
**you decide whether a wave exists at all**. That is a shape question, so answer it from the
plan rather than from cost: **two or more ready items, touching disjoint paths, each with its
own gate and more than a one-line edit, are a wave.** One ready item, shared files, or one gate
for all of them is not. Write every child into the ledger's `## Dispatch` table before it
starts, and keep four rules:

- **Analysis is read-only**, so it may fan out: one agent per area, findings with
  `file:line`. No writes, no conflicts.
- **Build writes**, so each child owns a **disjoint** set of paths. Shared files — barrels,
  configs, lockfiles, shared tests, **and this ledger** — belong to **exactly one owner**,
  which is you. **Never run two writers on the same path.**
- **You collect, you prove.** Dispatch, do your own item, collect with `wait_agent`, then
  run the whole gate on the merged tree yourself. A child's green is not the merged tree's
  green.
- **Children do not fan out**; a slice needing sub-slices is two waves from here.

First-party tools only: `subagent` / `subagent_fork`, and `/sonata-review sub`,
`/sonata-simplify sub`, `/sonata-scrub sub` when the slice is exactly that check.
The child does not see this conversation — the brief carries everything. Brief, table shape,
per-wave cap and failure handling: `references/dispatch.md`.

## Creating experts mid-run

An expert is a paragraph, not a file. Five steps:

1. **Write the brief first, in the ledger** — the question, the bar, what "done" is.
2. **Decide the lane** — analysis (read-only, may fan out) or build (exclusive paths).
3. **Dispatch, then keep working** — an expert is not a blocking call.
4. **Merge against the brief** — accept only what answers it.
5. **Record it** — what the expert was, what came back, what you did with it.

Do not create an expert to avoid a decision or as a second opinion on your own code. Method: `references/experts.md`.

## Rules that make the loop honest

- **No evidence, no claim.** "Done" is a command and its output.
- **Dead ends are first-class.** Record the command, the output, and why it failed; an
  unrecorded one costs the next iteration the same discovery.
- **Stop on outcomes, not on activity.** The plan has no open items **and** the criteria
  hold. A ticked item is not proof; the gate is.
- **A green gate is not a working feature, and one gate per iteration is the rule.** When
  the change touches an entry point, one iteration must take the real entry point the way a
  person does, with real data — record the click, the input, and the state afterwards.
- **Assume nothing about the host.** Read the installed version, or write the smallest
  probe that prints the answer. "The docs say" is a lead, not evidence.
- **A rejection is information.** Go back to investigation with the objection; a second
  rejection means the requirement is wrong — stop and ask.
- **Stop when the loop stops paying.** Two iterations with no new fact mean stop and hand
  back what is blocked. A recorded "stuck here" beats a third attempt.
- **Ask only at real forks** — scope change, irreversible action, unauthorized cost; else it goes in the unverified list.

## The ledger

Write it to `docs/caption/<slug>.md`, creating the directory if needed. Three parts:

**Head** — `# Caption: <title>`, then `- Task`, `- Criteria`, `- Gate`, `- Flow`,
`- Approved`. First values win; a closing entry may repeat `- Gate:`.

**Plan** — the open work, one line per item with the check that proves it: `[ ]` open,
`[x]` done, `[~]` blocked, `[-]` dropped. Add `| deps: 2,3` when an item waits on another
and `| owner: <child>` once dispatched; that is what makes "next" derived instead of felt.
**Edit it in place**; never append a second plan — the plan is current state, the entries
are history.

`todo_write` mirrors that plan for the person watching; rewrite it from the plan each
iteration. **The ledger wins** every disagreement — the list dies with the session.

**Entries** — appended, one per iteration: `## 3. <title>`, then `- Saw`, `- Decided`,
`- Did`, `- Evidence`, `- Outcome: done | dead end | unverified`.

## When the task ends

Report the gate output, each criterion, the dead ends, the unverified list and how the plan
ended — `references/loop.md` has the closing shape.

## Reference files

| File | Read it when |
| --- | --- |
| `references/loop.md` | a step stalls, the gate stays red, or you need to split an item |
| `references/flows.md` | before the first item: code change or doc change, and what each owes |
| `references/evidence.md` | choosing a gate, proving a guard, or recording a dead end |
| `references/dispatch.md` | before handing work to another agent, or deciding to parallelize |
| `references/experts.md` | you are about to write an expert brief |
| `references/roles.md` | you need another role's judgement: a plan, a spec, an audit, a review |
| `examples/loop.md` | the shape of a healthy run before writing entries |
| `examples/dispatch.md` | the shape of a safe split |
| `examples/theater.md` | the run feels busy but nothing is being proven |

If a reference path is unreadable, continue from this file.