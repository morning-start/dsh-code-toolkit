# Example: the false positive this audit dies of

Nothing kills a capability audit faster than one confident `fake` that turns out
to be wired. The person checks it in five minutes, finds the plugin loading fine,
and stops reading the other forty rows.

## The tree

```text
src/
  index.js                 loads manifests from ./plugins at startup
  plugins/
    ledger/
      manifest.json        { "entry": "./index.js", "events": ["invoice.created"] }
      index.js             the handler
  events.js                emits "invoice.created"
```

An auditor greps for `plugins/ledger` and finds it in exactly one place: the
manifest. No import, no route, no registration call. The tempting row is:

```json
{ "capability": "post an invoice to the ledger", "state": "fake",
  "note": "No code imports src/plugins/ledger; only a manifest mentions it." }
```

That row is wrong. The manifest **is** the registration: `src/index.js` enumerates
`./plugins/*/manifest.json`, and the event name in the manifest matches the event
emitted in `events.js`. The capability is wired by convention, and the auditor
searched only for imports.

## The correct row

```json
{
  "capability": "post an invoice to the ledger",
  "state": "wired",
  "evidence": { "file": "src/plugins/ledger/manifest.json", "line_range": { "start": 1, "end": 5 } },
  "note": "src/index.js loads ./plugins/*/manifest.json at startup; the manifest subscribes the ledger handler to invoice.created, which src/events.js emits."
}
```

And if `src/index.js` had turned out to enumerate a *different* directory, the row
would be `broken` with the loader as evidence — the machinery exists and the path
does not connect. What it would never be is `fake`, because something does claim
it and the claim is a registration.

## The rule this example is here for

Before writing `fake`, check every way this project can register something:

1. A registration table, router, or command list.
2. A manifest or descriptor that a loader reads.
3. A directory convention (`plugins/*`, `commands/*`, `routes/*` auto-loaded).
4. A string key passed to a factory, a map, or a container binding.
5. An external caller: a client, a cron entry, a CI file, a webhook.

Find the loader, read what it enumerates, and check whether the capability is
inside it. If you cannot find the loader — generated at build time, minified,
outside the repo — the state is unverified and the attempt goes in `limitations`:

```json
"limitations": ["src/index.js builds its plugin list at build time; I could not tell whether src/plugins/ledger is in the shipped bundle."]
```

That sentence costs one row its certainty and saves the whole report's credibility.