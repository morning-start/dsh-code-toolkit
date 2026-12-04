/**
 * The gate as a service.
 *
 * A caption run owes one command its verdict: the `- Gate:` line in the ledger head. Until now
 * the model ran it, and a run could report "unverified" while the tree was green — the honest
 * failure of trusting wording. Here the plugin runs that command itself through `ctx.subprocess`
 * and appends what came back, so the verdict exists whether or not the model remembered.
 */

/**
 * The command the ledger names.
 *
 * People write the gate as prose: `` `npm test`（= `node --test`），以及 README 断言逐条对照源码。``
 * The command is the first backticked token when there is one, otherwise the leading words up to
 * the first separator. Taking the whole line would hand the shell a sentence.
 */
export function gateCommandOf(ledger) {
  const raw = String(ledger?.gate ?? '').trim()
  const quoted = /`([^`]+)`/.exec(raw)
  if (quoted) return quoted[1].trim()
  return raw.split(/[（(，,·—:：]/)[0].trim()
}

/** Split one shell-ish command line into argv, honouring single and double quotes. */
export function splitCommand(command) {
  const argv = []
  let current = ''
  let quote = ''
  for (const char of String(command ?? '')) {
    if (quote) {
      if (char === quote) quote = ''
      else current += char
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      continue
    }
    if (/\s/.test(char)) {
      if (current) argv.push(current)
      current = ''
      continue
    }
    current += char
  }
  if (current) argv.push(current)
  return argv
}

/**
 * Run one gate and return its exit facts plus the output the person would want to see.
 *
 * `resolveExecutable` is used for argv[0] so a bare `npm` becomes the platform's real binary
 * instead of a shell lookup the plugin cannot see. A provider failure is reported as a result,
 * not thrown: the caller records "could not run" as a verdict, which is different from red.
 */
export async function runGate({ subprocess, cwd, command, graceMs = 5000, signal, maxBytes = 64_000 }) {
  const argv = splitCommand(command)
  if (!argv.length) return { ran: false, reason: 'empty', exitCode: null, output: '' }
  if (typeof subprocess?.spawn !== 'function') return { ran: false, reason: 'no-subprocess', exitCode: null, output: '' }
  let resolved = argv[0]
  try {
    if (typeof subprocess.resolveExecutable === 'function') {
      resolved = await subprocess.resolveExecutable(argv[0], undefined, signal)
    }
  } catch (error) {
    return { ran: false, reason: `resolve: ${error?.message ?? error}`, exitCode: null, output: '' }
  }
  let handle
  try {
    handle = subprocess.spawn({
      argv: [resolved, ...argv.slice(1)],
      cwd,
      stdio: {
        stdin: 'ignore',
        stdout: { maxBytes },
        stderr: { maxBytes },
      },
      graceMs,
      signal,
    })
  } catch (error) {
    return { ran: false, reason: `spawn: ${error?.message ?? error}`, exitCode: null, output: '' }
  }
  const outcome = await handle.done
  const read = (reader) => {
    try {
      return reader?.readFrom(0)?.text ?? ''
    } catch {
      return ''
    }
  }
  const output = [read(handle.collected?.stdout), read(handle.collected?.stderr)].filter(Boolean).join('\n').trim()
  return { ran: true, exitCode: outcome.exitCode, signal: outcome.signal ?? null, output }
}

/** One line a person can read: what npm/node-style gates print, or the last line said. */
export function summarizeGate(output) {
  const text = String(output ?? '')
  const counts = [...text.matchAll(/^ℹ\s*(tests|pass|fail)\s+(\d+)\s*$/gm)]
  if (counts.length >= 2) {
    const value = (name) => counts.find((match) => match[1] === name)?.[2]
    const parts = []
    if (value('tests')) parts.push(`${value('tests')} tests`)
    if (value('pass')) parts.push(`${value('pass')} pass`)
    if (value('fail')) parts.push(`${value('fail')} fail`)
    return parts.join(' · ')
  }
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  return lines.at(-1)?.slice(0, 160) ?? ''
}

const GATE_SECTION = '## Gate runs'

/**
 * Append one run under `## Gate runs`, creating the section once. The ledger head stays the
 * contract; this section is the service's own record and the model never has to write it.
 */
export function appendGateRun(text, run) {
  const source = String(text ?? '')
  const line = `- ${run.at} · \`${run.command}\` · exit ${run.exitCode}${run.summary ? ` · ${run.summary}` : ''}`
  if (source.includes(GATE_SECTION)) {
    const at = source.indexOf(GATE_SECTION) + GATE_SECTION.length
    const rest = source.slice(at)
    // Insert after the last existing run line so the newest result sits at the bottom.
    const lines = rest.split(/\r?\n/)
    let insertAt = 0
    for (let index = 0; index < lines.length; index += 1) {
      if (lines[index].startsWith('- ')) insertAt = index + 1
      else if (insertAt) break
    }
    lines.splice(insertAt, 0, line)
    return source.slice(0, at) + lines.join('\n')
  }
  const trimmed = source.replace(/\s*$/, '')
  return `${trimmed}\n\n${GATE_SECTION}\n${line}\n`
}

/** Every recorded run, newest last. */
export function parseGateRuns(text) {
  const source = String(text ?? '')
  const start = source.indexOf(GATE_SECTION)
  if (start === -1) return []
  const runs = []
  for (const line of source.slice(start + GATE_SECTION.length).split(/\r?\n/)) {
    if (/^##\s/.test(line)) break
    const match = /^-\s*(\S+)\s*·\s*`?([^`·]+)`?\s*·\s*exit\s*(-?\d+|null)/.exec(line.trim())
    if (!match) continue
    const summary = line.split('·').slice(3).join('·').trim()
    runs.push({ at: match[1], command: match[2].trim(), exitCode: match[3] === 'null' ? null : Number(match[3]), summary })
  }
  return runs
}