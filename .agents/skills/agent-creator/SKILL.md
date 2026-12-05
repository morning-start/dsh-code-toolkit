---
name: agent-creator
description: 为这个插件创建、优化、测评一个 agent 角色（agents/<role>/ 的人格 + 它在 index.js 里的命令声明与 SURFACE 一行）。当用户说「加一个 agent / 加一个角色 / 新建一条命令的 persona」「照这条命令把角色建出来」「这个 persona 太长 / 太啰嗦 / 优化一下 agent 的文件」「这个角色该能调用什么 / 该不该只读 / 该给哪些工具」「这几个角色是不是重复了」时使用。新增命令、接线 i18n 与测试、判断两个角色该不该合并也走这里。不适用于 DSH 的 agent preset——那是 YAML 组合。
---

# Agent creator

本仓库的 "agent" 是四样东西合起来，缺一样测试就红：

```
agents/<role>/AGENT.md           常驻人格（< 9000 字符）
agents/<role>/references/*.md    按需读的深度材料（每份都要被 AGENT.md 提到）
agents/<role>/examples/*.md      一个合格、一个不合格的样例
index.js                         一条 SessionCommand + SURFACE 里一行
```

外加 i18n 两个语言、`README.md`、`CHANGELOG.md`、`evals/` 一个用例。**"创建"指的是这七处都到位。**

## 先识别：五问

动手前按顺序回答。每一问都有"停"的出口，答错了比写错字贵得多。

**① 角色、命令，还是只是一步？** 要跨轮、要人批、要台账、要连续跑门禁 → 新命令 + 新角色；
一次性行动 → 命令 + 角色；只是现有流程里的一步 → **什么都不加**，写进那个人格。

**② 和现有十个重复吗？** 读 `SURFACE` 与 `README.md` 的命令表，用一句话写下"解决什么"。
能和某个角色互换，说明缺的是步骤或该合并——不是新角色。（`/sonata-spec` 与 `/sonata-product` 曾都产出"方案"，
最后靠决策高度切开。）

**③ 形状是什么？** 只读检查 / 一次改造 / 写文档 / 编排。**形状决定契约与 surface，不是反过来。**

**④ surface 填什么？** `tools` / `writes`（只读 `[]`）/ `spawns` / `skills`。
未声明 = 全部工具，比声明错了更危险。规则见 `references/surface.md`。

**⑤ 怎么证明它对？** 接线 → `npm test`；有没有用 → `evals/cases/` 正反两例 + 对照。
没对照就说"补了规则，未测"。

## 执行：七个动作，每个都有完成标志

| # | 动作 | 完成标志 |
| --- | --- | --- |
| 1 | 写 `AGENT.md`：角色、流程、判定门槛、输出契约、reference 表 | 单独拿出来能用；末表列出每份 reference 与"何时读" |
| 2 | 写 references（深度材料）与 examples（合格/不合格，并解释为什么） | 每份都在 `AGENT.md` 里被反引号路径提到——否则测试报"孤儿引用" |
| 3 | `index.js`：`loadPersona('<role>')` + 一条 `SessionCommand` | `kind` 选对：`inject`（进当前会话）／`task`／`local`（纯插件算，不花模型） |
| 4 | `index.js` 的 `SURFACE` 加一行 | 名字与命令的 `name` 完全一致 |
| 5 | i18n：`cmd.*` / `hint.*` / 回执键，同时进 `zh` 与 `en` | 只加一种语言，测试报缺键 |
| 6 | `evals/run.mjs`：`ROLES` 加小节名、命令名清单字符串加它 | 用例的 `expected.json` 里 `mode` 等于角色名 |
| 7 | 回填 `README.md` 命令表 + `CHANGELOG.md` + `locale/*.json` 描述 | 三处都提到新命令 |

命令的 `kind` 决定它消耗什么，选错会一直别扭：

