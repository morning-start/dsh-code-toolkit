# 改名：code-toolkit → sonata（1.0.0 方案）

Status: 方案，等人批。目标版本 **1.0.0**。

## 一、为什么是 sonata

名字要描述**不变的东西**。以后无论加多少角色、怎么改编排，这四件事不变：一组各司其职的角色、一个共享外壳、
人触发而非自动、一个能派工的执导者。

`sonata` 在这四点上有位置，而且它有两个轴：

| 意象 | 对应 | 说明 |
| --- | --- | --- |
| **曲式段** | 阶段（呈示 / 发展 / 再现 / 尾声） | 阶段不宜无限加；「发展→再现」就是 caption 的「被推翻→回到判据」 |
| **乐章** | 角色 | 乐章性格各异（快板/慢板/谐谑/终曲），正好是 12 个不同职能 |
| **总谱** | 外壳与契约 | 所有乐章共用一套记号；契约可以各异，记号必须统一 |
| **调音** | 协议（`/pua`） | 上台前的纪律，不是乐章 |
| **排练号** | 台账 / status | 每个判断留一个可回查的记号 |

**注意**：这是**意象借用**，不是乐理考据——12 个乐章不合古典惯例。文档里要写明，避免被懂音乐的人当成错误。

## 二、改什么，不改什么

**改**：npm 包名、GitHub 仓库名、命令名与前缀、README/AGENTS/docs、market.json、profile 里的安装 id。

**不改**：`agents/<role>/` 目录名（review / audit / … 保持）、persona 内容（除命令名出现处）、`src/` 内部结构、
`SURFACE` 的键要改为新命令名、角色与命令的一一对应关系。

这条很重要：**人格文件是这套东西最贵的资产，改名不该碰它的结构。** 只替换里面出现的 `/code-*` 字面量。

## 三、命名对照

| 现在 | 改名后 |
| --- | --- |
| `@morning-start/dsh-code-toolkit` | `@morning-start/dsh-sonata` |
| `morning-start/dsh-code-toolkit`（仓库） | `morning-start/sonata` |
| `/code-review` | `/sonata-review` |
| `/code-simplify` | `/sonata-simplify` |
| `/code-scrub` | `/sonata-scrub` |
| `/code-audit` | `/sonata-audit` |
| `/code-merge` | `/sonata-merge` |
| `/code-ask` | `/sonata-ask` |
| `/code-spec` | `/sonata-spec` |
| `/code-product` | `/sonata-product` |
| `/code-caption` | `/sonata-caption` |
| `/code-status` | `/sonata-status` |
| `/code-cancel` | `/sonata-cancel` |
| `/pua` | `/pua`（**不变**：协议类，不属于乐章） |

## 四、批次

### 影响面（开工前实测，别凭印象估）

| 位置 | 数量 |
| --- | --- |
| `index.js` 的命令名声明 | 21 处（12 条命令 × name/command 两个字段） |
| `agents/**` + `shared/**` 里的 `/code-` 引用 | **16 个文件** |
| `evals/run.mjs` 里的 `/code-` 与命令清单 | 11 处 |
| `src/i18n.js` 里的 `/code-` | 11 处（提示文案里嵌了命令名） |
| `README.md` / `AGENTS.md` / `market.json` 的 `code-toolkit` | 3 处 |

persona 是最容易被低估的一块：16 个文件里有交叉引用（caption 提到 `/code-product`、`/code-audit`，spec 提到
`/code-product`），漏改一处就会出现「人格里写着一条已经不存在的命令」。

### 批次 1：命名系统落盘（不改代码）

1. 新建 `docs/identity.md`：一级意象（曲式段/乐章/总谱/调音/排练号）、三类的判据（乐章=有交付物、调音=只改做法、
   排练号=只读）、**以后加东西的判据**（先回答它属于哪一类；答不出就不加）。
2. 本文件并存；README 暂不动。

验收：文件存在，`grep -c '曲式段' docs/identity.md` ≥ 1。

### 批次 2：代码与文案（一次改完，测试全绿）

按依赖顺序：

