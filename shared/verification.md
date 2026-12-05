# Writing the gate for one item

A gate is the command whose exit status decides whether an item is done. Choosing it is the part
people skip, and it is the part that makes a caption run honest: without a gate, "done" is a
feeling.

Source: the practice is [`cursor/plugins` — pstack](https://github.com/cursor/plugins/tree/main/pstack)
`create-verification-skill` / `benchmark-checklist` (MIT); the four questions below are ours.

## Four questions, in order

1. **What is the entry point a person actually uses?** A route, a CLI verb, a button, a function
   the outside world calls. If you cannot name it, you do not yet know what you built.
2. **What command proves it, and what does failure look like?** One command per item. "Tests pass"
   is only a gate when you know which test fails today and would fail after a regression.
3. **What would break if this were wrong?** That is the assertion worth writing. A gate that
   cannot fail is not a gate — prove it by breaking the thing it protects, once, and watching it
   go red.
4. **What can this tree not prove?** Runtime data, another service, a human click. Name it in the
   unverified list instead of implying coverage you do not have.

## Three grades of evidence

| Grade | What it is | Where it is enough |
| --- | --- | --- |
| **A — took the entry point** | you invoked it the way a person does, with real data, and recorded the state after | anything that touches a request path, a UI, or a migration |
| **B — unit or contract test** | the assertion fails if the behaviour regresses | pure logic, parsers, formatting, edge cases |
| **C — read the code** | you traced it and it looks right | only for "no such behaviour exists"; never for "it works" |

A run whose every item is grade C has verified nothing. Say so rather than reporting green.

## Proving a new guard

Write the failing case first, run it, watch it fail for the intended reason, then fix. If the
guard was written after the fix, break the protected line once and confirm the guard goes red —
otherwise nobody knows whether it guards anything.

## When the gate is green but the feature is not

The most expensive state in this loop: the suite passes and the person's actual task still fails.
The cause is always the same — the gate tested a unit while the change touched an entry point.
Fix the gate, not the report: take the entry point once, with real data, and record what you saw.

## Gates that are not gates

- a lint pass on a behaviour change;
- a test that asserts the mock was called;
- "it compiles";
- a manually truncated screenshot with no command behind it.

Each of those can be a supporting check. None of them decides "done".