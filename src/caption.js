/**
 * Reading a caption ledger without owning its format.
 *
 * A ledger is Markdown written by a model: a `# Caption: …` heading, a few
 * `- Field: value` lines, one `## N. title` entry per iteration, and a closing
 * `## Close`. The parser is deliberately tolerant — an older ledger that lacks a
 * field must still list and resume, and a heading that does not match the current
 * habit must not make the file invisible. Anything unreadable degrades to the
 * file name.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const FIELD = /^\s*-\s*(task|criteria|gate|flow|approved)\s*:\s*(.+)$/i
const ENTRY = /^##\s+(\d+)\.\s*(.+)$/
const OUTCOME = /^\s*-\s*outcome\s*:\s*([a-z][a-z -]*)/gim
const PLAN_HEADING = /^##\s+plan\b/i
const PLAN_ITEM = /^\s*-\s*\[([ xX~-])\]\s*(.+)$/

/**
 * The plan block: `[ ]` open, `[x]` done, `[~]` blocked, `[-]` dropped. Only lines
 * inside the `## Plan` section count, so a checklist quoted in an entry is not
 * mistaken for the plan.
 */
export function parsePlan(lines) {
  const start = lines.findIndex((line) => PLAN_HEADING.test(line))
  if (start === -1) return { total: 0, done: 0, open: 0, blocked: 0, dropped: 0, inFlight: 0, ready: 0, items: [] }

  const items = []
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^##\s+\S/.test(lines[index])) break
    const match = PLAN_ITEM.exec(lines[index])
    if (!match) continue
    const mark = match[1].toLowerCase()
    const body = match[2].trim()
    // `deps` and `owner` are what make the plan a graph instead of a wish list: ready
    // items are derived from them, not guessed. Both are optional, so old ledgers parse.
    const deps = /(?:^|\|)\s*deps\s*:\s*([\d,\s]+)/i.exec(body)
    const owner = /(?:^|\|)\s*owner\s*:\s*([^|]+)/i.exec(body)
    const number = /^(\d+)\./.exec(body)
    items.push({
      status: mark === 'x' ? 'done' : mark === '~' ? 'blocked' : mark === '-' ? 'dropped' : 'open',
      number: number ? Number(number[1]) : items.length + 1,
      deps: deps ? deps[1].split(',').map((part) => Number(part.trim())).filter(Number.isFinite) : [],
      owner: owner ? owner[1].trim() : '',
      text: body,
    })
  }

  const count = (status) => items.filter((item) => item.status === status).length
  const done = new Set(items.filter((item) => item.status === 'done').map((item) => item.number))
  const open = items.filter((item) => item.status === 'open')
  return {
    total: items.length,
    done: count('done'),
    open: open.length,
    blocked: count('blocked'),
    dropped: count('dropped'),
    /** Open items already handed to a child — a resumed run must collect, not re-dispatch. */
    inFlight: open.filter((item) => item.owner).length,
    /** Open items nothing blocks: the next wave, computed rather than felt. */
    ready: open.filter((item) => !item.owner && item.deps.every((dep) => done.has(dep))).length,
    items,
  }
}

/**
 * The `## Dispatch` table, one row per child: who, which lane, which paths, its gate, where it
 * got to. A service has to be able to say what it dispatched and what came back, so this is read
 * from the ledger rather than remembered.
 */
