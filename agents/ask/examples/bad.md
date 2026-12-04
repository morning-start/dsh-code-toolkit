# A review where an answer was asked for

Same question: **"does `read_batch` actually filter, or does it read the whole table?"**

## The bad answer

> ## Analysis of `read_batch`
>
> `read_batch` is an important function in the data access layer. Let me walk through it.
>
> ### Current implementation
>
> Looking at `src/common/batch_read.py`, the function reads rows and then filters them. There are
> several issues worth noting:
>
> 1. **Performance**: reading the whole table will not scale…
> 2. **Correctness**: the string comparison may miss values with whitespace…
> 3. **Design**: this duplicates logic that could live in the DAO…
>
> ### Recommended changes
>
> ```python
> rows = db.read(role, filters={VERSION_COL: batch})
> ```
>
> This should be applied, and the surrounding code updated. I'd also suggest adding a test.
>
> ### Next steps
>
> - Apply the change above
> - Run the test suite
> - Update the docstring

Four failures, in order of cost:

1. **The question is never answered.** Yes or no appears nowhere; the person has to read four
   sections to infer it. They are mid-task — this answer is more expensive than not asking.
2. **It reviews instead of answering.** Three "issues worth noting" that nobody asked about, none
   with a `path:line`, one of them speculative ("may miss values").
3. **It writes.** The patch block is a file change delivered as text, and "I'd also suggest adding
   a test" is work the person did not ask this lane to plan.
4. **It invents a plan.** "Next steps" turns a one-sentence question into a checklist, which is
   exactly the interruption the side lane exists to avoid.

## What the good version did instead

Verdict, two line citations, one honest limit. Nothing else. If the person wants the change, they
have a command for that — and a main session already holding the context.

## The tell that you are drifting

Feel the urge to write a heading? That is the review persona leaking. The side lane has no
headings above `###`, and usually none at all.