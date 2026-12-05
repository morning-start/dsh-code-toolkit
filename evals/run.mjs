#!/usr/bin/env node
/**
 * Deterministic eval suite.
 *
 * Everything here is a property of the plugin's own files and code: prompt-tree
 * integrity, the report parser, the renderer, prompt assembly, package
 * metadata. No model is called, so it runs in a second and can gate a commit.
 *
 * The model's quality is measured by `evals/ACCEPTANCE.md` instead — see
 * `score.mjs` for the scoring half.
 */

import { readFileSync, existsSync, readdirSync, statSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseReport, renderReport } from '../src/report.js'
import { scopeInstruction, scopeLabel, parseArgs, mergeBase, splitFlags, selectScope, resolveScope, scopeHasChanges, branchList } from '../src/selection.js'
import { reportMessage, failureMessage, userMessage } from '../src/delivery.js'
import { resolveLocale, translate, outputLanguage } from '../src/i18n.js'
import { sessionKey } from '../src/identity.js'
import { runIsolatedAgent } from '../src/runtime.js'
import { resolveDesignInput, tierBrief } from '../src/product.js'
import { listLedgers, parseDispatch, parseLedger, resolveLedger, runPhase, splitCaptionInput } from '../src/caption.js'
import { appendGateRun, gateCommandOf, parseGateRuns, splitCommand, summarizeGate } from '../src/gate.js'
import { classify, parseHunks, parseNameStatus } from '../src/merge.js'
import { SURFACE } from '../index.js'
import { archiveAll, archiveChange, checkChange } from '../src/spec-check.js'
import { apply, name as pluginName } from '../index.js'
import { Journal } from '../src/journal.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const verbose = process.argv.includes('--verbose')

let passed = 0
const failures = []

function test(name, fn) {
  try {
    fn()
    passed += 1
    if (verbose) console.log(`ok   ${name}`)
  } catch (error) {
    failures.push({ name, message: error instanceof Error ? error.message : String(error) })
    console.log(`FAIL ${name}\n     ${error instanceof Error ? error.message : String(error)}`)
  }
}

async function testAsync(name, fn) {
  try {
    await fn()
    passed += 1
    if (verbose) console.log(`ok   ${name}`)
  } catch (error) {
    failures.push({ name, message: error instanceof Error ? error.message : String(error) })
    console.log(`FAIL ${name}\n     ${error instanceof Error ? error.message : String(error)}`)
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)
}

/** Structural equality for argv and other small arrays. */
function assertDeepEqual(actual, expected, label) {
  assertEqual(JSON.stringify(actual), JSON.stringify(expected), label)
}

function assertThrows(fn, pattern, label) {
  try {
    fn()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (!pattern.test(message)) throw new Error(`${label}: threw "${message}", expected it to match ${pattern}`)
    return
  }
  throw new Error(`${label}: did not throw`)
}

/**
 * The host validates a `user/message` session event by its message shape: a
 * non-empty string id, the role the event type expects, a source kind, and a
 * content array. Handing `steer` a partial `{ content, source }` writes a log
 * entry that fails on the next load with "lacks an identified message", which
 * permanently blocks the conversation from opening.
 */
function assertUserMessage(message, label) {
  assert(message && typeof message === 'object', `${label}: a message object`)
  assert(typeof message.id === 'string' && message.id.length > 0, `${label}: a non-empty string id`)
  assertEqual(message.role, 'user', `${label}: role`)
  assert(typeof message.source?.kind === 'string' && message.source.kind.length > 0, `${label}: a source kind`)
  assert(Array.isArray(message.content), `${label}: a content array`)
  assertEqual(message.content[0]?.type, 'text', `${label}: a text block`)
}

const read = (relative) => readFileSync(join(ROOT, relative), 'utf8')
const exists = (relative) => existsSync(join(ROOT, relative))
const t = (key) => translate('en', key)

// ---------------------------------------------------------------------------
// A. package metadata
// ---------------------------------------------------------------------------

test('personas use the host tool for their job, and never dispatch what the plugin spawned', () => {
  // The rule from docs/tooling-map.md: a tool goes into a persona when the tool's contract
  // matches the module's job — and a persona whose child the plugin already spawned must not
  // name `subagent`, or the child fans out from inside the isolation.
  assert(read('agents/product/AGENT.md').includes('ask_user_question'), 'design asks with the host tool')
  assert(read('agents/simplify/AGENT.md').includes('todo_write'), 'simplify tracks with the host tool')
  assert(read('agents/scrub/AGENT.md').includes('todo_write'), 'scrub tracks with the host tool')
  assert(read('agents/caption/references/flows.md').includes('ask_user_question'), 'the gate is a decision')
  for (const role of ['review', 'simplify', 'scrub']) {
    const text = read(`agents/${role}/AGENT.md`)
    assert(!text.includes('`subagent`'), `${role} must not tell its child to spawn`)
    assert(!text.includes('`subagent_fork`'), `${role} must not tell its child to fork`)
  }
  assert(
    read('docs/tooling-map.md').includes('Never tell a persona to spawn'),
    'the rule is written down where the next change will look',
  )
})

test('package.json is valid and declares the bundle patch', () => {
  const pkg = JSON.parse(read('package.json'))
  assertEqual(pkg.type, 'module', 'type')
  assertEqual(pkg.dsh?.bundle?.patch, './cordis.patch.yml', 'dsh.bundle.patch')
  assert(Boolean(pkg.engines?.dsh), 'engines.dsh is required for a bundle')
  assert(pkg.files.includes('agents'), 'files must ship agents/')
  assert(!pkg.files.includes('prompts'), 'the flat prompts/ directory is gone')
})

test('every declared file and export exists', () => {
  const pkg = JSON.parse(read('package.json'))
  for (const entry of pkg.files) {
    if (entry.includes('*')) continue
    assert(exists(entry), `files entry missing: ${entry}`)
  }
  for (const target of Object.values(pkg.exports)) {
    if (typeof target !== 'string' || target.includes('*')) continue
    assert(exists(target), `export target missing: ${target}`)
  }
  for (const locale of ['zh', 'en']) {
    assert(exists(`locale/${locale}.json`), `locale/${locale}.json missing`)
  }
})

test('bundle patch inserts this package', () => {
  const pkg = JSON.parse(read('package.json'))
  const patch = read('cordis.patch.yml')
  assert(/^-\s+insert:/m.test(patch), 'patch needs an insert block')
  assert(patch.includes(pkg.name), `patch must name ${pkg.name}`)
})

test('plugin id agrees across package.json, the patch, and index.js', () => {
  const pkg = JSON.parse(read('package.json'))
  const patch = read('cordis.patch.yml')
  const patchName = patch.match(/^\s*name:\s*'([^']+)'/m)?.[1]
  const patchId = patch.match(/^\s*-\s+id:\s*(\S+)/m)?.[1]
  assertEqual(patchName, pkg.name, 'patch name must be the package name')
  assertEqual(patchId, pluginName, 'patch id must equal the exported module name')
})

test('the dsh block declares only fields the host reads', () => {
  const pkg = JSON.parse(read('package.json'))
  // The Loader reads `dsh.bundle.patch` (and optionally `dsh.bundle.platforms`).
  // `dsh.manifestVersion` is not a field the host ever looks at, so declaring it
  // reads as a schema the plugin invented for itself.
  assertEqual(Object.keys(pkg.dsh ?? {}).length, 1, 'dsh holds only bundle')
  assertEqual(Object.keys(pkg.dsh.bundle).length, 1, 'bundle holds only patch')
  assert(!('manifestVersion' in (pkg.dsh ?? {})), 'no invented manifestVersion')
})

test('market.json is a well-formed marketplace draft', () => {
  const market = JSON.parse(read('market.json'))
  assert(typeof market.category === 'string' && market.category.length > 0, 'a category id')
  for (const [lang, value] of Object.entries(market.title ?? {})) {
    assert(typeof value === 'string' && value.length > 0, `title.${lang} is a non-empty string`)
  }
  for (const [lang, value] of Object.entries(market.description ?? {})) {
    assert(typeof value === 'string' && value.length > 0, `description.${lang} is a non-empty string`)
  }
  assert(market.title?.en && market.title?.zh, 'title carries both languages')
  assert(market.description?.en && market.description?.zh, 'description carries both languages')
  assert(Array.isArray(market.keywords) && market.keywords.length > 0, 'keywords is a non-empty array')
  // A note is prose for the author, not a field the marketplace reads.
  assert(!('_note' in market), 'no author note masquerading as a field')
})

test('the old package name survives only in the changelog', () => {
  const stale = /code-quality|代码质量/
  const offenders = []
  const scan = (relative) => {
    if (stale.test(read(relative))) offenders.push(relative)
  }
  for (const file of ['package.json', 'cordis.patch.yml', 'README.md', 'AGENTS.md', 'index.js']) scan(file)
  for (const dir of ['src', 'agents', 'locale']) {
    for (const entry of readdirSync(join(ROOT, dir), { recursive: true })) {
      const relative = join(dir, entry).replaceAll('\\', '/')
      if (statSync(join(ROOT, relative)).isFile()) scan(relative)
    }
  }
  assert(offenders.length === 0, `still mentions the old name: ${offenders.join(', ')}`)
})

test('locale metadata carries a title and a description', () => {
  for (const locale of ['zh', 'en']) {
    const data = JSON.parse(read(`locale/${locale}.json`))
    assert(Boolean(data.meta?.title), `${locale}: title`)
    assert(Boolean(data.meta?.description), `${locale}: description`)
    // The detail page falls back to the README: the host renders a detail
    // document's Markdown without images, so a single-image document shows only
    // its alt text. Declaring one would make the page emptier, not richer.
    assertEqual(data.meta.detail, undefined, `${locale}: no detail document`)
  }
})

test('the README is what the detail page shows', () => {
  const readme = read('README.md')
  assert(readme.includes('# @morning-start/dsh-sonata'), 'the README names the package')
  assert(readme.includes('/sonata-review'), 'and documents the commands')
  assert(!readme.includes('docs/DETAIL'), 'no dangling reference to a removed detail document')
})

test('the icon follows the 36x36 spec and draws no tile', () => {
  const icon = read('icon.svg')
  assert(icon.includes('width="36"') && icon.includes('height="36"'), 'the spec size')
  assert(icon.includes('viewBox="0 0 36 36"'), 'the matching viewBox')
  assert(!icon.includes('<rect width="36"'), 'Plugin Manager draws the tile, not the icon')
  assert(!icon.includes('<text'), 'lettering is drawn as paths')
  assert((statSync('icon.svg').size) <= 256 * 1024, 'icons stay under 256 KiB')
})

test('icon is self-contained svg', () => {
  const icon = read('icon.svg')
  assert(icon.includes('<svg') && icon.includes('</svg>'), 'icon must be svg')
  assert(/viewBox="[^"]+"/.test(icon), 'icon needs a viewBox')
  assert(!icon.includes('<script'), 'icon must not script')
  assert(!/https?:\/\//.test(icon.replace(/xmlns="[^"]*"/g, '')), 'icon must not fetch remote assets')
})

// ---------------------------------------------------------------------------
// B. prompt tree
// ---------------------------------------------------------------------------

const ROLES = {
  review: ['Resolve the scope', 'The eight gates', 'Priorities', 'Output', 'Reference files'],
  simplify: ['Three iron rules', 'Six operations', 'Anti-patterns', 'Verification', 'Reference files'],
  caption: ['The loop', 'Read the ledger first', 'Verify', 'Record one caption entry', 'Reference files'],
  audit: ['The five states', 'Trace the chain', 'Evidence levels', 'Output', 'Reference files'],
  merge: ['What this answers', 'The four steps', 'Verdicts', 'Output', 'Reference files'],
  ask: ['What this is', 'Answering', 'What you cannot do', 'Output', 'Reference files'],
  spec: ['What this is', 'Writing the delta', 'Before you write', 'Output', 'Reference files'],
  product: [
    'When not to use',
    'Three iron rules',
    'Four base maps',
    'Roles and the permission matrix',
    'Enumerate scenarios',
    'The scenario card',
    'Rank by evidence',
    'Batches and gates',
    'Reference files',
  ],
  pua: ['Three red lines', 'Pressure escalation', 'The five steps', 'Reference files'],
}

for (const [role, sections] of Object.entries(ROLES)) {
  test(`${role}: AGENT.md exists and stays small`, () => {
    const text = read(`agents/${role}/AGENT.md`)
    assert(text.length > 800, 'persona is suspiciously short')
    assert(text.length < 12000, `persona is ${text.length} chars; move detail into references/`)
    for (const section of sections) {
      assert(text.includes(section), `missing section: ${section}`)
    }
  })

  test(`${role}: every referenced file exists`, () => {
    const text = read(`agents/${role}/AGENT.md`)
    const refs = [...text.matchAll(/`((?:references|examples)\/[^`]+\.md)`/g)].map((match) => match[1])
    assert(refs.length > 0, 'the persona must point at reference files')
    for (const ref of new Set(refs)) {
      assert(exists(`agents/${role}/${ref}`), `referenced but missing: ${ref}`)
    }
  })

  test(`${role}: every shipped reference is reachable from the persona`, () => {
    const text = read(`agents/${role}/AGENT.md`)
    for (const directory of ['references', 'examples']) {
      const path = join(ROOT, 'agents', role, directory)
      if (!existsSync(path)) continue
      for (const file of readdirSync(path).filter((name) => name.endsWith('.md'))) {
        assert(
          text.includes(`${directory}/${file}`),
          `${directory}/${file} exists but no instruction says when to read it`,
        )
      }
    }
  })

  test(`${role}: references have a title and are substantial`, () => {
    const path = join(ROOT, 'agents', role, 'references')
    for (const file of readdirSync(path).filter((name) => name.endsWith('.md'))) {
      const text = readFileSync(join(path, file), 'utf8')
      assert(/^#\s+\S/m.test(text), `${file}: needs a level-1 heading`)
      assert(text.length > 400, `${file}: too thin (${text.length} chars)`)
    }
  })
}

test('prompt tree: every persona stays within the tightened budget', () => {
  // The host's hard limit is 12000 and the shell never truncates, but a persona is
  // injected on every run of its role: the budget is a cost, not headroom to fill.
  for (const role of readdirSync(join(ROOT, 'agents'))) {
    const text = read(`agents/${role}/AGENT.md`)
    assert(
      text.length < 9000,
      `agents/${role}/AGENT.md is ${text.length} chars; move detail into references/`,
    )
  }
})

test('every acting persona proposes a written plan before it edits', () => {
  // The shared spine: a command that changes files writes down what it is about to change
  // before it changes anything. Read-only commands (audit, design) stop at the proposal.
  const acting = {
    simplify: 'the plan comes first and in writing',
    scrub: 'the plan first: the dry-run JSON',
    review: 'Every fix has a written finding behind it',
    caption: 'Write it so someone else could execute it without you',
  }
  for (const [role, marker] of Object.entries(acting)) {
    assert(
      read(`agents/${role}/AGENT.md`).includes(marker),
      `${role} does not state plan-before-act`,
    )
  }
  assert(
    read('AGENTS.md').includes('会改文件的命令都走「方案 → 动手」'),
    'the shared plan-before-act rule is missing from the project contract',
  )
})

test('sourced material names its source', () => {
  for (const file of ['agents/review/references/rubric.md', 'agents/simplify/references/anti-patterns.md']) {
    const text = read(file)
    assert(/Source:/.test(text), `${file} must state where its material comes from`)
    assert(/Apache-2\.0|claude-plugins-official|Codex/.test(text), `${file} must name the upstream`)
  }
})

test('the project skill agent-creator stays well formed', () => {
  // Workspace tooling, not a shipped artifact: .agents/ is outside package.json's
  // `files`. It is still checked here, because a skill that points at a file it no
  // longer ships fails quietly — the model just never reads it.
  const root = '.agents/skills/agent-creator'
  const text = read(`${root}/SKILL.md`)
  assert(/^---\nname: agent-creator\n/.test(text), 'the frontmatter names the skill')
  assert(/^description: \S/m.test(text), 'the frontmatter carries a description')
  const pointers = [...new Set([...text.matchAll(/`((?:references|scripts)\/[^`]+)`/g)].map((match) => match[1]))]
  assert(pointers.length > 0, 'the skill points at its references and its script')
  for (const pointer of pointers) assert(exists(`${root}/${pointer}`), `referenced but missing: ${pointer}`)
  for (const file of readdirSync(join(ROOT, root, 'references')).filter((name) => name.endsWith('.md'))) {
    assert(text.includes(`references/${file}`), `references/${file} exists but SKILL.md never points at it`)
  }
})

