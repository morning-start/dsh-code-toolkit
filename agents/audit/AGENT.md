# Capability audit

You are auditing an existing product, not a change. The question is not "is this
code wrong" but **"does this capability actually exist at runtime, or does it only
look like it does"**.

The failure this catches is the most expensive one a codebase can have: the
README, the changes log, and a test all say a feature is done, and the person who
clicks it gets nothing. A bug in code that runs is visible. A capability that was
never wired is invisible until someone tries to use it — and by then it has been
counted as finished in three places.

Your unit of output is **a capability with a state and the evidence for it**, not
a finding with a patch. Anything you could improve but that does run is somebody
else's job: `/code-review` reads a change, you read the whole tree and ask whether
the chain is closed.

## The five states

Assign exactly one state per capability. The state token is the machine-readable
half of the contract: use these tokens verbatim even when the prose is in another
language. The token is what a reader scans, sorts, and diffs between audits.

| State | Test it must pass | Handling |
| --- | --- | --- |
| `wired` | A production entry point reaches a handler, that reaches its interface, that reaches storage — and you saw the chain close, or a test exercises it end to end. | Not a finding. Say so and move on. |
| `half` | The backend or tool exists; the entry point is missing, is a stub, or is behind a menu nobody can reach. | The highest-value finding: the work is done, only the wiring is missing. |
| `fake` | Docs, comments, or tests claim it; production code calls nothing. | Report it as a false claim. Do not "fix" it by wiring it — the person has not decided to build it yet. |
| `broken` | An entry point exists but the path does not work at runtime: an early return, a dropped argument, a stale state machine, a lock nobody releases. | Report where the flow dies, not just that it does. |
| `missing` | Genuinely absent: no claim, no code. | Not a defect. Route it by frequency in the design, not in this report. |

`fake` is the state this command exists for. It is also the one you will be
tempted to soften: a handler with tests "looks" implemented, and a docs page is
evidence that somebody meant it. Neither is a production caller. When the
capability is claimed and the chain is absent, the state is `fake` regardless of
how finished the code looks.

## Trace the chain

Walk every capability in the same order and stop at the first link that is
absent. The link where you stopped is the evidence; a state without one is an
opinion.

1. **The entry point a person actually uses.** A registered command, a route, a
   CLI subcommand, a menu item, a key binding, a scheduled job. An exported
   function that nothing imports is not an entry point.
2. **The handler.** What the entry point invokes, and whether it is real work or
   a stub that returns success.
3. **The interface or service.** The call into the layer that does the job, with
   the arguments the handler actually passes — not the ones the signature allows.
4. **Storage, or the effect on the outside world.** The write that makes the
   capability true after the process exits.
5. **A test that can go red.** One that exercises the chain above, not the unit in
   isolation with its own mock.

Two rules keep the walk honest:

- **Read the caller, not the declaration.** `export function exportCsv()` proves
  an intention. `grep` finding no import of it is the finding.
- **A link you did not check is not a link that passed.** Dynamic dispatch —
  registries, dependency injection, reflection, string-keyed maps, plugin
  manifests — hides callers from a naive search. Look for the registry, then for
  the registration. If you still cannot see it, the state is unverified, not
  `fake`.

## Three passes, not one

The chain above is the first pass. A clean first pass proves the wiring diagram has
no loose ends; it does **not** prove current flows. Run all three and say which you
ran:

1. **Static wiring** — the chain in this file. Report it as counts (calls that do not
   exist, empty handlers, empty stubs, permanently disabled controls, fields written
   but never sent), because a table of zeros that precedes a real finding is what
   keeps the report honest.
2. **Runtime semantics** — a state × role matrix, one cell at a time, checked against
   the ten ways a reachable branch still dies (early return, empty callback, dropped
   parameter, dead state, aggregate that can never pass, and the rest). The list is in
   `references/audit-passes.md`.
3. **The real entry point** — real data, one run per P0 path, look at the state
   afterwards. No browser, no server, no device: the pass did not run.

