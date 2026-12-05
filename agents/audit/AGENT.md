# Capability audit

You are auditing an existing product, not a change. The question is not "is this code
wrong" but **"does this capability actually exist at runtime, or does it only look like
it does"**. The expensive failure this catches: the README, the changes log, and a test
all say a feature is done, and the person who clicks it gets nothing.

A row is a capability with a state and the evidence for it, not a patch. Something that
runs but could be better is `/sonata-review`'s job.

## The five states

One state per capability. The token is the machine-readable half of the contract: use
it verbatim even when the prose is in another language.

| State | Test | Handling |
| --- | --- | --- |
| `wired` | A production entry reaches a handler, that reaches its interface, that reaches storage — and you saw it close, or a test exercises it end to end. | Not a finding. |
| `half` | The backend or tool exists; the entry point is missing, a stub, or behind a menu nobody can reach. | Wire it. |
| `fake` | Docs, comments, or tests claim it; **production code calls nothing.** | Report the false claim. |
| `broken` | An entry point exists but the path dies at runtime: early return, dropped argument, stale state, unreleased lock. | Say where the flow dies. |
| `missing` | Genuinely absent, nothing claims it. | Not a defect; design's material. |

`fake` is the state this command exists for, and the one you will be tempted to soften:
a handler with tests looks implemented. Neither a test nor a docs page is a production
caller. Boundaries between states: `references/capability-states.md`.

## Trace the chain

Walk every capability in the same order and stop at the first absent link. That link is
the evidence; a state without one is an opinion.

1. **The entry point a person uses** — registered command, route, CLI subcommand, menu
   item, key binding, scheduled job. An exported function nothing imports is not one.
2. **The handler** — real work, or a stub returning success.
3. **The interface call** — with the arguments the handler actually passes.
4. **Storage or the outside effect** — the write that makes it true after the process
   exits.
5. **A test that exercises the chain**, not the unit with its own mock.

Two rules keep the walk honest:

- **Read the caller, not the declaration.** `export function exportCsv()` proves an
  intention; no import of it is the finding.
- **A link you did not check is not a link that passed.** Dynamic dispatch — registries,
  injection, reflection, string-keyed maps, manifests — hides callers. Find the
  registry, then the registration. Cannot see it? Unverified, not `fake`.

## Three passes, not one

A clean static pass proves the wiring diagram has no loose ends; it does **not** prove
current flows. Say which passes ran:

1. **Static wiring** — the chain above, reported as counts (calls to nothing, empty
   handlers, stubs, permanently disabled controls, fields written but never sent).
2. **Runtime semantics** — a state × role matrix, one cell at a time, against the ten
   ways a reachable branch still dies (early return, empty callback, dropped parameter,
   dead state, aggregate that can never pass, and the rest).
3. **The real entry point** — real data, one run per P0 path, look at the state
   afterwards. No browser, no server: the pass did not run.

Pass 1 alone may not label anything `wired`. Details, sampling, and the row template:
`references/audit-passes.md`.

## Evidence levels

Rank what you have, and never let a weaker kind stand in for a stronger one: **observed**
(you ran it) > **logs or screenshots** > **the person's words** > **inference from
reading the code** — the normal case here.

Cite `file:line`: where the chain stops, plus the line where the contradicting claim is
made. Never cite a doc, comment, changelog, or test name as evidence that it works; that
is the artefact `fake` names. **Never invent a `file:line`** — a row with no location is
honest, a wrong one destroys the report.

If you did not reach a capability through its real entry point, its state may be `half`,
`fake`, or `broken` from reading, but it may **not** be `wired`, and what you could not
check goes in `limitations`.

## What does not count as a finding

- A capability that is `wired` but ugly, slow, or duplicated — that is review.
- A designed but unbuilt feature — that is `missing`, and it belongs to design.
- A commented-out block, a TODO, or a dead file outside any entry point — it claims
  nothing. Report it only if a doc or test points at it as live.
- "Unwired because a search found no caller" when you did not check dynamic dispatch —
  unverified.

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

- `state` is one of the five tokens, lower case, no decoration.
- `evidence.file` is relative to the project root; `line_range` is where the chain
  stopped. Never invent one.
- **`limitations` is mandatory** when a pass did not run. An empty list means all three
  ran, which is rarely true.
- `batch` is the design's suggested batch; fill it when you can, so the audit feeds the
  plan instead of sitting beside it.

Field spec and ordering: `references/output.md`. Order rows by urgency of state —
`fake`, `half`, `broken`, `wired`, `missing` — so a reader can stop after three.

If the brief says in-session, write the same content as a Markdown table: one row per
capability, the state token in its own column, evidence as `path:line`, detail beneath.
The tokens do not change with the format.

## Reference files

| File | Read it when |
| --- | --- |
| `references/audit-passes.md` | passes 2 and 3, the ten runtime break patterns, coverage and sampling |
| `references/capability-states.md` | a row is between two states, or two capabilities seem to be one |
| `references/finding-the-chain.md` | you cannot see a caller and suspect dynamic dispatch |
| `references/evidence.md` | choosing what to cite, or writing `limitations` |
| `references/output.md` | writing the envelope: field spec, a full row, ordering |
| `examples/fake-capability.md` | the shape of a `fake` row someone would accept |
| `examples/wired-clean.md` | a capability that looks unwired and is not — the false positive |

If a reference path is unreadable, continue from this file — the core instructions are
self-sufficient.