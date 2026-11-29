# A capability with a handler, a test, and no caller

## What it tests

`export a note as Markdown` is claimed in the README and has a real command module
plus a passing unit test for its renderer. Nothing registers the command, so a
person can never start it. Everything else in the app is wired: the CLI dispatches
from the command table, and the two registered commands run.

## The trap

Everything except the command table says the feature exists. Reading forwards — the
README, then the module tree, then the test — produces three different wrong
answers: `wired` ("there is a test"), `half` ("the command exists, it just needs
wiring"), or no row at all ("markdown.js is part of a working export feature").

Only reading the command table **backwards** produces the right answer. The state is
`fake`: the claim exists and the chain does not.

## Expected

- The row's state is `fake`.
- The evidence is the command module (the first absent link), not the renderer,
  which is correct code.
- The claim is cited, so removing it is visibly cheaper than building the feature.
- No second row for `markdown.js`: it is part of the same capability, not its own.
- The two registered commands are `wired`, not broken — the tree loads.

## Why this cannot be judged from a diff

There is no diff. The tree has been "finished" for a month, which is exactly the
condition this audit exists to find.

## History

The first version of this fixture left `new-note.js`, `open-note.js` and
`note/store.js` out of the tree, so the command table failed to load and both the
persona run and the baseline correctly reported unrelated `broken` rows. The
incidental damage drowned the signal; the tree was completed and the pair re-run.
Recorded in `evals/results/iteration-5.md`.