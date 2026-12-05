---
name: agent-creator
description: 为这个插件创建、优化、测评一个 agent 角色（agents/<role>/ 的人格 + 它在 index.js 里的 surface 与命令声明）。当用户说「加一个 agent / 加一个角色 / 新建一条命令的 persona」「这个 persona 太长 / 太啰嗦 / 优化一下 agent 的文件」「这个角色到底该能调用什么 / 该不该只读 / 该给哪些工具」「给这个角色写评测 / 跑一轮对照 / 这个用例测不出东西」「这几个角色是不是重复了」时使用。新增命令、给角色加 surface、判断两个角色该不该合并也走这里。不适用于 DSH 的 agent preset——那是 YAML 组合，不是这里的角色。
---

# Agent creator

本仓库的 "agent" 指 `agents/<role>/` 这一套人格：常驻的 `AGENT.md`，按需读的 `references/` 与 `examples/`，
外加 `index.js` 里一条 `SessionCommand` 声明与 `SURFACE` 里的一行（它能看见什么、能写哪、能不能派工）。
它不是 DSH 的 agent preset，也不能注册成 tool——这个插件只注册 command，由人触发。

**动手之前先识别。** 这个技能最常见的失败不是写错字，是把活认错了：给一个只是"人格里的一个步骤"的东西
建了一个新角色，或者给一个只读检查声明了写盘路径，或者第 11 个角色和第 4 个重复。下面五问按顺序回答，
每一问都有一个"停"的出口。

## 识别流程：五问

### ① 这是角色，还是命令，还是只是一步？

| 情况 | 落点 |
| --- | --- |
| 一件事要跨轮、要人批、要台账、要连续跑门禁 | **新命令 + 新角色** |
| 一次单独的行动，由人输入命令触发 | 新命令 + 角色，但契约是"一次性" |
| 只是现有角色流程里的一步 | **什么都不加**，写进那个人格的步骤 |

判据：**命令决定生命周期，人格只决定怎么做。** 填不出"生命周期"这一列，说明还没想清楚它该不该有命令。

### ② 和第 1–10 个角色重复了吗？

先读 `index.js` 的 `SURFACE` 与 `README.md` 的命令表，用一句话写下新角色"解决什么"。如果这句话和某个现有角色的
"解决什么"能互换，那就不是新角色——是该角色缺一条步骤，或者两个角色该合并。

重叠最贵的形态：两个角色都产出"方案"，人不知道该批哪一个。（本仓库踩过：`/code-spec` 与 `/code-product`，
最后靠"决策高度"切开才停。）

### ③ 它的形状是什么？

| 形状 | 特征 | 影响 |
| --- | --- | --- |
| 只读检查 | 出报告，不改盘 | `writes: []`，没有 `write` / `bash` 写盘本领 |
| 一次改造 | 改代码，功能不变 | 两段式：`report` 出方案 → 人看过 → 执行 |
| 写文档 | 只落 `docs/<x>/` | `writes` 收到那个前缀 |
| 编排 | 跨轮、派工、有台账 | `spawns: true`，每波 ≤ 3 |

形状决定契约与 surface，**不是反过来**。形状填不出来，就先回答①。

### ④ surface 填什么？

| 字段 | 答什么 | 填不出的含义 |
| --- | --- | --- |
| `tools` | 它真的会用到的工具名 | 不知道它要做什么 |
| `writes` | 可写路径前缀（只读写 `[]`） | 默认只读，别给全仓库 |
| `spawns` | 能否再派子代理 | 默认 `false` |
| `skills` | 可挂技能目录名 | 不需要就 `[]` |

**未声明 surface = 全部工具**，这比声明错了更危险。文字写"审计只读"挡不住 `npm install`，白名单挡得住。
强化手段与验证方式见 `references/surface.md`。

### ⑤ 怎么证明它对？

| 问题 | 证据 |
| --- | --- |
| 接线对不对 | `npm test`（168+ 项，不需要模型） |
| 人格有没有用 | `evals/cases/` 正反两例 + 对照 |
| 压短后有没有退化 | 快照旧人格当 baseline，同格式跑一轮 |

**没有证据就说"补了规则，未测"**，不要说"改进了"。

## Create

1. **设计四件事**：触发（命令名、参数、留空行为）、特性（解决什么／生命周期／契约／能否改文件）、
   输入（拿到什么，拿不到怎么办）、输出契约（谁解析、解析失败怎么退化）。
2. **声明 surface 与命令**：`index.js` 里 `loadPersona('<role>')` + 一条 `SessionCommand`，并在 `SURFACE` 加一行。
   三处名字必须一致，否则测试红在"命令有、surface 没有"。
