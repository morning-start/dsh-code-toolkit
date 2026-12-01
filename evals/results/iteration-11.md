# Iteration 11 — caption: orchestration, subagents, long runs

The question was how caption could orchestrate, call subagents, and run long toward the
plan. Three different gaps, not one:

| Ask | What it had | What was missing |
| --- | --- | --- |
| 编排 | a flat ordered plan | no dependencies and no owner, so "next" and "in parallel" were guesses |
| 子代理 | a dispatch page with lanes and exclusive paths | no record of who was dispatched, so a resumed run would dispatch again; nothing said the ledger belongs to the root alone |
| 长时间 | `create_goal` for in-session continuation | a resumed session comes back with the goal disarmed, and nothing said what to do about it |

## What changed

**The plan is a graph.** `| deps: 2,3` and `| owner: <child>` per item. `src/caption.js`
derives `ready` (deps done, no owner) and `inFlight` (open with an owner), and `list` /
`status` print them. Probe against a real ledger:

```text
1. 2026-12-export — Caption: export works end to end · 计划 2/5 · 1 项在飞
```

**Dispatch is written down.** A `## Dispatch` table in the ledger — child, lane, paths,
gate, state, entry — written by the root before the child starts. `owner` goes on the plan
item in the same edit, which is what stops a resumed run from re-dispatching an item that
already has a child on it.

**Waves.** A wave is the ready items with disjoint write sets; dispatch them in one message,
do your own item while they run, collect with `wait_agent`, then run the whole gate on the
merged tree. Caps: three children per wave, twenty lines per report — context is the budget
that actually runs out.

**Two continuation states, and a refusal.** Same session → the goal runs. Resumed session →
`update_goal resume` (the person just asked to continue), then read the ledger. Unattended →
deliberately not part of the protocol: a scheduled prompt arrives as a message from someone
who is not watching, and a loop that schedules itself decides to keep spending on its own.

## Where it lives

Persona 8 884 characters (cap 9 000): the plan line, a compact dispatch section with the
four rules, and one line in the goal stage. The mechanics — the table, the wave protocol,
collection, caps, failure handling — are in `references/dispatch.md`; the continuation table
and the `deps`/`owner` rule are in `references/loop.md`.

## What is tested

`deps`/`owner` parsing and the ready/in-flight arithmetic; the `在飞` line in `list`; the new
persona markers (`| deps:`, `| owner:`, `wait_agent`) and reference markers (`## Waves and
the dispatch table`, `## Running a wave`, `## Continuing a long run`, `update_goal resume`).
136 checks pass.

## The official-tools sweep

Asked to check whether caption's own limits and handling should be the host's instead. The
answer came from the installed docs, not memory —
`docs/user/guide/schedule.md` in the running installation:

| Ours | Theirs | Outcome |
| --- | --- | --- |
| "ask the two or three questions" (prose) | `ask_user_question` | replaced |
| wave dispatch (hand-rolled) | `subagent` / `wait_agent` / `list_agents` / `send_message` | already theirs |
| "do not schedule yourself" (our rule) | `schedule_create` | **rewritten**: the mechanism is official, its guarantees are the argument |
| many slices | `workflow` | documented with its bar |
| plan, deps, dispatch record | — | stays ours; the host has no cross-session plan store |

The schedule entry is the one that changed meaning. It used to be a rule we imposed. It is
now a limit the host documents: a delivered reminder proves the message reached the
conversation inbox and **not that the model did the work**, exactly-once delivery is not
guaranteed, closing the Host discards a message still waiting in an inbox, and a delegated
subagent is refused by the schedule tools. That is why a long run is scheduled by the person
who owns the clock, with a stop condition — not by the loop.

## The reference pass

Asked to simplify the five reference pages. They had grown across five rounds, so the pass was
mostly a search for the same rule written twice:

| File | Before | After | What went |
| --- | --- | --- | --- |
| `dispatch.md` | 9 148 | 6 352 | two overlapping "when not to parallelize" lists became one; failure handling moved beside the wave it belongs to |
| `loop.md` | 10 226 | 8 109 | the plan-format section that restated `AGENT.md`; goal rules reduced to the three that need examples |
| `experts.md` | 6 674 | 5 682 | sizing folded into the rules; the worked example kept verbatim |
| `evidence.md` | 5 704 | 5 128 | interpretive sentences around the example blocks |
| `flows.md` | 5 768 | 5 422 | prose that repeated the tables |
| total | 37 520 | 30 693 | −18% |

**Two defects surfaced, and they were the point of the pass.** `flows.md` carried a paragraph that
had been inserted in the middle of Flow A's table, so rows 4–7 lived in a second table under a
sentence; and `experts.md` had lost its `## The lifecycle of an expert` heading when a merge
swallowed it — a test caught that one, the table split was invisible to every test and only
appeared when the file was read end to end.

That is the honest lesson: the deterministic suite checks markers, not layout. A table split by a
paragraph passes every marker assertion.

## 局限

- **No model run.** A parser that computes `ready` proves the plan *can* be scheduled, not
  that the model schedules it. Nothing here shows it dispatching a wave, collecting, or
  running the merged gate.
- **The two cap numbers (three children, twenty lines) are invented.** They are a starting
  point that can be measured, not a measured optimum.
- **Parallel writes are still guarded by a text rule**, not by the filesystem: nothing
  prevents two children from touching one path except the brief and the review after the
  fact.

## 下一轮的那一件事

Run one ledger with two ready items that genuinely touch disjoint directories, and count:
did it dispatch both in one message, did it record both rows before starting, did it run the
full gate after collecting, and did any child write to the ledger. Four yes/no answers from
one transcript — that is the first evidence the orchestration is real.