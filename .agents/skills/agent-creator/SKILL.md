---
name: agent-creator
description: 为这个插件创建、优化、测评一个 agent 角色人格（agents/<role>/）。当用户说「加一个 agent / 加一个角色 / 新建一条命令的 persona」「这个 persona 太长了 / 优化一下 agent 的文件」「给这个角色写评测 / 跑一轮对照 / 这个用例测不出东西」时使用；新增命令时那个人格的落地也走这里。不适用于 DSH 的 agent preset——那是 YAML 组合，不是这里的角色。
---

# Agent creator

本仓库的 "agent" 指 `agents/<role>/` 这一套人格：一个常驻的 `AGENT.md`，加按需读的 `references/` 与 `examples/`，再由 `index.js` 里的一条 `SessionCommand` 声明驱动。它不是 DSH 的 agent preset（`ctx.agentPresets` 管的那种 YAML 组合），也不能注册成 tool——这个插件只注册 command，由人触发。

三种活都用同一套事实：**仓库的硬约束是可执行的**（`npm test` 会红），所以这里的每一条都能被验证，不要凭印象写。

方法有一半借自 `skill-creator`（Apache-2.0）：快照、对照、读 transcript、把重复劳动写成脚本。它的 description 触发词优化与打包发布在这里不成立——人格不由模型判断触发，命令是人输入的。

## 先判断要做的是哪一种

| 用户想要 | 落点 | 先读 |
| --- | --- | --- |
| 一个新的检查/动作，由人输入命令触发 | 新 role + 新 command | `references/project-contract.md` |
| 现有 agent 太胖、太啰嗦、结构乱 | 只改 `agents/<role>/` | `references/optimizing.md` |
| 想知道这个人格有没有用、误报多不多 | `evals/cases/` + `evals/results/` | `references/evaluating.md` |

一句话：**命令决定生命周期，人格只决定怎么做**。如果一件事不需要跨轮、不需要人批、不需要台账，它就只是人格里的一个步骤，别加命令。

## Create

按仓库的五步走，缺一步等于没做完。

1. **设计四件事**：触发（命令名、参数、留空行为）、特性（解决什么／生命周期／契约／能否改文件）、输入（拿到什么，拿不到怎么办）、输出契约（谁解析、解析失败怎么退化）。填不出「生命周期」，说明还没想清楚它是不是一次单独的行动。
2. **分层写人格**：`AGENT.md` 是常驻的核（角色、流程、判定门槛、输出契约、reference 表）；`references/` 放完整标准、判据锚点、检查清单；`examples/` 放一个"合格"、一个"不合格"，都要解释为什么。判据是 **`AGENT.md` 单独拿出来也要能用**——读不到 references 时只是粗一点。
3. **接线**：`index.js` 里 `loadPersona('<role>')` + 一条 `SessionCommand`（`kind: 'task' | 'inject' | 'local'`）；`run.mjs` 的 `ROLES` 加上该角色的**小节名**；命令名清单字符串加上它；i18n 键同时进 `zh` 和 `en`；`locale/*.json` 的描述、`README.md` 的命令表与结构树、`CHANGELOG.md` 一起回填。
4. **建用例**：至少一正一反。正例是"该发现/该动手"，反例是"不该报/不该动"——误报比漏报更能杀死一个检查。陷阱要满足一条：**只看 diff 会看错**。
5. **跑基线、落盘**：同格式、不给 persona 跑一遍，写 `evals/results/iteration-N.md`，并写清下一轮改的那一件事。

细节和"每一处被哪条测试守着"在 `references/project-contract.md`。

## Optimize

**先快照，再量。** 改之前把当前人格复制到 `tmp/eval/snapshot-<role>/`——优化时的
baseline 是**旧人格**，不是"没有人格"，否则测不出这次改动本身。然后：

```powershell
node .agents/skills/agent-creator/scripts/role-report.mjs
```

它给出每个角色的 `AGENT.md` 长度与 12000 上限的距离、references/examples 的数量、以及"文件存在但人格里没提到"的孤儿引用。先看这份表，再决定动哪里。

改的原则：

- **移，不删。** 一份规格写在两处是浪费，写在 references 里不是。把"逐字段说明""查找表""完整判据"搬进 references，`AGENT.md` 留判断与指针。
- **删不产生判断的段落。** 删完问一句：这句话不在了，模型会少做一个动作吗？会，就留下。
- **不要删内核。** 读不到 references 时仍要能工作的那部分（铁律、判定门槛、输出契约、reference 表）必须在 `AGENT.md` 里。
- **一次只改一处，改完重跑全部用例。**

最容易踩的坑：测试用**字面量子串**锁住人格里的句子，而句子跨了换行——重排段落就会红。测试报"missing: X"而 X 肉眼可见时，先看它是不是被换行拆开了，不要急着改测试。详见 `references/optimizing.md`。

## Evaluate

用 `evals/` 里的现成机制，不要另起一套：

- 用例目录 `evals/cases/<NN>-<slug>/`：`README.md`（测什么、陷阱、期望）、`before/`（现成的树）、`expected.json`（机器能判的标注）。
- `expected.json` 两种形状：`review`/`scrub` 用 `findings` + `clean`；`simplify`/`caption`/`audit`/`design`/`pua` 用 `requireGroups`（每组至少命中一个词）+ `forbid`。
- 跑法：`node evals/case-setup.mjs --case <name> --out tmp/eval/<n>`，让 agent 做，`node evals/score.mjs --case <name> --report <file>`。

**用例树必须先能跑。** 造完 `before/` 就 smoke test 一遍（起得来吗、入口点的到吗、声称的那个缺陷是不是唯一缺陷），否则两组都在报无关的错，测的就不是人格。两条硬要求：

- 变量只有一个人格，别的都一样（同样的输出 schema、同样的树、同样的任务）。
- n=1 只能算线索，不算证据；要下结论跑 2–3 次并记区间。**成本和原始回复一样要记**——`AGENT.md` 是每次运行的固定开销，先贴原始回复再给分数；分数告诉你失败，回复告诉你为什么。

## Never

- 不要手写 `{ content, source }` 投递消息——用 `userMessage()`，否则会话下次加载会打不开。
- 不要在 `index.js` 里直接 `ctx.commands.register`。
- 不要 `npm install`，不要引入运行时依赖。
- 不要把 persona 合回一个文件。
- 不要为让测试变绿而放松解析器或删检查。
- **没跑对照就不要说"改进了"**——说"补了规则，未测"。

## Reference files

| File | 读它当 |
| --- | --- |
| `references/project-contract.md` | 要新建或改动角色，想知道每一条规矩被哪条测试守着 |
| `references/evaluating.md` | 要建用例、跑对照、写 `iteration-N.md` |
| `references/optimizing.md` | 要压 `AGENT.md`、搬 references、判断哪些不能删 |
| `scripts/role-report.mjs` | 优化前的第一步，也是改完的复核 |
## 第四层：surface

写人格之前先定 surface——它能看见哪些工具、能写哪些路径、能不能派工、能挂哪些技能。**填不出「能不能写」，
说明还没想清楚这个角色是不是只读。** 用代码声明，别用人格劝：

- 只读角色：`tools` 里没有能改盘的工具，`writes: []`。
- 能写代码：列路径前缀，不允许「整个仓库」。
- `spawns: true` 只给编排角色，且每波 ≤ 3。
- **未声明 surface = 全部工具**，比声明错了更危险。

模板、硬规则、怎么验证，以及「技能能不能按 agent 挂载」这个待确认问题，见 `references/surface.md`。