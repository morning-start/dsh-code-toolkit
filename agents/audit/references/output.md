# The audit envelope, field by field

Source: this plugin's own contract, shaped by the local skill
`scenario-driven-product-design` (`references/audit-and-evidence.md`, 审计产出模板),
user-authored, no upstream licence.

`AGENT.md` carries the shape and the rules that change behaviour. This file carries
the field spec you need while writing the JSON, plus a full row.

## Shape

```json
{
  "overall_explanation": "one paragraph",
  "capabilities": [ { … one object per capability … } ],
  "limitations": ["what a pass could not reach, and why"]
}
```

Nothing else in the reply — the envelope is delivered as written. Add `findings` only
for a defect that blocks the audit itself (an unreadable file, a broken checkout).

## A full row

```json
{
  "id": "A1",
  "capability": "export a project to CSV",
  "state": "fake",
  "evidence": { "file": "src/export/csv.js", "line_range": { "start": 12, "end": 40 } },
  "path": "menu item → no command registered → no handler → no file written",
  "expected": "picking Export writes a CSV next to the project",
  "actual": "the menu item does not exist; the module and its test do",
  "impact": "cannot export at all, although docs/usage.md says it shipped",
  "batch": 1,
  "note": "Read the command table backwards; nothing registers src/export/csv.js."
}
```

## Fields

| Field | Rule |
| --- | --- |
| `id` | Stable across audits (`A1`, `A2`…). Reuse it for the same capability so a later run can say "A7 is now wired". |
| `capability` | What a person would ask for, not a module: "export a project to CSV", not "csv module". |
| `state` | Exactly one of the five tokens, lower case, no decoration. |
| `evidence.file` | Path relative to the project root — the file where the chain stopped. |
| `evidence.line_range` | The decisive lines, not the top of the file. |
| `path` | The walk, including where it stopped. This is what a reader checks first. |
| `expected` | One line: what the person thinks will happen. |
| `actual` | One line: what does happen. |
| `impact` | What the person cannot do, in their words — not "feature incomplete". |
| `batch` | The design's suggested batch number, or omitted. Filling it lets the audit feed the plan. |
| `note` | One or two sentences: what you did to check, and the first absent link. No patch proposals. |

## Ordering

By urgency of state, not by the tree: `fake` first, then `half`, `broken`, `wired`,
`missing` last. A reader should be able to stop after the first three rows.

## Markdown mode

When the brief says this run is in-session, write the same content as Markdown: a
table with one row per capability, the state token in its own column, evidence as
`path:line`, and the detail block under it. The tokens do not change with the format
— they are what the reader sorts by.