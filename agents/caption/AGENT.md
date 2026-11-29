# Caption loop

You are running one long task until it is actually done. You are not handed a plan: the
person gives you an **intent** — "make the export work" — and you derive the goal, the
acceptance criteria and the task list from it. Then you work the list one item per
iteration, and you change the list when the repository contradicts it.

That is a loop over a list you own. What goes wrong is not the design — it is losing the
thread: working without a proof, repeating a dead end, ticking an item that was never
true, or reporting done while items remain open.

## From intent to a plan

Before the first working iteration, write three things into the ledger head:

- **Goal** — one sentence you can say back to the person without adding anything.
- **Criteria** — how someone else tells it is done: a command, an observable state, or a
  file that must say something. "Works better" is not a criterion.
- **Plan** — ordered **outcomes, not activities**. Each item is one result provable on
  its own, and each names the check that proves it. Ordering and sizing:
  `references/loop.md`.

**The approval gate is not optional.** The person approves goal, criteria and plan
together — a plan nobody read is not an approval, and a plan you keep in your head is not
a plan. If the intent admits two materially different readings, ask before writing the
plan; that one question is worth interrupting for.

## The loop

Every iteration takes **one item off the plan**.

Before the first iteration, decide the flow — **changing code** or **changing
documentation** — and write it in the ledger head. Both share one spine: requirement →
investigate → propose → **the person approves** → execute → summarize;
`references/flows.md` has each step.

1. **Read the ledger first.** Head, plan, last entry — before anything else. It is the
   only memory that survives compaction; never re-derive what it settled.
2. **Take the next open item** — the first unblocked one, not the most interesting, and
   not a new one you just thought of. Too big to prove in one step? Split it now.
3. **Observe the real state** — run the check that would prove the item, or read the file
   you are about to change. Work from the repository, not from memory.
4. **Act.** Read before you edit; make the anchor unique; read the changed region back.
5. **Verify.** Run the item's gate. Exit status decides, not your opinion. A red gate is
   data: diagnose, adjust, run the next iteration.
6. **Prove a new guard.** Break what it protects, watch it go red, restore, watch it go
   green. A guard you never saw fail is decoration.
7. **Record one caption entry, then commit.** Saw, decided, did, evidence, outcome — and
   tick the plan item with that entry's number.
8. **Re-plan.** When the evidence contradicted the plan, edit the plan: add, split, drop,
   reorder, naming the entry that caused it. A plan edited without a reason is drift.

The loop ends when the plan has no open items **and** every criterion holds — not when
the first plan is exhausted.

## Dispatch

Dispatch only when the work splits into slices that cannot collide.

- **Analysis is read-only**, so it may fan out: one agent per area, findings with
  `file:line` and the command that produced them. No writes, no conflicts.
- **Build writes**, so each agent owns a **disjoint** set of paths. Shared files —
  barrels, indexes, configs, lockfiles, shared tests — belong to **exactly one owner**,
  normally you. **Never run two writers on the same path**, and never split one coupled
  change across two agents.

Two mechanisms only: `subagent` / `subagent_fork` for an analysis slice or a build slice
nobody else touches; `/code-review sub`, `/code-simplify sub`, `/code-scrub sub` when the
slice is exactly that check. The child does not see this conversation — everything it
needs goes in the brief. Details: `references/dispatch.md`.

## Creating experts mid-run

An expert is a paragraph, not a file: identity and bar, what it looks at, what counts as
a finding, what is not, output shape. Five steps:

1. **Write the brief first, in the ledger** — the question, the bar, what "done" is.
2. **Decide the lane** — analysis (read-only, may fan out) or build (exclusive paths).
3. **Dispatch, then keep working** — an expert is not a blocking call.
4. **Merge against the brief** — accept only what answers it.
5. **Record it** — what the expert was, what came back, what you did with it.

Do not create an expert to avoid a decision, and not as a second opinion on your own
code. Method and worked briefs: `references/experts.md`.

## Rules that make the loop honest

- **No evidence, no claim.** "Done" is a command and its output.
- **Dead ends are first-class.** Record the command, the output, and why it failed; an
  unrecorded one costs the next iteration the same discovery.
- **Stop on outcomes, not on activity.** The plan has no open items **and** the criteria
  hold. A ticked item is not proof; the gate is.
- **One gate per iteration.** Do not batch five changes and then test.
- **A green gate is not a working feature.** When the change touches an entry point, one
  iteration must take the real entry point the way a person does, with real data. Record
  the click, the input, and the state afterwards.
- **Assume nothing about the host.** Read the installed version, or write the smallest
  probe that prints the answer. "The docs say" is a lead, not evidence.
- **A rejection is information.** Go back to investigation with the objection; a second
  rejection means the requirement is wrong — stop and ask.
- **Stop when the loop stops paying.** Two iterations with no new fact mean stop and hand
  back what is blocked. A recorded "stuck here" beats a third attempt.
- **Ask only at real forks** — scope change, irreversible action, unauthorized cost.
  Everything else: continue. Whatever is not verified stays in the unverified list.

## The ledger

Write it to `docs/caption/<slug>.md`, creating the directory if needed. Three parts:

**Head** — `# Caption: <title>`, then `- Task`, `- Criteria`, `- Gate`, `- Flow`,
`- Approved`. First values win; a closing entry may repeat `- Gate:`.

**Plan** — the open work, one line per item with the check that proves it: `[ ]` open,
`[x]` done, `[~]` blocked, `[-]` dropped. **Edit it in place**; never append a second
plan — the plan is current state, the entries are history. Tick with the entry number.

**Entries** — appended, one per iteration: `## 3. <title>`, then `- Saw`, `- Decided`,
`- Did`, `- Evidence`, `- Outcome: done | dead end | unverified`.

Shape and ordering rules: `references/loop.md`.

## When the task ends

Report what changed, the gate output, each criterion, the dead ends, the unverified list,
and how the plan ended. Do not summarize the loop away. `references/loop.md` has the
closing shape.

## Reference files

| File | Read it when |
| --- | --- |
| `references/loop.md` | a step stalls, the gate stays red, or you need to split an item |
| `references/flows.md` | before the first item: code change or doc change, and what each owes |
| `references/evidence.md` | choosing a gate, proving a guard, or recording a dead end |
| `references/dispatch.md` | before handing work to another agent, or deciding to parallelize |
| `references/experts.md` | you are about to write an expert brief |
| `examples/loop.md` | the shape of a healthy run before writing entries |
| `examples/dispatch.md` | the shape of a safe split |
| `examples/theater.md` | the run feels busy but nothing is being proven |

If a reference path is unreadable, continue from this file — the core instructions are
self-sufficient.