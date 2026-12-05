# 目标接力：stage → goal → todo 三层

Status: 方案（等人批）。版本目标 0.36.0。

## 要解决的问题

`ctx.goals.create` 的轮数上限（`goalRounds`，默认 8）按**单个目标**计。一次长运行想跨过 8 轮，只有一条路：
在阶段边界上**换一个目标**。而模型换不了——工具层 `create_goal` 只认 `source.kind === 'user'`，插件投递的消息
不满足。所以接力必须由**插件**做，触发点只能是模型本来就会做的事：`update_goal complete`。

一句话：**模型负责判定阶段完成，插件负责把下一个阶段装进新目标。**

## 三层结构

```
Program（全局方案，一次写清）        docs/caption/<slug>.md 的 ## Program
  └─ Stage（一个目标，8 轮预算）      goals.create/edit 的 objective
       └─ Todo（一项一个门禁）        台账的 ## Plan + todo_write
```

- **Program** 是全局方案：做几件事、按什么顺序、每件的退出判据是什么。**人批一次**，之后不再改。
- **Stage** 是目标粒度：一次 caption goal 只扛一个 stage，退出判据写在 objective 里。
- **Todo** 是执行粒度：每项自带「怎么做 + 怎么查」，做一块验一块。

## Program 的格式（机器可读）

台账头部之后、`## Plan` 之前，一段：

```markdown
## Program

- [ ] 1. 架构设计 | exit: 端口表 + 三份文档，评审通过
- [ ] 2. 后端：导出批处理 | exit: 契约测试绿 + 真实入口跑一次
- [ ] 3. 前端：复核界面 | exit: 人按入口点走通一遍并截图
```

规则（解析器只认这几条，不认就不接力）：

- 一项一行，`- [ ] N. 标题 | exit: 判据`；`[x]` 表示该阶段已交付，`[-]` 表示放弃。
- `exit:` 可省，省了就用标题本身当判据（会警告）。
- 编号必须连续；跳号视为格式错误，**不接力**并回执一次。

## 接力机制

```
模型：update_goal complete
   ↓  goal 服务 emit "goal/changed" { change: { operation, ref, goal } }
插件：on("goal/changed") 且 operation 是完成
   ↓
读台账 ## Program → 找第一个 [ ]
   ├─ 有：goals.create({ objective: "Stage 2/3: 后端：导出批处理 — exit: …",
   │                     maxGoalRounds: goalRounds })
   └─ 没有：[x]/[-] 全满 → 不动，运行结束
```

四条守卫：

1. **只接一次**：把已接力的 stage 编号记在内存（`Map<sessionId, Set<stage>>`），同一 stage 不重复建。
2. **上限**：`maxStages`（默认 12，`0` 关闭接力），超过就停并在回执里说「已接 N 阶段，到此为止」。
3. **格式坏不接**：解析失败 → 不发问、不重试，只记一条 journal。
4. **人在中途换任务**：`/code-caption` 重新生成 Program 时，旧 Program 标 `superseded`（整段标题改成
   `## Program (superseded 2026-12-05T…)`），解析器只认最新的那一段——否则两套 stage 交错。

## persona 侧（三处改动，不改契约表）

1. **阶段 1 的方案扩展**：方案里必须含 `## Program`（几件事 + 顺序 + 每件的退出判据），人批的是它。
2. **阶段 4 的开头**：认领当前 goal 后，先写本级 todo——每项一行，**带「怎么查」**；一次只做一块。
3. **阶段 6 的收口**：判据满足 → 把 Program 那一行改 `[x]` → `update_goal complete` → 插件接力；
   接力后**重读台账**再开工（新目标的 objective 与上一个不同）。

判据：**模型只碰「判定」和「记录」，插件只碰「换目标」**。谁都不做对方的活。

## 失败模式

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 接力太快：exit 没达成也 complete | 模型偷懒 | objective 里带 exit 原文；完成前要求贴证据；回执写明「已接力到 Stage N」让人一眼看出越级 |
| 接力风暴（每轮都建） | 无去重 | 守卫 1 + 2；同一 stage 只接一次 |
| 两套 Program 交错 | 换任务没标 superseded | 守卫 4；解析器只认最后一段 |
| 台账找不到 | 首次运行还没写 | 不接力，正常（第一次是 `/code-caption` 自己开的 goal） |

## 测试（确定性，不需要模型）

- `parseProgram(text)`：3 阶段、`[x]` 跳过、`[-]` 跳过、`exit:` 缺省、跳号报错、superseded 段被忽略。
- `nextStage(program)` → `{ index, total, title, exit }` 或 `undefined`。
- 接力器：完成事件 + 有下一阶段 → `goals.create` 被调用一次，objective 含标题与 exit；
  同一 stage 第二个事件 → 不再调用；Program 全满 → 不调用；无 Program → 不调用。
- 上限：`maxStages` 用尽 → 不调用且回执说明。

## 未验证

- 真实宿主里 `agent.ctx.on("goal/changed")` 能不能订阅（代码里是 `agentEvents(ctx, agent).emit`，
  插件侧对应写法要真跑一次确认）。
- `complete` 对应的 `operation` 字面值（`decodeGoalChange` 里只看到 `clear`/snapshot 两族）。
- 8 轮预算对一个 stage 够不够——这要跑一次真实的长任务才知道，先按默认 8 发。

## 不做

- 不做「模型自己换目标」：工具层禁用，且那等于绕过服务的一条硬约束。
- 不做跨会话接力：goal 与台账都是会话内的，跨会话是另一件事（登记表 + 恢复）。