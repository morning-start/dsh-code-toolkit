# Dispatch: parallel work without collisions

## What parallel buys, and what it costs

**The test is shape, not cost.** Two or more ready items, disjoint paths, a gate each, and more
than a one-line edit per slice — that is a wave; dispatch it. One item, shared files, or one gate
for all of them is not a wave, whatever the size. The costs below decide only whether a wave that
already passes the shape test should be split *further*.

Parallelism pays when slices can be **decided independently** and their write sets are
**disjoint**. It does not pay when:

- the slices share a file, a schema or a generated artifact;
- every slice needs the same gate (you run it N+1 times anyway);
- the work is one coupled change — a rename, a signature change — however many files it
  touches;
- the order matters: migrations, schema changes;
- the slices do not exist yet — dispatch then produces collisions, not speed;
- the briefs and merges cost more than the work.

The default is one agent: you. Dispatch is for width, not for speed.

## Two lanes

**Analysis — read-only, fan out freely.** Independent questions: "how does module A handle
errors", "which call sites break if B changes". Each child returns findings with `file:line`
and what it could not determine. A child that edits has broken the lane. One question per
child; a broad question comes back broad.

**Build — writes, exclusive ownership.** Each child owns an explicit path list, exclusive for
the whole dispatch: two children never touch the same path, even at different times. **Shared
files belong to one owner** — normally you: barrels, manifests, lockfiles, config, shared test
helpers, generated code. Partition by module or directory, never by line range: two children
editing different regions of one file is still two writers on one path, and the second write
wins. A child that needs a shared file reports the need instead of editing it.

## The mechanism

| Slice | Mechanism |
| --- | --- |
| Analysis of an area | `subagent` |
| A build slice with disjoint paths | `subagent` |
| The slice *is* a review / simplify / scrub pass | `/sonata-review sub`, `/sonata-simplify sub`, `/sonata-scrub sub` |

- **One mechanism per slice.** Hand-rolling a review brief for paths you also pass to
  `/sonata-review sub` produces two reports of one change and no way to choose between them.
- **The child does not see this conversation.** `subagent` starts empty: task, paths, gate and
  output shape go in the prompt. `subagent_fork` inherits history — use it only when the slice
  needs that history, and say which part to trust.
- **The plugin's own `sub` runs are single-flight.** A second `/sonata-review sub` in one session
  is refused while one runs; wait for the report or cancel. Your `subagent` dispatches are not
  capped that way — the cap is your write-set discipline.
- **`workflow` has a bar**: the person explicitly asks for a workflow, or the wave is large
  enough that hand-dispatch stops paying. Below it, a script to write and debug costs more than
  three `subagent` calls.
- A **delegated child is refused** `subagent`, `workflow`, the messaging tools and the schedule
  tools, and cannot read or change reminders. A slice that needs sub-slices is two waves from
  here.

## Waves and the dispatch table

The plan decides what runs together: an item is **ready** when every number in its `deps` is
`[x]` and it has no `owner`. One wave is the ready items with disjoint write sets. If two items
look independent but neither can name the other's gate, they are not a wave.

The root writes the table; children never do — the ledger is a shared file, and two writers on
it is exactly the collision this page is about:

```markdown
## Dispatch
| child | lane | paths | gate | state | entry |
| --- | --- | --- | --- | --- | --- |
| agent-import | build | src/import/** | `node --test test/import` | running | — |
| agent-copy | analysis | src/, docs/ | — | returned | 4 |
```

`owner` goes on the plan item in the same edit as the row: that is what tells a resumed run to
collect instead of dispatching again. `state` runs `running` → `returned` → `merged`, or
`failed` with the reason; `entry` is the entry number that recorded the result.

## Running a wave

1. **Write the rows and the owners first, then dispatch.** A child that finishes before you
   recorded it is a result you re-derive tomorrow.
2. **Dispatch in one message** so they run concurrently.
3. **Do your own item while they run.** A wave you block on is a serial loop with extra steps.
4. **Collect with `wait_agent`**; `list_agents` says who is still running, `send_message` steers
   a drifting child instead of killing it.
5. **Merge, then prove.** Run the whole gate on the merged tree yourself, record one entry, tick
   the items with it, and move the owners to `merged`.

**Caps, because context is the real budget:** at most three children per wave, and every brief
requires a report of at most 20 lines. A six-page report costs what doing the work costs and
teaches less.

**A failed child is read, not ignored.** `failed` with the gate output goes in the row; the item
keeps its `owner` only if you re-dispatch the same child, otherwise clear the owner and reopen
it. A partial result is `[~]` with the blocker, never `[x]`.

## The brief

```markdown
- Lane: analysis (read-only) | build (writes)
- Task: one sentence
- May read: <paths or "the repository">
- May write: <exact paths, or "none">
- Must not touch: <shared files, other slices>
- Gate: `<command>` (build lane only, with its expected shape)
- Output: findings with file:line and evidence | changed files + gate output
- If blocked: stop and report; do not edit outside scope
```

A brief without "may write" is an invitation to collide. When the slice needs a specialist, the
brief also carries the expert paragraph — `references/experts.md` has the pattern and a worked
example.

Two things the brief must carry that are easy to forget, both found in a live run:

- **Every constraint you were given for yourself.** If the work may not run git, or add a
  dependency, or leave the tree, the child needs that sentence too. It inherits your words, not
  your instructions — a run that banned git for itself still had two children run `git status`,
  because the brief never said it.
- **The command, not an expected count.** "`npm run test:alpha`" is checkable; "expect pass 3" is
  a guess the child has to correct for you — both children in that run did, and were right.

## Merging

0. **Collect first.** `wait_agent` on every child in the wave before you read anything. A run that
   ends without collecting has reported on evidence it never received: in the first live run of
   this protocol the parent dispatched a test-runner that finished **66 seconds before the parent's
   own last event**, never called `wait_agent`, and reported the gate as unverified while the tree
   was in fact green. One `wait_agent` closes that gap, and it costs nothing when the child is
   already done.
1. Read each result against its brief; an agent that wrote outside its scope made a conflict,
   not a contribution — check `git status` before trusting it.
2. Merge the smallest set that satisfies the criteria.
3. Run the whole gate. A red merged gate is normal: two locally correct changes can disagree at
   the seam. Resolve it yourself — do not ask the two children to negotiate.
4. Record one entry per dispatch: agent, lane, paths, gate, merged or rejected, and why.

The rest is a decision, not a retry: a blocker means record the dead end and either widen the
scope or do it yourself; two analyses that disagree are settled by a third read, not a
majority; a build child whose gate stays red gets a smaller slice, not the same brief again; a
thin report means the brief was thin.