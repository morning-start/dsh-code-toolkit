# Iteration 16 — a real `/sonata-caption` run in a real session

Option A from the discussion: keep dispatch in the model's hands, and measure whether it happens
without being told to. Everything below is from the session event log, not from a report.

## Setup

- Sandbox profile `sb-h`: headless app, this plugin, plus a throwaway probe plugin in `tmp/` whose
  only tool (`run_code_command`) calls `ctx.commands.execute` — the host method that runs a command
  without sending it to the model.
- Fixture `tmp/live6`: two packages, two source files each with real defects, five tests per
  package, three documented gates. Baseline: alpha 3 red, omega 3 red, merged 6 red.
- The task text said nothing about agents, goals, or ledgers: *"make `npm test` pass and make every
  README describe the code as it is now"*, wrapped in the probe call.

## What the log shows

40 tool calls in the parent session, in order:

```
run_code_command get_goal pwsh×5 glob skill read×16 write×6 subagent×1 edit×4 grep×3 todo_write pwsh
```

| Claim | Evidence |
| --- | --- |
| the plugin opened the goal | `goal/change {operation: create, phase: active, maxGoalRounds: 4}` |
| the model adopted it | `get_goal` is the second call of the run |
| it dispatched **on its own** | one `subagent` call; child session `origin: subagent`, label 「跑 npm test 取证据」 |
| it kept a ledger | `docs/caption/npm-test-and-readmes.md`, 8 295 B |
| it mirrored the plan | one `todo_write` |
| the work is real | I re-ran all three gates: 5/0, 5/0, 10/0 |

So the answer to the question this round was built on is **yes**: with the shape predicate in the
system section, a caption run splits work across agents without being asked.

## What it got wrong — and it is one thing

**It never called `wait_agent`.**

- dispatch at 11:58:06, the child finished at 11:58:16;
- the parent kept working until 11:59:22 and ended;
- `wait_agent` does not appear anywhere in its 40 calls.

It then reported the gate as **unverified**, and asked the person to re-run `npm test` by hand —
while the child's green result had been sitting there for 66 seconds and the tree was already
green. The goal was left `active` for the same reason: it judged a criterion unproven.

That is the failure the protocol's own words cover ("collect before merging") and the model skipped
anyway. Wording alone did not prevent it, so the rule is now repeated where it cannot be missed:

- the system section gained **"The collect"** and **"The close"** bullets;
- `references/dispatch.md` gained step 0 of `## Merging`, with this run as the worked example.

## Not measured

- **Whether the fix works.** This is the second wording-only change to a behaviour that ignored the
  first one; it needs the same probe run again.
- **A two-child wave in a real session.** This run dispatched once, for evidence; the build was done
  by the parent itself. The predicate allows two, nothing has produced two here.
- **Cost.** 40 tool calls, one child, four goal rounds allowed and one used. No token data.
- **Why it would not run the gate itself.** Its own shell hit a Windows ACL denial in that
  workspace; it chose to dispatch a runner instead of reporting the block. Correct instinct, but
  the parent should have collected.