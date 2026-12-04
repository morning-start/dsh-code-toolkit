# The four steps, with the commands

## Step 1 — the fork point

The facts block already carries it. To check it by hand:

```powershell
git merge-base HEAD MERGE_HEAD          # during a merge
git merge-base HEAD origin/dev          # analysing a ref without merging
git log --oneline -1 $(git merge-base HEAD origin/dev)
```

Two branches with no common ancestor have no baseline; say that and stop. `git merge-base
--fork-point` is about reflog drift, not about merges — do not use it here.

## Step 2 — each side, from the base

```powershell
git log --oneline --no-merges <base>..HEAD
git log --oneline --no-merges <base>..<theirs>
git diff --name-status <base>..HEAD
git diff --name-status <base>..<theirs>
```

`--name-status` gives `M`/`A`/`D`/`R100`; a rename appears as two paths, and the new one is what
exists now. Do not use `git diff HEAD...<theirs>` here: the three-dot form already picks the base,
but it only shows one side, and it is easy to read as the whole story.

Read a patch with the base on the left, so both sides are in the same coordinates:

```powershell
git diff -U3 <base>..HEAD    -- <file>
git diff -U3 <base>..<theirs> -- <file>
```

## Step 3 — intent

Intent lives in two places and they disagree often:

- the commits (`git show --stat <sha>`) — what the author believed they were doing;
- the patch — what actually changed, including the parts the message forgot.

A commit that mixes three concerns is common ("task management + a new endpoint + column
rename"). Split it: name each concern and say which files it owns. That split is what makes the
next step decidable, because two sides usually collide on one concern and share nothing else.

## Step 4 — comparing hunks in base coordinates

The facts block does this for you with `-U0`. If you need to redo it for one file:

```powershell
git diff -U0 <base>..HEAD     -- <file> | Select-String '^@@'
git diff -U0 <base>..<theirs> -- <file> | Select-String '^@@'
```

`@@ -37,15 +37,20 @@` means: base lines 37–51 were replaced by 15 new lines from line 37. The numbers
after `-` are the only ones comparable across sides. Two hunks conflict when their base ranges
touch; they very often also conflict when they are *within six lines*, because each side's three
lines of context overlap the other's change.

## After the plan is approved — proving the resolution

```powershell
git diff --check                 # no leftover markers
git status --short               # nothing still in UU/AA/DD
<the project's own gate>         # the merge is not done because the markers are gone
```

Resolving markers makes a tree that compiles; it does not make one that behaves. The gate is
whatever the repository already uses, and it has to run **after** the merge — a file can merge
cleanly and still be wrong, which is the next section's point.