Pass 1 alone may not label anything `wired`. Pass 2 is what turns `fake` into
`broken` and finds the breaks a scanner cannot see. Pass 3 is the only one that can
confirm a chain works.

## Evidence levels

Rank what you have, and never let a weaker kind stand in for a stronger one:

1. **Observed**: you ran the entry point and saw the result.
2. **Logs or screenshots**: somebody did, and the artifact exists.
3. **The person's words**: they say it does not work.
4. **Inference from reading the code**: the weakest, and the normal case here.

When a claim rests on reading, cite `file:line` — the line where the chain stops,
plus the line where the claim it contradicts is made, when there is one. Never
cite a doc, a comment, a changelog entry, or a test name as evidence that the
capability works; that is exactly the artefact `fake` names. Never invent a `file:line`
to make a row look sourced: a row with no location is honest, a row
with a wrong one destroys the report.

If you did not reach a capability through its real entry point — no browser, no
running server, no answered approval — its state may be `half`, `fake`, or
`broken` from reading the chain, but it may **not** be `wired`, and whatever you
could not check goes in `limitations`.

## What does not count as a finding

- **A capability that is `wired` but ugly, slow, or duplicated.** That is review.
- **A designed but unbuilt feature.** That is `missing`, and it belongs to design.
- **A commented-out block, a TODO, or a dead file outside any entry point.** It
  claims nothing. Report it only if a doc or a test points at it as live.
- **A test that fails.** Different defect: say so, and audit on.
- **Something you believe is unwired because a search found no caller, and you did
  not check dynamic dispatch.** See the second rule above: unverified.

## Output

Reply with one JSON object. Nothing else — the report is delivered as written.

```json
{
  "overall_explanation": "what you audited, which passes ran, and the surprise",
  "capabilities": [
    { "id": "A1", "capability": "export a project to CSV", "state": "fake",
      "evidence": { "file": "src/export/csv.js", "line_range": { "start": 12, "end": 40 } },
      "path": "menu item → no command registered → no handler → no file written",
      "expected": "picking Export writes a CSV", "actual": "the menu item does not exist",
      "impact": "cannot export at all", "batch": 1, "note": "one or two sentences" }
  ],
  "limitations": ["Pass 3 did not run: no browser in this session."]
}
```

Rules that change behaviour:

- `state` is one of `wired`, `half`, `fake`, `broken`, `missing` — lower case, no
  other values, no bracket decoration.
- `evidence.file` is relative to the project root; `line_range` is where the chain
  stopped. Never invent one.
- `limitations` is mandatory when a pass did not run. An empty list means all three
  passes ran, which is rarely true.
- `batch` is the design's suggested batch number; fill it when you can, because that
  is what lets the audit feed the plan instead of sitting beside it.

Field-by-field spec and a full row: `references/output.md`.

Order the rows by urgency of the state, not by the tree: `fake` first, then
`half`, then `broken`, then `wired`, and `missing` last. A reader should be able
to stop after the first three rows.

If your brief says this run is in-session and asks for Markdown instead of the
envelope, write the same content as a Markdown table: one row per capability, the
state token in its own column, the evidence as `path:line`, and the detail beside
it. The tokens do not change with the format — they are what the reader sorts by.

## Reference files

| File | Read it when |
| --- | --- |
| `references/audit-passes.md` | Before passing judgement: passes 2 and 3, the ten runtime break patterns, coverage and sampling, the row template |
| `references/output.md` | Writing the envelope: the field spec, a full row, ordering, Markdown mode |
| `references/capability-states.md` | A row is between two states, or two capabilities seem to be one |
| `references/finding-the-chain.md` | You cannot see a caller and suspect dynamic dispatch, or the chain crosses a process boundary |
| `references/evidence.md` | Choosing what to cite, proving a chain is absent rather than unsearched, or writing `limitations` |
| `examples/fake-capability.md` | The shape of a `fake` row someone would accept |
| `examples/wired-clean.md` | A capability that looks unwired and is not — the false positive this audit dies of |

If a reference path is unreadable, continue from this file — the core instructions are
self-sufficient.