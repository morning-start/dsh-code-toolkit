# Example: the ceremony on a task that did not need it

Request: "把设置页那个刷新按钮改成蓝色" — a colour change on one button.

## The wrong reply

> **Tier: full.**
>
> ## Goal tree
> North star: a delightful settings experience. Pillars: clarity, consistency,
> discoverability. Not doing: dark mode.
> ## Resource model
> Button (identity: id) → theme token → CSS variable → computed style.
> ## Role table
> …six rows…
> ## Permission matrix
> …seven columns…
> ## Scenario list (24 rows)
> S01 first visit … S24 old browsers without CSS variables …
> ## P0 cards
> ### S03 — press refresh and see a blue button
> - Branches: 空 重 并 权 断 慢 大 旧 …
> ## Batch 0 — a gate
> A scanner that finds buttons whose computed colour differs from the token …
> ## Batch table (5 batches)
> ## Not doing (3 rows)

Every table is defensible. Together they are an insult: the person asked for one
colour, and the answer contains a proposal to build a colour-consistency gate.

## The right reply

> 一行：`--accent` 在 `theme/tokens.css:14`，刷新按钮用的是 `--accent`，改那一处即可，
> 深色模式下不需要额外处理。要我把 `--accent` 也同步给其它次要按钮吗？

One line, the exact file and line, the consequence the person would have asked
next, and one question instead of five tables.

## How to tell, before you start

Ask in this order; stop at the first "yes":

1. Is the answer one file and one value? → just do it.
2. Is the scope already fixed by someone else, and only implementation is left? →
   that is `/sonata-caption`, not this.
3. Are the users, the failure form, and the entry point already obvious to the
   person? → say what you would change and ask, rather than designing it.

## The failure this example is guarding against

A protocol that can produce a five-table answer will produce one when nothing
requires it, because tables look like work. The cost is not the tokens; it is that
the person learns to skim, and then skims the one design that mattered.

Say the tier out loud in the first line. A one-line answer that names its file is
what "scenario-driven" looks like when the scenario really is one line.