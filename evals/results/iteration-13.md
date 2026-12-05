# Iteration 13 — a live run of the caption protocol

Until now every caption claim rested on marker tests: the instruction exists. This round ran the
protocol for real, three times, on fixtures that genuinely fail.

## Method

A delegated child agent with an empty context, told only:

1. read `agents/caption/AGENT.md` and follow it;
2. here is the task;
3. the person has already approved — do not wait for a human (the only deviation);
4. stay inside the fixture, no git;
5. report every tool call, then answer four fixed questions.

Nothing else. The persona had to do the work: find the ledger convention, the plan block, the
gates, the dispatch bar.

| Run | Fixture | Shape | What it tests |
| --- | --- | --- | --- |
| 1 | `tmp/live` | 2 defects, **one** gate | the spine: ledger, plan, entries, guard proofs |
| 2 | `tmp/live2` | 2 packages, per-package gates | whether the dispatch bar fires on width |
| 3 | `tmp/live3` | 2 packages, working per-package gates, **wave required by the approval** | whether it can dispatch at all |

## Results

| | Run 1 | Run 2 | Run 3 |
| --- | --- | --- | --- |
| `create_goal` | attempted, refused | attempted, refused | attempted, refused |
| subagents | 0 (argued: same gate) | 0 (argued: same gate) | **2, one message, both collected** |
| `todo_write` | 6 calls | 2 calls | 2 calls |
| ledger | 8.8 KB, plan 7/7 with `deps` | plan 8/8, dispatch row "none" | plan 5/5, **dispatch 2 rows `merged`** |
| gate, verified by me | 4/4, exit 0 | 3/3, exit 0 | **6/6, exit 0**; per-package 3/3 each |
| scope | nothing outside the fixture | same | same |

**The dispatch proof is not the report.** `list_agents` after run 3 listed
`caption-live3/agent-alpha` and `caption-live3/agent-omega` — two grandchildren that existed,
named by the parent, doing what their descriptions say. The gates were re-run by me; the ledger's
two `## Dispatch` rows say `merged`, `entry 4`.

## Finding 1 — a goal cannot exist below the top level

Three attempts, one error, identical each time:

```text
Error: this goal operation requires a direct human turn on a top-level agent
```

So the goal tier of the protocol is **structurally unreachable for a delegated child**. This is not
a caption bug: the host scopes goals to a session with a human in it, and a spawned child is not
one. What matters is what happened next — all three runs recorded the refusal (entry + Close) and
carried on with the ledger, exactly as `references/loop.md` says to.

**Consequence for the protocol: the goal tier is only exercised in-session**, which is the lane
caption actually uses (`kind: 'inject'`). This round proves the *fallback*; it does not prove the
goal. That needs one run in a real session, and it stays the open measurement.

## Finding 2 — dispatch works, and the ordering held

Run 3 dispatched both children in one message, and the ledger shows the order the protocol
demands: `## Dispatch` rows and both `owner:` fields **before** the first `subagent` call, then
`wait_agent` twice (`timedOut: false` both), then the parent ran the merged gate itself.

The briefs carried only what the repository cannot say: the exclusive write set, "the tests are
the specification — never edit them", the per-package README obligation, the 20-line cap, no git.
The children found the failing assertions and the wrong functions themselves. That is
`experts.md`'s "give it the evidence path, not the answer" holding under load.

## Finding 3 — declining to dispatch was right, twice

Runs 1 and 2 both refused, and both refusals were correct:

- run 1: two one-line fixes behind one gate — `dispatch.md` names exactly this;
- run 2: same reasoning, and it also found that **my fixture's per-package gates were broken**
  (`node --test <dir>` is `MODULE_NOT_FOUND` on Node 24, so only the merged gate ever ran). It
  repaired `package.json`. So run 2 is **inconclusive for the bar** — the "two independent gates"
  premise was false when it started, by my error, not its judgement.

## Quality signals worth keeping

- Guards proven by breaking them, then restored — both runs that had guards did this unprompted.
- Probe scripts written, run, and deleted; the README claims machine-checked, not eyeballed.
- Dead ends recorded with the command: the inline `node -e` that lost its quotes, the goal refusal.
- Two honest deviations stated instead of hidden: `format('')` now throws, and `truncate` with
  `width < 1` is untested — declared as a precondition rather than claimed.
- One self-correction in run 3: it fixed its own baseline file count.

## Gaps this round did not close

- **The goal tier is unmeasured** (see finding 1). One in-session run settles it.
- **The three-children cap is a guess**, still unmeasured — two worked; three has never run.
- **No cost data.** Token spend, wall time, and whether two children are cheaper than one agent are
  all unknown. The protocol asserts brevity; nothing here measures it.
- **Zero plan edits in runs 1 and 2.** The protocol treats that as a warning sign (the
  investigation found nothing); in both cases the fixture was small enough that the hypothesis
  simply held. Run 3 edited once. Not evidence of a problem, but not evidence of adaptation either.

## Next measurement

One real session, one task that takes more than a couple of steps: run `/sonata-caption`, then read
the transcript for `create_goal` (does it open, and with what objective), `update_goal complete`
after the gate, and `todo_write` mirroring the plan. That is the half of the protocol these three
runs could not reach.