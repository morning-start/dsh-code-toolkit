# 建用例、跑对照、写记录

Source: 对照协议与"快照 / 看 transcript / 重复劳动写成脚本 / 先给人看"四条借自
`skill-creator`（本机 `~/.agents/skills/skill-creator`，Apache-2.0；无 commit，
安装副本）。触发词优化、benchmark 聚合与打包发布没有搬——理由见文末。

一个用例只回答一个问题：**这个人格在它该发挥作用的地方，真的比没有它更好吗。** 如果用例本身就能被一个不读人格的模型做对，它测不出任何东西。

## 改之前先快照

要**优化**一个已有角色时，baseline 不是"没有人格"，而是**改之前的那一版**。所以动手前先留一份：

```powershell
New-Item -ItemType Directory -Force tmp/eval/snapshot-<role> | Out-Null
Copy-Item -Recurse agents/<role>/* tmp/eval/snapshot-<role>/
```

然后两只 arm 都读 `agents/<role>/`（新）与 `tmp/eval/snapshot-<role>/`（旧），任务、schema、树完全一样。没有快照，改完就再也说不出"变好了还是变差了"——这个仓库已经吃过一次这个亏（iteration-5 里改了规则却测不了）。

## 用例的形状

```
evals/cases/<NN>-<role>-<slug>/
  README.md        测什么、陷阱在哪、期望什么、怎么打分
  before/          现成的树（review 的改动前、其余角色的当前代码）
  after/           只有 review 需要
  expected.json    机器能判的标注
```

`expected.json` 两种，取决于角色：

```json
{ "mode": "review", "clean": false, "scope": "uncommitted",
  "findings": [{ "id": "a", "file": "src/a.js", "line": 3, "lineTolerance": 2, "priority": 1 }],
  "allowedExtras": 1 }
```

```json
{ "mode": "audit",
  "requireGroups": [["fake", "假"], ["export-markdown"]],
  "forbid": ["| wired |"] }
```

- `findings` 形态只能判 review/scrub 这类有精确定位的报告：`file` + `line`（带容差）+ `priority`（允许差一级）。
- `requireGroups` 形态是"每组至少命中一个词"，适合报告形态不固定的人格；`forbid` 是"出现就算失败"，专门用来抓**误报**和**越界动作**（比如"给一个改颜色的需求铺开目标树"）。
- 判不了的（"这段计划写得好不好"）写进 `README.md` 让人看，**不要塞进 expected.json**。

## 造完树，先 smoke test

**这一步不是可选的。** 造完 `before/` 就把它当真实项目跑一遍：

```powershell
node evals/case-setup.mjs --case <NN-slug> --out tmp/eval/<NN>
# 进 tmp/eval/<NN>，把它声称能跑的东西真跑一遍
```

要确认三件事：

1. 树能加载（没有指向不存在文件的 import）；
2. 你声称的入口点真的能到达，且**只缺你要测的那一个环**；
3. 那个缺陷是唯一显眼的缺陷。

这一条来自两次真实的翻车：一次是 fixture 漏了三个被 import 的模块，两组都在报"模块不存在"，噪音盖住了要测的"写了没注册"；一次是 loader 把 Windows 路径塞进动态 `import()`、handler 又不落盘，于是"已接线"本身就站不住，两组各说各的。**用例树跑不起来，测的就不是人格。**

## 对照怎么跑

- **同样的任务、同样的输出 schema、同样的树**，只差人格。格式不一致的话，比的是 JSON 合规度，不是判断质量。
- 至少一正一反：一个"该报/该动手"，一个"不该报/不该动"。
- 一次 run 只能算线索。**n=1 的翻转不是证据**；要下结论就跑 2–3 次，记区间（`3/3 vs 1/3`），并在记录里写明跑了几次。
- 记录两个以上指标，别只记"对没对"：**召回**（该报的报了吗）、**误报**（不该报的报了吗）、**形状**（schema 守没守、`limitations` 有没有）、**成本**。
- **成本要记。** `AGENT.md` 是该角色每次运行的固定开销，加了规则就该知道贵了多少。每次跑完立刻把 `total_tokens` 与 `duration_ms` 写进记录的表格——事后拿不到。

## 跑的时候别闲着

两支 arm 发出去之后，别干等：这时候写断言（`requireGroups` / `forbid`）、用 `score.mjs` 试跑一遍、把结果表格的骨架搭好。断言边跑边写，比跑完再回头设计更准——你手上正热着那个任务的难点。

## 分数之外还要看 transcript

分数告诉你失败了，**原始回复告诉你为什么**。每轮至少读两段：

- 通过的用例：它是"真的判断对了"还是"恰好命中了词"？命中的词如果是错误信息里的词，那组断言就是假的。
- 没通过的用例：它是判断错，还是**把时间花在了不该花的地方**（重复读同一批文件、反复改一个问题、跑无关命令）。

transcript 里反复出现的动作，是该写进 `scripts/` 的东西——`role-report.mjs` 就是这么来的。**每次优化都手写同一段测量，说明它该是脚本。**

## 先把结果给人看，再自己下判断

跑完先贴原始回复（失败的、可疑的优先），再给分数。自己先评判一遍再给人看，等于用你的判断覆盖掉他的——而他对这个用例的了解比你深。只有他说"你看着办"，才轮到你自己下结论。

## 泛化，别过拟合

用例只有几个，人格要用几千次。为单个用例加一条特判（"写 `SOCKS_PORT` 不算环境归因"）是过拟合；该问的是**这个失败暴露了什么类别**，然后把规则写成能覆盖那一类的话。改完自问：换一个同类的用例，它还成立吗？

## 哪些没搬，为什么

`skill-creator` 里这几块在这个仓库不成立，别硬套：

- **description 触发词优化（20 条查询、train/test 切分）**：这里的人格不由模型判断触发，命令是人输入 `/xxx`。只有将来要发 skill 时才用得上。
- **benchmark 聚合与 stddev、eval-viewer**：仓库没有 Python 工具链，也不开浏览器窗口看结果；`score.mjs` + 一张 Markdown 表足够。真要算方差，n≥3 时在表里写区间即可。
- **打包 `.skill` / `present_files`**：人格随插件打包，不走 skill 包。

## 写进 evals/results/iteration-N.md

必须包含：

1. 这轮改了什么、为什么改（一行就够）；
2. 表格：用例 × 配置（with / 不带）× 指标；
3. 哪几格**真有区分度**，哪几格没有；
4. **局限**：n 是多少、基线是什么模型、哪些用例压根没跑；
5. **下一轮要改的那一件事**。

验收标准三条同时满足：`npm test` 全绿；至少一个用例能区分人格与基线，或写明为什么这一轮区分不了；结果落盘且写清下一步。

## 诚实的两种写法

- 跑了、区分不了 → 写"本轮无用例具备区分度，原因是基线也能做对，且它发现的附带缺陷更多"。
- 改了、没跑 → 写"补了规则，未测"，并在 CHANGELOG 里也只说"补了规则"。**不要**写"改进了"。

这两种都比"看起来有结论"有用。仓库的 `AGENTS.md` 明确要求照着做。