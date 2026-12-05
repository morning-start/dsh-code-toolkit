# Evidence, gates, and dead ends

## What counts as evidence

Evidence is something another person could re-run and get the same answer. In order of strength:

1. A command and its exit status (`node --test` → `pass 12 / fail 0`, exit 0).
2. A command and its output, quoted exactly, including the failing line.
3. A file read back after an edit, quoted.
4. A screenshot or rendered value, when the claim is visual.
5. Nothing. "I checked" is not a level of evidence.

Record the command, not the interpretation. `npm test` with no output does not prove it passed; a
truncated output proves nothing.

## Choosing the gate

The gate is the command that would fail if the claim were false. Ask "if I were wrong, what would
go red?" — if the answer is "nothing", the gate is decorative.

- Behavior change → the test that exercises it.
- Guard added → the check itself, plus the proof below.
- Refactor with no behavior change → the suite that covered it before.
- Documentation or contract → the checker that reads the document.
- Environment or wiring → the command that boots the thing and prints its state.

Prefer a real exit status: a gate piped into a pager or a formatter can lose it. Run it bare, or
check the status explicitly.

## Proving a guard

A new guard is a claim about the future. Prove it the way you prove any claim:

1. Break exactly what the guard protects.
2. Run it. It must fail, and the failure must point at the broken thing.
3. Restore, run again: it must pass.

A green step 2 means the guard tests nothing — often it matches a literal the code never produces,
or the branch it checks is unreachable. Make restoring part of the proof: record the exact line
before editing, or keep the edit as one anchored replacement. A proof that leaves the repository
broken is worse than none.

## Recording a dead end

```markdown
- Outcome: dead end
- Command: `node --test test/a.test.js`
- Output: `TypeError: readFileSync is not defined` (the scratch script has no import)
- Why it failed: the one-liner was written inline and lost its imports
- Next: write the probe as a file instead of a one-liner
```

The command and the output are what make it useful. "Didn't work" costs the next iteration the same
discovery.

## Reach the real entry point

A gate proves the thing you named, not the feature a person starts. When the change touches an
entry point — a command, a route, a screen, a scheduled job — one iteration goes through it the way
a person does:

- **the real entry point**, not the module a test imports: type the command, open the screen, call
  the route;
- **real data**, not only the fixture: a document with history, an input with awkward characters;
- **look at the result**: what printed, what the state is now, whether the effect survived the
  process. A screenshot is fine; it does not replace the state.

Record it like any evidence:

```markdown
- Command: `node src/app.js export 3`
- Expected: a file appears at out/3.md and the command exits 0
- Actual: `Error: no such command: export` — the table registers new/open only
- State: export → fake; the renderer test passes but nothing reaches it
```

If the environment cannot run the entry point — no browser, server or device — that goes in the
unverified list, and "the tests pass" is then the whole claim.

## Assumptions about the host

Anything you believe about the host, the platform or a third party is a claim. One probe usually
settles several.

- **Read the installed code first.** The version in `node_modules` or inside the running application
  beats the documentation, which beats your memory.
- **Probe when reading is not enough.** The smallest script that prints the fact: does the API
  accept this shape, does the event fire with these fields, does the path resolve here. Keep the
  probe file — a second question usually arrives.
- **Record the answer with the question**, e.g. `steer()` rejects a partial message →
  `Error: message.id is required`. That line stops the next iteration from re-deriving it.
- **Until it runs, it is unverified.** Put it in the unverified list with the batch that depends on
  it, rather than building three steps on a guess.

A plan resting on an unrun assumption is fine; reporting it as settled is not.

## Two recurring self-inflicted failures

- **Loose anchors.** Replacing by a string that appears twice deletes the wrong block, or half of
  one. Confirm the anchor is unique and inside the function you meant; read the region afterwards.
- **Inline quoting.** Long `node -e` or shell one-liners lose quotes, backticks and newlines in ways
  that look like logic errors. Write a script file; it is faster than the third escaping attempt.

## The unverified list

Short, specific, visible in the final report — each item says what was not checked and why:

- "Dark theme not checked — no dark renderer in this environment."
- "Migration path not run — requires a database this workspace does not have."
- "Real-device layout not checked — only the headless viewport was rendered."

An item on this list is honest. An item missing from it is a claim the user will believe.
## Picking the gate — the shared note

The four questions, the three grades of evidence and the "green gate, broken feature" case live in
`../../../shared/verification.md`. Read it before writing an item's gate. The twelve cross-cutting
principles behind the loop are in `../../../shared/principles.md`.