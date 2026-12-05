# Caption: 补齐 pstack 的三样共享材料

- Task: 把 pstack 里值得吸收的三类材料（原则库、验证清单、状态机视角）补进来，不新增命令
- Criteria: 三份 shared 材料存在且被 persona 引用；`package.json files` 含 `shared`；测试锁住「可达性」；168 项全绿
- Gate: `node evals/run.mjs`（168 项）
- Flow: 改文档（persona 材料），不碰代码路径
- Approved: 人明确要求「把这三样都补一下」

## Plan

- [x] `shared/principles.md`：从 pstack 24 条 `principle-*` 提炼 12 条，每条带「怎么算违反」和「咬在哪」 1
- [x] `shared/verification.md`：四问 + 证据三级（走到入口 / 单测 / 只读代码）+ 绿了但功能没在 2
- [x] `shared/statechart.md`：状态表（from/trigger/to/who/**非法孪生**）+ 三问 3
- [x] 三处引用：caption 的 loop/evidence、product 的 scenario-cards 4
- [x] `package.json files` 加 `shared`；AGENTS 目录契约加一行 5
- [x] 新测试：三份都存在、有 H1、非桩、带 `Source:`、且能从某个 persona 的 references 到达 6

## 1. 放在哪：不能进 `agents/`

- Saw: `evals/run.mjs` 遍历 `readdirSync(agents)`，每个目录都被当作角色要求 `<9000` 字符的 AGENT.md，
  且必须有同名 mode 的评测用例。
- Decided: 放仓库根 `shared/`，用 `../../../shared/x.md` 从 references 指过去；不做共享 AGENT.md。
- Did: 建 `shared/` 三份；`files` 加 `shared`；AGENTS 目录契约加一行说明为什么不能放 `agents/` 下。
- Evidence: `168 passed, 0 failed`；`files entries exist`。
- Outcome: done

## 2. 为什么从 references 指，而不是 AGENT.md

- Saw: `product` 8917 字符、`caption` 8912 字符，测试上限 9000 —— 只剩 88 个字符。
- Decided: 链接放进 persona **已经会读**的 references（caption 的 `loop.md`/`evidence.md`、product 的
  `scenario-cards.md`），AGENT.md 一个字节不增。
- Did: 三处追加，路径 `../../../shared/...`。
- Evidence: 追加后三个 references 都非空且新增段落含 `shared/` 字样；测试的「可达性」检查通过。
- Outcome: done

## 3. 没做的：去重

- Saw: 12 条原则里有 6 条在 persona 里已有近似句子，且多数被测试用字面量子串锁住。
- Decided: 本轮只**建库 + 建立入口**，不删旧句。删旧句要先逐条确认哪些 marker 被哪个测试锁着，
  否则会红且看不出为什么。
- Evidence: 未执行 —— 未验证项。
- Outcome: unverified（下一轮：列出六个 persona 里与 principles 重复的句子及其被锁的测试）