- `inject`：把任务投进**当前会话**（review/simplify/scrub/audit/spec/caption/product）。人格立即生效，上下文就是主上下文。
- `task`：派一个**隔离子代理**（`sub` 路径）。适合只读、成本高、不想污染主上下文。
- `local`：插件自己算完就返回（status/cancel）。不需要模型。

## 验收门：四条命令，缺一条不算做完

```powershell
node evals/run.mjs                                   # 期望：N passed, 0 failed
node .agents/skills/agent-creator/scripts/role-report.mjs   # 期望：新角色有余量、无孤儿引用
git status --short                                   # 期望：只有你打算改的文件
npm test                                             # 与第一条同源，CI 也跑它
```

**红了怎么查**，按报错原文对照：

| 报错 | 改哪里 |
| --- | --- |
| `is N chars; move detail into references/` | `AGENT.md` 超 9000，把完整标准搬进 references |
| `orphan` / `not referenced` | 某份 references/examples 没被 `AGENT.md` 提到 |
| `missing: X` 且 X 肉眼可见 | X 被换行拆开了，**先重排那句话，不要改测试** |
| 缺 i18n 键 | `src/i18n.js` 的 `zh` 与 `en` 都要加 |
| `package.json files` 找不到目录 | 新目录要进 `files` 数组 |
| 命令名清单不匹配 | `evals/run.mjs` 的字符串按字母序 |
| `surface` 缺失 | `SURFACE` 少一行，或名字与 `name` 不一致 |

## Optimize

**先快照，再量**：`cp -r agents/<role> tmp/eval/snapshot-<role>/`——优化时的 baseline 是**旧人格**，
不是"没有人格"。然后跑 `role-report.mjs` 看长度余量、文件数、孤儿引用。

- **移，不删**：完整判据进 references，`AGENT.md` 留判断与指针。
- **删不产生判断的段落**：这句话不在了，模型会少做一个动作吗？会，就留下。
- **不要删内核**：读不到 references 时仍要能工作的部分必须留在 `AGENT.md`。
- **逼近上限时先量再改**：只剩 90 字符余量时，加一行要先压三句，并确认压掉的不是判断。
- **一次只改一处**，改完重跑全部用例。

## Evaluate

- 用例 `evals/cases/<NN>-<slug>/`：`README.md`（测什么、陷阱、期望）+ `before/` + `expected.json`。
- `expected.json`：`review`/`scrub` 用 `findings`+`clean`；其余用 `requireGroups`+`forbid`。
- 陷阱要满足：**只看 diff 会看错**；至少一正一反（误报比漏报更能杀死一个检查）。
- 用例树先 smoke test：起得来、入口点到得了、声称的缺陷是唯一缺陷。
- n=1 只算线索；下结论跑 2–3 次。**成本和原始回复一样要记**。

## Never

- 不要手写 `{ content, source }`——用 `userMessage()`。
- 不要在 `index.js` 里直接 `ctx.commands.register`。
- 不要 `npm install`；不要引入运行时依赖。
- 不要把 persona 合回一个文件。
- 不要给只读角色声明 `writes` 或写盘工具。
- 不要为让测试变绿放松解析器或删检查。
- **没跑对照就不要说"改进了"**。

## Reference files

| File | 读它当 |
| --- | --- |
| `references/project-contract.md` | 要知道每条规矩被哪条测试守着、漏了红在哪 |
| `references/surface.md` | 填 tools/writes/spawns/skills，或判断技能能不能按 agent 挂 |
| `references/evaluating.md` | 要建用例、跑对照、写 `iteration-N.md` |
| `references/optimizing.md` | 要压 `AGENT.md`、搬 references、判断哪些不能删 |
| `scripts/role-report.mjs` | 每次动手的第一步，也是改完的复核 |

方法一半借自 `skill-creator`（Apache-2.0）：快照、对照、读 transcript。它的触发词优化与打包发布在这里不适用——
人格不由模型判断触发，命令是人输入的。