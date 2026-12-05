# A change folder that is really an implementation plan

Same request. This is what a wrong run looks like.

## `proposal.md`

```markdown
# Add is_reviewed column

## Why
We need review tracking.

## What changes
- Add `is_reviewed BOOLEAN` to `records`
- Add `reviewed_by VARCHAR(64)`
- Update `export.py` to select the new columns
- Add a route `POST /records/{id}/review`
- Write tests

## Impact
New migration.
```

## `specs/review.md`

```markdown
## ADDED Requirements

### Requirement: Review
The system SHALL support reviewing.

#### Scenario: Reviewing works
- **WHEN** the user reviews
- **THEN** it is reviewed
```

## Six things wrong, in the order they cost the most

1. **The proposal is a file list.** "Add `is_reviewed BOOLEAN`" is a design decision smuggled into a
   proposal: the reviewer can no longer ask "is a boolean enough, or is it a state machine?" The
   proposal has to survive the design changing.
2. **The requirement is unfalsifiable.** "SHALL support reviewing" has no observable behaviour. Every
   implementation satisfies it, so it constrains nothing and the review is theatre.
3. **The scenario is a tautology.** `WHEN the user reviews THEN it is reviewed` restates its own
   trigger. A scenario exists to disagree with an implementation.
4. **The design is missing, so the design is in the proposal.** The trade-off (boolean vs state vs
   event log) is exactly what `design.md` is for, and it is nowhere.
5. **`tasks.md` is implied by the proposal.** "Write tests" is a catch-all; nothing in the plan says
   *which* test proves *which* scenario.
6. **The change id names a mechanism.** `add-is-reviewed-column` tells you what the code does, and it
   will be wrong the moment the column becomes a table. `review-mark` survives.

## The tell

If you can write the code straight from `proposal.md`, the proposal has absorbed the design, and the
two files that were supposed to make the decision reviewable are now decorative.