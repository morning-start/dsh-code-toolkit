# 本仓库对角色的真实约束

每一条都对应 `evals/run.mjs` 里一个会红的检查。写人格之前先读这一页，比事后看报错便宜。

## 结构

```
agents/<role>/
  AGENT.md          常驻，注入该角色的每次运行
  references/*.md   按需读，>400 字符，必须有 `# ` 一级标题
  examples/*.md     按需读，一好一坏
```

`AGENT.md` 里必须有一张"什么时候读哪一份"的表，且**每一份 references/examples 都要被它提到**。没被提到 = 孤儿文件，测试会红。

## 被测试锁死的六条

| 约束 | 怎么被检查 | 失败长什么样 |
| --- | --- | --- |
| `AGENT.md` 800 < 长度 < 12000 字符 | `run.mjs` 的 `ROLES` 循环 | `persona is N chars; move detail into references/` |
| `AGENT.md` 含 `ROLES[role]` 里列的每个小节名 | 同上，`text.includes(section)` | `missing section: X` |
| 每个反引号里的 `references/x.md` 必须存在 | 正则 `` /`((?:references\|examples)\/[^`]+\.md)`/ `` | `referenced but missing: x` |
| 每个**实际存在**的 references/examples 都被 `AGENT.md` 提到 | 遍历目录，`text.includes('references/<file>')` | `exists but no instruction says when to read it` |
| references 有 `# ` 标题且 >400 字符 | 遍历 references | `needs a level-1 heading` / `too thin` |
| 每个 `agents/<dir>` 都有一个 `mode` 等于它的用例 | `every agent role has an eval case` | `agents/x ships without any eval case` |

注意第三条：**必须写进反引号**。正文里写 `references/output.md`（带反引号）才算被指到；写成普通文字不算。

## 新增一个角色要动的全部位置

漏一处就有一处会红或漂移：

1. `agents/<role>/AGENT.md` + 至少 2 份 references + 至少 1 份 examples。
2. `index.js`：`loadPersona('<role>')`，然后一条 `new SessionCommand({ name, command, kind, descriptionKey, hintKey, persona, … })`。**不要**直接 `ctx.commands.register`。
3. `evals/run.mjs`：
   - `ROLES` 加一项，值是 `AGENT.md` 里**逐字出现**的小节名；
   - `apply() registers every command` 里那个**逗号分隔、已排序**的命令名串；
   - `there is at least one case per mode` 的必需 mode 列表；
   - `case <name>: well formed` 的 mode 白名单，以及它判断 `requireGroups` 还是 `findings` 的分支。
4. `evals/score.mjs`：如果用 `requireGroups`，把 mode 加进 `scoreGroups` 的那个数组。
5. `src/i18n.js`：`cmd.*`、`hint.*`、`error.*`、`report.*` 等键**同时**进 `zh` 和 `en`（测试扫描 `index.js` 里所有 `t('key')`）。
6. `README.md`：命令清单、契约表的行、结构树；`AGENTS.md`："这个项目是什么"的命令列表 + 契约表的行；`locale/*.json` 的 `meta.description`；`CHANGELOG.md` 一条。
7. `evals/cases/<NN>-<role>-<slug>/`：`README.md` + `before/` + `expected.json`。

## 那些不显眼但会咬人的

- **`AGENT.md` 用英文写**，输出语言由 `outputLanguage(locale)` 拼进任务；不要为某种语言复制人格。
- **投递给宿主的消息**只能经 `src/delivery.js` 的 `userMessage()`。手写 `{ content, source }` 会让会话**下次加载打不开**（`session event at seq N lacks an identified message`）。测试扫描 `.steer({` 这类字面量。
- **引用外部材料**时在文件头写 `Source:`，带仓库/许可。抄了别处的判据却不说出处，等于以后没人能复核。
- **`package.json` 的 `files`** 要包含新目录；`agents` 已在里面，新增子目录不用改。
- **`.agents/skills/`** 是本仓库自己的项目技能目录，**不进 npm 包**（`files` 里没有它），也不要往里放运行时代码。

## 命令 vs 人格

人格只决定"怎么做"，生命周期由命令的 `kind` 决定：

| kind | 行为 | 用在 |
| --- | --- | --- |
| `task` | 定范围 → 投递任务（可 `sub`）→ 报告回来 | 一次判断、一次改造 |
| `inject` | 往当前会话注入一段文本 | 协议、循环、设计流程 |
| `local` | 只读或取消 | 状态、取消 |

不要给一次性命令加循环、台账或审核门禁；也不要把需要人批的协议改成 `task`。判据是**它跨不跨轮、要不要人审**——填不出这两项，说明还没想清楚。