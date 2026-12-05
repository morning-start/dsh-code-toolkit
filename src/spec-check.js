import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Deterministic checks for a spec tree, ported from OpenSpec's `validate` and `archive` skills.
 *
 * Both are shape work: "does this change folder have everything a change needs", "does the delta
 * parse", "can this delta be merged into the base spec without losing a requirement". A model
 * reading its own output is the worst possible checker of exactly these questions, so they live
 * here and the persona only writes prose.
 */

const SECTIONS = ['ADDED', 'MODIFIED', 'REMOVED']

/** Requirements of one delta/spec file, in order, with the section heading that owns each. */
export function parseRequirements(text) {
  const out = []
  let section
  let current
  for (const line of String(text ?? '').split('\n')) {
    const heading = /^##\s+(ADDED|MODIFIED|REMOVED)\s+Requirements\b/i.exec(line)
    if (heading) {
      section = heading[1].toUpperCase()
      current = undefined
      continue
    }
    const requirement = /^###\s+Requirement:\s*(.+?)\s*$/.exec(line)
    if (requirement) {
      current = { section, name: requirement[1], lines: [], body: '' }
      out.push(current)
      continue
    }
    if (current) current.lines.push(line)
  }
  for (const entry of out) entry.body = entry.lines.join('\n').trim()
  return out
}

