# Iteration 14 — does it decide to dispatch, or does it only comply?

The question behind this round: without being told, does caption work out that a task should be
split across agents? A second question rode along: without being told, does it decide that a run
needs a goal?

## The diagnosis was in the persona, not the model

Both triggers were written as things to *wait for*:

| Trigger | Was | Why it never fired |
| --- | --- | --- |
| goal | "when the person asked for the work to run to completion" | it waited for a phrase; a plain task never contains one |
| dispatch | "the briefs and merges cost more than the work" | an estimate; small work always estimates as not worth it |

Runs 1–3 are consistent with that: three goal attempts (all refused by the host), zero dispatches,
each decline argued from cost.

Both are now **shape predicates** a model can check against the repository:

- **goal** — three or more plan items, or criteria no single iteration can prove;
- **dispatch** — two or more ready items, disjoint paths, a gate each, more than a one-line edit.

## Run 4, and what changed

Same protocol, same kind of fixture, **nothing in the prompt about agents or goals**: two packages,
two source files each with real defects, five tests each, separate gates.

| | Result |
| --- | --- |
| dispatch | **2 children in one message**, no instruction, rows and owners written first |
| `wait_agent` | two calls, `timedOut: false` both |
| merged gate, re-run by me | 10/10 pass, exit 0; per package 5/5 each |
| ledger | 6-item plan, dispatch rows `merged`, entry 3 |
| proof it is not self-report | `list_agents` still lists `caption-live4/agent-alpha` and `caption-live4/agent-omega` |
| goal | **decided on its own that one was warranted** ("six plan items, criteria no single iteration proves") and called `create_goal`; refused — delegated child |

That last row is the honest boundary. The *decision* is now autonomous and traceable to a rule; the
*creation* is impossible below the top level, so the goal half still needs an in-session run.

Its decision record named the line it acted on, and the half of the page that nearly stopped it:
"The default is one agent: you. Dispatch is for width, not for speed" — overridden by "The test is
shape, not cost", because the shape passed. That is the behaviour the rewrite was for.

## Two defects the children found in the parent

Both children told the parent its brief was wrong, and both were right:

1. The parent wrote **"expect the per-package gate to pass 3"**, when each package holds five tests.
   It had guessed instead of reading the count.
2. Both children ran `git status` although the task banned git — the parent applied that constraint
   to itself and never passed it downstream. It writes words, not instructions.

`references/dispatch.md` now carries both as brief rules: state the command rather than an expected
count, and hand the child every constraint you were given for yourself.

## The defect this round found after the run

The user reported the opposite of run 4: in their own session, nothing is dispatched and no goal is
opened. Both statements are true, and the difference is the **carrier**:

| Lane | How the protocol arrives | Strength |
| --- | --- | --- |
| isolated child (`sub`) | `agent.ctx.systemPrompt.section(...)` — `src/runtime.js` | re-assembled into the prompt every step |
| current session (`inject`, the default) | one steered **user message** — `src/command.js` | competes with the whole session, and a compaction can summarize it away |

Run 4 loaded the protocol as the first thing in an empty context; a real session loads it as one
message among hundreds, and a **second** run injects a single line ("the protocol is already
installed"), so the rules then rest on a message that a compaction may already have eaten.

`inject()` now also installs a `CODE_TOOLKIT_PROTOCOL` system section carrying the two decision
rules, plus a receipt suffix so the person can tell which carrier the session got. Whether that
changes behaviour in a real session is exactly the next measurement — it is not evidence yet.

## What this round did not measure

- **The goal tier in-session.** Unchanged from iteration 13: one real session, one `/sonata-caption`.
- **Cost.** No token or wall-time data for one agent versus two.
- **The three-children cap.** Two ran; three never has.
- **Whether the shape predicate over-fires.** Every fixture so far had genuinely disjoint packages.
  A task with two ready items that *share* a file is the case that would test the other direction,
  and it has not been run.