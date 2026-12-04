# An answer that cost the reader nothing

Question, asked while a caption loop was running: **"does `read_batch` actually filter, or does it
read the whole table?"**

## The answer

It filters in SQL now. `src/common/batch_read.py:74` passes `filters={VERSION_COL: batch}` into
`db.read`, and the DAO turns that into a `WHERE` clause (`src/dao/handler.py:83-95`). The Python
re-filter two lines below is still there as a belt-and-braces check, not the mechanism.

One thing I could not check: whether every caller passes a batch — `read_batch` with an empty
`batch` would still scan the table.

## Why this one works

- First sentence is the answer, not a preamble. The person is mid-task; they need the verdict.
- Two citations, both to the line that decides it. Not "in batch_read.py" — `:74`.
- It says what the belt-and-braces code is *for*, because otherwise the reader would see the
  Python filter and conclude the SQL push-down never happened. That is the one place where a
  sentence of context earns its tokens.
- The limitation is one line and specific ("empty batch"), not a disclaimer.
- Nothing offered, nothing planned, no "want me to check the callers?" — though the person may
  well ask that next, and that is a new question.

## The shape

```
[the verdict]        ← one sentence
[the proving lines]  ← path:line, path:line
[what I did not check] ← one line, only if true
```

No heading. No bullet list unless the answer genuinely has parts.