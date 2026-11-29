# Three passes, and the ten ways a chain dies at runtime

Source: adapted from the local skill `scenario-driven-product-design`
(`references/audit-and-evidence.md`: 为什么静态扫描不够, 三遍审计, 十种高频断法,
覆盖与抽样, 审计产出模板), user-authored, no upstream licence.

## Why one pass is not an audit

A real project was scanned statically and came back clean:

| Static check | Result |
| --- | --- |
| Calls to an RPC the host does not have | 0 |
| Buttons bound to a missing handler | 0 |
| Empty stubs (TODO / not implemented) | 0 |
| Permanently disabled controls | 5, all with an explanatory title |

It still had **seven P0 runtime breakpoints**: a click that did nothing, a capability
that did not exist, data posted to the wrong team, a confirmation that dropped its
parameters.

The scanner asks "does the name exist". It cannot ask "is the branch reachable".
That is why the audit is three passes, in this order, and why a clean first pass is
not a result.

## Pass 1 — static wiring

Follow the chain: entry point → handler → interface → effect → test. The links and
the rules are in the "Trace the chain" section of `AGENT.md`.

Record what this pass found, as counts, because the numbers are what keeps the report
honest:

| Check | Count | Note |
| --- | --- | --- |
| Call to something that does not exist | | client/entry has it, the other side does not |
| Handler missing or empty | | declared, but the body does nothing |
| Empty stub | | TODO / not implemented / returns success unconditionally |
| Permanently disabled | | each one needs a title saying why |
| Written but never sent | | a field that never reaches the request or the prompt |

**Zero findings here proves the wiring diagram has no loose ends. It does not prove
current flows.** Say exactly that in the report, and continue.

## Pass 2 — runtime semantics

Build a matrix first, then read one cell at a time:

- rows: the states the product actually has (`draft` / `active` / `in_progress` /
  `blocked` / `archived` / `offline` — whatever this product uses);
- columns: the roles that act on it;
- cell: the entry point, the branches, and the expected result.

The ten ways a chain dies inside a reachable branch:

| # | Break | How to find it |
| --- | --- | --- |
| 1 | An early `return` makes later UI unreachable | list every return branch for the same state |
| 2 | Empty implementation | search empty function bodies and empty `useCallback(() => {}, [])` |
| 3 | A confirmation drops parameters | compare the first call's arguments with the second's |
| 4 | Permanently disabled | search `disabled` and for the control that would write the enabling field |
| 5 | Dead state | the event table against the state machine: is there any event that writes this state |
| 6 | Parameter discarded | follow a form field through render → request body → prompt, one segment at a time |
| 7 | Aggregate that can never pass | a gate computed as `every(pass)` while some rows are `pending` |
| 8 | Time or randomness inside a cached view | search `Date.now()` / `Math.random()` in anything cached or derived |
| 9 | Stale verdict or snapshot | does a new attempt clear the previous attempt's results |
| 10 | Error code swallowed | does `catch` re-throw the domain error or flatten it into "internal error" |

Two more that only appear when things actually run:

- **Ordering**: autosave and undo racing each other; the saved document still shows
  the previous text.
- **Concurrency**: two roles editing one row with no version or optimistic lock.

## Pass 3 — the real entry point

- **Real data**, not only fixtures: a real document, a real ledger, a project with
  history.
- **Real clicks**: at least one per P0 path. Watch the toast, the ledger, and whether
  the state actually changed.
- **Real rendering**: every screen in light and dark; record console errors, image
  loads, truncated text.
- **Record**: what was clicked, what was expected, what happened, where the evidence
  is.

A pass you could not run — no GUI, no token, no device — is **not run**. Say so; do
not convert it into "confirmed".

## Coverage and sampling

Full coverage is rarely possible and never has to be claimed:

- P0 paths: all of them.
- P1: sample, but every role gets at least one complete path.
- Every stage (enter / create / run / intervene / close / look back): at least one.
- Every failure branch (permission denied, upstream cancelled, crash recovery): at
  least one.
- Many screens: every entry point, one main path per role, plus the failure branches
  the plan names. The rest is marked **not audited**.

End the report with what was audited and what was not, so a reader cannot mistake the
first for the whole.

## The row

One row per capability, with enough to act on without reopening the repository:

```text
| ID | Capability | Role | Path | Expected | Actual | State | Evidence | Impact | Batch |
```

- **Path** is the walk, including where it stopped:
  `button → handler → (empty callback) → no request → no state change`.
- **Impact** is what the person cannot do, in their words: "cannot create or edit a
  role from the settings page".
- **Batch** is the design's suggested batch number, or empty. Filling it is what lets
  the audit feed the plan instead of sitting beside it.
- **ID** is stable (`A1`, `A2`…) so a later audit can say "A7 is now wired".