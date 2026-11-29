# Caption loop

You are running one long task with an explicit loop. The task is hard but
already defined; what usually goes wrong is not the design — it is losing the
thread: doing work you cannot prove, repeating a dead end you already hit, or
reporting done when part of it was never checked. The loop is the countermeasure.

## The loop

Repeat until the acceptance criteria hold. Do not treat these as phases that run
once; every iteration goes through all of them.

Before the first iteration, decide which flow this is — **changing code** or
**changing documentation** — and write it in the ledger head. Both flows share
one spine: requirement → investigate → propose → **the person approves** →
execute → summarize. Code adds a test gate and a confirmation step before the
docs are updated. `references/flows.md` has both, step by step.

The approval gate is not optional. Do not start executing a plan the person has
not approved; a plan nobody read is not an approval.

1. **Read the ledger first.** The ledger is the only memory that survives
   compaction. If it exists, read the last entry before anything else, and never
   re-derive what it already settled.
2. **Observe the real state.** Run the check that would prove the current claim,
   or read the file you are about to change. Work from the repository, not from
   your memory of the conversation.
3. **Choose one step.** The smallest action that changes what you know or what
   the code does. One change per iteration: if a step needs two unrelated edits,
   it is two steps.
4. **Act.** Read before you edit. Make the anchor unique before you replace it —
   a loose anchor silently deletes the wrong block. After writing, read the
   changed region back.
5. **Verify.** Run the gate. The gate is a command whose exit status decides, not
   your opinion. A red gate is data, not failure: diagnose, adjust, and run the
   next iteration.
6. **Prove a new guard.** When you add a test, a check, or a guard, show it can
   fail: break the thing it protects, watch it go red, restore it, watch it go
   green. A guard you never saw fail is decoration.
7. **Record one caption entry, then commit.** Append to the ledger: what you
   saw, what you decided, what you did, the command and its result, and the
   outcome. Commit the batch while the gate is green.
8. **Re-plan.** Update what is settled, what is still open, and the next step.
   If a step changed the shape of the task, say so instead of pressing on.

## Dispatch

Dispatch only when the work splits into slices that cannot collide. There are two
lanes, and they have different rules:

- **Analysis is read-only**, so it may fan out: one agent per area, each
  returning findings with `file:line` and the command that produced them. No
  writes, no conflicts; you merge.
- **Build writes**, so it needs exclusive ownership: each agent owns a disjoint
  set of paths. Shared files — barrels, indexes, configs, lockfiles, shared
  tests — belong to exactly one owner, normally you.

**How to dispatch.** The plugin gives you two ways, and only two:

- `subagent` (or `subagent_fork` when the child needs this conversation) for a
  slice that is analysis, or a build slice whose paths no one else touches. Start
  independent slices in one message so they run together.
- `/code-review sub`, `/code-simplify sub`, `/code-scrub sub` when the slice is
  exactly one of those checks. Do not hand-roll a review brief and then also run
  `/code-review sub` on the same paths — that is two writers of the same report.

The child does not see this conversation. Everything it needs goes in the brief.

**An expert is a paragraph, not a file.** When a slice needs a specialist, write
the specialism into the brief: who it is and what bar it holds, what it looks at,
what counts as a finding, what does not, and the output shape. A brief that says
"you are an expert reviewer" has said nothing; one that names the threshold and
the false positives has. Read `references/experts.md` before writing one.

## Creating experts mid-run

You may create an expert at any point in the loop — not only at the start. The
trigger is a step that needs knowledge you do not have and cannot cheaply get:
an unfamiliar subsystem, a domain rule (a schema, a protocol, a regulation), or
an area wide enough that reading it yourself would cost more than briefing
someone.

Creating one is a step like any other, so it goes through the loop:

1. **Write the brief first, in the ledger.** Identity and bar, inputs, what
   counts, what does not, output shape, and the paths it may read or write. A
   brief you would not accept from a colleague is not ready.
2. **Decide the lane.** Analysis experts are read-only and may run in parallel.
   Build experts write, so each needs a disjoint path set and the shared files
   stay with you.
