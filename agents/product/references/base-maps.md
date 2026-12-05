# The four base maps

Source: adapted from the local skill `scenario-driven-product-design`
(`SKILL.md` step 0, `references/plan-and-batches.md` return formats),
user-authored, no upstream licence; rewritten as templates.

A base map is a one-page answer, not a document. If a map takes more than a page,
it is hiding a decision behind detail.

## Goal tree

```text
North star: one sentence a person would repeat.
  Pillar 1: a result the user gets            DoD: how we know
  Pillar 2: a result the user gets            DoD: how we know
  Not doing: thing | why | when to revisit
```

Rules:

- A pillar is a **result the user gets**, never a module name ("review works
  offline" not "offline layer").
- Two or three pillars. A fourth means the product has no shape yet.
- The "not doing" line is mandatory. A goal tree without one is a wish list.
- Every DoD must be checkable by someone who did not write it. "Feels fast" is not
  a DoD; "p95 under 300 ms on the fixture set" is.

## Resource model

For each first-class resource: name, identity, relations, where it is stored, what
the runtime truth is, and which direction copies flow.

```text
Resource | Identity | Relations | Stored | Runtime truth | Copy direction
```

Two checks, both cheap and both frequently failed:

1. **One truth per fact.** If a dashboard number is derived from a ledger, the
   ledger is the truth and the dashboard is a view. A second cache is a second bug.
2. **One write path.** If the same resource is written by two routes, one of them
   will eventually skip a field. Route new writes through the existing pipeline or
   say why a second path is unavoidable.

## Role table

```text
Role | Who | Entry | May write | May not write (refusal) | Success looks like | Owns failure
```

The "may not write" column is the one people skip and the one that pays: it is
where the refusal code, the alternative entry point, and the support answer all
come from. A role with an empty "may not" column has no boundary and will absorb
every future feature.

Operator and executor are different rows whenever an agent or a job acts on the
person's behalf: the write surface and the failure blame are different.

## Permission matrix

```text
            | read | create | update | delete | approve | configure
role A      |  ✓   |   ✓    |   ✓    |   —    |    —    |    —
role B      |  ✓   |   —    |   —    |   —    |    ✓    |    ✓
```

Fill it before the feature list. When a high-frequency need is denied, write the
alternative entry point in the same cell — "denied" with no alternative is how a
matrix gets quietly deleted later.

## The feature card

Between the resource model and the scenario list sits the table this protocol is
easiest to skip and hardest to defend without: one row per function, joined to the
scenario it serves and to what exists today.

```text
Function | Serves which scenario | Where it lands today | Capability state | Evidence | Non-goal
```

- **Function** is something a person asks for, at the same grain as a capability in
  an audit — not a module and not a screen.
- **Serves which scenario** is an id from the scenario list. A function with no
  scenario is a candidate for the not-doing table.
- **Where it lands today** is the entry point or the file, not "the backend".
- **Capability state** is one of the five tokens, and it comes from `/sonata-audit`,
  not from reading the README. If no audit was run, the state is `unconfirmed` and
  the evidence column says why.
- **Evidence** is `file:line` for anything not `missing`. A row that says "should
  be implemented" instead has no state and no evidence, and it is the exact failure
  the audit exists to catch.
- **Non-goal** is what this function deliberately will not do. It is the column
  that stops scope from arriving one feature at a time.

This is the table that lets a reader answer "we already have this, don't build it"
without opening the repository. It is also the only place a `fake` capability
becomes visible in a design rather than only in an audit.

## When the map is missing

If you have no repository, no sessions, and no logs, the brief is the only source.
Then:

- write the maps as hypotheses, each marked **unconfirmed**;
- attach one cheap verification per map (open the router file, ask the person one
  question, read the one cron config);
- do not let an unconfirmed map feed a P0 card without saying so in the card.

An unconfirmed map that says so is useful. One that pretends to be observed poisons
everything after it.