function scenarioProblems(requirement, where) {
  const problems = []
  if (!/^####\s+Scenario:/m.test(requirement.body)) {
    problems.push(`${where}: requirement "${requirement.name}" has no scenario`)
    return problems
  }
  for (const block of requirement.body.split(/^####\s+Scenario:/m).slice(1)) {
    const name = (block.split('\n')[0] ?? '').trim() || '(unnamed)'
    if (!/\*\*WHEN\*\*/.test(block)) problems.push(`${where}: scenario "${name}" has no **WHEN**`)
    if (!/\*\*THEN\*\*/.test(block)) problems.push(`${where}: scenario "${name}" has no **THEN**`)
  }
  return problems
}

/** Every requirement name the base specs already define, keyed by capability file. */
export function baseNames(root) {
  const specs = join(root, 'specs')
  const names = new Map()
  if (!existsSync(specs)) return names
  for (const file of readdirSync(specs).filter((name) => name.endsWith('.md'))) {
    for (const requirement of parseRequirements(readFileSync(join(specs, file), 'utf8'))) {
      names.set(requirement.name, file)
    }
  }
  return names
}

/**
 * Problems in one change folder. Ordered: missing files first, then per-file shape, then the
 * cross-file duplicate that makes two requirements claim one behaviour.
 */
export function checkChange(root, id) {
  const directory = join(root, 'changes', id)
  const problems = []
  if (!existsSync(directory)) return { problems: [`no such change: ${id}`], ok: false }

  for (const required of ['proposal.md', 'design.md', 'tasks.md']) {
    const path = join(directory, required)
    if (!existsSync(path)) problems.push(`${id}/${required}: missing`)
    else if (!readFileSync(path, 'utf8').trim()) problems.push(`${id}/${required}: empty`)
  }

  const specs = join(directory, 'specs')
  const files = existsSync(specs) ? readdirSync(specs).filter((name) => name.endsWith('.md')) : []
  if (!files.length) problems.push(`${id}/specs: no capability file`)

  const base = baseNames(root)
  const seen = new Map()
  for (const file of files) {
    const where = `${id}/specs/${file}`
    const requirements = parseRequirements(readFileSync(join(specs, file), 'utf8'))
    if (!requirements.length) {
      problems.push(`${where}: no requirement`)
      continue
    }
    for (const requirement of requirements) {
      if (!SECTIONS.includes(requirement.section)) {
        problems.push(`${where}: "${requirement.name}" sits under no ADDED/MODIFIED/REMOVED heading`)
        continue
      }
      if (!/SHALL|MUST|SHOULD/.test(requirement.body)) {
        problems.push(`${where}: "${requirement.name}" states no SHALL/MUST/SHOULD behaviour`)
      }
      problems.push(...scenarioProblems(requirement, where))
      if (requirement.section === 'MODIFIED' && !/<!--\s*was:/.test(requirement.body)) {
        problems.push(`${where}: "${requirement.name}" is MODIFIED without the text it replaces (<!-- was: ... -->)`)
      }
      if (requirement.section === 'ADDED' && base.has(requirement.name)) {
        problems.push(`${where}: "${requirement.name}" already exists in specs/${base.get(requirement.name)} — use MODIFIED`)
      }
      const duplicate = seen.get(requirement.name)
      if (duplicate) problems.push(`${where}: "${requirement.name}" is defined twice (also in ${duplicate})`)
      else seen.set(requirement.name, where)
    }
  }
  return { problems, ok: problems.length === 0 }
}

/**
 * Split a spec file into blocks so a delta can be applied without rewriting untouched text.
 *
 * Line scan, not `split` with a lookahead: a zero-width match at index 0 does not produce a
 * leading empty part, so a file whose first line is already a requirement would never split.
 */
function splitSpec(text) {
  const head = []
  const blocks = []
  let current
  for (const line of String(text ?? '').split('\n')) {
    if (/^###\s+Requirement:/.test(line)) {
      if (current) blocks.push(current.join('\n'))
      current = [line]
      continue
    }
    if (current) current.push(line)
    else head.push(line)
  }
  if (current) blocks.push(current.join('\n'))
  return { head: head.join('\n').trimEnd(), blocks }
}

const nameOf = (block) => (/^###\s+Requirement:\s*(.+?)\s*$/m.exec(block)?.[1] ?? '').trim()

/**
 * The text that lands in the base spec. The `<!-- was: ... -->` note is a review aid for the
 * delta; once merged, the old wording is gone and the comment would be a dangling reference.
 */
const cleanBody = (body) => String(body ?? '')
  .replace(/<!--\s*was:[\s\S]*?-->/g, '')
  .replace(/\n{3,}/g, '\n\n')
  .trim()

const scenarioOf = (block) => /^####\s+Scenario:/m.test(block)

/**
 * Apply one delta to one base spec. Pure: callers decide where the result goes.
 *
 * A MODIFIED or REMOVED requirement that the base does not have is a problem, not a silent
 * append — that mismatch is exactly how a spec and a change drift apart unnoticed.
 */
export function mergeDelta(baseText, deltaText) {
  const { head, blocks } = splitSpec(baseText)
  const problems = []
  const byName = new Map(blocks.map((block) => [nameOf(block), block]))

  for (const requirement of parseRequirements(deltaText)) {
    if (requirement.section === 'ADDED') {
      if (!scenarioOf(requirement.body)) problems.push(`ADDED "${requirement.name}" has no scenario`)
      if (byName.has(requirement.name)) {
        problems.push(`ADDED "${requirement.name}" already exists in the spec`)
        continue
      }
      blocks.push(`### Requirement: ${requirement.name}\n${cleanBody(requirement.body)}`)
      byName.set(requirement.name, blocks[blocks.length - 1])
      continue
    }
    if (!byName.has(requirement.name)) {
      problems.push(`${requirement.section} "${requirement.name}" is not in the spec`)
      continue
    }
    if (requirement.section === 'MODIFIED') {
      const index = blocks.findIndex((block) => nameOf(block) === requirement.name)
      blocks[index] = `### Requirement: ${requirement.name}\n${cleanBody(requirement.body)}`
      continue
    }
    blocks.splice(blocks.findIndex((block) => nameOf(block) === requirement.name), 1)
    byName.delete(requirement.name)
  }

  const text = [head, ...blocks.map((block) => block.trimEnd())].filter(Boolean).join('\n\n') + '\n'
  return { text, problems }
}

/** In-flight changes, oldest name first; `archive/` is not one of them. */
export function listChanges(root) {
  const changes = join(root, 'changes')
  if (!existsSync(changes)) return []
  return readdirSync(changes, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'archive')
    .map((entry) => entry.name)
    .sort()
}

/**
 * Archive every change that passes the shape check, and report the ones that do not.
 *
 * One broken change must not block the rest: a tree with nine good changes and one half-written
 * one is the normal state, and refusing the whole batch would leave the good nine stuck forever.
 */
export function archiveAll(root, date = new Date().toISOString().slice(0, 10)) {
  const ids = listChanges(root)
  const archived = []
  const failed = []
  for (const id of ids) {
    const result = archiveChange(root, id, date)
    if (result.ok) archived.push(id)
    else failed.push({ id, problems: result.problems })
  }
  return { archived, failed, total: ids.length }
}

/**
 * Archive one change: merge its delta into the specs, then move the folder under `archive/`.
 * Returns a summary the person reads; a problem leaves the tree untouched.
 */
export function archiveChange(root, id, date = new Date().toISOString().slice(0, 10)) {
  const check = checkChange(root, id)
  if (!check.ok) return { ok: false, problems: check.problems }
  const changes = join(root, 'changes', id)
  const specs = join(root, 'specs')
  const deltaFiles = readdirSync(join(changes, 'specs')).filter((name) => name.endsWith('.md'))
  const written = []
  const problems = []

  for (const file of deltaFiles) {
    const target = join(specs, file)
    const delta = readFileSync(join(changes, 'specs', file), 'utf8')
    const baseText = existsSync(target) ? readFileSync(target, 'utf8') : '# ' + file.replace(/\.md$/, '') + '\n'
    const merged = mergeDelta(baseText, delta)
    if (merged.problems.length) {
      problems.push(...merged.problems.map((problem) => `${file}: ${problem}`))
      continue
    }
    if (!existsSync(specs)) mkdirSync(specs, { recursive: true })
    writeFileSync(target, merged.text)
    written.push(file)
  }
  if (problems.length) return { ok: false, problems, written }

  const archive = join(root, 'changes', 'archive')
  mkdirSync(archive, { recursive: true })
  renameSync(changes, join(archive, `${date}-${id}`))
  return { ok: true, written, movedTo: `changes/archive/${date}-${id}` }
}