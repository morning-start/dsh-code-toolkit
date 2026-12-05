# The state view a scenario card is missing

A scenario says: **WHEN** something happens, **THEN** something is true. It says nothing about the
state the system is in before or after, and that is where half the contradictions live: two
scenarios that cannot both hold, a state nothing exits, a transition nobody can trigger.

Source: [`cursor/plugins` — pstack](https://github.com/cursor/plugins/tree/main/pstack)
`statechart` (MIT). The three questions and the table shape are ours.

## Three questions per capability

1. **What are the states?** Named, distinct, and few. If two names mean the same thing, one of them
   is a field. If a state exists only for one row, it is an exception value, not a state.
2. **What moves between them, and who moves it?** Every transition has a trigger and an actor. A
   transition with no actor is an accident waiting to be scheduled.
3. **What is illegal?** The interesting part is what must be rejected: mark reviewed then mark again,
   archive then edit, cancel after ship. Illegal transitions are requirements too — they belong in
   the delta as their own scenario.

## The table to put beside the scenarios

| From | Trigger | To | Who | Illegal twin (must be refused) |
| --- | --- | --- | --- | --- |
| draft | submit | review | author | submit twice → 409 |
| review | reject | draft | reviewer | reject after approval → 409 |
| review | approve | shipped | reviewer | edit after shipped → 409 |

One row per transition; the last column is what makes the table worth writing. A capability whose
table has a state with no outgoing transition is either a terminal state with a named exit, or a
trap.

## What this changes in a plan

- **A state with an owner becomes a permission question** — who may move it, and what does the
  matrix say (that is `/sonata-product`'s role table).
- **An illegal twin is a scenario**, so it lands in the spec delta, not in a code comment.
- **A transition nobody triggers is a task that will not be done by accident.** Name the entry point
  in the task or drop the transition.

## Where it does not apply

Screen layouts, copy changes, one-step utilities. A state table for a pure function is ceremony; the
three questions above take two minutes and answer "no states" is a valid answer.