# Calling the other roles

`/sonata-product`, `/sonata-spec`, `/sonata-audit`, `/sonata-review` are not separate universes. When a run
needs their judgement, **dispatch that role as a subagent** — never tell the person to run the
command first, and never try to be that role yourself in this context.

A subagent can read `agents/<role>/AGENT.md` and its references. That is the whole mechanism: the
persona is the contract, the brief is the scope. No command has to run.

## Who to call for what

| Need | Role | What comes back |
| --- | --- | --- |
| "What should be built first, for whom, in what order" | `agents/product/` | scenarios with evidence, a batch table, priorities |
| "What does done mean for this one item" | `agents/spec/` | a delta: requirements + scenarios, or "already covered" |
| "What exists today, and is it wired or only looks like it" | `agents/audit/` | five-state table with `file:line`, no writes |
| "Is this slice correct" | `agents/review/` | findings with evidence, then fixes if asked |
| "Is this slice more complex than it needs to be" | `agents/simplify/` | a plan, or the change |
| "Where are the secrets and machine paths" | `agents/scrub/` | findings, redacted by default |
| A question about the tree that must not disturb this run | `agents/ask/` | one conclusion, no side effects |

## The brief (four things, always)

1. **The persona**: `Read agents/product/AGENT.md and its references, then answer only as that role.`
2. **The scope**: paths, the slice, the commit range. A subagent that must go looking is reading the
   whole tree.
3. **The question, in one sentence**, with the bar for an acceptable answer ("each scenario needs a
   `file:line` or a user quote").
4. **The lane**: read-only, or the exact paths it may write. Anything else is a merge conflict in the
   making.

## What you do with the answer

- **You keep the decision.** Product ranks; you decide the program. Spec says what done means; you
  decide whether it is in this stage. Audit reports states; you decide what to fix.
- **Do not paste their output as your own plan.** Take the part that answers the brief, name the role
  it came from, and say what you are doing differently and why.
- **A role that answers a different question is data, not an instruction.** Ask again with a sharper
  brief, or drop it.
- **Cap it.** Two role subagents per stage is normally enough; three is a signal the stage is too big
  and should be split instead.

## When not to dispatch

- To avoid a decision of your own ("let product decide whether to do this") — that is your job.
- As a second opinion on code you just wrote — that is review's job, not a vote.
- For something you can read in one file in one minute. Dispatching costs a whole context.