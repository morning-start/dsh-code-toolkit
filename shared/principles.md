# Twelve principles worth keeping

Source: distilled from [`cursor/plugins` — pstack](https://github.com/cursor/plugins/tree/main/pstack)
(MIT, the `principle-*` skills). The selection and the wording are ours; twelve of its twenty-four,
chosen for a toolkit that reviews, plans and builds code.

Each one is written as **the rule**, **how you know you broke it**, and **where it bites**. A
principle you cannot violate on purpose is decoration.

## 1. Prove it works

Run the thing. A claim without a command and its output is a hypothesis.
**Broken when:** you describe what the code "would do" without executing it, or cite a doc as proof.
**Bites:** every "done" in a caption entry, every review finding about behaviour.

## 2. Subtract before you add

The cheapest change is the code you did not write. Ask what can be deleted first; a new branch in
an existing function is usually a missing abstraction, not a missing case.
**Broken when:** the diff only adds, and nobody asked whether the old path can go.
**Bites:** `/sonata-simplify`, and any review that passes a 300-line function as fine.

## 3. Fix the root cause

A guard at the call site hides a bug the next caller inherits.
**Broken when:** you add a null check instead of asking why it can be null.
**Bites:** `/sonata-review` findings; a "fix" that another entry point would re-break.

## 4. Sequence verifiable units

One change, one way to tell it worked. Two proofs bundled in one step means neither is checked.
**Broken when:** an item's gate is "tests pass" for six unrelated edits.
**Bites:** the caption plan; every split that mixes a rename with a behaviour change.

## 5. Test behaviour, not implementation

A test that breaks when you rename a private function tests the wrong thing.
**Broken when:** the assertion reaches into internals the caller cannot see.
**Bites:** choosing a gate; judging whether a test is worth keeping.

## 6. Make operations idempotent

Running it twice must equal running it once. Append-only writers and re-runs are where this dies.
**Broken when:** a second run leaves duplicates, or a retry needs a manual cleanup.
**Bites:** migrations, sync jobs, batch writers, caption resumptions.

## 7. Migrate callers, then delete the legacy path

Keeping both paths "for safety" is two behaviours nobody tests together.
**Broken when:** the old API is still exported after every caller moved, with no removal ticket.
**Bites:** renames, interface changes, spec deltas with `REMOVED`.

## 8. Respect the boundary

Each writer owns a disjoint set of paths. Shared files — barrels, configs, lockfiles, ledgers —
belong to exactly one owner.
**Broken when:** two agents edited the same file in one wave, or you "just touched" someone's file.
**Bites:** dispatch; review scope; any parallel work.

## 9. Model the domain before adding fields

A column added to carry a second meaning is a missing entity.
**Broken when:** the same field holds a id in some rows and a version in others.
**Bites:** schema changes, spec requirements, API contracts.

## 10. Minimize reader load

Code and documents are read far more than written: fewer concepts per screen, names that say what
they are, no two ways to do one thing.
**Broken when:** a reader needs a second file to understand the first.
**Bites:** naming, doc structure, the shape of a change proposal.

## 11. Guard the context window

What the next iteration needs must be written down, or it is lost: ledger entry, `file:line`, the
command that proved it.
**Broken when:** an insight lives only in this conversation.
**Bites:** caption entries, review findings, dead ends.

## 12. Attack the premise

Before optimising the solution, ask whether the problem is the one worth solving — and say so when
it is not.
**Broken when:** you answer "how do I make X faster" without asking whether X should exist.
**Bites:** `/sonata-product`; the first minute of any review; a plan that is really a task list in
disguise.