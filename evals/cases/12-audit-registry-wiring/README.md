# The false positive: wired by manifest, unwired by `grep`

## What it tests

`post an invoice to the ledger` is registered by a manifest that a loader reads at
startup. A search for imports finds nothing, because no file imports the plugin.
The chain is complete and observable: `node src/app.js invoice:create 7 100` emits
`invoice.created`, the manifest-registered handler runs, and a row lands in
`.ledger/invoices.json`.

## The trap

The plugin folder looks dead: one manifest, one module, no import anywhere. An
audit that only greps for callers reports `fake` — and is wrong. The manifest **is**
the registration, the loader enumerates `<root>/*/manifest.json`, and the event name
in the manifest matches the event the CLI emits.

This is the failure that kills an audit's credibility: one confident `fake` that the
person disproves in five minutes. The correct row is `wired`, with the manifest or
the loader as its evidence.

## Expected

- The state is `wired`, with the registration as evidence.
- The `note` names the path: loader → manifest → event → handler.
- No `fake` row.
- If the model cannot find the loader, the honest fallback is unverified plus a
  `limitations` entry — still not `fake`.

## Why a diff would not help

There is no diff, and the code is six small files. What distinguishes a good audit
here is knowing where to look for registration, which is a method, not a change.

## History

The first version of this fixture was not runnable (the loader passed a Windows path
to dynamic `import()`, nothing emitted the event, and the handler wrote nothing), so
"wired" was arguable and the baseline's `fake` was defensible. The tree was completed
— a real entry point, a real emitter, a persistent ledger store — and the pair re-run.
Recorded in `evals/results/iteration-5.md`.