# Example: a quick-tier answer that is actually an answer

Request: "这个插件还缺什么？" — one sentence, no repository named, a real repo to read.

## What a good reply looks like

> **Tier: quick.** Read `index.js` and the command table; the audit below is from
> the tree, not from running the commands.
>
> **Who it serves.** People who already work in a DSH session and want one action
> taken on the tree — review, simplify, scrub. Not people who want a chat assistant.
>
> **North star.** A person can start any of these checks from the command line and
> see what it will touch, what it will change, and what it could not check.
>
> **The three worst problems**
> 1. `fake` — `README` promises "eight output languages"; `i18n.js` translates chrome
>    for two and the task line for eight. The docs claim more than the code.
> 2. `half` — nothing validates the *result* of a fix; a review that fixes and never
>    re-runs the gate reports done. `src/command.js:281` records the body without a
>    verification field.
> 3. `broken` — `/sonata-status` reads the journal, but an inline run writes
>    `submitted` and never `finished`; the status lies after a long run.
>
> **Five scenarios, one failure form each**
> - first run with no arguments → no git repo → "not a repository", one line, no stack
> - review on a clean tree → empty scope → names `--branch` and `--files`
> - a run that hangs on an approval → stuck → released after `runTimeoutMinutes`
> - two commands in one session → busy → says which one is running
> - a report that lost its JSON → format broken → raw text is delivered, not dropped
>
> **Where to start:** fix 3 (status lies), then 2 (a fix without a gate), then 1
> (a doc claim — cheapest, and it stops misleading the next reader). One batch each.
>
> **Unconfirmed:** whether the eight languages are promised anywhere the user sees;
> one `grep` in `locale/` would settle it.

Why this passes the bar: every claim points at a file, the three problems are
ranked by how much they cost, the failure forms are concrete, and there is exactly
one open question with the action that closes it.

## What it deliberately does not contain

- no fifteen-page appendix for a question that fits on a page;
- no scenario cards — five one-line rows are honest at this depth, three cards with
  invented branches would not be;
- no batch with two unrelated fixes;
- no "design system" or "plugin architecture" section, because nothing asked for
  one and no trace supported it.

## The tell that you have the tier right

The person can disagree with a decision on this page. If the reply is so long that
they cannot find the recommendation, the depth was wrong no matter how good the
content is.