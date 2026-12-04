/**
 * Locale and strings for the plugin's own chrome.
 *
 * Content language follows the host's `locale.preference` setting when the
 * host exposes it (all eight official languages); command descriptions and
 * errors are translated for Chinese and English and fall back to English.
 */

export const SUPPORTED_LOCALES = ['zh', 'en', 'ja', 'es', 'fr', 'de', 'ru', 'pt']

const LANGUAGE_NAMES = {
  zh: 'Simplified Chinese',
  en: 'English',
  ja: 'Japanese',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  ru: 'Russian',
  pt: 'Portuguese',
}

const MESSAGES = {
  zh: {
    'cmd.simplify': '简化代码，功能不变',
    'cmd.review': '审查改动并修复问题',
    'cmd.scrub': '清理密钥与隐私信息',
    'cmd.caption': '按计划清单跑到完成，过程落台账',
    'hint.caption': '留空继续当前任务；list 列台账，resume <名字> 接续',
    'cmd.merge': '以分叉点为基线分析一次多人合并，出合并方案',
    'hint.merge': '留空分析正在进行的合并；给一个 ref 则先算它的分叉点，例如 /code-merge origin/dev',
    'mode.merge': '只出分析和方案：不要改文件、不要解决冲突标记、不要 checkout。方案等人批。',
    'merge.delivery': '最终回复会原样发给用户：写清分叉点、两侧各自的意图、共享文件每个怎么处置、以及合并之外必须跟进的事（DDL、视图、文档、接口契约）。只写文件数或目录名不算分析。',
    'caption.installed': '已装入 caption 循环：台账写到 {dir}，每一步都要有命令和它的结果。',
    'caption.reinstalled': 'caption 循环已在本次会话里，只补了任务：台账 {dir}，继续按循环走。',
    'caption.steps': ' 步',
    'caption.planProgress': '计划 {done}/{total}',
    'caption.planBlocked': ' · {count} 项受阻',
    'caption.planInFlight': ' · {count} 项在飞',
    'caption.closed': ' · 已收口',
    'caption.listHead': '台账目录：{dir}',
    'caption.listHint': '用 /code-caption resume <序号|名字> 继续一份。',
    'caption.listEmpty': '台账目录 {dir} 还是空的：第一次运行会创建。',
    'caption.noLedgers': '还没有任何台账：先跑一次 /code-caption <任务>。',
    'caption.unknownLedger': '没有找到台账「{name}」，现有：',
    'caption.ambiguousLedger': '「{name}」匹配到多份台账，请用序号或完整名字：',
    'caption.resumed': '已接续台账：{path}。先读头部和最后两条，再走下一步。',
    'cmd.audit': '审计能力是否真的通（只读）',
    'hint.audit': '留空即整个项目；加 sub 用隔离子 agent（推荐）',
    'mode.audit': '只出五态表与证据，不改任何文件；没有走通真实入口的能力标「未确认」，不要标「通」。',
    'audit.delivery': '你的最终回复会原样作为审计结果发回：一条能力一行，写清状态、证据（文件:行）和链路断在哪一步，以及哪些没有验到。',
    'cmd.design': '把需求拆成场景与批次方案',
    'hint.design': '留空按半天设计；quick 一页，full 完整方案',
    'design.installed': '已装入场景驱动设计协议：设计文档写到 {dir}。方案出完等你批，不会自己动手。',
    'design.reinstalled': '设计协议已在本次会话里：设计文档 {dir}，继续按协议推进。',
    'error.designDirectory': 'designDirectory 不能为空。',
    'error.noSteer': '当前宿主不支持向会话注入输入（agent.steer 不可用）。',
    'error.noFollowup': '当前宿主不支持向会话投递任务（agent.followup 不可用）。',
    'cmd.queued': '已交给当前会话，范围：{scope}；完成后结果会作为一条消息发回。',
    'cmd.queuedSub': '已交给独立子 agent，范围：{scope}；完成后结果会作为一条消息发回。',
    'cmd.queuedPlan': '已请它先出方案，范围：{scope}，不改任何文件；方案回来后你确认，再执行。',
    'cmd.queuedPlanSub': '已请独立子 agent 先出方案，范围：{scope}，不改任何文件；方案回来后你确认，再执行。',
    'cmd.systemNoteOn': ' · 两条决策规则已装进系统提示（不随压缩丢失）',
    'cmd.goalOpened': ' · 已替你在本会话开目标（最多 {rounds} 轮自动续跑，`update_goal complete` 收口）',
    'error.goalRounds': 'goalRounds 必须是 0 或正整数（0 表示不自动开目标）。',
    'cmd.pua': '装上「不许敷衍」的协议',
    'hint.pua': '留空用默认风味；list 查看全部',
    'pua.installed': '已装上 PUA 协议（{flavor}）：同类尝试失败两次就换方法，说完成必须给出命令和输出。',
    'pua.list': '可用风味：',
    'cmd.status': '查看任务状态或最近结果',
    'cmd.cancel': '取消正在跑的任务',
    'hint.scope': '留空即整个项目；--files a.js,b.js；sub 隔离，report 只出计划',
    'hint.scrub': '留空即整个项目；--files <路径>；sub 隔离，report 只出报告',
    'hint.review': '留空审未提交改动；--files/--branch/--commit；sub 隔离，report 只出报告',
    'error.noCwd': '当前会话没有工作目录。',
    'error.noIdentity': '当前会话没有可用的会话标识，无法记录任务状态或做单飞保护。',
    'error.noProvider': '当前宿主缺少独立上下文的原生 spawn provider，无法运行独立 agent。',
    'error.noActivation': '当前宿主缺少原生子 agent 启动接口，请升级 DeepSeek Harness。',
    'error.noGit': '不是 Git 仓库，或 git 不可用：',
    'error.aborted': '操作已取消。',
    'error.noResult': '子 agent 没有返回报告。',
    'error.noPersona': '子 agent 没有收到 persona，运行结果不可信。',
    'error.busy': '当前会话已有代码工具箱任务在运行，请等待或先取消。',
    'error.noScope': '没有选中有效范围。',
    'error.emptyScope': '没有可审查的改动：当前分支与基线一致，工作区也是干净的。试试 --branch <别的分支>、--commit <sha> 或 --files <路径>。',
    'error.emptyInstructions': '自定义说明不能为空。',
    'error.reportDirectory': 'reportDirectory 必须是绝对路径。',
    'error.model': '模型名不能为空。',
    'error.ledgerDirectory': 'ledgerDirectory 不能为空。',
    'error.runTimeout': 'runTimeoutMinutes 必须是非负数（0 表示不限制）。',
    'error.planMaxAge': 'planMaxAgeMinutes 必须是非负数（0 表示不限制）。',
    'status.none': '当前会话还没有代码工具箱任务记录。',
    'status.running': '正在运行：',
    'status.last': '最近一次：',
    'status.interrupted': '上次任务有启动记录但没有完成报告，可以重新运行。',
    'status.submitted': '已提交到当前会话，结果在会话里：',
    'status.installed': '已装入 {command} 协议，没有后台任务在跑。',
    'status.ledgers': '台账 {count} 份，最近一份：',
    'status.noLedgers': '台账：还没有。',
    'cancel.none': '没有正在运行的代码工具箱任务。',
    'cancel.done': '已请求取消。',
    'report.verdict': '结论：',
    'report.noFindings': '没有发现需要处理的问题。',
    'report.capabilities': '能力五态',
    'report.capability': '能力',
    'report.state': '状态',
    'report.evidence': '证据',
    'report.walk': '路径：',
    'report.expected': '期望：',
    'report.actual': '实际：',
    'report.impact': '影响：',
    'report.batch': '建议批次：',
    'state.wired': '通',
    'state.half': '半',
    'state.fake': '假',
    'state.broken': '断',
    'state.missing': '无',
    'report.limitation': '未覆盖：',
    'report.fixed': '已修复',
    'report.verifiedBy': '验证：',
    'mode.dryRun': 'dry-run（未改文件）',
    'mode.apply': 'apply（已改文件）',
  },
  en: {
    'cmd.simplify': 'Simplify code without changing behavior',
    'cmd.review': 'Review a change and fix what it finds',
    'cmd.scrub': 'Remove secrets and personal data',
    'cmd.caption': 'Work a plan to completion, with a ledger',
    'hint.caption': 'Empty continues the current task; list shows ledgers, resume <name> continues one',
    'cmd.merge': 'Analyse a multi-person merge from its fork point, and propose the plan',
    'hint.merge': 'Empty analyses the merge in progress; a ref computes its fork point, e.g. /code-merge origin/dev',
    'mode.merge': 'Report the analysis and the plan only: change no file, resolve no marker, check nothing out. The plan waits for a person.',
    'merge.delivery': 'Your final reply is delivered verbatim: the fork point, each side\'s intent, how each shared file is settled, and what must follow outside git (DDL, views, docs, API contracts). File counts and directory names are not an analysis.',
    'caption.installed': 'Caption loop installed: keep the ledger in {dir}, with a command and its result for every step.',
    'caption.reinstalled': 'The caption loop is already installed in this session; only the task was added. Ledger: {dir}.',
    'caption.steps': ' steps',
    'caption.planProgress': 'plan {done}/{total}',
    'caption.planBlocked': ' · {count} blocked',
    'caption.planInFlight': ' · {count} in flight',
    'caption.closed': ' · closed',
    'caption.listHead': 'Ledger directory: {dir}',
    'caption.listHint': 'Continue one with /code-caption resume <number|name>.',
    'caption.listEmpty': 'The ledger directory {dir} is empty; the first run creates one.',
    'caption.noLedgers': 'No ledgers yet — run /code-caption <task> first.',
    'caption.unknownLedger': 'No ledger named "{name}". Existing:',
    'caption.ambiguousLedger': '"{name}" matches several ledgers; use the number or the full name:',
    'caption.resumed': 'Continuing the ledger at {path}. Read its head and the last two entries first, then take the next step.',
    'cmd.audit': 'Audit whether a capability is really wired (read-only)',
    'hint.audit': 'Empty = whole project; add sub to run in an isolated agent (recommended)',
    'mode.audit': 'Report the five-state table and its evidence only. Change no files, and mark a capability you did not reach through its real entry point as unverified — never wired.',
    'audit.delivery': 'Your final reply is delivered as the audit result: one capability per row, with its state, its evidence (file:line), which link of the chain is missing, and what you could not verify.',
    'cmd.design': 'Turn a need into scenarios and a batched plan',
    'hint.design': 'Empty = half-day design; quick = one page, full = the whole plan',
    'design.installed': 'Scenario-driven design protocol installed: write the design documents under {dir}. It stops when the plan is ready and waits for approval — it never starts building by itself.',
    'design.reinstalled': 'The design protocol is already installed in this session; the documents go under {dir}. Continue under it.',
    'error.designDirectory': 'designDirectory cannot be empty.',
    'error.noSteer': 'This host cannot inject input into the session (agent.steer is unavailable).',
    'error.noFollowup': 'This host cannot queue a task into the session (agent.followup is unavailable).',
    'cmd.queued': 'Handed to this session; scope: {scope}. The result arrives as a message when the run finishes.',
    'cmd.queuedSub': 'Handed to an isolated agent; scope: {scope}. The result arrives as a message when the run finishes.',
    'cmd.queuedPlan': 'Asked for a plan first; scope: {scope}, no files will change. Confirm it when it arrives, then run the command again to execute.',
    'cmd.queuedPlanSub': 'Asked the isolated agent for a plan first; scope: {scope}, no files will change. Confirm it when it arrives, then run the command again to execute.',
    'cmd.systemNoteOn': ' · both decision rules are now a system section, so a compaction cannot drop them',
    'cmd.goalOpened': ' · goal opened for this session (up to {rounds} continuation rounds; `update_goal complete` ends it)',
    'error.goalRounds': 'goalRounds must be 0 or a positive integer (0 disables opening a goal).',
    'cmd.pua': 'Install the no-shrugging protocol',
    'hint.pua': 'Empty uses the default flavor; list shows them all',
    'pua.installed': 'PUA protocol installed ({flavor}): two failures of the same kind mean change the method, and "done" needs a command and its output.',
    'pua.list': 'Available flavors:',
    'cmd.status': 'Show task status or the latest result',
    'cmd.cancel': 'Cancel the running task',
    'hint.scope': 'Empty = whole project; --files a.js,b.js; sub isolates, report = plan only',
    'hint.scrub': 'Empty = whole project; --files <path>; sub isolates, report only',
    'hint.review': 'Empty = uncommitted work; --files/--branch/--commit; sub isolates, report only',
    'error.noCwd': 'This session has no working directory.',
    'error.noIdentity': 'This session has no usable session id, so task state cannot be recorded or guarded.',
    'error.noProvider': 'This host has no independent-context native spawn provider, so no isolated agent can run.',
    'error.noActivation': 'This host has no native subagent activation API; upgrade DeepSeek Harness.',
    'error.noGit': 'Not a Git repository, or git is unavailable: ',
    'error.aborted': 'Cancelled.',
    'error.noResult': 'The subagent returned no report.',
    'error.noPersona': 'The subagent never received its persona, so its result cannot be trusted.',
    'error.busy': 'A code-toolkit task is already running in this session; wait or cancel it first.',
    'error.noScope': 'No valid scope was selected.',
    'error.emptyScope': 'Nothing to review: the branch matches its base and the working tree is clean. Try --branch <another branch>, --commit <sha>, or --files <path>.',
    'error.emptyInstructions': 'Custom instructions cannot be empty.',
    'error.reportDirectory': 'reportDirectory must be an absolute path.',
    'error.model': 'A model name cannot be empty.',
    'error.ledgerDirectory': 'ledgerDirectory cannot be empty.',
    'error.runTimeout': 'runTimeoutMinutes must be a non-negative number (0 disables the limit).',
    'error.planMaxAge': 'planMaxAgeMinutes must be a non-negative number (0 disables the limit).',
    'status.none': 'No code-toolkit task recorded in this session yet.',
    'status.running': 'Running: ',
    'status.last': 'Last run: ',
    'status.interrupted': 'The previous run started but never finished; run it again.',
    'status.submitted': 'Submitted to this session; the result is in the conversation: ',
    'status.installed': 'Installed: the {command} protocol; nothing is running in the background.',
    'status.ledgers': '{count} ledger(s), most recent:',
    'status.noLedgers': 'Ledgers: none yet.',
    'cancel.none': 'No code-toolkit task is running.',
    'cancel.done': 'Cancellation requested.',
    'report.verdict': 'Verdict: ',
    'report.noFindings': 'No findings worth acting on.',
    'report.capabilities': 'Capability states',
    'report.capability': 'Capability',
    'report.state': 'State',
    'report.evidence': 'Evidence',
    'report.walk': 'Path: ',
    'report.expected': 'Expected: ',
    'report.actual': 'Actual: ',
    'report.impact': 'Impact: ',
    'report.batch': 'Suggested batch: ',
    'state.wired': 'wired',
    'state.half': 'half',
    'state.fake': 'fake',
    'state.broken': 'broken',
    'state.missing': 'missing',
    'report.limitation': 'Not checked: ',
    'report.fixed': 'Fixed',
    'report.verifiedBy': 'Verified by: ',
    'mode.dryRun': 'dry-run (no files changed)',
    'mode.apply': 'apply (files changed)',
  },
}

