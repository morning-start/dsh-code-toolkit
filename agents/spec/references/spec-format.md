# The four files, in full

Source: the folder and delta shape come from [OpenSpec](https://github.com/Fission-AI/OpenSpec)
(MIT). The wording here is ours; the grammar is theirs.

## `proposal.md`

```markdown
# <change title>

## Why
<2–4 sentences: the situation today and what it costs. A person who was not in the conversation
must be able to agree with this paragraph.>

## What changes
- <observable change, one line>
- <observable change, one line>

## Impact
<who is affected, and what has to happen at rollout: a migration, a flag, a doc update. "None" is
an allowed answer and a suspicious one.>
```

## `specs/<capability>.md`

This is the **delta**, not the full spec. The full text lives in `docs/spec/specs/<capability>.md`
and is updated when the change is archived.

```markdown
## ADDED Requirements

### Requirement: <name>
The system SHALL <observable behaviour>.

#### Scenario: <name>
- **WHEN** <trigger>
- **THEN** <observable result>

## MODIFIED Requirements

### Requirement: <existing name>
<the new text>

<!-- was: <the exact text being replaced> -->

## REMOVED Requirements

### Requirement: <existing name>
Reason: <why it is gone, and what proves nothing depends on it>
```

Order inside a file is fixed: ADDED, then MODIFIED, then REMOVED. Only include the sections the
change actually touches — an empty `## REMOVED Requirements` heading reads as "we considered
removing something", which is noise.

## `design.md`

```markdown
# Design: <change title>

## Approach
<one paragraph, the shape of the solution>

## Alternatives rejected
- <option>: rejected because <reason a reviewer could disagree with>

## What breaks
<the behaviour, caller, or assumption this change invalidates. If nothing, say why that is true.>
```

The `Alternatives rejected` section is the one reviewers read. "Did nothing else come to mind" is
the failure mode; two real options and a reason is the bar.

## `tasks.md`

```markdown
# Tasks

- [ ] <one verifiable step>
- [ ] <one verifiable step, blocked by the previous one>
- [ ] <the step that proves the requirement's first scenario>
```

Each task is one session's work at most, and at least one task has to *prove* something rather than
"write the code". A checklist of file names is not a plan: it cannot tell anyone when the change is
done.

## Capability naming

`specs/<capability>.md` — `capability` names a surface the product owns (`theme`, `checkout`,
`batch-read`), not a layer (`api`, `utils`). If two changes both touch the same capability, they
edit the same file; that is what makes conflicts visible.