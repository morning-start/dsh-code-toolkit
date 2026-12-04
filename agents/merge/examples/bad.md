# A report that describes the diff instead of the decision

This is the failure the command exists to prevent. It looks thorough. It answers nothing.

## What it looks like

> The remote branch changed 23 files, mostly in `src/services/` and `tasks/`. Our branch changed
> 15 files, mostly in `src/common/`. The conflicts are in `amm_task_clean.py`,
> `ipc_init_cluster.py` and `ipc_cross_cluster.py`. The remote side refactored task management
> and changed several column names; our side refactored the data access layer. We should take
> the remote's changes where they conflict and keep ours elsewhere.

Six sentences, four of them wrong or empty:

- "mostly in `src/services/`" — a directory listing, not an intent.
- "changed several column names" — which ones, from what, to what, and for whom?
- "take the remote's changes where they conflict" — that is `--theirs` with extra steps. It
  silently deletes the read/write abstraction the other side spent a day on.
- "keep ours elsewhere" — elsewhere is 26 files that were never in question. Reporting them at
  all is the branch-vs-branch mistake: the diff is not the conflict.

## The three specific mistakes

1. **No fork point.** Without a baseline, "the remote changed 23 files" is meaningless: 17 of
   those 23 the two sides never both touched. Only the intersection can conflict, and only the
   intersection deserves a sentence.
2. **No intent.** The commit was three unrelated things in one ("task infrastructure" + "a new
   endpoint" + "column rename"). Treating it as one intent makes the whole branch look like it
   disagrees with ours, when only the third concern touches our files.
3. **A decision without a reason.** "Take theirs" cannot be argued with, because it names no
   intent. A decision has to say what the losing intent was and where it went.

## What the same analysis should have said

> Fork point `849ce15`. Their branch is three concerns; only the third (columns: `amm_doc_id`
> → `amm_version`, two doc-id columns → `amm_raw_card_version`) touches ours (how a row is
> assembled). The two are compatible: keep their names, keep our `append_batch` structure.
> Three conflicts, one decision each; the other 26 files need no action.

Two sentences, and a person can disagree with the second one specifically.