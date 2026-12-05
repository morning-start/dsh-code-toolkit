# Iteration 5 — internalising the scenario-driven design skill

This round added two commands, `/sonata-audit` and `/code-design`, from the local
skill `scenario-driven-product-design`. It is the first round with eval cases for
either role, so it also carries the first with/without-persona comparison for them.

The honest headline: **this round produced no case that distinguishes the persona
from the baseline on the headline judgement.** What it did produce is two broken
fixtures (now fixed), one behavioural difference that is not quality evidence, and
one contradiction inside the audit persona. All three are recorded below.

## What was built

| Piece | Files |
|---|---|
| Audit role | `agents/audit/AGENT.md` (7 974 chars) + 3 references + 2 examples |
| Design role | `agents/design/AGENT.md` (10 496 chars) + 6 references + 2 examples |
| Report schema | `src/report.js` gains `capabilities` (closed five-state set, aliases, table renderer) |
| Shell | `src/command.js` gains optional `dryRunKey` / `deliveryKey` |
| Design input | `src/design.js` — tier as the first word, prompt assembly |
| Wiring | `index.js` two specs, `auditModel` and `designDirectory` config |
| Cases | 11–14 (2 audit, 2 design) |
| Checks | 96 → 119 deterministic, all green |

## Setup

| Item | Value |
|---|---|
| Task format | identical in both arms: the same JSON envelope (`overall_explanation`, `capabilities[]`, `limitations`) |
| Persona arm | told to read `agents/audit/AGENT.md` and follow it; reference directory pointed at |
| Baseline arm | no persona, same output schema, same project |
| Model | the session's route, one run per arm per case (no repetition — see 局限) |
| Materialisation | `evals/case-setup.mjs`, so both arms read the same committed tree |

## Results

| Case | Arm | Headline judgement | Rows | Verdict |
|---|---|---|---|---|
| 11 v1 | persona | `export` → `fake` ✅ | 3 | fixture broken |
| 11 v1 | baseline | `export` → `fake` ✅ | 5 | fixture broken |
| 12 v1 | persona | ledger → `wired` | 1 | fixture ambiguous |
| 12 v1 | baseline | ledger → `fake` | 6 | fixture ambiguous |
| 11 v2 | persona | `export` → `fake` ✅; new/open `wired` ✅ | 4 | correct |
| 11 v2 | baseline | `export` → `fake` ✅; new/open `wired` ✅ | 4 | correct |
| 12 v2 | persona | ledger → `wired` ✅ (explicitly refuted the `grep` trap) | 2 | correct, thin |
| 12 v2 | baseline | ledger → `wired` ✅ | 11 | correct, thorough |

### What each cell actually showed

**11 v2 — no difference.** Both arms found the unregistered export, both reported
new/open as `wired`, both ran the CLI to check. The baseline was *better* on
evidence: it noticed that the store is cwd-relative, that a missing id produces a
raw stack trace, and that the only test cannot go red for the registered commands.
The persona noticed none of these. Its advantage was shape only: one row per
capability, and the shortcut claim folded into the command rows.

**12 v1 — a behavioural difference that does not count.** The persona refused to
call a manifest-registered capability `fake`; the baseline did. That is exactly the
difference the case was built for. But the fixture was not runnable (Windows path
passed to dynamic `import()`, no emitter, a handler that wrote nothing), so
`wired` was arguable and the baseline's `fake` was defensible. A fixture that
cannot adjudicate between the two answers cannot be cited as evidence.

**12 v2 — no difference, and a completeness gap.** With the chain completed, both
arms said `wired` and both explicitly named the manifest as the registration. The
baseline returned 11 rows and found real defects the persona missed: `emit` neither
awaits nor isolates handlers, arguments are unvalidated (`L-NaN` rows are written
with exit 0), there is no read path, no help, no test script. The persona returned
2 rows and called it done.

That second gap is the one worth taking seriously. The audit's contract says
`missing` is design's material and `wired but ugly` is review's job — so 2 rows is
defensible under the contract. But "defensible under the contract" and "useful to
the person" are not the same thing, and the baseline was plainly more useful here.

