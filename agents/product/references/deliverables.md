# The document set, and how deep to go

Source: the deliverable list is adapted from the local skill
`scenario-driven-product-design` (`SKILL.md` 交付物 and 按投入分级),
user-authored, no upstream licence. The numbering and tiers are this plugin's.

Write under the design directory named in your brief. Number every file so the next
round can cite `03-场景与功能.md:41` instead of "the scenario doc".

## Numbering

Fixed prefixes, so the same file has the same place in every project:

| File | Content | Required when |
| --- | --- | --- |
| `01-目标与资源.md` | goal tree, resource model, the three iron rules, the not-doing line | always |
| `02-角色与场景.md` | role table, permission matrix, scenario list, P0 cards | default and full |
| `03-修复方案.md` | batch table, gate, not-doing table, progress table | always |
| `04-能力审计.md` | the five-state table with `file:line` | when `/sonata-audit` was run |
| `05-模型与端口.md` | models, ports, invariants, admission reasons | new builds only |
| `06-决策记录.md` | the D table: number, decision, impact, supersedes | from the second design round on |
| `07-封闭集.md` | event types and error codes, each with its trigger | when the product has any |

Do not create a file to look thorough. An empty `05` is a claim that a model design
exists; it is worse than no file.

## Three tiers

The size of the answer is part of the answer. Choose from what the person asked for,
and say which tier you took in the first line of the reply.

**quick — a thirty-minute judgement.** One file, `01-目标与资源.md`, containing:

- one page: target user, north star, the three worst problems, which batch first;
- five scenarios, each with one line of failure form;
- one batch table with at most three items.

**default — a half-day design.** `01`, `02`, `03`. Eight to twelve scenarios, three
P0 cards in `02`, and a batch table with dependencies in `03`. This is what the
command does when no tier is named.

**full — a plan someone will build from.** Everything above plus `04`–`07` as they
apply. Fifteen to twenty pages, and the one-page conclusion still comes first.

If the person's brief is one sentence and the repository is real, default is
usually right: too shallow and you have not decided anything, too deep and you have
spent a day on a feature that will change.

## Rules that keep the documents honest

1. **The conversation gets the summary first.** One page, then the maps, then the
   cards. Nobody reads a fifteen-page design to find out what you recommend.
2. **A document never claims delivery.** `03`'s progress table uses four states —
   not started, partial, done, reverted — and "done" requires a commit id. A plan
   written in the past tense is the failure this whole protocol exists to prevent.
3. **Unconfirmed items stay unconfirmed.** Keep them in their own section, with the
   cheap verification that would settle each. Never let an assumption migrate into
   a conclusion because it reads better there.
4. **Cite, do not summarise, the audit.** `04` is the audit's table; do not retype
   states from memory, because the two copies will disagree and nobody will know
   which is newer.
5. **Quote what the person actually said** for the parts that came from them, and
   mark it as such. Their words are the second-strongest evidence after observation,
   and they are the part most often silently rewritten.

## After approval

The last file written is `03-修复方案.md`, and its first table is the batch table.
That table is the task for `/sonata-caption`: one batch, one commit, a gate that can
go red. Do not start batch 1 yourself, and do not "just do the small one first" —
the approval covers the plan, not the execution.