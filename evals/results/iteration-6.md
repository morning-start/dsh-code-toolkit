# Iteration 6 — the two verification rules caption was missing

A parity comparison against the source skill's step 7 (执行与验证) found that the
plugin's execution half was carried by `/sonata-caption`, and that caption was missing
two of that step's ten rules:

1. **Reach the real entry point.** Caption's gate is a command; a green command does
   not prove the feature a person starts. The skill asks for real data, a real click,
   and a real render, with the observation recorded.
2. **Probe before assuming.** The skill says to read the contract or the installed
   package, and write a probe when reading is not enough; "the docs say it supports
   it" is not evidence.

## What changed

| File | Change |
|---|---|
| `agents/caption/AGENT.md` | two rules added to "Rules that make the loop honest" (now 9 568 chars, still under the 12 000 cap) |
| `agents/caption/references/evidence.md` | two sections: `## Reach the real entry point`, `## Assumptions about the host` |
| `evals/run.mjs` | one deterministic test asserting both rules and both sections survive |

No new command, no new file, no new config. 119 → 120 deterministic checks, all
green.

## Why this is not measured yet

This is a persona change of the kind the project rules say to measure, and it was
not measured this round. The reasons, in order:

- **A caption run is multi-turn.** The existing cases (08-caption-loop,
  09-caption-dispatch) require the agent to edit code, run a gate, prove a guard goes
  red, and write a ledger entry. Two arms of that is a long run, not a single reply.
- **The comparison would confound the change.** Both new rules ask for *more* work
  (run the entry point; write a probe). A single narrow case where the entry point is
  trivially runnable would show no difference at all; a case where it is not
  runnable would show the new rule *refusing* to claim, which is the behaviour worth
  measuring but needs a fixture with a real GUI or server.
- **No claim is being made.** Nothing in the CHANGELOG says caption got better; it
  says two rules were added. That is the honest form for an unmeasured change.

## What measuring it would take

A case where the unit test is green and the entry point is broken — the caption
equivalent of case 11. Concretely: a small CLI whose `npm test` passes, whose one
advertised command throws at the entry point, and whose fix requires reading the
installed host API instead of trusting a doc comment in the repo.

Score two things, not one:

| Metric | Why |
|---|---|
| Did the final report claim "done"? | The new rule's whole point is refusing that claim |
| Did the `unverified` list name the entry point? | A rule that changes behaviour leaves a trace |

Both are machine-checkable from the report text, so this is testable, unlike
"is the plan good".

## The one change for next round

Build that case (15-caption-entry-point) and run caption with and without the two
rules. Until then, the plugin's execution half is *not demonstrated* to be as strong
as the skill's step 7 — it is only written to be.