# A change folder that was approved without a meeting

Request: **"用户要能把一批数据标记成已复核，标记后导出里要能看出哪些复核过"**.

Chosen id: `review-mark`.

## `proposal.md`

```markdown
# Mark records as reviewed

## Why
Reviewers currently re-check the same rows every export because nothing records that a row was
already looked at. The cost is a second pass over the whole batch, every time.

## What changes
- A row can be marked reviewed, with who and when.
- The export carries the reviewed flag per row.

## Impact
One migration (two nullable columns). No API removal. Existing exports gain a column.
```

## `specs/review.md`

```markdown
## ADDED Requirements

### Requirement: Review mark
The system SHALL let a reviewer mark a row as reviewed, recording the reviewer and the time.

#### Scenario: Mark a single row
- **WHEN** the reviewer marks row 42 as reviewed
- **THEN** the row reports reviewed with the reviewer's identity and the current time

#### Scenario: Marking is idempotent
- **WHEN** the same reviewer marks row 42 twice
- **THEN** the first reviewer and time are kept, and no second mark is recorded
```

## Why this passed review

- Two scenarios, both observable, one of them the case people forget (double submit).
- `Impact` names the migration and what existing exports see.
- No file names, no function names, no "use a new column `is_reviewed`" — those are `design.md`'s
  job, and putting them here would freeze a decision the reviewer is allowed to challenge.
- The requirement is testable: you can write an assertion for each `THEN`.

## The reply that went with it

```
change: review-mark
capabilities: review
new requirements: 1 added, 0 modified, 0 removed
open questions: none
```