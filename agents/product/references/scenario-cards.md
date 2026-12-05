# Scenario cards

Source: adapted from the local skill `scenario-driven-product-design`
(`references/scenario-cards.md`), user-authored, no upstream licence; condensed and
retargeted at this plugin's output.

A card describes one scenario. It is not a proposal: no solution, no estimate, no
file names to edit. If a solution appears on the card, the problem stops being
visible.

## Template

```markdown
### S07 — <one-line goal>
- Role / entry / permission:
- Trigger:                <user action or system event>
- Precondition:           <the concrete state: draft | active | paused | archived | offline>
- Main path:              step → where it lands (screen / interface / event)
- Branches:               空 重 并 权 断 慢 大 旧 — only the ones that apply, each one line
- Failure form:           what the person sees · did the ledger record it · can it recover · who cleans up
- Current state:          wired | half | fake | broken | missing — file:line
- Acceptance:             Given … When … Then … (within <limit>)
- Must not change:        <the negative assertion>
```

The negative assertion is not optional. "Saving a draft must not emit a run event"
catches a whole class of regressions that the positive acceptance never will,
because a positive test passes when the extra event is also emitted.

## Two filled cards

### S03 — resume a run after the app restarts

- Role: operator / entry: the run list / permission: read + retry
- Trigger: the app is started with an `in_progress` run in the ledger
- Precondition: `in_progress`, last heartbeat 4 hours old
- Main path: run list shows it as interrupted → "retry" resumes from the last
  completed step → the ledger gets a new attempt row
- Branches: 断 (the child process is gone) · 旧 (a run from before the new field
  exists) · 重 (retry clicked twice)
- Failure form: the row says "interrupted" with the reason and the last step; the
  ledger has the attempt; retry is safe to press again; nobody cleans up manually
- Current state: `half` — `src/run/list.js:88` reads the state, no retry handler is
  registered in the command table
- Acceptance: Given a ledger with a stale `in_progress` run, when the list is
  opened, then the row reads "interrupted · step 3" within 2 s
- Must not change: opening the list must not write to the ledger

### S11 — approve a plan from another role

- Role: approver / entry: the pending list / permission: approve only
- Trigger: a plan arrives in state `submitted`
- Precondition: `submitted`, owner is a different role
- Main path: pending list → open → approve → state `approved` → owner is notified
- Branches: 权 (the approver is the author) · 并 (two approvers at once) · 断 (the
  owner was deleted)
- Failure form: refusal names the exit ("ask another approver") and does not change
  state; no notification is sent on refusal
- Current state: `fake` — `docs/approval.md` describes it; no route and no command
  exists
- Acceptance: Given a plan owned by role A, when role A tries to approve it, then
  the call returns a refusal naming another approver, and the state stays `submitted`
- Must not change: a refused approval must not emit an approval event

## The scenario list

The list is the index; the cards are the three that matter. Use these columns and
do not invent others, so two rounds can be diffed:

```text
| ID | Role | Stage | Intent | One-line goal | Current state | Frequency | Harm | Evidence |
```

- **Stage** is one of enter / create / run / intervene / close / look back.
- **Current state** is the five-state token, or `unconfirmed`. It is filled from
  `/sonata-audit` — never from reading a README.
- **Frequency** and **Harm** are the two sort keys; give them a scale and keep it
  (per day / per task, and data loss > deadlock > misleading > friction).
- **Evidence** is `file:line` or the event that proves the row is real. A row with
  no evidence is a wish and does not enter the list.

Coverage gate, checked before ranking: at least one row per baseline group, three
per role, one per stage, three failure rows, and every row cites an entry point or
an event. Counts, not impressions — write the numbers under the table.

## The eight baseline groups

Enumerate against these before brainstorming anything else. Each one asks a question
the product either answers or does not.

| Group | Question | A gap looks like |
| --- | --- | --- |
| First use | Empty state: is the first useful result within three steps? | Onboarding that explains instead of producing |
| Daily path | The most frequent route — where does each step land? | A step that lands in no screen, no interface, no event |
| Stuck | It is not moving: how does the person find out, and locate why? | A spinner, or a status nobody can explain |
| Adjustment | Requirements, people, or priority change mid-flight: how to back out and resume? | Only "start over" |
| Paused | Do "stopped by the user" and "declared dead by the system" look different? | One grey badge for both |
| Switching | Across projects or teams, is context lost? | The previous project's data still on screen |
| Collaboration | Handoff, assignment, comment, approval — did the message actually arrive? | A notification nobody receives |
| Quota and cost | At the limit: does the person see why and what next, or just a number? | A number with no path |

Plus three failure classes, at least one scenario each: permission refused, upstream
cancelled or dependency gone, crash and recovery.

## The quality bar

A card is good enough when a stranger could implement it without asking what was
meant, and could tell whether you did. Concretely:

- **Every step lands somewhere.** "The user sees progress" is not a landing; "the
  run row shows `step 3/7`" is.
- **The precondition is a state**, not a mood: name it in the product's own
  vocabulary.
- **The branches are chosen, not listed.** Empty/double/concurrent/permission/
  dependency/slow/large/old — write the ones that apply and delete the rest.
- **The failure form answers three questions**: what is shown, what was recorded,
  who recovers.
- **The negative assertion is executable** by someone who was not in this
  conversation.

## Three questions that expose a slogan

1. Where does this state come from?
2. Where does this write land?
3. Who cleans up after it fails?

If any answer is "the system handles it", the card is not finished.

## How many cards

Full scenario list: every row of the grid. P0 cards: three. More than three P0
cards means the ranking has not been done; fewer means a scenario is probably
missing a failure branch.
## The state table, before the scenarios harden

A card lists WHEN/THEN; it does not say which states exist or which transitions must be refused.
Build the small table in `../../../shared/statechart.md` (from, trigger, to, who, illegal twin)
before the batch table hardens. A state with no exit, or a transition nobody can trigger, is
cheaper to find here than after implementation.