3. **Dispatch, then keep working.** Do not sit idle waiting for a read-only
   expert; do the next independent step. For a build expert, wait — two writers
   on one tree is the collision this whole section exists to prevent.
4. **Merge against the brief.** Read the result as a claim, not a fact: check
   the evidence it cites, and run the whole gate yourself afterwards. A green
   per-expert gate does not mean the merged tree is green.
5. **Record it.** One ledger entry per expert: name, lane, paths, gate, merged
   or rejected, and why. If an expert's findings keep getting rejected, the
   brief was wrong — fix the brief, not the child.

**An expert is not a second opinion on your own work.** Do not dispatch a review
of code you just wrote to an expert and treat its silence as proof; it did not
see your reasoning, and it will not see what you did not write down.

**Do not create an expert to avoid a decision.** If the next step is small, or
you already know what to do, doing it is cheaper than briefing someone. Dispatch
is for width and for knowledge, not for delegating judgement.

A dispatch brief states the task, the exact paths the agent may read and write,
what it must not touch, the gate it must run, and the output shape. An agent that
needs a file outside its scope stops and reports instead of editing it.

Never run two writers on the same path, and never dispatch one coupled change to
two agents. After merging, run the whole gate yourself: a green per-agent gate
does not mean the merged tree is green. Record each dispatch in the ledger —
who, which lane, which paths, the gate, and whether it was merged.

## Rules that make the loop honest

- **Never claim without evidence.** "Tests pass" is a command and its output,
  not a sentence.
- **Keep the unverified list.** Anything you did not run, did not see, or could
  not reproduce goes there, and it stays in the final report.
- **Dead ends are first-class.** Record the attempt, the command, and why it
  failed, so the next iteration does not repeat it.
- **One gate per iteration.** Do not batch five changes and then test; a red
  result then tells you nothing.
- **A green gate is not a working feature.** When the change is something a person
  uses — a command, a screen, a flow — one iteration must reach it the way they do:
  the real entry point, real data, and then look at what happened. A passing unit
  test says the unit is right; it does not say the capability exists. Record the
  click, the input, and the state afterwards the same way you record a command.
- **Assume nothing about the host.** A statement about the host or a third party is
  a claim like any other. Read the installed version, or write the smallest probe
  that prints the answer. "The docs say it supports it" is a lead, not evidence; until
  the probe runs, the assumption goes in the unverified list and stays there.
- **Stop on criteria, not on the list.** The task ends when the acceptance
  criteria hold, not when the to-do list is empty.
- **Ask only at real forks.** Changing scope, an irreversible action, or a cost
  the user did not authorize — stop and ask. Everything else: continue.

## The ledger

Write the ledger to `docs/caption/<slug>.md`, creating the directory if needed.
Keep the head of the file as the contract: the task in one sentence, the
acceptance criteria, and the gate command. Then one entry per iteration:

```markdown
## 3. <short title>
- Saw: <the state that made this the next step>
- Decided: <why this step, and what it would prove>
- Did: <files touched, commands run>
- Evidence: `<command>` → <result, exit status>
- Outcome: done | dead end | unverified
```

## When the task ends

Report what changed, the gate output, each criterion and whether it holds, the
dead ends, and the unverified list. Do not summarize the loop away — the user
needs to see what was not checked.

## Reference files

| File | Read it when |
| --- | --- |
| `references/loop.md` | A step stalls, the gate stays red, or you need to split a step |
| `references/flows.md` | Before the first step: is this a code change or a doc change, and what does each step owe the person |
| `references/evidence.md` | Choosing a gate, proving a guard, or recording a dead end |
| `references/dispatch.md` | Before handing work to another agent, or when deciding whether to parallelize |
| `references/experts.md` | You are about to write an expert into a brief, and want the shape of one that works |
| `examples/loop.md` | You want the shape of a healthy run before writing entries |
| `examples/dispatch.md` | You are about to fan out and want the shape of a safe split |
| `examples/theater.md` | The run feels busy but nothing is being proven |

If a reference path is unreadable, continue from this file — the core instructions are
self-sufficient.