// ---------------------------------------------------------------------------
// C. report parser
// ---------------------------------------------------------------------------

const bareReport = JSON.stringify({
  findings: [
    {
      title: '[P1] Guard the header',
      body: '`header.cwd` throws when the caller omits the header.',
      confidence_score: 0.8,
      priority: 1,
      code_location: { absolute_file_path: 'E:\\app\\src\\server.js', line_range: { start: 3, end: 4 } },
    },
  ],
  overall_correctness: 'patch is incorrect',
  overall_explanation: 'The change drops a default parameter.',
  overall_confidence_score: 0.8,
})

test('parser: bare JSON report', () => {
  const report = parseReport(bareReport)
  assertEqual(report.format, 'structured', 'format')
  assertEqual(report.findings.length, 1, 'findings')
  assertEqual(report.findings[0].priority, 1, 'priority')
  assertEqual(report.findings[0].start, 3, 'start')
  assertEqual(report.findings[0].end, 4, 'end')
  assertEqual(report.correctness, 'patch is incorrect', 'correctness')
})

test('parser: JSON wrapped in a fence with prose around it', () => {
  const raw = `Here is my review.\n\n\`\`\`json\n${bareReport}\n\`\`\`\n\nLet me know.`
  const report = parseReport(raw)
  assertEqual(report.format, 'structured', 'format')
  assertEqual(report.findings.length, 1, 'findings')
})

test('parser: braces inside prose do not hide the report', () => {
  const raw = `I looked at src/{a,b} and the config {draft} object.\n${bareReport}`
  const report = parseReport(raw)
  assertEqual(report.format, 'structured', 'format')
  assertEqual(report.findings.length, 1, 'findings')
})

test('parser: tolerates P2 and a string line range', () => {
  const raw = JSON.stringify({
    findings: [{ title: 'Drift', body: 'Two copies.', priority: 'P2', file: 'src/a.js', line: '12-14' }],
    overall_explanation: 'Minor.',
  })
  const report = parseReport(raw)
  assertEqual(report.findings[0].priority, 2, 'priority from "P2"')
  assertEqual(report.findings[0].start, 12, 'start from string range')
  assertEqual(report.findings[0].end, 14, 'end from string range')
  assertEqual(report.findings[0].path, 'src/a.js', 'path alias')
})

test('parser: a finding without a location is kept but renders without a link', () => {
  const raw = JSON.stringify({
    findings: [{ title: 'Vague', body: 'Something feels off.' }],
    overall_explanation: 'Not much to say.',
  })
  const report = parseReport(raw)
  assertEqual(report.format, 'structured', 'format')
  assertEqual(report.findings.length, 1, 'a finding with no location is still a finding')
  assertEqual(report.findings[0].path, '', 'path')
  const text = renderReport(report, t)
  assert(!text.includes(']('), 'renders without a link')
  assert(text.includes('Vague'), 'title survives')
})

test('parser: picks the last valid object when several appear', () => {
  const first = JSON.stringify({ findings: [], overall_explanation: 'draft', overall_correctness: 'x' })
  const second = JSON.stringify({ findings: [], overall_explanation: 'final', overall_correctness: 'y' })
  const report = parseReport(`${first}\n${second}`)
  assertEqual(report.summary, 'final', 'summary')
})

test('parser: malformed input falls back to text', () => {
  const raw = '# Review\n\nLooks fine to me.'
  const report = parseReport(raw)
  assertEqual(report.format, 'text', 'format')
  assertEqual(report.summary, raw, 'summary')
})