/** Narrow any tag to one of the eight supported locales. */
export function resolveLocale(value) {
  if (typeof value !== 'string' || !value.trim()) return 'zh'
  const tag = value.trim().toLowerCase()
  const hit = SUPPORTED_LOCALES.find((locale) => tag.startsWith(locale))
  return hit ?? 'en'
}

/** Read `locale.preference` from the host settings service, if it is there. */
export function readHostLocale(ctx, fallback) {
  try {
    const settings = ctx.get('settings')
    if (!settings || typeof settings.describe !== 'function') return fallback
    const forms = settings.describe()
    if (!Array.isArray(forms)) return fallback
    const form = forms.find((item) => item && typeof item === 'object' && item.ns === 'locale')
    const value = form?.value
    const preference = value && typeof value === 'object' ? value.preference : value
    return typeof preference === 'string' && preference.trim() ? resolveLocale(preference) : fallback
  } catch {
    return fallback
  }
}

/** Translate one key; unknown keys fall back to English, then to the key itself. */
export function translate(locale, key) {
  const table = MESSAGES[locale] ?? MESSAGES.en
  return table[key] ?? MESSAGES.en[key] ?? key
}

/** The sentence appended to a task so the child answers in the user's language. */
export function outputLanguage(locale) {
  return `Write all user-facing text in ${LANGUAGE_NAMES[locale] ?? LANGUAGE_NAMES.en}.`
}