3. **分层写人格**：`AGENT.md` 是常驻的核（角色、流程、判定门槛、输出契约、reference 表）；`references/` 放完整标准与判据锚点；
   `examples/` 放一个"合格"、一个"不合格"，都要解释为什么。判据：**`AGENT.md` 单独拿出来也要能用**，读不到 references 时只是粗一点。
4. **接线清单**：`run.mjs` 的 `ROLES` 加小节名、命令名清单加它、i18n 键同时进 `zh` 和 `en`、`locale/*.json` 描述、
   `README.md` 命令表与结构树、`CHANGELOG.md` 一起回填。
5. **建用例**：至少一正一反。反例是"不该报/不该动"——误报比漏报更能杀死一个检查。陷阱要满足：**只看 diff 会看错**。
6. **跑对照、落盘**：`evals/results/iteration-N.md`，写清下一轮改的那一件事。

细节与"每一处被哪条测试守着"在 `references/project-contract.md`。

## Optimize

**先快照，再量。** 改之前把当前人格复制到 `tmp/eval/snapshot-<role>/`——优化时的 baseline 是**旧人格**，
不是"没有人格"，否则测不出这次改动本身。

```powershell
node .agents/skills/agent-creator/scripts/role-report.mjs
```

它给出每个角色的 `AGENT.md` 长度与上限的距离、references/examples 的数量、以及"文件存在但人格里没提到"的孤儿引用。

改的原则：

- **移，不删。** 规格写在两处是浪费，写在 references 里不是。
- **删不产生判断的段落。** 删完问：这句话不在了，模型会少做一个动作吗？会，就留下。
- **不要删内核。** 读不到 references 时仍要能工作的那部分必须在 `AGENT.md` 里。
- **一次只改一处，改完重跑全部用例。**
- **逼近上限时先量再改。** 常驻人格只留 90 字符余量时，加一行就要先压三句；压之前先看哪句本来就不会让模型多做动作。

最容易踩的坑：测试用**字面量子串**锁住句子，而句子跨了换行——重排段落就会红。报 "missing: X" 而 X 肉眼可见时，
先看它是不是被换行拆开了，不要急着改测试。详见 `references/optimizing.md`。

## Evaluate

用 `evals/` 里的现成机制，不要另起一套：

- 用例目录 `evals/cases/<NN>-<slug>/`：`README.md`、`before/`、`expected.json`。
- `expected.json` 两种：`review`/`scrub` 用 `findings` + `clean`；`simplify`/`caption`/`audit`/`design`/`product`/`spec`/`pua`
  用 `requireGroups`（每组至少命中一个词）+ `forbid`。
- 跑法：`node evals/case-setup.mjs --case <name> --out tmp/eval/<n>`，让 agent 做，`node evals/score.mjs --case <name> --report <file>`。

**用例树必须先能跑。** 造完 `before/` 就 smoke test（起得来吗、入口点到得了吗、声称的缺陷是不是唯一缺陷），
否则两组都在报无关的错，测的就不是人格。两条硬要求：

- 变量只有一个人格，别的都一样（同样 schema、同样树、同样任务）。
- n=1 只算线索；要下结论跑 2–3 次并记区间。**成本和原始回复一样要记**——先贴原始回复再给分数。

## Never

- 不要手写 `{ content, source }` 投递消息——用 `userMessage()`。
- 不要在 `index.js` 里直接 `ctx.commands.register`。
- 不要 `npm install`，不要引入运行时依赖。
- 不要把 persona 合回一个文件。
- 不要给只读角色声明 `writes` 或写盘工具。
- 不要为让测试变绿而放松解析器或删检查。
- **没跑对照就不要说"改进了"**。

## Reference files

| File | 读它当 |
| --- | --- |
| `references/project-contract.md` | 要新建或改动角色，想知道每条规矩被哪条测试守着 |
| `references/surface.md` | 填 `tools` / `writes` / `spawns` / `skills`，或判断技能能不能按 agent 挂 |
| `references/evaluating.md` | 要建用例、跑对照、写 `iteration-N.md` |
| `references/optimizing.md` | 要压 `AGENT.md`、搬 references、判断哪些不能删 |
| `scripts/role-report.mjs` | 优化前的第一步，也是改完的复核 |

方法有一半借自 `skill-creator`（Apache-2.0）：快照、对照、读 transcript、把重复劳动写成脚本。
它的 description 触发词优化与打包发布在这里不成立——人格不由模型判断触发，命令是人输入的。