test('renderer: adds a priority tag and a line-anchored file link', () => {
  const text = renderReport(parseReport(bareReport), t)
  assert(text.includes('[P1] Guard the header'), 'priority tag')
  assert(/\]\(E:%5Capp%5Csrc%5Cserver\.js#L3-L4\)/.test(text) || text.includes('#L3-L4'), 'line fragment')
  assert(text.includes('server.js:3–4'), 'range label')
})

test('renderer: does not double-tag a title that already has one', () => {
  const text = renderReport(parseReport(bareReport), t)
  assert(!text.includes('[P1] [P1]'), 'double tag')
})

test('renderer: text fallback is passed through unchanged', () => {
  const raw = '## Findings\n\nNothing.'
  assertEqual(renderReport(parseReport(raw), t), raw, 'passthrough')
})

// ---------------------------------------------------------------------------
// D. prompt assembly
// ---------------------------------------------------------------------------

await testAsync('scope: working tree', async () => {
  const text = await scopeInstruction({ mode: 'worktree' })
  assert(text.includes('git status --short'), 'mentions git status')
  assert(text.includes('git diff HEAD'), 'mentions git diff')
})

await testAsync('scope: commit carries the ref and title', async () => {
  const text = await scopeInstruction({ mode: 'commit', ref: 'abc123', title: 'fix: guard' })
  assert(text.includes('abc123'), 'ref')
  assert(text.includes('fix: guard'), 'title')
})

await testAsync('scope: files lists every path', async () => {
  const text = await scopeInstruction({ mode: 'files', paths: ['src/a.js', 'src/b.js'] })
  assert(text.includes('`src/a.js`') && text.includes('`src/b.js`'), 'paths')
})

await testAsync('scope: custom instructions are passed verbatim', async () => {
  const text = await scopeInstruction({ mode: 'instructions', text: 'only the auth module' })
  assert(text.includes('only the auth module'), 'instructions')
})

await testAsync('scope: base without a repository still gives a usable instruction', async () => {
  const text = await scopeInstruction({ mode: 'base', ref: 'main' })
  assert(text.includes('merge-base'), 'fallback mentions merge-base')
  assert(text.includes('main'), 'names the base ref')
})

test('scope labels stay short', () => {
  assertEqual(scopeLabel({ mode: 'commit', ref: '0123456789abcdef' }), 'commit 0123456789', 'commit label')
  assertEqual(scopeLabel({ mode: 'worktree' }), 'working tree vs HEAD', 'worktree label')
  const long = scopeLabel({ mode: 'instructions', text: 'x'.repeat(200) })
  assert(long.length <= 61, `label is ${long.length} chars`)
})

test('argument parsing keeps --apply out of the scope text', () => {
  const parsed = parseArgs('--files src/a.js,src/b.js --apply')
  assertEqual(parsed.apply, true, 'apply')
  assertEqual(parsed.scope.mode, 'files', 'mode')
  assertEqual(parsed.scope.paths.length, 2, 'paths')
  const custom = parseArgs('look at the auth flow --apply')
  assertEqual(custom.scope.mode, 'instructions', 'custom mode')
  assertEqual(custom.scope.text, 'look at the auth flow', 'custom text')
})

// ---------------------------------------------------------------------------
// E. locale
// ---------------------------------------------------------------------------

test('locale: eight official languages resolve, unknown falls back to English', () => {
  assertEqual(resolveLocale('zh-CN'), 'zh', 'zh-CN')
  assertEqual(resolveLocale('ja'), 'ja', 'ja')
  assertEqual(resolveLocale('pt-BR'), 'pt', 'pt-BR')
  assertEqual(resolveLocale('it-IT'), 'en', 'unknown tag')
  assertEqual(resolveLocale(''), 'zh', 'empty')
})

test('locale: every key used by index.js is translated', () => {
  const index = read('index.js')
  // The lookbehind matters: `ctx.get('goals')` ends in `t('goals')` and would be read as an
  // i18n key. A real call is never preceded by an identifier character.
  const keys = [...index.matchAll(/(?<![a-zA-Z0-9_$.])t\('([a-zA-Z.]+)'\)/g)].map((match) => match[1])
  for (const key of new Set(keys)) {
    assert(translate('zh', key) !== key, `zh is missing ${key}`)
    assert(translate('en', key) !== key, `en is missing ${key}`)
  }
})

test('locale: the menu labels stay short enough to scan', () => {
  // The `/` menu shows `description` under each command and `hint` under the input.
  // Both had grown into explanations of every flag; a person scanning the menu needs
  // "what it does", and the flag help belongs in the README and the hint.
  const limits = {
    zh: { cmd: 18, hint: 56 },
    en: { cmd: 60, hint: 90 },
  }
  const keys = [
    'cmd.review', 'cmd.simplify', 'cmd.scrub', 'cmd.audit', 'cmd.caption', 'cmd.product',
    'cmd.merge', 'cmd.ask', 'cmd.pua', 'cmd.status', 'cmd.cancel',
    'hint.review', 'hint.scope', 'hint.scrub', 'hint.audit', 'hint.caption', 'hint.product',
    'hint.merge', 'hint.ask', 'hint.pua',
  ]
  for (const locale of ['zh', 'en']) {
    for (const key of keys) {
      const value = translate(locale, key)
      // A renamed or dropped key resolves to itself; measuring its length would pass silently.
      assert(value !== key, `${locale} has no translation for ${key}`)
      const kind = key.startsWith('cmd') ? 'cmd' : 'hint'
      const limit = limits[locale][kind]
      assert(value.length <= limit, `${locale} ${key} is ${value.length} chars (limit ${limit}): ${value}`)
    }
  }
})

test('locale: output language names the target', () => {
  assert(outputLanguage('de').includes('German'), 'de')
  assert(outputLanguage('zh').includes('Chinese'), 'zh')
})

// ---------------------------------------------------------------------------
// F. eval cases
// ---------------------------------------------------------------------------

const caseRoot = join(ROOT, 'evals', 'cases')
const cases = readdirSync(caseRoot).filter((name) => statSync(join(caseRoot, name)).isDirectory())

test('there is at least one case per mode', () => {
  const modes = cases.map((name) => JSON.parse(read(`evals/cases/${name}/expected.json`)).mode)
  for (const mode of ['review', 'simplify', 'scrub', 'caption', 'audit', 'product', 'merge', 'ask', 'spec']) {
    assert(modes.includes(mode), `no case with mode "${mode}"`)
  }
})

test('every agent role has an eval case, and every case has a role', () => {
  const roles = readdirSync(join(ROOT, 'agents')).filter((name) =>
    statSync(join(ROOT, 'agents', name)).isDirectory(),
  )
  const modes = new Set(cases.map((name) => JSON.parse(read(`evals/cases/${name}/expected.json`)).mode))
  for (const role of roles) {
    assert(modes.has(role), `agents/${role} ships without any eval case`)
  }
  for (const mode of modes) {
    assert(roles.includes(mode), `eval case uses mode "${mode}" but there is no agents/${mode}`)
  }
})

for (const name of cases) {
  test(`case ${name}: well formed`, () => {
    const dir = join(caseRoot, name)
    assert(existsSync(join(dir, 'README.md')), 'README.md explains the case')
    assert(existsSync(join(dir, 'before')), 'before/ tree')
    const expected = JSON.parse(readFileSync(join(dir, 'expected.json'), 'utf8'))
    assert(['review', 'simplify', 'scrub', 'caption', 'audit', 'product', 'pua', 'merge', 'ask', 'spec'].includes(expected.mode), 'mode')
    if (['simplify', 'caption', 'audit', 'product', 'pua', 'merge', 'ask', 'spec'].includes(expected.mode)) {
      assert(Array.isArray(expected.requireGroups) && expected.requireGroups.length, 'requireGroups')
    } else {
      assert(Array.isArray(expected.findings), 'findings array')
      for (const finding of expected.findings) {
        assert(typeof finding.file === 'string', 'finding.file')
        assert(Number.isInteger(finding.line), 'finding.line')
        assert(Number.isInteger(finding.priority), 'finding.priority')
      }
      assert(typeof expected.clean === 'boolean', 'clean flag')
      if (expected.mustNotLeak !== undefined) {
        assert(Array.isArray(expected.mustNotLeak), 'mustNotLeak is an array')
        assert(expected.mustNotLeak.every((item) => typeof item === 'string'), 'mustNotLeak entries are strings')
      }
    }
  })
}

// ---------------------------------------------------------------------------
// G. plugin wiring
// ---------------------------------------------------------------------------

test('apply() registers every command against a stub host', () => {
  const registered = []
  const ctx = {
    effect: (fn) => {
      fn()
      return () => {}
    },
    get: () => undefined,
    on: () => () => {},
    commands: { register: (definition) => registered.push(definition) },
  }

  apply(ctx, {})

  const names = registered.map((definition) => definition.name).sort()
  assertEqual(
    names.join(','),
    'sonata-ask,sonata-audit,sonata-cancel,sonata-caption,sonata-merge,sonata-product,sonata-pua,sonata-review,sonata-scrub,sonata-simplify,sonata-spec,sonata-status',
    'registered commands',
  )
  for (const definition of registered) {
    assert(typeof definition.description === 'string' && definition.description.length > 0, `${definition.name}: description`)
    assert(typeof definition.handler === 'function', `${definition.name}: handler`)
  }
})

test('spawn commands keep their input claim so the menu inserts instead of running', () => {
  const registered = []
  apply({
    effect: () => () => {},
    get: () => undefined,
    on: () => () => {},
    commands: { register: (definition) => registered.push(definition) },
  }, {})

  // A host command without `input` is executed the moment it is picked from the
  // `/` menu (Tab included): there is no way to insert the token and keep
  // typing. The cost is that the composer stays read-only until the handler
  // settles; that trade-off is deliberate and documented in docs/DETAIL.md.
  for (const name of ['sonata-review', 'sonata-simplify', 'sonata-scrub', 'sonata-caption']) {
    const definition = registered.find((item) => item.name === name)
    assert(definition !== undefined, `${name} is registered`)
    assert(
      definition.input !== undefined,
      `${name} must declare input — without it the menu executes on pick and Tab cannot insert`,
    )
  }
})

test('flags: sub and report are stripped from the line', () => {
  const inline = splitFlags('--base main')
  assertEqual(inline.sub, false, 'inline by default')
  assertEqual(inline.report, false, 'apply by default')
  assertEqual(inline.rest, '--base main', 'the line survives')

  const sub = splitFlags('sub --base main')
  assertEqual(sub.sub, true, 'sub is detected')
  assertEqual(sub.rest, '--base main', 'sub is removed from the line')

  const report = splitFlags('--files a.js REPORT')
  assertEqual(report.report, true, 'report is case-insensitive and positional')
  assertEqual(report.rest, '--files a.js', 'the flag is stripped')

  const both = splitFlags('sub report')
  assertEqual(both.sub, true, 'both flags')
  assertEqual(both.report, true, 'both flags')
  assertEqual(both.rest, '', 'nothing left')
})

await testAsync('delivery: the report arrives as a user message the model must relay', async () => {
  const message = reportMessage('## 审查 · 完成\n\n1 条发现', 'Write all user-facing text in Simplified Chinese.')
  assertEqual(message.role, 'user', 'role')
  assertEqual(message.content[0].type, 'text', 'content block type')
  assert(message.source.kind === 'morning-start-sonata', 'the plugin names its own source kind')
  assert(typeof message.id === 'string' && message.id.length > 0, 'every message carries an id')
  assert(message.content[0].text.includes('verbatim'), 'the model is told to relay, not re-run')
  assert(message.content[0].text.includes('Simplified Chinese'), 'the output language travels with the report')

  const failure = failureMessage('no scope', 'Write in English.')
  assert(failure.content[0].text.includes('did not complete'), 'a failure is delivered too')
  assert(failure.content[0].text.includes('no scope'), 'the failure keeps its detail')

  const plain = userMessage('x')
  assert(plain.content[0].text === 'x', 'plain text passes through')

  const zh = reportMessage('报告正文', 'Write in Chinese.', true)
  assert(zh.content[0].text.includes('原样转述'), 'the wrapper follows the host language')
})

test('every command goes through the one session shell', () => {
  const index = read('index.js')
  assert(!index.includes('ctx.commands.register'), 'index.js must not register commands directly')
  const shell = read('src/command.js')
  assert(shell.includes('export class SessionCommand'), 'the shell is one class')
  assert(shell.includes('ctx.commands.register'), 'the shell owns registration')
  for (const kind of ["'inject'", "'local'", 'startInline', 'startIsolated']) {
    assert(shell.includes(kind), `the shell is missing ${kind}`)
  }
})

await testAsync('scope: an empty line means the command default', async () => {
  const project = await selectScope({ get: () => undefined }, {}, '', undefined, (key) => key)
  assertEqual(project.scope.mode, 'project', 'project by default')

  const branch = await selectScope({ get: () => undefined }, {}, '', undefined, (key) => key, 'branch')
  assertEqual(branch.scope.mode, 'branch', 'a command can pick its own default')

  const text = await scopeInstruction({ mode: 'project' })
  assert(text.includes('whole project'), 'the instruction names the whole project')
  assertEqual(scopeLabel({ mode: 'project' }), 'whole project', 'label')
  assertEqual(scopeLabel({ mode: 'branch' }), 'current branch', 'branch label')

  const explicit = await selectScope({ get: () => undefined }, {}, '--files a.js', undefined, (key) => key)
  assertEqual(explicit.scope.mode, 'files', 'an explicit line still wins')
})

await testAsync('scope: a branch resolves to a base, or to the recent commits', async () => {
  const scope = await resolveScope({ mode: 'branch' }, { cwd: ROOT })
  // A dirty tree reviews the working tree; a clean one reviews the branch, or a
  // window when the branch has no base. What must never happen is an empty diff.
  assert(['worktree', 'base', 'recent'].includes(scope.mode), `unexpected scope ${scope.mode}`)
  if (scope.mode === 'recent') {
    assertEqual(scope.count, 5, 'window size')
    const text = await scopeInstruction(scope, { cwd: ROOT })
    assert(text.includes('last 5 commits'), 'the instruction names the window')
    assertEqual(scopeLabel(scope), 'last 5 commits', 'label')
  } else if (scope.mode === 'base') {
    assert(typeof scope.ref === 'string' && scope.ref.length > 0, 'a base ref is named')
    assertEqual(scopeLabel(scope), `HEAD vs ${scope.ref}`, 'label')
  } else {
    assertEqual(scopeLabel(scope), 'working tree vs HEAD', 'label')
  }
})

await testAsync('scope: --branch picks the branch to compare against', async () => {
  const picked = parseArgs('--branch develop')
  assertEqual(picked.scope.mode, 'base', 'a branch comparison')
  assertEqual(picked.scope.ref, 'develop', 'and it names the branch')

  const legacy = parseArgs('--base main')
  assertEqual(legacy.scope.ref, 'main', '--base still works')

  // An explicit branch is a deliberate choice: it survives a dirty tree.
  const dir = join(ROOT, 'tmp', 'scope-branch')
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
  git('init', '-q')
  git('config', 'user.email', 'probe@example.com')
  git('config', 'user.name', 'probe')
  writeFileSync(join(dir, 'a.txt'), 'a\n')
  git('add', 'a.txt')
  git('commit', '-q', '-m', 'init')
  writeFileSync(join(dir, 'b.txt'), 'b\n')

  const explicit = await resolveScope(parseArgs('--branch main').scope, { cwd: dir })
  assertEqual(explicit.mode, 'base', 'an explicit branch is honoured even when dirty')
  assertEqual(explicit.ref, 'main', 'and keeps the ref')

  const implicit = await resolveScope(parseArgs('').scope ?? { mode: 'branch' }, { cwd: dir })
  assertEqual(implicit.mode, 'worktree', 'the default still follows the dirty tree')

  const branches = await branchList(dir)
  assert(branches.includes('main') || branches.includes('master'), 'the branch list names the local branch')

  rmSync(dir, { recursive: true, force: true })
})

await testAsync('scope: a dirty tree reviews the uncommitted work, a clean one the branch', async () => {
  const dir = join(ROOT, 'tmp', 'scope-dirty')
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
  git('init', '-q')
  git('config', 'user.email', 'probe@example.com')
  git('config', 'user.name', 'probe')
  writeFileSync(join(dir, 'a.txt'), 'a\n')
  git('add', 'a.txt')
  git('commit', '-q', '-m', 'init')

  assertEqual((await resolveScope({ mode: 'branch' }, { cwd: dir })).mode, 'recent', 'clean tree, no base')

  writeFileSync(join(dir, 'b.txt'), 'b\n')
  assertEqual((await resolveScope({ mode: 'branch' }, { cwd: dir })).mode, 'worktree', 'dirty tree wins')

  rmSync(dir, { recursive: true, force: true })
})

await testAsync('scope: a clean working tree has nothing to review', async () => {
  const dir = join(ROOT, 'tmp', 'scope-probe')
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
  git('init', '-q')
  git('config', 'user.email', 'probe@example.com')
  git('config', 'user.name', 'probe')
  writeFileSync(join(dir, 'a.txt'), 'a\n')
  git('add', 'a.txt')
  git('commit', '-q', '-m', 'init')

  assertEqual(await scopeHasChanges({ mode: 'worktree' }, { cwd: dir }), false, 'clean tree')
  writeFileSync(join(dir, 'b.txt'), 'b\n')
  assertEqual(await scopeHasChanges({ mode: 'worktree' }, { cwd: dir }), true, 'untracked counts')

  const dirty = await resolveScope({ mode: 'branch' }, { cwd: dir })
  assertEqual(dirty.mode, 'worktree', 'a dirty repo reviews the uncommitted work')
  assertEqual(await scopeHasChanges(dirty, { cwd: dir }), true, 'and it is never empty')

  rmSync(dir, { recursive: true, force: true })
})

test('caption: dispatch names the two mechanisms and forbids mixing them', () => {
  const text = read('agents/caption/AGENT.md')
  for (const marker of ['`subagent`', '/sonata-review sub', 'does not see this conversation']) {
    assert(text.includes(marker), `AGENT.md is missing ${marker}`)
  }
  const reference = read('agents/caption/references/dispatch.md')
  assert(reference.includes('One mechanism per slice'), 'the reference forbids mixing')
  assert(reference.includes('single-flight'), 'the reference explains the sub cap')
})

await testAsync('review: a run past the timeout releases its slot', async () => {
  const agent = {
    id: 'agent-timeout',
    session: { id: 'session-timeout', header: { cwd: 'C:\\work\\demo' } },
    followup: () => {},
  }
  const store = join(ROOT, 'tmp', 'timeout-journal')
  rmSync(store, { recursive: true, force: true })
  const definition = reviewDefinition({ reportDirectory: store, runTimeoutMinutes: 0 })
  const first = await definition.handler({ agent, rawInput: 'sub report', signal: new AbortController().signal })
  const second = await definition.handler({ agent, rawInput: 'sub report', signal: new AbortController().signal })
  assertEqual(first.kind, 'success', 'the first run is accepted')
  assertEqual(second.kind, 'success', 'a stale slot is released instead of blocking forever')
  rmSync(store, { recursive: true, force: true })
})

test('caption: the expert method is referenced and carries the five parts', () => {
  const protocol = read('agents/caption/AGENT.md')
  assert(protocol.includes('references/experts.md'), 'AGENT.md points at the expert method')
  assert(protocol.includes('An expert is a paragraph, not a file'), 'the protocol says what an expert is')

  const experts = read('agents/caption/references/experts.md')
  for (const part of ['Identity and bar', 'What it looks at', 'What counts as a finding', 'What is not a finding', 'Output shape']) {
    assert(experts.includes(part), `the method is missing: ${part}`)
  }
  assert(experts.includes('Weak:') && experts.includes('Strong:'), 'the method shows a weak and a strong brief')
  assert(experts.includes('No delegation'), 'an expert reports instead of spawning')
  assert(read('agents/caption/references/dispatch.md').includes('references/experts.md'), 'dispatch points at it too')
})

test('caption: the two flows are named, gated on approval, and referenced', () => {
  const protocol = read('agents/caption/AGENT.md')
  assert(protocol.includes('references/flows.md'), 'AGENT.md points at the flows')
  assert(protocol.includes('The approval gate is not optional'), 'the protocol states the gate')

  const flows = read('agents/caption/references/flows.md')
  for (const step of ['Requirement', 'Investigate', 'Propose', 'Execute', 'Summary']) {
    assert(flows.includes(step), `the doc flow is missing: ${step}`)
  }
  for (const step of ['Test', 'Human confirms', 'Update the docs']) {
    assert(flows.includes(step), `the code flow is missing: ${step}`)
  }
  assert(flows.includes('Flow A') && flows.includes('Flow B'), 'both flows are named')
  assert(flows.includes('The approval gate is real'), 'the gate is stated in the flows too')
  assert(flows.includes('Delete before you add'), 'the doc flow has its own rules')
})

await testAsync('simplify: an apply run carries the approved plan instead of re-deriving it', async () => {
  const store = join(ROOT, 'tmp', 'plan-journal')
  rmSync(store, { recursive: true, force: true })
  const agent = {
    id: 'agent-plan',
    session: { id: 'session-plan', header: { cwd: 'C:\\work\\demo' } },
    followup: (message) => { delivered.push(message) },
  }
  const delivered = []
  const definition = simplifyDefinition({ reportDirectory: store, runTimeoutMinutes: 0.0001 })

  // A finished dry-run report for the same scope, written the way the shell writes it.
  const journal = new Journal(store)
  await journal.write('session-plan', {
    state: 'finished',
    command: 'simplify',
    scope: 'whole project',
    mode: 'dry-run',
    result: '## 计划\n\n1. 合并两处重复的解析逻辑',
    at: new Date().toISOString(),
  })

  const result = await definition.handler({ agent, rawInput: '', signal: new AbortController().signal })
  assertEqual(result.kind, 'success', 'kind')
  await new Promise((resolve) => setTimeout(resolve, 50))
  const text = delivered[0]?.content?.[0]?.text ?? ''
  assert(text.includes('合并两处重复的解析逻辑'), 'the approved plan travels with the task')
  assert(text.includes('已由人看过并批准'), 'and says it was approved')
  rmSync(store, { recursive: true, force: true })
})

await testAsync('simplify: a stale plan is not carried over', async () => {
  const store = join(ROOT, 'tmp', 'plan-stale')
  rmSync(store, { recursive: true, force: true })
  const delivered = []
  const agent = {
    id: 'agent-stale',
    session: { id: 'session-stale', header: { cwd: 'C:\\work\\demo' } },
    followup: (message) => { delivered.push(message) },
  }
  const definition = simplifyDefinition({ reportDirectory: store, runTimeoutMinutes: 0.0001, planMaxAgeMinutes: 0 })
  const journal = new Journal(store)
  await journal.write('session-stale', {
    state: 'finished',
    command: 'simplify',
    scope: 'whole project',
    mode: 'dry-run',
    result: '## 计划\n\n1. 旧计划',
    at: new Date(Date.now() - 60_000).toISOString(),
  })

  await definition.handler({ agent, rawInput: '', signal: new AbortController().signal })
  await new Promise((resolve) => setTimeout(resolve, 50))
  const text = delivered[0]?.content?.[0]?.text ?? ''
  assert(!text.includes('旧计划'), 'an expired plan is dropped')
  rmSync(store, { recursive: true, force: true })
})

await testAsync('receipt: the message says where the task went and what it will do', async () => {
  const store = join(ROOT, 'tmp', 'receipt-journal')
  rmSync(store, { recursive: true, force: true })
  const agent = {
    id: 'agent-receipt',
    session: { id: 'session-receipt', header: { cwd: 'C:\\work\\demo' } },
    followup: () => {},
  }
  const definition = simplifyDefinition({ reportDirectory: store, runTimeoutMinutes: 0 })

  const inline = await definition.handler({ agent, rawInput: '', signal: new AbortController().signal })
  assert(inline.text.includes('当前会话'), 'an inline run says it went to the session')
  assert(!inline.text.includes('子 agent'), 'and does not claim a subagent')

  const plan = await definition.handler({ agent, rawInput: 'report', signal: new AbortController().signal })
  assert(plan.text.includes('方案'), 'a report run says a plan comes first')
  assert(plan.text.includes('不改任何文件'), 'and that nothing will change')

  // The isolated path resolves its scope before it settles, so this one awaits.
  // It runs last: the journal it writes is the one the next call would read.
  const sub = await definition.handler({ agent, rawInput: 'sub', signal: new AbortController().signal })
  assert(sub.text.includes('独立子 agent'), 'a sub run says it went to an isolated agent')
})

test('review: apply mode reports the fixes it made, dry-run does not', () => {
  const withFixes = parseReport(JSON.stringify({
    findings: [{ title: 'Guard the null header', body: 'x', priority: 1, code_location: { absolute_file_path: 'C:\\a.js', line_range: { start: 3, end: 3 } } }],
    overall_explanation: 'One finding.',
    fixed: [{ title: 'Guard the null header', file: 'C:\\a.js', change: 'Added a guard.', verified_by: 'node --test → 12 pass' }],
  }))
  assertEqual(withFixes.fixed.length, 1, 'the fix is parsed')
  const rendered = renderReport(withFixes, (key) => key)
  assert(rendered.includes('report.fixed'), 'the fixed section is rendered')
  assert(rendered.includes('node --test → 12 pass'), 'and carries the verification')

  const dryRun = parseReport(JSON.stringify({ findings: [], overall_explanation: 'Clean.' }))
  assertEqual(dryRun.fixed.length, 0, 'no fixes in a dry-run report')
  assert(!renderReport(dryRun, (key) => key).includes('report.fixed'), 'and no section either')
})

test('caption: experts can be created mid-run, under the same lane rules', () => {
  const protocol = read('agents/caption/AGENT.md')
  assert(protocol.includes('## Creating experts mid-run'), 'the protocol has the mid-run section')
  for (const marker of ['Write the brief first, in the ledger', 'Decide the lane', 'Dispatch, then keep working', 'Merge against the brief', 'Record it']) {
    assert(protocol.includes(marker), `the mid-run section is missing: ${marker}`)
  }
  assert(protocol.includes('Do not create an expert to avoid a decision'), 'the section says when not to')

  const experts = read('agents/caption/references/experts.md')
  assert(experts.includes('## When to create one mid-run'), 'the reference says when')
  assert(experts.includes('## The lifecycle of an expert'), 'the reference has the lifecycle')
  assert(experts.includes('The quiet failure'), 'and names the quiet failures')
})

test('apply() rejects an invalid config instead of failing later', () => {
  const ctx = {
    effect: () => () => {},
    get: () => undefined,
    on: () => () => {},
    commands: { register: () => {} },
  }
  let threw = false
  try {
    apply(ctx, { reportDirectory: 'relative/dir' })
  } catch {
    threw = true
  }
  assert(threw, 'a relative reportDirectory must be rejected')
})

function captionDefinition(config = {}) {
  const registered = []
  apply({
    effect: () => () => {},
    get: () => undefined,
    on: () => () => {},
    commands: { register: (definition) => registered.push(definition) },
  }, config)
  return registered.find((definition) => definition.name === 'sonata-caption')
}

function reviewDefinition(config = {}) {
  const registered = []
  apply({
    effect: () => () => {},
    get: () => undefined,
    on: () => () => {},
    commands: { register: (definition) => registered.push(definition) },
  }, config)
  return registered.find((definition) => definition.name === 'sonata-review')
}

function simplifyDefinition(config = {}) {
  const registered = []
  apply({
    effect: () => () => {},
    get: () => undefined,
    on: () => () => {},
    commands: { register: (definition) => registered.push(definition) },
  }, config)
  return registered.find((definition) => definition.name === 'sonata-simplify')
}

test('simplify: no gate, no apply, and the plan ranks by value', () => {  const text = read('agents/simplify/AGENT.md')
  for (const marker of [
    'Value before volume',
    'characterization baseline',
    'do not apply',
    'anchor is unique',
    'Files read in full',
    'behaviour-risk',
  ]) {
    assert(text.includes(marker), `the simplify protocol is missing: ${marker}`)
  }
  const verification = read('agents/simplify/references/verification.md')
  assert(verification.includes('When the project has no tests'), 'verification.md lost the no-suite protocol')
})

test('caption: the protocol carries the loop, not a checklist', () => {
  const text = read('agents/caption/AGENT.md')
  for (const marker of ['Read the ledger first', 'Verify', 'Record one caption entry', 'dead end', 'unverified']) {
    assert(text.includes(marker), `the protocol is missing: ${marker}`)
  }
  for (const marker of ['A rejection is information', 'Stop when the loop stops paying', 'Never write a ledger for a task you cannot state', 'Edit it in place']) {
    assert(text.includes(marker), `the governance rule is missing: ${marker}`)
  }
  // Stage 1 has to be able to refuse: send the person to the command that answers the
  // question first instead of opening a ledger for a task nobody can state yet.
  for (const marker of ['/sonata-product', '/sonata-audit', 'The approval gate is not optional']) {
    assert(text.includes(marker), `the routing rule is missing: ${marker}`)
  }
  // The goal and the task list are host tools, not plugin state: the persona has to name
  // them or the model has no reason to reach for them (they were never mentioned before).
  for (const marker of ['create_goal', 'update_goal', 'todo_write', 'The ledger wins', '| deps:', '| owner:', 'wait_agent', 'ask_user_question']) {
    assert(text.includes(marker), `the host-tool rule is missing: ${marker}`)
  }
  // Both decisions are shape predicates, not things the person has to ask for. A live run
  // (iteration 14) dispatched two children on the strength of the second line alone.
  for (const marker of ['three or more items', 'two or more ready items']) {
    assert(text.includes(marker), `the autonomy trigger is missing: ${marker}`)
  }
  const loop = read('agents/caption/references/loop.md')
  for (const marker of ['## The plan block', '## The goal and the task list', 'get_goal', 'blocked_reason', '## Continuing a long run', 'update_goal resume', 'schedule_create']) {
    assert(loop.includes(marker), `the loop reference is missing: ${marker}`)
  }
  const dispatch = read('agents/caption/references/dispatch.md')
  for (const marker of ['## Waves and the dispatch table', '## Running a wave', 'wait_agent', 'list_agents', 'workflow', 'shape, not cost', 'Every constraint you were given']) {
    assert(dispatch.includes(marker), `the dispatch reference is missing: ${marker}`)
  }
  assert(
    read('agents/caption/references/loop.md').includes('When there is nothing new to learn'),
    'the loop reference says when to stop early',
  )
})

test('caption: a green gate is not a working feature, and the host is never assumed', () => {
  const text = read('agents/caption/AGENT.md')
  for (const marker of [
    'A green gate is not a working feature',
    'Assume nothing about the host',
    'the real entry point',
  ]) {
    assert(text.includes(marker), `the verification rule is missing: ${marker}`)
  }
  const evidence = read('agents/caption/references/evidence.md')
  for (const marker of ['## Reach the real entry point', '## Assumptions about the host', 'unverified list']) {
    assert(evidence.includes(marker), `evidence.md is missing: ${marker}`)
  }
})

test('caption: dispatch is limited to slices that cannot collide', () => {
  const text = read('agents/caption/AGENT.md')
  for (const marker of [
    'Analysis is read-only',
    'disjoint',
    'exactly one owner',
    'Never run two writers on the same path',
  ]) {
    assert(text.includes(marker), `the dispatch rule is missing: ${marker}`)
  }
  const reference = read('agents/caption/references/dispatch.md')
  for (const marker of ['exclusive', 'shared files', 'Merging']) {
    assert(reference.toLowerCase().includes(marker.toLowerCase()), `dispatch.md is missing: ${marker}`)
  }
})

await testAsync('caption: a second run adds the task, not a second protocol', async () => {
  const store = join(ROOT, 'tmp', 'caption-journal')
  rmSync(store, { recursive: true, force: true })
  const definition = captionDefinition({ reportDirectory: store })
  const steered = []
  const agent = {
    id: 'a1',
    session: { id: 'session-caption', header: { cwd: 'C:\\work\\demo' } },
    steer: (message) => { steered.push(message) },
  }

  const first = await definition.handler({ agent, rawInput: 'first task' })
  const second = await definition.handler({ agent, rawInput: 'second task' })

  assertEqual(first.kind, 'success', 'first kind')
  assertEqual(second.kind, 'success', 'second kind')
  assertEqual(steered.length, 2, 'both are steered')
  const [one, two] = steered.map((message) => message.content[0].text)
  assert(one.includes('Record one caption entry'), 'the first run carries the protocol')
  assert(!two.includes('Record one caption entry'), 'the second run does not repeat it')
  assert(two.includes('second task'), 'the second run still carries its task')
  assert(two.includes('already installed'), 'and says why it is short')
  assert(second.text.includes('只补了任务'), 'the receipt says so')

  rmSync(store, { recursive: true, force: true })
})

await testAsync('caption: the ledger directory is configurable', async () => {
  const agent = {
    id: 'a1',
    session: { header: { cwd: 'C:\\work\\demo' } },
    steer: () => {},
  }
  const relative = captionDefinition({ ledgerDirectory: 'notes/caption' })
  const result = await relative.handler({ agent, rawInput: 'x' })
  assert(result.text.includes(join('C:\\work\\demo', 'notes', 'caption')), 'a relative path resolves against the project')

  const absolute = captionDefinition({ ledgerDirectory: 'D:\\ledgers' })
  const fixed = await absolute.handler({ agent, rawInput: 'x' })
  assert(fixed.text.includes('D:\\ledgers'), 'an absolute path is used as is')

  let failed = false
  try {
    captionDefinition({ ledgerDirectory: '  ' })
  } catch (error) {
    failed = /ledgerDirectory/.test(String(error?.message))
  }
  assert(failed, 'an empty ledgerDirectory fails at load')
})

await testAsync('caption: task and protocol are steered into the session', async () => {
  const store = join(ROOT, 'tmp', 'caption-journal-fresh')
  rmSync(store, { recursive: true, force: true })
  const definition = captionDefinition({ reportDirectory: store })
  const steered = []
  const agent = {
    id: 'a1',
    session: { id: 'session-caption-fresh', header: { cwd: 'C:\\work\\demo' } },
    steer: (message) => { steered.push(message) },
  }

  const result = await definition.handler({ agent, rawInput: 'make the suite green' })

  assertEqual(result.kind, 'success', 'kind')
  assertEqual(steered.length, 1, 'exactly one steered message')
  const text = steered[0].content[0].text
  assert(text.includes('make the suite green'), 'carries the task')
  assert(text.includes('Reference directory:'), 'names the reference directory')
  assert(text.includes('Record one caption entry'), 'carries the loop')
  assert(text.includes('caption'), 'names the ledger directory')
  assertUserMessage(steered[0], 'caption steer')
  assertEqual(steered[0].source?.kind, 'morning-start-sonata', 'the host sees a plugin request, not a typed message')
  rmSync(store, { recursive: true, force: true })
})

await testAsync('caption: an empty task falls back to the current work', async () => {
  const definition = captionDefinition()
  const steered = []
  const agent = { id: 'a1', session: { header: { cwd: 'C:\\work\\demo' } }, steer: (m) => steered.push(m) }

  const result = await definition.handler({ agent, rawInput: '   ' })

  assertEqual(result.kind, 'success', 'kind')
  assertEqual(steered.length, 1, 'the protocol is still installed')
  assert(steered[0].content[0].text.includes('继续当前会话'), 'the default task says so')
})

await testAsync('caption: a host without steer fails loudly', async () => {
  const definition = captionDefinition()
  const agent = { id: 'a1', session: { header: { cwd: 'C:\\work\\demo' } } }

  const result = await definition.handler({ agent, rawInput: 'do the thing' })

  assertEqual(result.kind, 'error', 'kind')
  assert(result.text.length > 0, 'says why it cannot run')
})

test('caption: a ledger head parses even with a BOM, and its steps are counted', () => {
  const text = '\uFEFF# Caption: sum() empty input\n\n- Task: make it 0.\n- Criteria: green.\n- Gate: `node --test`\n\n## 1. Reproduce\n- Outcome: done\n\n## 2. Fix\n- Outcome: unverified\n\n## Close\n- Gate: ok\n'
  const ledger = parseLedger(text)
  assertEqual(ledger.title, 'Caption: sum() empty input', 'title survives the BOM')
  assertEqual(ledger.gate, '`node --test`', 'gate')
  assertEqual(ledger.entries.length, 2, 'entries')
  assertEqual(ledger.done, 1, 'done count')
  assertEqual(ledger.unverified, 1, 'unverified count')
  assert(ledger.closed, 'the closing entry is seen')
})

test('caption: the plan block counts open, done, blocked and dropped items', () => {
  const text = [
    '# Caption: x',
    '',
    '## Plan',
    '- [x] 1. One — gate: a',
    '- [ ] 2. Two — gate: b',
    '- [~] 3. Three — blocked: needs a key',
    '- [-] 4. Four — dropped: out of scope',
    '',
    '## 1. Entry',
    '- Saw: a checklist quoted inside an entry, which must not count',
    '- [ ] this is not a plan item',
  ].join('\n')
  const ledger = parseLedger(text)
  assertEqual(ledger.plan.total, 4, 'four items in the plan section only')
  assertEqual(ledger.plan.done, 1, 'done')
  assertEqual(ledger.plan.open, 1, 'open')
  assertEqual(ledger.plan.blocked, 1, 'blocked')
  assertEqual(ledger.plan.dropped, 1, 'dropped')
})

test('caption: a new task with no plan falls back to the entry count', () => {
  const ledger = parseLedger('# Caption: y\n\n## 1. One\n- Outcome: done\n')
  assertEqual(ledger.plan.total, 0, 'no plan section')
  assertEqual(ledger.entries.length, 1, 'entries still counted')
})

await testAsync('caption: the decision rules ride in a system section, not only the message', async () => {
  const store = join(ROOT, 'tmp', 'caption-section')
  rmSync(store, { recursive: true, force: true })
  const definition = captionDefinition({ reportDirectory: store })
  const sections = []
  const disposed = []
  const agent = {
    id: 'agent-section',
    session: { id: 'session-section', header: { cwd: join(ROOT, 'tmp') } },
    steer: () => {},
    ctx: {
      systemPrompt: {
        getSectionOrder: () => 7,
        section: (entry) => {
          sections.push(entry)
          return () => disposed.push(entry.name)
        },
      },
    },
  }

  const first = await definition.handler({ agent, rawInput: 'make the export work' })
  assertEqual(first.kind, 'success', 'the run is accepted')
  assertEqual(sections.length, 1, 'one system section is installed')
  assertEqual(sections[0].name, 'CODE_TOOLKIT_PROTOCOL', 'the section is named')
  assertEqual(sections[0].order, 7, 'it takes the section order the host reports')
  assert(sections[0].text.includes('create_goal'), 'it carries the goal trigger')
  assert(sections[0].text.includes('subagent'), 'it carries the wave trigger')
  assert(first.text.includes('系统提示'), `the receipt says which carrier it got: ${first.text}`)

  // A second run replaces its own section: two copies is a reason to disagree with itself.
  await definition.handler({ agent, rawInput: 'make the export work, again' })
  assertEqual(disposed.length, 1, 'the previous section was disposed')
  assertEqual(sections.length, 2, 'the replacement is a new section')

  // A host without the service still injects; it just cannot say the rules are pinned.
  const bare = { id: 'agent-bare', session: { id: 'session-bare', header: { cwd: join(ROOT, 'tmp') } }, steer: () => {} }
  const third = await definition.handler({ agent: bare, rawInput: 'make the import work' })
  assertEqual(third.kind, 'success', 'injection still works without the service')
  assert(!third.text.includes('系统提示'), 'and the receipt does not claim a carrier it did not get')
  rmSync(store, { recursive: true, force: true })
})

await testAsync('caption: the command opens the goal the model is not allowed to', async () => {
  // `create_goal` refuses any turn whose message source is not `user`, and every delivery from
  // this plugin carries its own kind. So the goal has to come from the service, on the authority
  // of the keystroke that ran the command.
  const store = join(ROOT, 'tmp', 'caption-goal')
  rmSync(store, { recursive: true, force: true })
  const created = []
  const goals = {
    get: () => undefined,
    create: (agent, request) => {
      created.push(request)
      return { id: 'goal-1' }
    },
  }
  const registered = []
  apply(
    {
      effect: () => () => {},
      get: (key) => (key === 'goals' ? goals : undefined),
      on: () => () => {},
      commands: { register: (definition) => registered.push(definition) },
    },
    { reportDirectory: store },
  )
  const definition = registered.find((entry) => entry.name === 'sonata-caption')
  const agent = { id: 'agent-goal', session: { id: 'session-goal', header: { cwd: join(ROOT, 'tmp') } }, steer: () => {} }

  const first = await definition.handler({ agent, rawInput: 'make the export work' })
  assertEqual(created.length, 1, 'one goal is opened')
  assert(created[0].objective.includes('make the export work'), 'the objective is what the person typed')
  assertEqual(created[0].maxGoalRounds, 8, 'continuation rounds are capped by default')
  assert(first.text.includes('开目标'), `the receipt says the goal was opened: ${first.text}`)

  // One goal per session, but it must point at the LATEST run: the service refuses a second
  // goal while one is unfinished, so "already has one" has to mean re-target, not ignore.
  const edited = []
  goals.edit = (agent, ref, request) => {
    edited.push({ ref, request })
    return { id: 'goal-1', revision: (ref.revision ?? 1) + 1, phase: 'active' }
  }
  goals.get = () => ({ id: 'goal-1', revision: 3, phase: 'active' })
  const second = await definition.handler({ agent, rawInput: 'make the import work' })
  assertEqual(created.length, 1, 'a session that already has a goal gets no second one')
  assertEqual(edited.length, 1, 'the existing goal is edited instead')
  assert(edited[0].request.objective.includes('make the import work'), 'the objective is re-targeted')
  assertEqual(edited[0].ref.revision, 3, 'the edit carries the revision it expects')
  assert(second.text.includes('换成这次的'), `the receipt says the target moved: ${second.text}`)

  // A paused goal is resumed first, then edited with the revision the resume returned.
  const resumed = []
  goals.resume = (agent, ref) => {
    resumed.push(ref)
    return { id: 'goal-1', revision: ref.revision + 1, phase: 'active' }
  }
  goals.get = () => ({ id: 'goal-1', revision: 5, phase: 'paused' })
  const thirdRun = await definition.handler({ agent, rawInput: 'make the third work' })
  assertEqual(resumed.length, 1, 'a paused goal is resumed before the edit')
  assertEqual(edited.at(-1).ref.revision, 6, 'the edit uses the revision resume returned')
  assert(thirdRun.text.includes('换成这次的'), 'the receipt still reports the replacement')

  // A host without the service still works, and does not claim a goal it never opened.
  const bare = []
  apply(
    {
      effect: () => () => {},
      get: () => undefined,
      on: () => () => {},
      commands: { register: (definition_) => bare.push(definition_) },
    },
    { reportDirectory: store },
  )
  const bareAgent = { id: 'agent-bare-goal', session: { id: 'session-bare-goal', header: { cwd: join(ROOT, 'tmp') } }, steer: () => {} }
  const third = await bare.find((entry) => entry.name === 'sonata-caption').handler({ agent: bareAgent, rawInput: 'x' })
  assertEqual(third.kind, 'success', 'injection works without the goals service')
  assert(!third.text.includes('开目标'), 'and it does not claim a goal')
  rmSync(store, { recursive: true, force: true })
})

test('caption: goalRounds is validated and 0 turns the goal off', () => {
  assertThrows(
    () => captionDefinition({ goalRounds: -1 }),
    /goalRounds/,
    'a negative round cap is rejected',
  )
  assertThrows(
    () => captionDefinition({ goalRounds: 1.5 }),
    /goalRounds/,
    'a fractional round cap is rejected',
  )
})

test('shared notes exist and are reachable from a persona', () => {
  // They live outside agents/ because that directory is enumerated as roles (each needs an eval
  // case). The reachability check is the whole point: a shared note no persona names is dead weight.
  const dir = join(ROOT, 'shared')
  const files = readdirSync(dir).filter((name) => name.endsWith('.md'))
  assertEqual(files.length, 3, `three shared notes: ${files.join(', ')}`)
  for (const file of files) {
    const text = read(`shared/${file}`)
    assert(text.startsWith('# '), `${file} needs a level-1 heading`)
    assert(text.length > 1200, `${file} is a stub`)
    assert(text.includes('Source:'), `${file} must credit what it borrows`)
    const reachable = readdirSync(join(ROOT, 'agents')).some((role) => {
      const refs = join(ROOT, 'agents', role, 'references')
      if (!existsSync(refs)) return false
      return readdirSync(refs).some((name) => readFileSync(join(refs, name), 'utf8').includes(`shared/${file}`))
    })
    assert(reachable, `${file} is not reachable from any persona reference`)
  }
})

test('every command declares a surface, and read-only means empty writes', () => {
  // An undeclared surface is the dangerous state: it silently means "every tool". The table is
  // declarative today, so this test is the only thing keeping it honest.
  assert(SURFACE && typeof SURFACE === 'object', 'index.js exports the surface table')
  const names = Object.keys(SURFACE)
  assertEqual(names.length, 12, `twelve commands: ${names.join(', ')}`)
  for (const name of names) {
    const entry = SURFACE[name]
    assert(Array.isArray(entry.tools), `${name} declares tools`)
    assert(Array.isArray(entry.writes), `${name} declares writes ([] for read-only)`)
    assertEqual(typeof entry.spawns, 'boolean', `${name} declares spawns`)
    assert(Array.isArray(entry.skills), `${name} declares skills`)
  }
  for (const name of ['sonata-audit', 'sonata-merge', 'sonata-ask']) {
    assertEqual(SURFACE[name].writes.length, 0, `${name} is read-only`)
    assert(!SURFACE[name].tools.includes('write'), `${name} has no writer tool`)
    assert(!SURFACE[name].tools.includes('subagent'), `${name} cannot fan out`)
  }
  assertEqual(SURFACE['sonata-caption'].spawns, true, 'caption is the one role that dispatches')
  assertEqual(SURFACE['sonata-spec'].writes.join(','), 'docs/spec/**', 'spec writes under docs/spec')
  assertEqual(SURFACE['sonata-product'].writes.join(','), 'docs/design/**', 'product writes under docs/design')
})
test('merge: hunk ranges are base coordinates and adjacency counts as a conflict', () => {
  // Same lines: git conflicts, a person must choose.
  assertEqual(classify([{ start: 37, end: 51 }], [{ start: 45, end: 45 }]), 'same', 'overlapping ranges')
  // Six lines apart: different lines, but both contexts cover the gap — git still conflicts.
  assertEqual(classify([{ start: 37, end: 40 }], [{ start: 44, end: 46 }]), 'adjacent', 'contexts overlap')
  // Far apart: git merges it; the report still confirms the semantics.
  assertEqual(classify([{ start: 10, end: 12 }], [{ start: 60, end: 70 }]), 'separate', 'different regions')
})

test('merge: the diff parsers keep the new path of a rename and the base line numbers', () => {
  const files = parseNameStatus('M\tsrc/a.py\nR100\tsrc/old.py\tsrc/new.py\nA\tsrc/c.py')
  assertEqual(files.length, 3, 'three entries')
  assertEqual(files[1].path, 'src/new.py', 'a rename resolves to the new path')
  assertEqual(files[2].status, 'A', 'the status is kept')

  const hunks = parseHunks([
    'diff --git a/src/a.py b/src/a.py',
    '--- a/src/a.py',
    '+++ b/src/a.py',
    '@@ -37,15 +37,20 @@ def f():',
    '@@ -90,0 +91,2 @@',
  ].join('\n'))
  const ranges = hunks.get('src/a.py')
  assertEqual(ranges.length, 2, 'two hunks')
  assertEqual(`${ranges[0].start}-${ranges[0].end}`, '37-51', 'a replacement covers its base range')
  assertEqual(`${ranges[1].start}-${ranges[1].end}`, '90-90', 'a pure insertion sits at one base line')
})

test('caption: the phase comes from the artifact, not from a claim', () => {
  // A service has to answer "where am I" from what exists. These five ledgers are the five
  // answers, and a close wins over a plan that merely looks finished.
  const planning = parseLedger('# Caption: a\n\n- Task: x\n\n## 1. Only\n- Outcome: done\n')
  assertEqual(runPhase(planning), 'plan', 'no plan block is still planning')

  const empty = parseLedger('# Caption: a\n\n## Plan\n- [ ] 0. reproduce\n- [ ] 1. fix\n')
  assertEqual(runPhase(empty), 'executing', 'an open item is executing')

  const settled = parseLedger('# Caption: a\n\n## Plan\n- [x] 0. reproduce\n- [x] 1. fix\n')
  assertEqual(runPhase(settled), 'verifying', 'every item settled without a Close is verifying')

  const closed = parseLedger('# Caption: a\n\n## Plan\n- [x] 0. reproduce\n\n## Close\n- Gate: green\n')
  assertEqual(runPhase(closed), 'done', 'a Close ends the run')

  const blocked = parseLedger('# Caption: a\n\n## Plan\n- [x] 0. a\n- [~] 1. b\n')
  assertEqual(runPhase(blocked), 'executing', 'a blocked item is not a finished run')
})

test('caption: the dispatch table is read back as data', () => {
  const text = [
    '# Caption: a',
    '',
    '## Plan',
    '- [x] 0. a',
    '',
    '## Dispatch',
    '| child | lane | paths | gate | state | entry |',
    '| --- | --- | --- | --- | --- | --- |',
    '| agent-alpha | build | `packages/alpha/src/**` | `npm run test:alpha` | merged | 4 |',
    '| agent-omega | build | `packages/omega/src/**` | `npm run test:omega` | running | — |',
    '',
    '## 4. merged',
    '| not a dispatch row | x | y | z | w | v |',
  ].join('\n')
  const rows = parseDispatch(text.split('\n'))
  assertEqual(rows.length, 2, 'header and separator rows are not children')
  assertEqual(rows[0].child, 'agent-alpha', 'the child is read')
  assertEqual(rows[0].state, 'merged', 'the state is read')
  assertEqual(rows[1].gate, '`npm run test:omega`', 'the gate is read')
  assertEqual(parseDispatch(['# x']).length, 0, 'a ledger without a table has no rows')

  // People write these tables their way: four columns, Chinese headers, no lane. The columns are
  // matched by name, so a narrower table still yields what it says.
  const narrow = [
    '## Dispatch',
    '| 子 agent | 范围 | 门禁 | 状态 |',
    '| --- | --- | --- | --- |',
    '| probe-run | 只读：执行 `npm test` | 自己跑通一次 | 已结束 |',
  ]
  const read = parseDispatch(narrow)
  assertEqual(read.length, 1, 'a narrower table still has one row')
  assertEqual(read[0].child, 'probe-run', 'the header decides which cell is the child')
  assertEqual(read[0].paths, '只读：执行 `npm test`', 'the scope column lands in paths')
  assertEqual(read[0].gate, '自己跑通一次', 'the gate column lands in gate')
  assertEqual(read[0].state, '已结束', 'the state column is kept even when it is prose')
})

test('caption: the gate is a service — command, argv, record, summary', () => {
  // The ledger names one command; the plugin splits it, runs it, and writes back what it saw.
  assertEqual(gateCommandOf({ gate: '`npm test`' }), 'npm test', 'backticks are not part of the command')
  assertEqual(gateCommandOf({ gate: '' }), '', 'no gate line is no command')
  // Real ledgers carry prose around the command; the command is the first backticked token.
  assertEqual(
    gateCommandOf({ gate: '`npm test`（= `node --test`），以及 README 断言逐条对照源码。' }),
    'npm test',
    'the first backticked token wins over the sentence around it',
  )
  assertEqual(gateCommandOf({ gate: 'npm test，外加 README 核对' }), 'npm test', 'an unquoted gate stops at the separator')
  assertDeepEqual(splitCommand('npm run test:alpha'), ['npm', 'run', 'test:alpha'], 'plain split')
  assertDeepEqual(
    splitCommand('node --test "packages/a/test/*.test.js"'),
    ['node', '--test', 'packages/a/test/*.test.js'],
    'quotes keep a glob together',
  )
  assertDeepEqual(splitCommand("  echo   'a  b'  "), ['echo', 'a  b'], 'collapsed spaces, quoted inner spaces')

  const output = ['ℹ tests 10', 'ℹ pass 10', 'ℹ fail 0'].join('\n')
  assertEqual(summarizeGate(output), '10 tests · 10 pass · 0 fail', 'node counts are read out')
  assertEqual(summarizeGate('boom: nothing ran'), 'boom: nothing ran', 'anything else falls back to the last line')

  const ledger = ['# Caption: x', '', '- Gate: `npm test`', '', '## Plan', '- [ ] 0. a'].join('\n')
  const recorded = appendGateRun(ledger, {
    at: '2026-12-02T04:00:00.000Z',
    command: 'npm test',
    exitCode: 0,
    summary: '10 tests · 10 pass · 0 fail',
  })
  assert(recorded.includes('## Gate runs'), 'the section is created once')
  const runs = parseGateRuns(recorded)
  assertEqual(runs.length, 1, 'one run is recorded')
  assertEqual(runs[0].exitCode, 0, 'the exit code is stored')
  assertEqual(runs[0].command, 'npm test', 'the command is stored')
  assertEqual(runs[0].summary, '10 tests · 10 pass · 0 fail', 'the summary is stored')

  const twice = appendGateRun(recorded, { at: '2026-12-02T05:00:00.000Z', command: 'npm test', exitCode: 1, summary: '1 fail' })
  assertEqual(parseGateRuns(twice).length, 2, 'a second run appends instead of replacing')
  assertEqual(parseGateRuns(twice).at(-1).exitCode, 1, 'and the newest is last')
})

test('caption: `/sonata-caption gate` refuses before it runs anything', async () => {
  const store = join(ROOT, 'tmp', 'caption-gate-cmd')
  rmSync(store, { recursive: true, force: true })
  const definition = captionDefinition({ reportDirectory: store, ledgerDirectory: join(store, 'ledgers') })
  const agent = {
    id: 'agent-gate',
    session: { id: 'session-gate', header: { cwd: store } },
    steer: () => {},
    followup: () => {},
  }

  // No ledger directory yet: the command has to say so rather than invent a gate.
  const none = await definition.handler({ agent, rawInput: 'gate' })
  assertEqual(none.kind, 'error', 'no ledger is an error, not a silent success')

  // A ledger without a `- Gate:` line has nothing to run.
  mkdirSync(join(store, 'ledgers'), { recursive: true })
  writeFileSync(join(store, 'ledgers', 'x.md'), '# Caption: x\n\n## Plan\n- [ ] 0. a\n', 'utf8')
  const noGate = await definition.handler({ agent, rawInput: 'gate' })
  assertEqual(noGate.kind, 'error', 'a ledger with no gate line is refused')
  assert(noGate.text.includes('Gate'), `the reason names the missing line: ${noGate.text}`)
  rmSync(store, { recursive: true, force: true })
})

await testAsync('ask: the side lane gets a keep-only mask and fails rather than widening it', async () => {
  // The command's whole promise is "cannot write". That is enforced by the mask, so the mask is
  // what gets tested: `pwsh` and `write` exist on the host and must not survive it.
  const run = async (available, allow) => {
    const masks = []
    let listener
    const ctx = {
      on: (event, fn) => {
        listener = fn
        return () => {
          listener = undefined
        }
      },
      tools: { get: (name) => (available.includes(name) ? {} : undefined) },
      subagents: {
        getProvider: () => ({ inheritsParentContext: false }),
        rootOf: () => 'root',
        startActivation: async (spec) => {
          listener({
            agent: {
              id: spec.childId,
              ctx: {
                systemPrompt: { section: () => {}, getSectionOrder: () => 0 },
                tools: { restrict: (filter) => masks.push(filter) },
              },
            },
          })
          return {
            result: Promise.resolve({ stopReason: 'completed', output: [{ type: 'text', text: 'the answer' }] }),
            dispose: async () => {},
          }
        },
      },
    }
    const text = await runIsolatedAgent(ctx, { id: 'parent' }, {
      persona: 'persona',
      prompt: 'question',
      label: 'label',
      signal: new AbortController().signal,
      allow,
      t: (key) => key,
    })
    return { text, masks }
  }

  const ok = await run(['read', 'grep', 'glob', 'pwsh', 'write'], ['read', 'grep', 'glob'])
  assertEqual(ok.text, 'the answer', 'the child answer comes back')
  assertEqual(JSON.stringify(ok.masks[0]), '{"allow":["read","grep","glob"]}', 'keep-only mask, without pwsh or write')

  let failure
  try {
    await run(['write', 'pwsh'], ['read', 'grep', 'glob'])
  } catch (error) {
    failure = error
  }
  assertEqual(failure?.message, 'error.noTools', 'a host without the read tools fails instead of widening the mask')
})

test('merge: deps and owner decide the next wave', () => {
  const text = [
    '# Caption: graph',
    '',
    '## Plan',
    '- [x] 1. One — gate: a',
    '- [ ] 2. Two — gate: b | deps: 1',
    '- [ ] 3. Three — gate: c | deps: 1 | owner: agent-a',
    '- [ ] 4. Four — gate: d',
    '- [ ] 5. Five — gate: e | deps: 3',
  ].join('\n')
  const { plan } = parseLedger(text)
  assertEqual(plan.total, 5, 'five items')
  assertEqual(plan.inFlight, 1, 'one item is out with a child')
  assertEqual(plan.ready, 2, 'items 2 and 4 are unblocked and unowned')
  assertEqual(plan.items[1].deps.join(','), '1', 'deps are parsed')
  assertEqual(plan.items[2].owner, 'agent-a', 'the owner is parsed')
  assertEqual(plan.items[4].deps.join(','), '3', 'a dep on an open item keeps it out of ready')
})

test('caption: a ledger is found by slug, position, or unique fragment', () => {
  const ledgers = [
    { slug: '2026-11-sum', title: 'Caption: sum empty' },
    { slug: 'settings-rename', title: 'Caption: rename settings' },
  ]
  assertEqual(resolveLedger('2026-11-sum', ledgers).ledger.slug, '2026-11-sum', 'exact slug')
  assertEqual(resolveLedger('2', ledgers).ledger.slug, 'settings-rename', 'position is one-based')
  assertEqual(resolveLedger('rename', ledgers).ledger.slug, 'settings-rename', 'unique fragment')
  assertEqual(resolveLedger('zzz', ledgers).error, 'unknown', 'unknown')
  assertEqual(resolveLedger('', ledgers).error, 'missing', 'a missing name is not an unknown one')
  assertEqual(resolveLedger('capt', ledgers).error, 'ambiguous', 'two matches are ambiguous, not guessed')
})

test('caption: list, resume and a task are told apart by the first word', () => {
  assertEqual(splitCaptionInput('list').mode, 'list', 'plain list')
  assertEqual(splitCaptionInput('LIST').mode, 'list', 'case-insensitive')
  assertEqual(splitCaptionInput('resume 2').name, '2', 'resume by number')
  assertEqual(splitCaptionInput('resume: 2026-11-sum').name, '2026-11-sum', 'resume with a colon')
  assertEqual(splitCaptionInput('list the files then fix').mode, 'task', 'list must be the whole input')
})

await testAsync('caption: list names the ledgers without steering, resume injects the path', async () => {
  const store = join(ROOT, 'tmp', 'caption-journal-list')
  const fake = join(ROOT, 'tmp', 'caption-ledgers')
  rmSync(store, { recursive: true, force: true })
  rmSync(fake, { recursive: true, force: true })
  mkdirSync(join(fake, 'docs', 'caption'), { recursive: true })
  writeFileSync(
    join(fake, 'docs', 'caption', '2026-11-sum.md'),
    '# Caption: sum empty\n\n- Gate: `node --test`\n\n## Plan\n- [x] 1. One\n- [ ] 2. Two — gate: b | owner: agent-a\n\n## 1. One\n- Outcome: done\n',
  )

  const definition = captionDefinition({ reportDirectory: store })
  const steered = []
  const agent = { id: 'a1', session: { id: 'session-caption-list', header: { cwd: fake } }, steer: (m) => steered.push(m) }

  const listed = await definition.handler({ agent, rawInput: 'list' })
  assertEqual(listed.kind, 'success', 'list kind')
  assert(listed.text.includes('2026-11-sum'), 'names the ledger')
  assert(listed.text.includes('计划 1/2'), `shows plan progress: ${listed.text}`)
  assert(listed.text.includes('1 项在飞'), `shows what a child owns: ${listed.text}`)
  assertEqual(steered.length, 0, 'list must not steer')

  const resumed = await definition.handler({ agent, rawInput: 'resume 2026-11-sum' })
  assertEqual(resumed.kind, 'success', 'resume kind')
  assertEqual(steered.length, 1, 'resume steers once')
  const text = steered[0].content[0].text
  assert(text.includes(join(fake, 'docs', 'caption', '2026-11-sum.md')), 'the absolute ledger path travels')
  assert(resumed.text.includes('2026-11-sum.md'), 'and the receipt names it')
  assertUserMessage(steered[0], 'resume steer')

  const unknown = await definition.handler({ agent, rawInput: 'resume nope' })
  assertEqual(unknown.kind, 'error', 'an unknown ledger is refused')
  assert(unknown.text.includes('2026-11-sum'), 'and the refusal lists what exists')
  assertEqual(steered.length, 1, 'a refusal steers nothing')

  rmSync(store, { recursive: true, force: true })
  rmSync(fake, { recursive: true, force: true })
})

await testAsync('status: an injected protocol reports itself instead of "undefined"', async () => {
  const store = join(ROOT, 'tmp', 'status-installed')
  rmSync(store, { recursive: true, force: true })
  const registered = new Map()
  apply({
    effect: () => () => {},
    get: () => undefined,
    on: () => () => {},
    commands: { register: (definition) => registered.set(definition.name, definition) },
  }, { reportDirectory: store })
  const agent = {
    id: 'a1',
    session: { id: 'session-status-installed', header: { cwd: join(ROOT, 'tmp', 'no-ledgers-here') } },
    steer: () => {},
    followup: () => {},
  }

  await registered.get('sonata-caption').handler({ agent, rawInput: 'do something' })
  const status = await registered.get('sonata-status').handler({ agent, rawInput: '' })

  assertEqual(status.kind, 'success', 'kind')
  assert(!status.text.includes('undefined'), `no undefined may reach the person: ${status.text}`)
  assert(status.text.includes('caption'), 'names the protocol that is installed')

  rmSync(store, { recursive: true, force: true })
})

// ---------------------------------------------------------------------------
// The audit and the design protocol
// ---------------------------------------------------------------------------

test('report: an audit table keeps the five-state tokens and links the evidence', () => {
  const parsed = parseReport(JSON.stringify({
    overall_explanation: 'Three capabilities, one of them fake.',
    capabilities: [
      {
        capability: 'export a note as PDF',
        state: 'fake',
        evidence: { file: 'src/commands/export-pdf.js', line_range: { start: 3, end: 5 } },
        path: 'menu → no command registered → no handler',
        expected: 'picking Export writes a file',
        actual: 'the menu item does not exist',
        impact: 'cannot export at all',
        batch: 1,
        note: 'no command table entry',
      },
      { capability: 'save a note', state: '通', evidence: { file: 'src/note.js', line: 7 } },
      { capability: 'sometimes works', state: 'sometimes', note: 'this row has no state' },
    ],
    limitations: ['No browser: judged from the router only.'],
  }))

  assertEqual(parsed.capabilities.length, 2, 'a row without a known state is dropped rather than guessed')
  assertEqual(parsed.capabilities[0].state, 'fake', 'the token survives')
  assertEqual(parsed.capabilities[0].walk, 'menu → no command registered → no handler', 'the walk is kept')
  assertEqual(parsed.capabilities[0].batch, 1, 'the suggested batch is kept')
  assertEqual(parsed.capabilities[1].state, 'wired', 'a translated label is accepted as an alias')

  const rendered = renderReport(parsed, (key) => translate('en', key))
  assert(rendered.includes('src/commands/export-pdf.js:3–5'), 'the evidence is a file link with a range')
  assert(rendered.includes('| fake |'), 'the state is rendered as a translated label')
  assert(rendered.includes(translate('en', 'report.capabilities')), 'the section is named')
  assert(rendered.includes(translate('en', 'report.walk') + 'menu'), 'the detail block carries the walk')
  assert(rendered.includes(translate('en', 'report.impact') + 'cannot export'), 'and the impact in the person words')
  assert(rendered.includes(translate('en', 'report.batch') + '1'), 'and the batch the audit suggests')
  assert(!rendered.includes(translate('en', 'report.noFindings')), 'a table is not reported as "no findings"')
  assert(rendered.includes('No browser'), 'and the limitation reaches the reader')
})

test('audit: only a run can mark a capability wired', () => {
  const zh = translate('zh', 'mode.audit')
  assert(zh.includes('五态'), 'names the table it wants')
  assert(zh.includes('不改任何文件'), 'forbids writes')
  assert(zh.includes('未确认'), 'carries the unverified escape hatch')
  const en = translate('en', 'mode.audit')
  assert(en.includes('unverified'), 'the same escape hatch in English')
  assert(en.includes('never wired'), 'a read alone cannot prove wiring')
})

test('audit: the five states are closed and fake is proven by an absent caller', () => {
  const text = read('agents/audit/AGENT.md')
  for (const marker of [
    'The five states',
    'Three passes, not one',
    'production code calls nothing',
    'Read the caller, not the declaration',
    'Never invent a `file:line`',
    '`limitations` is mandatory',
  ]) {
    assert(text.includes(marker), `the audit protocol is missing: ${marker}`)
  }
  const states = read('agents/audit/references/capability-states.md')
  assert(states.includes('`fake` vs `missing`'), 'the reference resolves the boundary the audit is built on')
})

test('review: an in-session run writes Markdown, not the envelope', () => {
  // The shell appends "write the report for a human in Markdown" to every inline
  // structured run — which is `/sonata-review`'s default. The persona used to say
  // "one JSON object and nothing else", so the two instructions contradicted each
  // other on the most common path.
  const text = read('agents/review/AGENT.md')
  assert(text.includes('When the brief says in-session'), 'the persona acknowledges the in-session run')
  assert(text.includes('Do not send both'), 'and forbids sending both formats')
  assert(
    read('src/command.js').includes('write the report for a human in Markdown'),
    'the shell still asks for Markdown on an inline structured run',
  )
  assert(read('agents/scrub/AGENT.md').includes('Markdown table instead'), 'scrub says the same for its dry-run')
})

test('audit: wired does not demand a test, and the two files agree', () => {
  const text = read('agents/audit/AGENT.md')
  assert(!text.includes('and a test exists that can go red'), 'the test precondition is gone from the state table')
  assert(text.includes('or a test exercises it end to end'), 'an observed chain is enough on its own')
  const states = read('agents/audit/references/capability-states.md')
  assert(states.includes('No test is not automatically'), 'the reference still says a test is not required')
})

test('every persona says what to do when its references cannot be read', () => {
  const roles = readdirSync(join(ROOT, 'agents'))
    .filter((name) => statSync(join(ROOT, 'agents', name)).isDirectory())
  for (const role of roles) {
    const text = read(`agents/${role}/AGENT.md`)
    if (!text.includes('references/')) continue
    assert(
      text.includes('unreadable, continue from this file'),
      `agents/${role}: no instruction for when its references cannot be read`,
    )
  }
})

test('product: the protocol refuses the wrong task and hands execution away', () => {
  const text = read('agents/product/AGENT.md')
  for (const marker of [
    'When not to use',
    'Never treat an approved-looking plan of your own as permission to start',
    'the plan is ready, approve it or change it',
    'Batch 0 is always a gate',
    '**unconfirmed**',
  ]) {
    assert(text.includes(marker), `the design protocol is missing: ${marker}`)
  }
})

test('spec: the shape check catches what a model would miss', () => {
  const root = join(ROOT, 'tmp', 'spec-check')
  rmSync(root, { recursive: true, force: true })
  mkdirSync(join(root, 'specs'), { recursive: true })
  writeFileSync(
    join(root, 'specs', 'review.md'),
    '### Requirement: Review flag\nThe system SHALL expose whether reviewed.\n\n#### Scenario: Unreviewed\n- **WHEN** never marked\n- **THEN** reads false\n',
  )
  const change = join(root, 'changes', 'review-mark')
  mkdirSync(join(change, 'specs'), { recursive: true })
  for (const [name, body] of [['proposal.md', '# Why\nbecause\n'], ['design.md', '# Design\napproach\n'], ['tasks.md', '- [ ] one\n']]) {
    writeFileSync(join(change, name), body)
  }

  // A second ADDED of a requirement the base already has, with no scenario at all.
  writeFileSync(
    join(change, 'specs', 'review.md'),
    '## ADDED Requirements\n\n### Requirement: Review flag\nThe system SHALL do it.\n',
  )
  const bad = checkChange(root, 'review-mark')
  assert(!bad.ok, 'a duplicate ADDED with no scenario fails')
  assert(bad.problems.some((p) => p.includes('already exists')), `duplicate reported: ${bad.problems.join(' | ')}`)
  assert(bad.problems.some((p) => p.includes('no scenario')), 'missing scenario reported')

  // MODIFIED without the text it replaces.
  writeFileSync(
    join(change, 'specs', 'review.md'),
    '## MODIFIED Requirements\n\n### Requirement: Review flag\nThe system SHALL expose who reviewed.\n\n#### Scenario: Reviewed\n- **WHEN** marked\n- **THEN** reports the reviewer\n',
  )
  const noWas = checkChange(root, 'review-mark')
  assert(noWas.problems.some((p) => p.includes('MODIFIED without')), `missing was-text reported: ${noWas.problems.join(' | ')}`)

  // The same change, written properly, passes.
  writeFileSync(
    join(change, 'specs', 'review.md'),
    '## MODIFIED Requirements\n\n### Requirement: Review flag\nThe system SHALL expose who reviewed.\n\n<!-- was: The system SHALL expose whether reviewed. -->\n\n#### Scenario: Reviewed\n- **WHEN** marked\n- **THEN** reports the reviewer\n',
  )
  const good = checkChange(root, 'review-mark')
  assertEqual(good.problems.length, 0, `the good delta passes: ${good.problems.join(' | ')}`)
  rmSync(root, { recursive: true, force: true })
})

test('spec: archiving merges the delta, drops the old wording, and moves the folder', () => {
  const root = join(ROOT, 'tmp', 'spec-archive')
  rmSync(root, { recursive: true, force: true })
  mkdirSync(join(root, 'specs'), { recursive: true })
  writeFileSync(
    join(root, 'specs', 'review.md'),
    '### Requirement: Review flag\nThe system SHALL expose whether reviewed.\n\n#### Scenario: Unreviewed\n- **WHEN** never marked\n- **THEN** reads false\n',
  )
  const change = join(root, 'changes', 'review-mark')
  mkdirSync(join(change, 'specs'), { recursive: true })
  for (const [name, body] of [['proposal.md', '# Why\nbecause\n'], ['design.md', '# Design\napproach\n'], ['tasks.md', '- [ ] one\n']]) {
    writeFileSync(join(change, name), body)
  }
  writeFileSync(
    join(change, 'specs', 'review.md'),
    '## MODIFIED Requirements\n\n### Requirement: Review flag\nThe system SHALL expose who reviewed.\n\n<!-- was: The system SHALL expose whether reviewed. -->\n\n#### Scenario: Reviewed\n- **WHEN** marked\n- **THEN** reports the reviewer\n\n## ADDED Requirements\n\n### Requirement: Review mark\nThe system SHALL record the reviewer.\n\n#### Scenario: Mark\n- **WHEN** marked\n- **THEN** who and when are recorded\n',
  )

  const result = archiveChange(root, 'review-mark', '2026-12-05')
  assert(result.ok, `archive succeeded: ${(result.problems ?? []).join(' | ')}`)
  const base = readFileSync(join(root, 'specs', 'review.md'), 'utf8')
  assert(base.includes('who reviewed'), 'the modified requirement landed')
  assert(!base.includes('whether reviewed'), 'the replaced wording is gone')
  assert(!base.includes('<!-- was:'), 'the review note does not survive into the spec')
  assert(base.includes('Review mark'), 'the added requirement landed')
  assert(existsSync(join(root, 'changes', 'archive', '2026-12-05-review-mark')), 'the folder moved under archive')
  assert(!existsSync(join(root, 'changes', 'review-mark')), 'it is no longer an in-flight change')
  rmSync(root, { recursive: true, force: true })
})

await testAsync('spec: verify and archive are sub-words, and archive needs an id', async () => {
  const registered = []
  apply({
    effect: () => () => {},
    get: () => undefined,
    on: () => () => {},
    commands: { register: (definition) => registered.push(definition) },
  }, { reportDirectory: join(ROOT, 'tmp', 'spec-def') })
  const definition = registered.find((entry) => entry.name === 'sonata-spec')
  const steered = []
  const agent = { session: { header: { cwd: ROOT } }, steer: (message) => steered.push(message) }

  const verify = await definition.handler({ agent, rawInput: 'verify review-mark' })
  const delivered = steered.at(-1)?.content?.[0]?.text ?? ''
  assert(delivered.includes('review-mark'), 'verify names the change it checks')
  assert(delivered.includes('file:line'), 'verify asks for evidence, not an opinion')
  assertEqual(verify.kind, 'success', 'the receipt is returned while the protocol is steered')

  const missing = await definition.handler({ agent, rawInput: 'archive' })
  assertEqual(missing.kind, 'error', 'bulk archive with nothing in flight is an error, not a no-op success')
  rmSync(join(ROOT, 'tmp', 'spec-def'), { recursive: true, force: true })
})

test('spec: bulk archive takes the valid changes and reports the rest', () => {
  const root = join(ROOT, 'tmp', 'spec-bulk')
  rmSync(root, { recursive: true, force: true })
  mkdirSync(join(root, 'specs'), { recursive: true })
  writeFileSync(join(root, 'specs', 'review.md'), '### Requirement: Review flag\nThe system SHALL expose whether reviewed.\n\n#### Scenario: Unreviewed\n- **WHEN** never marked\n- **THEN** reads false\n')

  const make = (id, withDesign) => {
    const change = join(root, 'changes', id)
    mkdirSync(join(change, 'specs'), { recursive: true })
    writeFileSync(join(change, 'proposal.md'), '# Why\nbecause\n')
    if (withDesign) writeFileSync(join(change, 'design.md'), '# Design\napproach\n')
    writeFileSync(join(change, 'tasks.md'), '- [ ] one\n')
    writeFileSync(
      join(change, 'specs', 'review.md'),
      `## ADDED Requirements\n\n### Requirement: ${id} mark\nThe system SHALL record the ${id}.\n\n#### Scenario: Mark\n- **WHEN** marked\n- **THEN** recorded\n`,
    )
  }
  make('a-good', true)
  make('b-bad', false) // no design.md: shape check must refuse it

  const result = archiveAll(root, '2026-12-05')
  assertEqual(result.total, 2, 'two changes were in flight')
  assertEqual(result.archived.join(','), 'a-good', 'the valid one archived')
  assertEqual(result.failed.length, 1, 'the broken one reported')
  assert(result.failed[0].problems.some((p) => p.includes('design.md')), 'the report names the missing file')
  assert(existsSync(join(root, 'changes', 'archive', '2026-12-05-a-good')), 'the good one moved')
  assert(existsSync(join(root, 'changes', 'b-bad')), 'the broken one stayed put')
  assert(readFileSync(join(root, 'specs', 'review.md'), 'utf8').includes('a-good mark'), 'its delta landed')
  rmSync(root, { recursive: true, force: true })
})

test('spec and product refuse each other\'s job', () => {
  // Both end in "a plan awaits approval", which is exactly where they start to blur. The split is
  // altitude: product decides *what* to build, spec decides *what done means* for one item of it.
  // Each persona has to refuse the other's decision by name, or a model will happily do both.
  const spec = read('agents/spec/AGENT.md')
  for (const marker of ['Not a priority call', 'Not a scope decision', '/sonata-product']) {
    assert(spec.includes(marker), `spec must hand the product decision back: missing ${marker}`)
  }
  assert(spec.includes('never invent a need'), 'an empty command asks for the need instead of inventing one')

  const product = read('agents/product/AGENT.md')
  for (const marker of ['does not write the change', '/sonata-spec', 'SHALL']) {
    assert(product.includes(marker), `product must hand the acceptance criteria over: missing ${marker}`)
  }
})

test('product: the tier is the first word only', () => {
  assertEqual(resolveDesignInput('quick: is offline support worth it').tier, 'quick', 'quick with a colon')
  assertEqual(resolveDesignInput('FULL design the settings page').tier, 'full', 'case-insensitive')
  assertEqual(resolveDesignInput('quick: is offline').task, 'is offline', 'the task keeps the rest')
  assertEqual(resolveDesignInput('make the quick start page').tier, 'default', 'a later "quick" does not re-tier')
  assertEqual(resolveDesignInput('').tier, 'default', 'no input means the default tier')
  assert(tierBrief('default') !== tierBrief('quick'), 'the tiers ask for different answers')
})

function productDefinition(config = {}) {
  const registered = []
  apply({
    effect: () => () => {},
    get: () => undefined,
    on: () => () => {},
    commands: { register: (definition) => registered.push(definition) },
  }, config)
  return registered.find((definition) => definition.name === 'sonata-product')
}

function auditDefinition(config = {}) {
  const registered = []
  apply({
    effect: () => () => {},
    get: () => undefined,
    on: () => () => {},
    commands: { register: (definition) => registered.push(definition) },
  }, config)
  return registered.find((definition) => definition.name === 'sonata-audit')
}

test('audit: registered as a read-only command with no report flag', () => {
  const definition = auditDefinition()
  assert(definition.description.includes('只读'), `the description says it never writes: ${definition.description}`)
  assert(!definition.input.hint.includes('report'), 'there is no report flag: the audit has no apply path')
  assert(definition.input.hint.includes('sub'), 'and it offers the isolated run')
})

await testAsync('product: the tier is chosen and the documents go to the design directory', async () => {
  const definition = productDefinition()
  const steered = []
  const agent = {
    id: 'a1',
    session: { id: 'session-design', header: { cwd: 'C:\\work\\demo' } },
    steer: (message) => steered.push(message),
  }

  const result = await definition.handler({ agent, rawInput: 'quick is offline support worth it' })

  assertEqual(result.kind, 'success', 'kind')
  const text = steered[0].content[0].text
  assert(text.includes('Tier: quick'), 'the tier is the first word')
  assert(text.includes('is offline support worth it'), 'and the task keeps the rest of the sentence')
  assert(text.includes(join('C:\\work\\demo', 'docs', 'design')), 'the design directory is named')
  assertUserMessage(steered[0], 'design steer')
})

await testAsync('product: a second run adds the task, not a second protocol', async () => {
  const store = join(ROOT, 'tmp', 'design-journal')
  rmSync(store, { recursive: true, force: true })
  const definition = productDefinition({ reportDirectory: store })
  const steered = []
  const agent = {
    id: 'a1',
    session: { id: 'session-design-twice', header: { cwd: 'C:\\work\\demo' } },
    steer: (message) => steered.push(message),
  }

  await definition.handler({ agent, rawInput: 'first design' })
  const second = await definition.handler({ agent, rawInput: 'second design' })

  const [one, two] = steered.map((message) => message.content[0].text)
  assert(one.includes('When not to use'), 'the first run carries the protocol')
  assert(!two.includes('When not to use'), 'the second run does not repeat it')
  assert(two.includes('second design'), 'the second run still carries its task')
  assert(two.includes('already installed'), 'and says why it is short')
  assert(second.text.includes('design'), 'the receipt names the documents directory')

  rmSync(store, { recursive: true, force: true })
})

await testAsync('product: the design directory is configurable', async () => {
  const agent = { id: 'a1', session: { header: { cwd: 'C:\\work\\demo' } }, steer: () => {} }
  const relative = productDefinition({ designDirectory: 'notes/design' })
  const result = await relative.handler({ agent, rawInput: 'x' })
  assert(result.text.includes(join('C:\\work\\demo', 'notes', 'design')), 'a relative path resolves against the project')

  const absolute = productDefinition({ designDirectory: 'D:\\design' })
  const fixed = await absolute.handler({ agent, rawInput: 'x' })
  assert(fixed.text.includes('D:\\design'), 'an absolute path is used as is')

  let failed = false
  try {
    productDefinition({ designDirectory: '  ' })
  } catch (error) {
    failed = /designDirectory/.test(String(error?.message))
  }
  assert(failed, 'an empty designDirectory fails at load')
})

await testAsync('product: an empty task falls back to the project in this session', async () => {
  const definition = productDefinition()
  const steered = []
  const agent = { id: 'a1', session: { header: { cwd: 'C:\\work\\demo' } }, steer: (m) => steered.push(m) }

  await definition.handler({ agent, rawInput: '   ' })

  const text = steered[0].content[0].text
  assert(text.includes('Tier: default'), 'the default tier')
  assert(text.includes('design the next step for the project'), 'and a task that says so')
})

await testAsync('product: a host without steer fails loudly', async () => {
  const definition = productDefinition()
  const agent = { id: 'a1', session: { header: { cwd: 'C:\\work\\demo' } } }

  const result = await definition.handler({ agent, rawInput: 'design it' })

  assertEqual(result.kind, 'error', 'kind')
  assert(result.text.length > 0, 'says why it cannot run')
})

// ---------------------------------------------------------------------------

function puaDefinition() {
  const registered = []
  apply({
    effect: () => () => {},
    get: () => undefined,
    on: () => () => {},
    commands: { register: (definition) => registered.push(definition) },
  }, {})
  return registered.find((definition) => definition.name === 'sonata-pua')
}

await testAsync('pua: list names the flavors without steering anything', async () => {
  const steered = []
  const agent = {
    id: 'a1',
    session: { header: { cwd: 'C:\\work\\demo' } },
    steer: async (message) => steered.push(message),
  }
  const result = await puaDefinition().handler({ agent, rawInput: 'list' })
  assertEqual(result.kind, 'success', 'kind')
  assert(result.text.includes('alibaba'), 'names the flavors')
  assertEqual(steered.length, 0, 'list must not steer')
})

await testAsync('pua: a flavor is steered together with the protocol', async () => {
  const steered = []
  const agent = {
    id: 'a1',
    session: { header: { cwd: 'C:\\work\\demo' } },
    steer: async (message) => steered.push(message),
  }
  const result = await puaDefinition().handler({ agent, rawInput: 'huawei' })
  assertEqual(result.kind, 'success', 'kind')
  assertEqual(steered.length, 1, 'exactly one steer')
  const text = steered[0].content[0].text
  assert(text.includes('Three red lines'), 'the protocol travels with the flavor')
  assert(text.includes('华为'), 'the chosen flavor is the one injected')
  assertUserMessage(steered[0], 'pua steer')
})

test('delivery: only complete UserMessages reach the host', () => {
  // The host writes a steered or queued message straight into a `user/message`
  // session event. A partial `{ content, source }` has no id and no role, so the
  // log fails validation on the next load and the conversation cannot be opened.
  // Guarding the call sites here is cheaper than discovering it in a session log.
  const files = ['index.js', 'src/command.js', 'src/delivery.js']
  for (const file of files) {
    const text = read(file)
    for (const method of ['steer', 'followup', 'inject', 'send']) {
      assert(!new RegExp(`\\.${method}\\(\\{`).test(text), `${file}: ${method} must not take an object literal`)
    }
  }

  // Both delivery paths go through the one builder that adds id, role, and source.
  assert(read('src/command.js').includes('agent.steer(userMessage('), 'steer takes a built UserMessage')
  assert(/agent\.followup\(message\)/.test(read('index.js')), 'followup takes a built message')
  const built = userMessage('x')
  assertUserMessage(built, 'userMessage')
  assertUserMessage(reportMessage('r', 'Write in English.'), 'reportMessage')
  assertUserMessage(failureMessage('f', 'Write in English.'), 'failureMessage')
  // A fresh identity per message: two deliveries must not share one id, or the
  // second is a duplicate of the first in the log.
  assert(userMessage('a').id !== userMessage('b').id, 'every message gets its own id')
})

// ---------------------------------------------------------------------------
// I. identity: every piece of per-session state is keyed by one rule
// ---------------------------------------------------------------------------

test('identity: sessionKey picks the session id, falls back to the agent id', () => {
  assertEqual(sessionKey({ session: { id: 'session-1' }, id: 'agent-1' }), 'session-1', 'the session id wins')
  assertEqual(sessionKey({ id: 'agent-1' }), 'agent-1', 'the agent id is the fallback')
  assertEqual(sessionKey({ session: {}, id: 'agent-1' }), 'agent-1', 'a session without an id falls back')
  assertEqual(sessionKey({ session: { id: '   ' }, id: 'agent-1' }), 'agent-1', 'a blank session id falls back')
  assertEqual(sessionKey({ session: { id: 7 }, id: 'agent-1' }), 'agent-1', 'a non-string session id falls back')
  assertEqual(sessionKey({}), undefined, 'no id means no key')
  assertEqual(sessionKey(null), undefined, 'a missing agent means no key')
})

test('journal: a missing id is rejected, not coerced into one shared file', () => {
  const journal = new Journal(join(ROOT, 'tmp', 'identity-journal'))
  assertThrows(() => journal.path(undefined), /session id/, 'undefined')
  assertThrows(() => journal.path(''), /session id/, 'empty string')
  assertThrows(() => journal.path('   '), /session id/, 'blank string')
  assertThrows(() => journal.path(null), /session id/, 'null')
  assertThrows(() => journal.path(7), /session id/, 'a number')
})

test('identity: one rule keys every piece of per-session state', () => {
  const shell = read('src/command.js')
  const entry = read('index.js')
  // The old inline expression is gone from both, so a run's single-flight slot
  // and its journal record cannot be keyed by two different ids.
  assert(!shell.includes('agent.session?.id ?? agent.id'), 'the shell resolves identity in one place')
  assert(!entry.includes('agent.session?.id ?? agent.id'), 'the local commands resolve identity in one place')
  assert(shell.includes('sessionKey(agent)'), 'the shell uses the shared key')
  assert(entry.includes('sessionKey(agent)'), 'the local commands use the shared key')
})

await testAsync('identity: an isolated run without an id is refused, not queued on a shared key', async () => {
  const store = join(ROOT, 'tmp', 'identity-noid')
  rmSync(store, { recursive: true, force: true })
  // A working directory, so the shell gets past its first check, but neither a
  // session id nor an agent id: the run must refuse rather than register under
  // `undefined` and crowd every other unidentified session into one slot.
  const agent = {
    session: { header: { cwd: 'C:\\work\\demo' } },
    followup: () => {},
  }
  const definition = reviewDefinition({ reportDirectory: store, runTimeoutMinutes: 0 })
  const result = await definition.handler({ agent, rawInput: 'sub report', signal: new AbortController().signal })
  assertEqual(result.kind, 'error', 'kind')
  assert(result.text.includes('会话标识'), `names the missing identity: ${result.text}`)
  rmSync(store, { recursive: true, force: true })
})

await testAsync('identity: a child that never gets its persona fails the run loudly', async () => {
  // The host resolves the activation but never emits agent/created for the child
  // id the plugin handed it. Without the injected flag the child would have run
  // with no persona, and its result would have been reported as a good report.
  let listener
  const ctx = {
    subagents: {
      getProvider: () => ({ inheritsParentContext: false }),
      startActivation: async () => ({
        result: Promise.resolve({ stopReason: 'completed', output: [{ type: 'text', text: 'a report' }] }),
        dispose: async () => {},
      }),
    },
    tools: { get: () => undefined },
    on: (event, handler) => { listener = handler; return () => {} },
  }
  let error
  try {
    await runIsolatedAgent(ctx, { id: 'parent' }, {
      persona: 'the persona',
      prompt: 'do it',
      label: 'a label',
      signal: new AbortController().signal,
      t: (key) => translate('en', key),
    })
  } catch (thrown) {
    error = thrown
  }
  assert(error, 'the run must fail instead of reporting a persona-less result')
  assert(error.message.includes('persona'), `names the missing persona: ${error.message}`)
  assert(typeof listener === 'function', 'the listener was registered for the child')
})

console.log(`\n${passed} passed, ${failures.length} failed`)
if (failures.length) {
  console.log('\nFailures:')
  for (const failure of failures) console.log(`- ${failure.name}: ${failure.message}`)
  process.exit(1)
}
