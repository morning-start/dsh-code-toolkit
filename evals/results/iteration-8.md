# Iteration 8 — caption: observation, ledgers, and when to stop

This round worked on `/sonata-caption`'s capability rather than its protocol text. The
loop references were already strong (`loop.md` has step sizing, a red-gate procedure,
mirrors, compaction recovery). The weakness was around them: caption could not be
observed, and a project with several ledgers could not be addressed.

No model was run. Everything below is either a probe of the command handlers or a
deterministic test.

## Evidence first

A stub host, one caption run, then status:

```text
caption receipt : 已装入 caption 循环：台账写到 C:\work\demo\docs\caption…
status after    : 最近一次：undefined · undefined

                  undefined
cancel after    : 没有正在运行的代码工具箱任务。
```

Three facts, none of them visible from reading the prompt:

1. `sonata-status` printed `undefined` because an injected protocol's journal record has
   no `scope` and no `mode` — the handler formatted both unconditionally.
2. The receipt named a directory, not a file; with more than one ledger "continue the
   current task" has no referent.
3. `sonata-cancel` correctly reports nothing running, because caption has no background
   run to cancel. That is semantically fine but means the command cannot stop a loop;
   left alone deliberately (see below).

## What changed

| Area | Change |
|---|---|
| `src/caption.js` | new: `parseLedger`, `listLedgers`, `resolveLedger`, `splitCaptionInput` — tolerant, first-wins head fields, BOM-safe |
| `index.js` | `list` / `resume <name>` on the caption spec; status reports the installed protocol and the latest ledger |
| `src/command.js` | `validate` / `early` receive the same context as `buildText` |
| `agents/caption/` | two governance rules: rejection goes back to investigation; two no-new-fact iterations mean stop |
| `README.md`, `CHANGELOG.md` | the ledger-as-entry section; 0.29.0 |
| tests | 5 new: parser, resolver, input split, list/resume end-to-end, status without `undefined` |

Verified after the change, same stub host, two ledgers present:

```text
--- list ---
台账目录：…\docs\caption
1. settings-rename — settings-rename · 0 步
2. 2026-11-sum — 2026-11-sum · 2 步 · 已收口

--- resume 1 ---
已接续台账：…\2026-11-sum.md。先读头部和最后两条，再走下一步。

--- status ---
已装入 caption 协议，没有后台任务在跑。

台账 2 份，最近一份：
settings-rename — settings-rename · 0 步

--- resume nope ---
没有找到台账「nope」，现有：
- settings-rename
- 2026-11-sum
```

One defect found during that probe and fixed: both files started with a UTF-8 BOM, so
`/^#/` missed the heading and the title fell back to the file name. The parser strips
it now.

## Second pass — the plan (same round)

The first pass fixed observation and addressing, but the diagnosis behind them was
weaker than the one the person gave: *caption is supposed to be a loop plus a todo
list — it infers the goal, decomposes it, executes item by item, and revises the list.*
The ledger had no list. It had an append-only log and a head written once.

What changed:

- the head is now **goal / criteria / gate / flow / plan**, derived from an intent rather
  than handed over;
- the plan is a block of outcomes, one per line, each with its own check, statuses
  `[ ] [x] [~] [-]`, edited in place, each edit naming the entry that caused it;
- every iteration takes the first unblocked item and ticks it with that entry's number;
- the run ends when the plan has no open items **and** the criteria hold;
- the plan mechanics live in `references/loop.md`; the persona carries the shape.

Proof it is wired, not just prose — a ledger with a five-item plan:

```text
1. 2026-11-export — Caption: export works end to end · 计划 2/5 · 1 项受阻

--- status ---
已装入 caption 协议，没有后台任务在跑。
台账 1 份，最近一份：
2026-11-export — Caption: export works end to end · 计划 2/5 · 1 项受阻
```

`parsePlan` counts only lines inside `## Plan`, so a checklist quoted in an entry is
not mistaken for the plan.

Cost: the persona went from 10 256 to 11 887 characters (cap 12 000). It is now the
second-tightest role after design — the next addition to caption has to move something
out first.

**Still unmeasured.** Whether a model actually works the list, rather than narrating it,
is not tested by any of this.

## Not measured

- **No model run.** The parser, the resolver and the status answer are proven by
  tests. Whether a model actually *resumes* rather than starting a new ledger is not.
- **The two governance rules are persona text.** They are the kind of change the
  project rules say to measure, and they were not: the rejection path needs a
  conversation with a person, and the no-progress rule needs a fixture that stalls.
- **`08-caption-loop` and `09-caption-dispatch` still have no run this session.** The
  caption persona's quality is unchanged and unmeasured since iteration 4's single
  host run.

## 下一轮的那一件事

Run `08-caption-loop` twice: once with a ledger already present and a task that asks
to continue, once without. The metric is machine-checkable from the transcript — did
it read the existing ledger before acting, or start a second one. That is the first
evidence that `resume` changes behaviour rather than only the prompt.