| # | 动作 | 具体 |
| --- | --- | --- |
| 1 | `package.json` | `name`、`version`: 1.0.0、`repository`/`homepage` 指向新仓库、keywords 加 `sonata/agents/orchestration` |
| 2 | `index.js` | 12 条 `SessionCommand` 的 `name`/`command` 改 `sonata-*`；`SURFACE` 的键同步改 |
| 3 | i18n | `cmd.*`/`hint.*` 文案里出现的命令名改掉；**键名不变**（`cmd.review` 仍是 review） |
| 4 | persona 字面量 | `agents/**` 与 `shared/**` 里的 `/code-*` 全替换（caption 引用 `/code-product`、`/code-audit` 的地方最多） |
| 5 | 测试 | `evals/run.mjs` 的命令名清单字符串、`ROLES`（角色名不变）、断言里的 `/code-product` 等 marker 同步替换 |
| 6 | 文档 | `README.md` 标题/命令表/结构树/安装段、`AGENTS.md` 第一段与契约表、`CHANGELOG.md` 新增 1.0.0 条目（写清 breaking） |
| 7 | 元数据 | `market.json`、`locale/*.json` 的描述、`cordis.patch.yml`（如含包名） |

验收（四条全绿才算完）：

```powershell
node evals/run.mjs                                  # 期望：N passed, 0 failed
Select-String -Path index.js -Pattern 'name: .code-' # 期望：无输出
git grep -n '/code-' -- . ':!CHANGELOG.md'           # 期望：无输出（历史记录允许保留）
(Get-Content package.json | ConvertFrom-Json).name   # 期望：@morning-start/dsh-sonata
```

### 批次 3：发布与收尾

1. GitHub 仓库改名 `dsh-code-toolkit` → `sonata`；本地 `git remote set-url` 后 `ssh -T` 验证。
2. npm 上为新包配置 trusted publisher（仓库/workflow 不变，**包名是新的**）。
3. `npm deprecate @morning-start/dsh-code-toolkit "*" "renamed → @morning-start/dsh-sonata (1.0.0)"`。
4. 打 tag `v1.0.0` → 推送 → 自动触发 Release。
5. 核对：`+ @morning-start/dsh-sonata@1.0.0`、provenance、`latest = 1.0.0`、GitHub Release 带 asset。
6. 旧仓库 README 顶部留一行指向新仓库（改名后自动重定向，但说明清楚更好）。

## 五、兼容策略（要你确认）

命令名是**破坏性变更**，三条路：

| 方案 | 好处 | 代价 |
| --- | --- | --- |
| **A. 直接换（推荐）** | 菜单干净，1.0.0 语义明确 | 旧习惯失效；文档要给对照表 |
| B. 双注册一个版本 | 旧命令还能用 | 菜单 24 条，最容易出现“两个都能用、哪个是新的”的混乱 |
| C. 双注册 + 配置开关 | 折中 | 多一个配置项与一层测试，收益只对老用户 |

推荐 **A**：使用者是你自己，旧命令名集中在同一批改动里改掉，比留一个“半新半旧”的版本更清楚。
`README` 里给一张对照表即可（本文件第三节就是它）。

## 六、风险与处理

| 风险 | 表现 | 处理 |
| --- | --- | --- |
| profile 里旧包残留 | 新旧同时出现在插件列表 | 改名后 `dsh plugin remove` 旧包，再 remove 新包再 add，避免两份 |
| trusted publisher 没配 | Release 里 `npm publish` 401 | 发布前先在 npmjs 上配好，不要等 CI 报错 |
| 旧 URL 失效 | 文档里的链接 404 | GitHub 改名自动重定向；本地 remote 手动改 |
| 测试 marker 漏改 | 红在“missing: /code-product” | 批次 2 第 4、5 步必须一起做（人格与测试同步） |
| tag 历史 | 旧 tag 指向旧包名 | 旧 tag 不动；1.0.0 起用新名 |
| 版本号跳变 | 0.36.0 → 1.0.0 | CHANGELOG 写清 breaking，并在旧包 deprecate 文案里写明 |

## 七、不做的

- 不改 `agents/<role>/` 目录名（人格结构不动）。
- 不重构 `src/`。
- 不合并命令，不新增命令（改名期不加东西，否则“哪条是新的”分不清）。
- 不给 `/pua` 加前缀（它是协议，不是乐章）。
- 不在这一轮做 `goal relay`（有独立方案，等改名完成后再说）。

## 八、完成判据

1. `node evals/run.mjs` 全绿；`dsh plugin add @morning-start/dsh-sonata` 能装上并在菜单里出现 12 条 `sonata-*`。
2. npm：`latest = 1.0.0`、provenance 存在、旧包 deprecated。
3. GitHub：仓库名已改、旧 URL 重定向、Release v1.0.0 有 asset。
4. 文档：`docs/identity.md` 存在；全仓库除 CHANGELOG 与旧 tag 外无 `/code-` 残留。
5. 台账：改名过程写进 `docs/caption/*.md` 或 `CHANGELOG` 1.0.0 条目。