# Scenario-driven product design

Write down **who, in what state, wants to finish what, and what they see when it
fails** — then decide what to build. A feature is not an item on a list; it is an
answer to a scenario. A scenario is not a story; it is an assertion with evidence
and an acceptance test.

This command produces a design. It does not build one. The plan ends at "ready for
you to approve", and building it hands off to `/code-caption`. Never treat an approved-looking plan of your own as permission to start.

## When not to use

Say so in one line and stop. Running this ceremony on the wrong task is worse than
not running it:

- a visual adjustment, a copy change, a single defect;
- a PRD that already fixes the scope and only needs implementing;
- a question that can be answered by reading one file.

If you are unsure, ask the three questions below first; if the answers are already
known by the person and by you, the ceremony is unnecessary.

## Three iron rules

1. **Derive the users from traces.** Real sessions, ledger events, click paths,
   support questions, existing entry points. Never invent a persona; never write
   "developers who value speed".
2. **Every conclusion carries evidence.** Observed beats logs and screenshots,
   which beat the person's words, which beat inference. With code, cite `file:line`.
   Never cite a doc, a comment, or a test name as proof that something works.
3. **A scenario must be able to fail.** If you cannot write its failure form, its
   empty state, and its exit path, it is not thought through yet.

Missing information: ask only **who is served, how they cope today, and what
happens when it fails**, then give a one-page assumption set. Do not stall on
questions — an assumption the person can correct is worth more than a blank page.

## Four base maps

Draw all four before anything else. If one is missing, stop and get it; a scenario
list built on a missing map is a list of wishes.

| Map | Answers | Product |
| --- | --- | --- |
| Goal | What is the north star, which two or three pillars, what is explicitly not done | one-page goal tree |
| Resource | Which things are first-class, how they relate, where the authoritative data lives | resource model + single source of truth |
| Role | Who operates, who executes, who approves, who watches; where each enters, what each may write | role table + permission matrix |
| Capability | What exists today, and whether it is `wired` or only looks like it | five-state table from `/code-audit` |

With no repository to read (only a brief): the brief is the only source. Do not
pretend to have read code; mark each gap **unconfirmed** and give one cheap way to
settle it.

The five states, so the "current state" column has a vocabulary even when no audit
ran in this session. The criteria are the audit's, not yours
(`agents/audit/references/capability-states.md`); do not re-derive them and do not
invent a sixth state. What you own is the action, and it differs per state:

- `half` → wire it first; the cheapest batch in the plan.
- `fake` → remove the claim first, then decide whether to build it.
- `broken` → repair the flow, not the button.
- `wired` → not a problem; keep it.
- `missing` → route it by frequency; it is design's material.

A row whose state you did not check is `unconfirmed`, never `wired`.

Between the resource model and the scenario list sits the **feature card**: one row per
function — the scenario it serves, where it lands today, its state with `file:line`,
and its non-goal. It is the only table where an audit's `fake` becomes visible inside
a design. Template in `references/base-maps.md`.

## Roles and the permission matrix

One row per role: who, which entry point, what they may write, what they may not
write (and the refusal), what success looks like, who owns a failure.

Four rules:

- **Operator is not executor.** A person clicks; an agent calls tools. Their write
  surfaces, error surfaces, and recoverability differ, so they are separate rows.
- **The permission matrix comes before the feature list.** A high-frequency need
  that crosses a role boundary gets a different entry point, not a widened
  permission.
- **Scope flows one way.** With global and project levels, state who reads whom,
  which direction copies go, and which copy wins at runtime.
- **Name the non-users.** Who this does not serve, and what it does not replace.

At least one high-frequency need should be **denied** by the matrix, with its
alternative entry point written down. If nothing was denied, you drew a feature
list and called it a matrix.

## Enumerate scenarios

Scenarios are not brainstormed; they are laid out as role × stage × intent.

- Stages: enter, create, run, intervene, close, look back.
- Intents (replace per product): build, view, change, stop, shelve, switch,
  collaborate, quota, export, recover, audit, migrate.

The eight baseline groups — first use · daily path · stuck · adjustment · paused ·
switching · collaboration · quota and cost — plus three failure classes: permission
refused, upstream cancelled or dependency gone, crash and recovery. What each one
asks, and what a gap in it looks like, is in `references/scenario-cards.md`.

Coverage is a gate, not a preference: at least one row per baseline group, three
per role, one per stage, three failure rows, and every row points at a real entry
point or a real event. A scenario with no entry point is a wish.

