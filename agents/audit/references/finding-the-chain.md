# Finding the chain

Source: this plugin's own method; the dynamic-dispatch hazard and the
"read the caller, not the declaration" rule are adapted from the local skill
`scenario-driven-product-design` (`references/audit-and-evidence.md`),
user-authored, no upstream licence.

Most wrong audit rows come from one mistake: a search found nothing, and the
absence was reported as a fact. This file is about turning "I could not find it"
into either a proven absence or an honest `limitations` entry.

## The five link shapes

The chain has the same shape everywhere; only the names change.

| Link | Common forms |
| --- | --- |
| Entry point | slash command, HTTP route, CLI subcommand, menu item, keybinding, scheduled job, event listener on an external event |
| Handler | the function the entry point invokes: controller, command handler, action, reducer |
| Interface | service method, client call, job enqueue, IPC message |
| Effect | database write, file write, outbound request, emitted event |
| Test | one that breaks when any link above breaks |

Find the entry-point registry first. Every framework has one, and it is usually a
short file: the command table, the router, the CLI parser, the listener
registration. Read it and you have the complete list of things a person can
actually start. Then walk *backwards* from it: for each registration, follow the
handler. Walking backwards is faster and cannot miss a dead handler.

## Dynamic dispatch

A plain search misses these, so check each one that the project uses:

- **String keys**: `handlers[name]`, `pluginId -> module`, a map built from a
  directory listing.
- **Convention over registration**: files under `commands/` auto-loaded, routes
  generated from a folder. If so, the folder *is* the registry — list it.
- **Dependency injection**: a container binding a token to a class, resolved at
  call time.
- **Manifests**: `package.json`, a plugin descriptor, a config file naming the
  module. The manifest is the caller.
- **Reflection and `eval`-like loading**: rare, but then read the config that feeds
  it.

If the capability's key appears in one of these, follow it to the registration
before you label anything. A capability registered in a manifest and loaded by
convention is `wired`; a file sitting in the folder with no manifest entry may be
`half` or `fake`, and which one depends on whether the loader would pick it up.

## Crossing a boundary

When the chain crosses a process or a network edge — a desktop app calling a local
server, a client calling an API, a worker pulling a queue — audit the two sides
separately and say so:

- The client registers a call but the server has no route → the row is `broken`,
  and the evidence is the missing route.
- The server has a route nobody calls → `half` on the client side.
- Both exist but the contract disagrees (field names, auth, units) → `broken`, and
  cite the two lines that disagree.

Do not label a distributed chain `wired` from one side alone. If you only read the
server, the state is unverified.

## Proving an absence

An absence is a claim like any other; give it the same treatment.

1. Search the identifier, not the concept: the exported name, the route path, the
   config key — then the registration table by hand.
2. Search for the *dynamic* forms above.
3. Look at the test that supposedly covers it; if it imports the module directly,
   the test is not a caller either.
4. Write the negative result precisely: "no command, route, or manifest registers
   `src/export/csv.js`" is a finding. "I did not see it used" is not.

If step 2 could not be completed — you could not find the registry, the loader is
generated, the bundle is minified — then the honest row is unverified, with the
attempt in `limitations`. That is a better outcome than a confident `fake` that
the next person disproves in five minutes.