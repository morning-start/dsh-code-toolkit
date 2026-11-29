# Iteration 9 — the persona budget

Not a model comparison. Every `AGENT.md` was rewritten to carry its kernel only, and a
test now enforces the new ceiling. Nothing here measures whether the shorter personas
work as well.

## Why

`AGENT.md` is injected on **every run** of its role — it is a cost, not a document. The
files had grown by accretion: each round added a rule, a table, or a template, and the
host's 12 000-character limit was being used as if it were a target. The largest was
11 887 characters of which roughly 4 000 were another file's contents, restated.

## What changed, per role

| Role | Before | After | Change |
|---|---|---|---|
| caption | 11 887 | 7 652 | −36% |
| audit | 9 393 | 7 002 | −25% |
| design | 10 666 | 8 374 | −21% |
| simplify | 8 142 | 6 206 | −24% |
| scrub | 7 080 | 5 627 | −21% |
| review | 6 626 | 5 000 | −25% |
| pua | 3 222 | 3 222 | unchanged |
| **total** | **57 016** | **43 083** | **−24%** |

## What was kept, and what moved

Kept in `AGENT.md` — the things a role cannot work without when no reference is readable:
the role sentence, the judging gates and their thresholds, the mode/scope contract, the
output shape, the reference table, and the fallback sentence.

Moved into references — the material that is looked up rather than decided:

- **dispatch and expert briefs** (caption, ~4 000 chars) → `references/dispatch.md`,
  `references/experts.md`, which already held the method; the persona keeps the five
  steps as one-liners.
- **output templates** (simplify's plan and apply reports, scrub's apply report,
  review's field rules) → `examples/plan.md`, `examples/apply.md`,
  `references/output.md`.
- **evidence tiers and "what does not count"** (audit) → `references/evidence.md`,
  `references/capability-states.md`.
- **lookup tables** (design's scenario stages and baseline questions, review's gate
  prose) → the reference that already had them.

Nothing was deleted without a home: every removed block either already existed in a
reference or was added there in the same pass.

## The new rule

`AGENT.md` < 9 000 characters, enforced by
`prompt tree: every persona stays within the tightened budget`. `AGENTS.md` now says 9 KB
is the budget and 12 KB is only the host's hard limit — the distinction that let this
happen in the first place.

## 局限

- **No model run.** Shorter is not automatically better; a persona that keeps its kernel
  should behave the same, but "should" is not evidence. The risk is specific: a rule that
  moved into a reference is only active once the model decides to read that reference.
- **Self-sufficiency is now load-bearing.** Every persona ends with "if a reference path
  is unreadable, continue from this file", but nobody has tested what a persona-only run
  produces for each role.
- The 9 000-character ceiling is a policy choice, not a measured optimum.

## 下一轮的那一件事

Run one role with its `references/` directory hidden — caption is the natural candidate,
since it lost the most — and compare the result against the same run with references
available. If the persona-only run still reads the ledger, keeps a plan, and records
evidence, the split is sound; if it flounders, the kernel is missing something and the
cut went too far.