# Reading the verdicts

## conflict — same lines

Both sides replaced the same base lines. One of them wins on the page; the other must not lose
its intent. Write the resolution as three facts:

- what ours was doing here,
- what theirs was doing here,
- which one the merged file implements, and where the other intent goes (the other side's column
  name kept, our structure kept; their endpoint, our validation).

If the two intents genuinely cannot coexist, that is not a merge decision — it is a product
decision. Stop, name the fork in one sentence, and ask.

## conflict — contexts overlap

Neither side touched the same line, and git still conflicts because the context blocks collide.
This is the case people resolve by deleting the other side's hunk because the file "looked like
ours". It is also the case where both intents usually can coexist: merge by hand, keep both,
and reread the joined region as a whole — the seam is where the bug goes.

## auto-merge, confirm semantics

Git merges it and nobody looks. The failure is semantic, not textual, and it has a signature:
**one side renames or re-scopes something the other side now depends on.** Examples from real
merges:

- they renamed a column `amm_doc_id → amm_version`; we added code that reads `amm_doc_id`;
- they changed a response shape; we added a field to the old shape;
- they moved a directory; our new imports point at the old path.

Check the shared file's *interface*, not its body: function signatures, column lists, request
schemas, exported names. If one side's change is only meaningful under the other's rename, it is a
real conflict and the report has to say so even though git stayed quiet.

## Both sides rewrote one file

Take neither version. Reconstruct from the base:

```powershell
git show <base>:<file> > base.tmp
git diff base.tmp <ours> <theirs>      # three-way, by hand
```

Then write the result by intent: every kept line should trace to one side's intent, and every
dropped line should be named in the report as dropped on purpose. A file that ends up as one
side's version with the other side's lines pasted in is the usual outcome, and it is fine — as
long as the report says which is which.

## What is never a resolution

- `git checkout --ours <file>` on a file whose other-side content you have not read;
- deleting a hunk because "we didn't need it" without naming the intent it served;
- resolving markers and calling it done before the repository's gate has run on the merged tree;
- dropping a side's commit or file wholesale because the two branches "changed everything" — with
  a fork-point baseline, that claim is almost always false.