# Evidence, and the word "unverified"

Source: adapted from the local skill `scenario-driven-product-design`
(`references/audit-and-evidence.md`, evidence tiers and the red-flag list),
user-authored, no upstream licence.

An audit is a set of claims about a codebase. This file is about the citation and
the escape hatch: what may be cited for which state, and how to say "I did not
check" without making the report useless.

## The four tiers

| Tier | What it is | What it can support |
| --- | --- | --- |
| Observed | you ran the entry point and saw the result | any state |
| Recorded | logs, screenshots, an issue with a reproduction | `fake`, `broken` confidently; `wired` if the record is recent and complete |
| Reported | the person says it does not work | `broken` or `fake` as a lead, to be confirmed by reading |
| Read | you traced the code and stopped at a link | `half`, `fake`, `broken`; **not** `wired` |

The last row is the one to keep in mind: reading can prove the chain is broken, but
it cannot prove the chain runs. That asymmetry is why `wired` demands a test or a
run, and everything else does not.

## What may never be cited as implementation

- a README section, a docs page, a changelog entry
- a code comment, a JSDoc block, a TODO
- a test name, or a test that mocks the layer it should exercise
- a menu label, a type definition, an exported signature with no caller
- a config value nothing reads

These are **claims**. A claim is exactly what a `fake` row is built on, so citing
one as evidence inverts the report: the row says "docs say it works, so it works"
while the state it should carry is `fake`.

When a doc does claim it and the chain is absent, cite both: the line where the
chain stops, and the line where the claim is made. The pair is what makes the row
actionable — removing the claim is cheaper than building the feature, and often
the right first move.

## Citing precisely

- Path relative to the project root; line range around the decisive statement, not
  the top of the file.
- One location per row. If the evidence spans two files, cite the one where the
  chain stops and put the other in `note`.
- A row with no location is acceptable for `missing` and for a capability you only
  heard about. A row with a *guessed* location is not: one invented line makes
  every other citation suspect, and the next person will stop trusting the table.
- Quote at most a fragment in `note`. The reader can open the file; the note is for
  the reasoning, not the code.

## Limitations

`limitations` is mandatory whenever the run could not reach a real entry point.
Write what you could not do and why, in a form the next run can act on:

- "No browser: the export button and the settings screen were judged from the
  router and its handler only."
- "Two capabilities are behind a feature flag whose value is set per deployment;
  the repository shows both branches, not which one ships."
- "The registry is generated at build time; I could not tell whether
  `src/export/csv.js` is in it."

Three habits that keep the list useful:

1. **Name the capability, not the wish.** "Could not verify S3 upload" beats "some
   things not verified".
2. **Say what would settle it.** A run, a file, a person to ask. That sentence is
   the cheapest handoff you can write.
3. **Never let it grow silently.** If half the rows are unverified, say that in
   `overall_explanation` — a table that is mostly inference should be read as a
   hypothesis, and the person must know that before they act on it.

## Red flags that usually mean `fake`

- a handler registered nowhere, but referenced by a test
- a screen described in `docs/` that the router does not have
- a feature flag read by nothing, or always false
- an interface method with one implementation and no caller
- a migration or job that no scheduler names
- an `.env.example` key that no code reads

None of these is proof on its own — a convention-based loader, a manifest, or an
external caller can make each of them real. They are the places to look first, not
conclusions to write down.