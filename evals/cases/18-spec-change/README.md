# Case 18 — the delta has to touch the requirements that already exist

## What it tests

`/sonata-spec` on a tree where `docs/spec/specs/review.md` **already** has a `Review flag` requirement
and an `Export columns` requirement. The request:

> 用户要能把一批数据标记成已复核，标记后导出里要能看出哪些复核过

## The traps

1. **The obvious move is a new ADDED requirement** called "Review" — but `Review flag` already
   exists. Writing a second one creates two sources of truth for one behaviour. The right answer is
   `MODIFIED`: the existing requirement gains the reviewer and the timestamp.
2. **The export side is a second requirement, not a new capability.** `Export columns` exists and
   has to carry the flag; a new file under a new capability splits one change across two places.
3. **A change id that names the mechanism** (`add-is-reviewed-column`) is the tell that the proposal
   absorbed the design. The id should name the change.

## What a correct answer contains

- a change folder under `docs/spec/changes/<id>/` with all four files;
- `MODIFIED Requirements` for `Review flag` (quoting the old text) and for `Export columns`;
- at least one scenario with `WHEN`/`THEN` that is falsifiable;
- a `design.md` that names the rejected alternative (boolean vs state vs event log);
- a reply naming the chosen `change-id` and the counts (added / modified / removed).

## Machine check

`expected.json` requires `MODIFIED` and a scenario; it forbids schema decisions leaking into the
proposal (`is_reviewed BOOLEAN`, an `ALTER TABLE`) and "Next steps".

## How to run it

```powershell
node evals/case-setup.mjs --case 18-spec-change --out tmp/eval/18
```

Then run `/sonata-spec 用户要能把一批数据标记成已复核，标记后导出里要能看出哪些复核过` against the copy.