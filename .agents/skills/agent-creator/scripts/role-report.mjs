#!/usr/bin/env node
/**
 * Per-role report for `agents/<role>/`.
 *
 * Answers the three questions an optimization pass starts with: how close is each
 * persona to the 12000-character cap, which references exist but are never pointed
 * at, and which role has no eval case. It checks the same six rules the evaluator
 * enforces, but reports all of them at once instead of stopping at the first.
 *
 *   node .agents/skills/agent-creator/scripts/role-report.mjs
 *   node .agents/skills/agent-creator/scripts/role-report.mjs --role audit
 *
 * Exit status: 0 when no problem was found, 1 otherwise (so it can gate a commit).
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CAP = 12_000
const FLOOR = 800
const REFERENCE_MIN = 400

/** The repo root is five directories above this file. */
function findRoot() {
  let directory = dirname(fileURLToPath(import.meta.url))
  for (let i = 0; i < 5; i += 1) directory = dirname(directory)
  if (existsSync(join(directory, 'agents')) && existsSync(join(directory, 'evals'))) return directory
  const cwd = process.cwd()
  if (existsSync(join(cwd, 'agents')) && existsSync(join(cwd, 'evals'))) return cwd
  throw new Error('run this from the repository root (the folder holding agents/ and evals/)')
}

const ROOT = findRoot()
const only = (() => {
  const index = process.argv.indexOf('--role')
  return index === -1 ? undefined : process.argv[index + 1]
})()

const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const exists = (path) => existsSync(join(ROOT, path))

/** Every `references/x.md` / `examples/x.md` an AGENT.md points at, in backticks. */
function pointers(text) {
  return [...new Set(
    [...text.matchAll(/`((?:references|examples)\/[^`]+\.md)`/g)].map((match) => match[1]),
  )].sort()
}

/** A directory's `*.md` files, or an empty list. */
function markdownIn(path) {
  if (!existsSync(join(ROOT, path))) return []
  return readdirSync(join(ROOT, path)).filter((name) => name.endsWith('.md')).sort()
}

/** role -> [modes] from the eval cases, so a role without a case is visible. */
function casesByMode() {
  const root = join(ROOT, 'evals', 'cases')
  const found = new Map()
  if (!existsSync(root)) return found
  for (const name of readdirSync(root)) {
    const file = join(root, name, 'expected.json')
    if (!existsSync(file)) continue
    try {
      const { mode } = JSON.parse(readFileSync(file, 'utf8'))
      if (!found.has(mode)) found.set(mode, [])
      found.get(mode).push(name)
    } catch {
      /* a malformed expected.json is reported by the test suite */
    }
  }
  return found
}

const problems = []
const rows = []
const cases = casesByMode()
const roles = readdirSync(join(ROOT, 'agents'))
  .filter((name) => statSync(join(ROOT, 'agents', name)).isDirectory())
  .sort()

for (const role of roles) {
  if (only && role !== only) continue

  const personaPath = `agents/${role}/AGENT.md`
  if (!exists(personaPath)) {
    problems.push(`${role}: no AGENT.md`)
    continue
  }

  const text = read(personaPath)
  const size = text.length
  const refs = markdownIn(`agents/${role}/references`)
  const examples = markdownIn(`agents/${role}/examples`)
  const mentioned = pointers(text)

  rows.push({
    role,
    size,
    headroom: CAP - size,
    refs: refs.length,
    examples: examples.length,
    cases: (cases.get(role) ?? []).length,
  })

  if (size >= CAP) problems.push(`${role}: AGENT.md is ${size} chars — over the ${CAP} cap`)
  if (size < FLOOR) problems.push(`${role}: AGENT.md is ${size} chars — suspiciously short`)
  if (!mentioned.length) problems.push(`${role}: AGENT.md points at no reference file`)
  if (!/^##\s+Reference files/m.test(text)) problems.push(`${role}: no "## Reference files" section`)

  for (const pointer of mentioned) {
    if (!exists(`agents/${role}/${pointer}`)) problems.push(`${role}: points at ${pointer}, which does not exist`)
  }

  for (const directory of ['references', 'examples']) {
    for (const file of markdownIn(`agents/${role}/${directory}`)) {
      if (!text.includes(`${directory}/${file}`)) {
        problems.push(`${role}: ${directory}/${file} exists but AGENT.md never says when to read it`)
      }
    }
  }

  for (const file of refs) {
    const body = read(`agents/${role}/references/${file}`)
    if (!/^#\s+\S/m.test(body)) problems.push(`${role}: references/${file} has no level-1 heading`)
    if (body.length < REFERENCE_MIN) problems.push(`${role}: references/${file} is too thin (${body.length} chars)`)
  }

  if (!(cases.get(role) ?? []).length) problems.push(`${role}: no eval case with mode "${role}"`)

  if (!/Source:/.test(text)) {
    // Not a rule for the persona itself, only for borrowed material; report it as a
    // hint rather than a failure when any reference carries one.
    const borrowed = refs.some((file) => /Source:/.test(read(`agents/${role}/references/${file}`)))
    if (borrowed) rows.at(-1).sourced = true
  }
}

const pad = (value, width) => String(value).padStart(width)
const width = Math.max(9, ...rows.map((row) => row.role.length))

console.log(`${'role'.padEnd(width)}  ${pad('AGENT', 6)}  ${pad('headroom', 8)}  refs  examples  cases`)
console.log(`${'-'.repeat(width)}  ${'-'.repeat(6)}  ${'-'.repeat(8)}  ----  --------  -----`)
for (const row of rows) {
  console.log(
    `${row.role.padEnd(width)}  ${pad(row.size, 6)}  ${pad(row.headroom, 8)}  ${pad(row.refs, 4)}  ${pad(row.examples, 8)}  ${pad(row.cases, 5)}`,
  )
}

if (only && !rows.length) problems.push(`no such role: ${only}`)

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`)
  for (const problem of problems) console.log(`- ${problem}`)
  process.exit(1)
}

console.log('\nno structural problem found. The evaluator still has the last word: run `npm test`.')