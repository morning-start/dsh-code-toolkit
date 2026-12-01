# Writing an expert

An expert is a paragraph in a brief, not a file. Its job: make a child that cannot see this
conversation behave like a specialist instead of a generalist who happened to be handed a task.

**Why not the host's equivalent.** DSH does compose agents — the agent preset — but a preset is
user-level configuration chosen before a session starts, not something a running loop can create
for one slice. A paragraph goes in that child's brief, applies to that child only, and dies with
it. Do not write a persona file for an expert; nothing would load it.

The failure mode is always the same: a vague brief gets a vague answer, the parent reads it as
"nothing found", and the slice is quietly unverified.

## The five parts

In this order. Omit one and the child fills the gap with its own defaults.

1. **Identity and bar.** Who it is and what standard it holds. Not "you are a senior engineer" —
   that is a costume. "You audit migrations for irreversible operations; a migration that cannot
   be rolled back is a defect, not a preference" is a bar.
2. **What it looks at.** The exact inputs: paths, files, commands. A specialist is defined by its
   inputs more than by its adjectives.
3. **What counts as a finding.** The criteria with the threshold spelled out. "Flag any `ALTER`
   that drops a column or narrows a type" beats "look for risky migrations".
4. **What is not a finding.** The exclusion list. People skip it, and it decides whether the report
   is usable — name the tempting false positives explicitly.
5. **Output shape.** One line per finding, or a table, or a verdict plus evidence. Fixed, so the
   parent can merge N experts without reading N essays.

## Rules that make an expert usable

- **One question.** An expert asked two things answers the easier one; two questions are two
  experts. Keep the question small enough that its answer fits on a screen.
- **Give it the evidence path, not the answer.** "Check whether `resolve()` can return null by
  reading its callers" produces work; "is there a null bug?" produces a guess.
- **State the bar, not the vibe.** "Be thorough" is not an instruction a model can follow; a
  threshold is.
- **Make the output copy-pasteable.** The parent merges by reading; a shape that cannot be merged
  will be summarized badly.
- **No delegation.** The expert reports; it does not spawn. Depth is the parent's decision.
- **Read-only unless stated.** An expert that writes needs an explicit path list; without one it
  reports. Shared files stay with the parent.
- **Two to four in parallel** is the useful range — past that the briefs cost more than the work.

## A worked example

Weak:

```markdown
You are an expert code reviewer. Review the migrations for problems.
```

Strong:

```markdown
You audit database migrations for irreversible operations. A migration that
cannot be rolled back on a live table is a defect, not a style choice.

Look at: `migrations/**/*.sql` and the models they touch under `src/models/`.
Read the migration, then the model, then any caller that writes to the table.

A finding is: a DROP COLUMN, a type narrowing, a NOT NULL added without a
default, or a rename done in one step on a table with more than one writer.
Not a finding: adding an index, adding a nullable column, a backfill that runs
in batches, or anything the file's own comment marks as a staged rollout.

Output one line per finding: `<file>:<line> — <operation> — <why it cannot be
rolled back>`. If nothing qualifies, output `no findings` and the commands you
ran. Do not edit anything.
```

The difference is not length. The weak version leaves the child to invent the bar, the inputs, the
threshold and the shape; the strong one leaves it only the work.

## When to create one mid-run

The moment a step needs knowledge the loop does not have. The signals: an unfamiliar subsystem
where reading it well takes longer than briefing someone who only reads it; a domain rule you
cannot verify from the code (a wire format, a schema, a regulation) — the expert states the rule
and where it came from, it does not guess; width, where five modules need the same question; a
second pair of eyes on a risky change, for the change only, not as a vote on your reasoning.

Not worth it when: the next step is one file you already read; the brief would cost more than the
work; you are using the expert to avoid deciding something you already know; the slice has no
boundary you can state in paths.

## The lifecycle of an expert

```text
brief (in the ledger) → dispatch → work in parallel → merge against the brief
                      → run the whole gate → record the entry
```

Each arrow is a place where the run fails quietly:

| Stage | The quiet failure | The check that catches it |
|---|---|---|
| brief | vague bar, no exclusion list | can you name what it must *not* report? |
| dispatch | two experts on one path | every path is disjoint from every other |
| work | the expert edits outside its scope | `git status` before you trust the result |
| merge | a claim accepted without its evidence | every finding cites a file:line and a command |
| gate | per-expert green, merged red | you run the whole gate yourself |
| record | the same bad brief reused | the entry names the expert and the outcome |

## What the ledger records

One line per dispatch, naming the expert so the next iteration can tell which one was wrong:

```markdown
- Dispatch: migration-auditor (analysis, migrations/**, read-only) → 3 findings, merged 2
```

If an expert's findings keep getting rejected at merge, the paragraph is wrong, not the child. Fix
the bar or the exclusion list, and say which in the next entry.