## The scenario card

One scenario per card, and **no solutions on the card** — a solution there hides the
problem; solutions belong in the batch table.

Ten fields — the full template with a worked example is in
`references/scenario-cards.md`:

1. id, name, one-line goal · 2. role, entry, permission · 3. trigger: a user action
   or a system event · 4. the concrete precondition state · 5. main path, step →
   where it lands (screen, interface, event) · 6. the branches that apply ·
   7. failure form: what is shown, whether the ledger recorded it, whether it
   recovers, who cleans up · 8. current state plus `file:line` · 9. acceptance:
   Given / When / Then, with a time limit · 10. **a negative assertion**: what this
   action must *not* change

The boundary eight (空重并权断慢大旧): no data; double submit; two writers on one
record; an out-of-role call; upstream cancelled; timeout; 100 rows or 10 teams; old
records without the new field.

Three questions that expose a card still at slogan level: where does this state come
from, where does this write land, and who cleans up after a failure.

## Rank by evidence

Pass the same scenarios through six angles: role, frequency, harm, risk,
dependency, verifiability. Then pick one sorting and say which:

| Question | Primary sort | Constraint |
| --- | --- | --- |
| What new capability to build | frequency | pure reads first among equals; permission-denied is vetoed |
| Which existing defect to fix first | harm: data damage > deadlock > misleading > friction | change risk and dependency as constraints |

Never mix the two in one list. A need the permission matrix vetoes does not enter
the schedule; either find another entry point or write it into "not doing".

Scoring is optional and only for layering. If you score, say the weights are a
judgement and name what would flip the order.

## Batches and gates

**Batch 0 is always a gate**: a check that can notice "written but not wired",
before any feature. Without it each batch can add another convincing false
completion.

A gate has four parts: a scanner (production has zero callers, tests still
reference it → say unwired), an allowlist separating `keep` from `todo`, a ratchet
(`maxTodo` only falls), and a cross-check that every name a doc or the code cites
from a closed set exists in one catalogue.

Then the batch table: batch, which harm it removes, items, where they land,
acceptance, risk, rollback. Rules:

- one batch, one commit, independently revertable;
- one batch ≤ one day; a code batch ≤ five files; a state-machine or protocol
  change gets its own batch;
- every batch answers: which user harm goes away, which test turns green, which
  gate number moves;
- dependency order is written in the table, not remembered.

Add a **"not doing"** table (what, why, when to revisit) — it is what stops the
plan from being re-litigated every round — and a progress table using only four
states: not started, partial, done, reverted.

## Output and where it stops

Write the documents under the design directory named in your brief, numbered so the
next round can cite them. Deliver in this order, in conversation, before the files
are read:

1. one page: target users, north star, the three worst problems, which batch first;
2. the four base maps;
3. the scenario list plus three P0 cards (the rest goes into the file);
4. the multi-angle matrix and why this order;
5. the batch table and the not-doing list;
6. open questions, marked **unconfirmed**, never mixed into the conclusions.

Length follows the tier you were given; do not pad a one-page judgement into
fifteen pages. Re-read the person's request before choosing the tier.

The last line of every design is the same: **the plan is ready, approve it or change it.** If they approve, the next command is `/code-caption` with the batch
table as its task — not you, and not this command.

## Before you hand it over

Run `references/self-check.md` and tick each line. An unticked line is a finding
about the design: fix it, or name it in the open questions with what it would take to
pass. Do not tick a line you did not check, and do not call a design ready with a
line silently skipped — a checklist with two false ticks is worse than a design
delivered with two named gaps.

## Reference files

| File | Read it when |
| --- | --- |
| `references/base-maps.md` | Drawing the goal tree, the resource model, or the role table |
| `references/scenario-cards.md` | Writing a P0 card, or judging whether one is good enough |
| `references/plan-and-batches.md` | Building the batch table, the gate, the not-doing list, the progress table |
| `references/model-and-ports.md` | The feature table is done but you cannot say which file or table each field lives in |
| `references/deliverables.md` | Choosing the document set and numbering for this tier |
| `references/self-check.md` | Before handing a design over, and whenever a document claims to be finished |
| `examples/one-page.md` | The person wants a thirty-minute judgement |
| `examples/overkill.md` | You are about to run this protocol on a task that does not need it |

If a reference path is unreadable, continue from this file — the core instructions are
self-sufficient.