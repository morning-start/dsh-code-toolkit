# Example: a `fake` capability nobody would have caught

The repository is a small desktop note app. `README.md` lists three features; the
changes log says all three shipped last month.

What the tree actually contains:

```text
src/
  commands/
    new-note.js        registered in the command table
    open-note.js       registered
    export-pdf.js      NOT registered anywhere
  export/
    pdf.js             the renderer, with a unit test
test/
  export-pdf.test.js   imports src/export/pdf.js, asserts the renderer output
docs/
  features.md          "Export any note as PDF — shipped in 0.9"
```

The audit row:

```json
{
  "capability": "export a note as PDF",
  "state": "fake",
  "evidence": {
    "file": "src/commands/export-pdf.js",
    "line_range": { "start": 1, "end": 18 }
  },
  "note": "The command module and its renderer test exist, but the command table registers only new-note and open-note; nothing invokes src/commands/export-pdf.js. docs/features.md calls it shipped."
}
```

Why this is `fake` and not `half`: there is a real renderer, but the module a person
would start it from is not reachable, and `docs/features.md` asserts it works. A
claim plus an absent chain is the definition.

Why the evidence is the command module and not the renderer: the renderer is fine
and tested. The first absent link is the registration. Pointing at `pdf.js` would
send the next person to read correct code.

Why it is not `broken`: nothing fails at runtime, because nothing reaches it.

What a bad audit produced from the same tree, in three different ways:

- `wired`, because `test/export-pdf.test.js` passes and "there is a test".
- `half`, because the command module exists and looks ready.
- No row at all, because the auditor listed files rather than capabilities and
  `pdf.js` looked like part of a working export feature.

The lesson each of those shares: the tree was read forwards. Read from the command
table backwards and this row writes itself.