export function parseDispatch(lines) {
  const start = lines.findIndex((line) => /^##\s*Dispatch\b/i.test(line))
  if (start === -1) return []
  const FIELD_ALIASES = {
    child: ['child', '子agent', 'agent', '执行者'],
    lane: ['lane', '线', '通道', 'lane'],
    paths: ['paths', 'path', '路径', '范围', 'scope'],
    gate: ['gate', '门禁', '验证'],
    state: ['state', '状态', '结果'],
    entry: ['entry', '条目', '记录'],
  }
  const FIELDS = ['child', 'lane', 'paths', 'gate', 'state', 'entry']

  /** Match headers by name first, then give the leftover columns to the leftover fields in order. */
  function mapColumns(columns) {
    const used = new Set()
    const map = {}
    for (const field of FIELDS) {
      const index = columns.findIndex((column, at) => !used.has(at) && FIELD_ALIASES[field].includes(column))
      if (index !== -1) {
        map[field] = index
        used.add(index)
      }
    }
    const free = columns.map((_, at) => at).filter((at) => !used.has(at))
    for (const field of FIELDS) {
      if (map[field] !== undefined) continue
      const next = free.shift()
      if (next === undefined) break
      map[field] = next
    }
    return map
  }

  const rows = []
  let map = null
  const normalize = (name) => String(name ?? '').toLowerCase().replace(/[`\s]/g, '')
  for (const line of lines.slice(start + 1)) {
    if (/^##\s/.test(line)) break
    if (!line.trim().startsWith('|')) continue
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
    if (!cells.length) continue
    // A separator row is the only one made entirely of dashes and colons.
    if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue
    if (!map) {
      // The header is read, not assumed: people write these tables in Chinese, in English, and in
      // fewer columns than the template has.
      map = mapColumns(cells.map(normalize))
      continue
    }
    const cell = (field) => (map[field] === undefined ? '' : (cells[map[field]] ?? ''))
    rows.push({
      child: cell('child'),
      lane: cell('lane'),
      paths: cell('paths'),
      gate: cell('gate'),
      state: cell('state').toLowerCase(),
      entry: cell('entry'),
    })
  }
  return rows
}

/**
 * Where the run actually is, derived from the artifact: no plan is still planning, an open item
 * is executing, everything settled without a Close is verifying, a Close ends it.
 */
export function runPhase(ledger) {
  const plan = ledger.plan ?? {}
  if (!plan.total) return 'plan'
  if (ledger.closed) return 'done'
  if ((plan.open ?? 0) + (plan.blocked ?? 0) > 0) return 'executing'
  return 'verifying'
}

/** Pull the head, the entries, and the outcome counts out of one ledger. */
export function parseLedger(text) {
  // A ledger written by Notepad or Set-Content can start with a BOM, which makes
  // `/^#/` miss the heading and the file look like it has no title.
  const source = String(text ?? '').replace(/^\uFEFF/, '')
  const lines = source.split(/\r?\n/)

  const heading = lines.find((line) => /^#\s+\S/.test(line)) ?? ''
  const fields = {}
  for (const line of lines) {
    const match = FIELD.exec(line)
    // First wins: the head states the contract, and a closing entry may repeat
    // `- Gate:` with that run's result — listing must show the contract.
    if (match && !(match[1].toLowerCase() in fields)) fields[match[1].toLowerCase()] = match[2].trim()
  }

  const entries = []
  for (const line of lines) {
    const match = ENTRY.exec(line)
    if (match) entries.push({ number: Number(match[1]), title: match[2].trim() })
  }

  const outcomes = [...source.matchAll(OUTCOME)].map((match) => match[1].trim().toLowerCase())
  return {
    title: heading.replace(/^#\s+/, '').trim(),
    task: fields.task ?? '',
    criteria: fields.criteria ?? '',
    gate: fields.gate ?? '',
    flow: fields.flow ?? '',
    entries,
    plan: parsePlan(lines),
    dispatch: parseDispatch(lines),
    done: outcomes.filter((outcome) => outcome === 'done').length,
    unverified: outcomes.filter((outcome) => outcome === 'unverified').length,
    deadEnds: outcomes.filter((outcome) => outcome.startsWith('dead')).length,
    closed: /^##\s*Close\b/im.test(source),
  }
}

/** Every `*.md` in the ledger directory, most recently changed first. */
export function listLedgers(directory) {
  if (!directory || !existsSync(directory)) return []
  const ledgers = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.md')) continue
    const path = join(directory, entry.name)
    try {
      const text = readFileSync(path, 'utf8')
      ledgers.push({
        slug: entry.name.replace(/\.md$/i, ''),
        path,
        text,
        modifiedAt: statSync(path).mtimeMs,
        ...parseLedger(text),
      })
    } catch {
      ledgers.push({ slug: entry.name.replace(/\.md$/i, ''), path, modifiedAt: 0, title: '', entries: [], closed: false })
    }
  }
  return ledgers.sort((a, b) => b.modifiedAt - a.modifiedAt || a.slug.localeCompare(b.slug))
}

/**
 * Find the ledger a person meant: exact slug, then 1-based position in the list,
 * then a unique substring of the slug or the title. Ambiguity is reported rather
 * than resolved by guessing.
 */
export function resolveLedger(name, ledgers) {
  const wanted = String(name ?? '').trim()
  if (!wanted) return { error: 'missing' }

  const exact = ledgers.find((ledger) => ledger.slug.toLowerCase() === wanted.toLowerCase())
  if (exact) return { ledger: exact }

  if (/^\d+$/.test(wanted)) {
    const index = Number(wanted) - 1
    if (index >= 0 && index < ledgers.length) return { ledger: ledgers[index] }
  }

  const needle = wanted.toLowerCase()
  const matches = ledgers.filter((ledger) =>
    ledger.slug.toLowerCase().includes(needle) || (ledger.title ?? '').toLowerCase().includes(needle))
  if (matches.length === 1) return { ledger: matches[0] }
  if (matches.length > 1) return { error: 'ambiguous', matches }
  return { error: 'unknown' }
}

/**
 * The first word decides the mode: `list` alone, `resume <name>`, or a task.
 * `list` must be the whole input, so a task that starts with the word is not
 * swallowed by mistake.
 */
export function splitCaptionInput(rawInput) {
  const text = String(rawInput ?? '').trim()
  if (/^list$/i.test(text)) return { mode: 'list' }
  const resume = /^resume\b[\s:：]*([\s\S]*)$/i.exec(text)
  if (resume) return { mode: 'resume', name: resume[1].trim() }
  // The gate is a service, not a chore the model remembers: the plugin runs the command the
  // ledger names and records the exit code itself.
  const gate = /^gate\b[\s:：]*([\s\S]*)$/i.exec(text)
  if (gate) return { mode: 'gate', name: gate[1].trim() }
  return { mode: 'task', task: text }
}