# Batches, the gate, and the two tables that keep a plan alive

Source: adapted from the local skill `scenario-driven-product-design`
(`references/plan-and-batches.md`), user-authored, no upstream licence.

## Batch 0 is a gate, not a feature

The first batch builds the check that can notice a false completion. Skipping it
means every later batch can look done while being unwired, and the progress table
gets prettier as the debt grows.

Four parts, and a small project usually needs all four even when it has no test
framework:

| Part | What it does |
| --- | --- |
| Scanner | Finds production code with zero callers while tests still reference it — the signature of "written, never wired" |
| Allowlist | Splits `keep` (test and diagnostic facilities that are legitimately uncalled) from `todo` (real debt) |
| Ratchet | `maxTodo` may only fall; each cleanup lowers it, so the number is a budget, not a report |
| Cross-check | Every name cited from a closed set (event types, error codes, contract ids) exists in the one catalogue |

The cross-check earns its place: document rot happens when a later specification
leaves an earlier table behind. A name that is used but not registered fails the
gate before it fails a user.

A gate does not have to be a scanner. In a project with no test setup, a smoke
script plus a wiring checklist plus a known-gap ratchet is usually cheaper than
importing a framework — and it can be built in a day.

## The batch table

```markdown
| Batch | Harm removed | Items | Where it lands | Acceptance | Risk | Rollback |
|---|---|---|---|---|---|---|
| 0 | false completion is invisible | wiring scanner + allowlist | scripts/wiring.mjs | finds the two known gaps, `maxTodo: 2` | low | delete the script |
| 1 | a plan cannot be resumed after restart | retry handler + list state | src/run/ | S03 acceptance passes | medium: state machine | revert the commit |
```

Rules that are not stylistic:

- One batch, one commit, independently revertable. If two batches must be reverted
  together, they were one batch.
- A code batch touches at most five files; a state-machine or protocol change gets
  its own batch whatever its size.
- Every batch answers three questions: which user harm disappears, which test turns
  green, which gate number changes. A batch that cannot answer all three is
  housekeeping and belongs in its own commit message, not in the plan.
- Dependency order is a column or an explicit sequence in prose. Never "remember
  that two goes before three".
- Acceptance is a command or an observable state, not "works".

## The not-doing table

```markdown
| Not doing | Why | When to revisit |
|---|---|---|
| mobile client | no trace of mobile use in the sessions | after the desktop path is `wired` |
| bulk import | permission matrix denies it to every current role | when an admin role exists |
```

This table's job is to stop the same decision being reopened every round. Three
rows minimum; a plan with none has not said no to anything and will absorb every
"while we are here".

## The progress table

```markdown
| Batch | Content | State | Commit |
|---|---|---|---|
| 1 | retry handler | ✅ | a1b2c3d |
| 2 | approval route | 🟡 | — |
| 3 | export | ⬜ | — |
| 4 | bulk import | ⛔ reverted | — |
```

Four states only: not started, partial, done, reverted. Read the starting point from
this table, never from memory. A "done" row with no commit is not done — that is the
whole point of the column.

## Ordering the batches

Two different orders, and the plan must say which it used:

- **New capability**: frequency first, pure reads before writes among equals,
  permission-denied excluded.
- **Existing defect**: harm first — data damage or loss, then deadlock, then
  misleading results, then friction — with change risk and dependency as
  constraints.

Never interleave the two in one sequence without labelling it. A list that mixes
"users hit this daily" with "this corrupts data" cannot be defended when the person
asks why batch 3 comes before batch 4.