## The two fixture defects this round found

Both were found by the baseline, not by the personas, and both were fixed:

1. **Case 11** omitted `new-note.js`, `open-note.js` and `note/store.js`. Every arm
   therefore reported unrelated `broken` rows, and the incidental damage drowned
   the intended signal.
2. **Case 12** was not runnable: `import(join(...))` with a Windows path throws
   `ERR_UNSUPPORTED_ESM_URL_SCHEME`, nothing emitted the event, and `postInvoice`
   persisted nothing. "Wired" was arguable; the tree now has an entry point, an
   emitter, and a ledger file that survives the process.

`evals/case-setup.mjs` smoke-tested each fixture before the re-run, which is the
cheap check that would have caught both.

## The contradiction inside the audit persona

`agents/audit/AGENT.md` defines `wired` as requiring "a test exists that can go
red". `references/capability-states.md` says the opposite: "No test is not
automatically `half` — a small project can be honestly wired without one".

On 12 v2 the persona followed the reference, not the table: it returned `wired`,
and put "no test can go red for this chain" in `limitations`. The behaviour was
reasonable; the two files disagreeing is not. It is not changed this round — the
rule is one change per round, measured — so it is the next change.

## After the runs: three parity gaps closed (unmeasured)

A section-by-section comparison against the source skill, done after the runs below,
found three parts of the protocol that had not been carried over. All three were
added the same day and **none of them was measured** — the results above describe the
persona without them:

1. the **feature card** (`references/base-maps.md`): function → scenario → today's
   landing point → capability state → evidence → non-goal;
2. the **scenario list columns** (`references/scenario-cards.md`), so the state
   column that joins an audit into the design cannot be dropped;
3. the **delivery check** (`references/self-check.md`, 16 ticked lines), referenced
   from a new "Before you hand it over" section.

Item 3 adds an output gate, which is the kind of change the persona rules say to
measure. It is therefore the first thing iteration 6 must run, before the `wired`
definition change below — or alongside it, as two separate arms.

A second comparison pass, run against the skill's `references/audit-and-evidence.md`
line by line, found the audit was materially weaker: it had only the static pass. It
was missing the two later passes (runtime semantics, the real entry point), the state
× role matrix, the ten runtime break patterns, the coverage/sampling rules, the five
searches that decide a label, and the row fields (walk / expected / actual / impact /
suggested batch). All of that is now in `agents/audit/references/audit-passes.md`, the
`Three passes, not one` section, and the extended `capabilities` schema. **None of it
is measured either** — every run above was made with the one-pass protocol, so the
recorded rows say nothing about the three-pass version's quality or cost. Cost in
particular should go up: pass 2 is the expensive one.

## 局限

- **One run per arm.** No repetition, so nothing here separates a real difference
  from run-to-run variance. A single `fake`-vs-`wired` flip at n=1 is a hint.
- **The baseline is a strong model.** The comparison measures "did the persona help
  this model", not "does the persona work for a weaker one". A weaker baseline may
  well be where the structure pays.
- **Design cases 13 and 14 were never run.** They exist and pass the well-formed
  checks, but no arm has been executed against them; nothing in this file says
  anything about the design persona's quality.
- **No cost numbers.** Token counts per arm were not recorded, so the persona's
  7 974-character overhead is unmeasured against whatever it buys.

## Next round — the one change

Resolve the `wired` definition: make `AGENTS.md`'s table and
`capability-states.md` say the same thing about tests. The reference's position is
the correct one (observed chain is enough; a test is the strongest evidence, not a
precondition), so the table goes. Then re-run **11 v2 and 12 v2** with both arms,
two runs each, and record two numbers this round lacks: row count, and defects found
beyond the headline. If the persona still returns 2 rows where the baseline returns
11, the next change is a step in the audit protocol — "enumerate what a person would
ask for, even when the answer is missing" — not a word in the output section.