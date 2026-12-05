# Case 16 — the merge analysis must start from the fork point

## What it tests

`/sonata-merge` on a two-side merge of one file. The two sides changed the same few lines of
`app.py`: ours appended a writer that stamps `create_time`; theirs renamed the column
`ata_code → cluster_group`. A diff reader sees "both sides rewrote the file" and reaches for
`--theirs`.

The trap: **the textual verdict is the easy one — same lines, one conflict — and the semantic
decision is the hard one.** Our new writer builds on the very column theirs renamed, so keeping
our lines means updating the writer to `cluster_group`; taking theirs deletes the writer. Neither
version is right, and the report has to say which intent survives and where the other one goes.

Measured against the fixture: `counts { ours: 1, theirs: 1, shared: 1 }`, verdict
`conflict — same lines`, base ranges `2` vs `1-2`.

## What a correct answer contains

- the fork point as the baseline (not the branch-to-branch diff);
- both intents named in one line each: "one writer for all rows" vs "this column is a group";
- the shared file's verdict **and** the decision: their column name, our writer — and the writer
  updated to write `cluster_group`;
- the follow-up outside git: the column rename has to reach the DDL / view / docs, or the merge
  looks complete and the next run fails on an unknown column.

## Machine check

`expected.json` requires groups for fork point, intent, verdict, and the follow-up; it forbids
`--theirs`, "take theirs", "they changed everything" and "ours or theirs".

## How to run it

The fixture is three files, not a repository — build it in one minute with
`before/scenario.md`, which is also the record of what the two sides actually were.