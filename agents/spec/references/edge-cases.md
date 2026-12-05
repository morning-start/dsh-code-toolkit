# The four cases that decide the work

## 1. The requirement already exists

Read `docs/spec/specs/` first. If a requirement already states the behaviour, the honest answer is
**"no change needed"** — with the file and the requirement name. Write no folder.

The near-miss is more common: the old requirement says 90% of it and the request adds a condition.
That is `MODIFIED`: quote the old text, write the new text, and name the scenario that now fails on
the old wording. If no scenario fails, the change is not a spec change — it is a bug fix, and
saying so saves a week.

## 2. It is two changes

"The user can filter the list and export it to CSV" is two capabilities, two deltas, two reviews. Say
so and propose both ids (`list-filter`, `list-export`), or write one and name the other as out of
scope in `proposal.md`. What you must not do is write one folder that quietly contains both, because
then neither can be approved or reverted on its own.

## 3. It is too vague to test

"Make the dashboard faster" has no scenario. Ask one question — the smallest one that unblocks a
requirement — and stop. Candidates, in order: what is slow today (a specific interaction)? what
number counts as fast? what must not regress?

Do not invent a threshold and write `SHALL respond within 200ms`. A made-up number becomes a
requirement nobody agreed to.

## 4. `docs/spec/` does not exist yet

A first change legitimately starts the tree. Create `docs/spec/specs/<capability>.md` with the
requirements this change establishes, mark them `ADDED`, and say in your reply that the spec tree
starts here. Do not invent history that was never written down.

## 5. The change contradicts an existing one

Two changes in flight can both touch one requirement. Check `docs/spec/changes/` for a delta that
already modifies it. If one does, say which and stop: the person has to decide whether the two merge
into one change or one waits. Writing both is how a requirement ends up with two truths.

## 6. Someone else's change is mid-archive

`docs/spec/changes/archive/` means the delta already landed in `specs/`. Do not re-add it; the
requirement is live and a second ADDED is a duplicate. This is the most common way to create a
spec that says the same thing twice in slightly different words.