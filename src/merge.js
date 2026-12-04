import { git, mergeBase } from './selection.js'

/**
 * Merge analysis with the fork point as the baseline.
 *
 * Comparing "my branch" against "their branch" answers the wrong question: it lists every
 * difference, most of which is not a conflict at all. Two sides that changed different files
 * cannot collide. What matters is three facts, and all three are computed here rather than
 * eyeballed:
 *
 *   1. the merge base (the fork point),
 *   2. what each side changed *relative to that base*,
 *   3. for the files both sides touched, whether their hunks cover the same base lines.
 *
 * Line numbers from `-U0` are base coordinates, so a hunk from each side can be compared
 * directly. Context is what makes git report a conflict next to a change it could not merge,
 * so "adjacent" counts as real: two hunks six lines apart have their context blocks touching.
 */

/** Files changed by one diff, as `{ status, path }`, renames resolved to the new path. */
export function parseNameStatus(text) {
  const files = []
  for (const line of String(text ?? '').split('\n')) {
    if (!line.trim()) continue
    const [status, first, second] = line.split('\t')
    if (!status) continue
    // R100/C100 carry two paths; the new path is the one that exists now.
    files.push({ status: status.trim(), path: (second ?? first ?? '').trim() })
  }
  return files
}

/** Split a `git diff -U0` into `{ path -> [{ start, end }] }` in base-line coordinates. */
export function parseHunks(text) {
  const hunks = new Map()
  let path = ''
  for (const line of String(text ?? '').split('\n')) {
    if (line.startsWith('+++ b/')) {
      path = line.slice('+++ b/'.length).trim()
      if (!hunks.has(path)) hunks.set(path, [])
      continue
    }
    const header = /^@@ -(\d+)(?:,(\d+))? \+\d+(?:,\d+)? @@/.exec(line)
    if (!header || !path) continue
    const start = Number(header[1])
    const count = header[2] === undefined ? 1 : Number(header[2])
    // A pure deletion reports `-37,0`: it occupies no base line, but it still sits at 37.
    const end = count === 0 ? start : start + count - 1
    hunks.get(path).push({ start, end })
  }
  return hunks
}

/**
 * How two sides' hunks relate, in base coordinates.
 *
 * `same` — they cover common lines: git will conflict and a person must choose.
 * `adjacent` — no shared line, but within one context block (6 lines, both sides): git will
 *   still conflict, because the merged context around them overlaps.
 * `separate` — different regions of the same file: git merges them, but the *semantics* are
 *   still worth one read, since both sides changed one file for possibly conflicting reasons.
 */
export function classify(ours, theirs) {
  let verdict = 'separate'
  for (const a of ours) {
    for (const b of theirs) {
      const gap = Math.max(a.start, b.start) - Math.min(a.end, b.end)
      if (gap <= 0) return 'same'
      if (gap <= 6) verdict = 'adjacent'
    }
  }
  return verdict
}

const side = (hunks) => hunks.map((h) => (h.start === h.end ? `${h.start}` : `${h.start}-${h.end}`)).join(', ')

/**
 * Collect everything the merge report needs. Throws when there is nothing to merge, because
 * "no merge in progress and no ref given" is a usage error, not an empty report.
 */
export async function collectMergeFacts({ cwd, ref, signal }) {
  let theirs = ref
  if (!theirs) {
    theirs = (await git(cwd, ['rev-parse', '--verify', 'MERGE_HEAD'], signal)).trim()
  }
  const ours = 'HEAD'
  const base = (await mergeBase(cwd, theirs, signal)).trim()

  const [oursFiles, theirFiles] = await Promise.all([
    git(cwd, ['diff', '--name-status', `${base}..${ours}`], signal).then(parseNameStatus),
    git(cwd, ['diff', '--name-status', `${base}..${theirs}`], signal).then(parseNameStatus),
  ])
  const ourPaths = new Map(oursFiles.map((file) => [file.path, file.status]))
  const theirPaths = new Map(theirFiles.map((file) => [file.path, file.status]))
  const shared = [...ourPaths.keys()].filter((path) => theirPaths.has(path)).sort()
  const onlyOurs = [...ourPaths.keys()].filter((path) => !theirPaths.has(path)).length
  const onlyTheirs = [...theirPaths.keys()].filter((path) => !ourPaths.has(path)).length

  const rows = []
  for (const path of shared) {
    const [ourDiff, theirDiff] = await Promise.all([
      git(cwd, ['diff', '-U0', `${base}..${ours}`, '--', path], signal),
      git(cwd, ['diff', '-U0', `${base}..${theirs}`, '--', path], signal),
    ])
    const ourHunks = parseHunks(ourDiff).get(path) ?? []
    const theirHunks = parseHunks(theirDiff).get(path) ?? []
    rows.push({ path, verdict: classify(ourHunks, theirHunks), ours: side(ourHunks), theirs: side(theirHunks) })
  }

  return {
    ours,
    theirs,
    base,
    counts: { ours: oursFiles.length, theirs: theirFiles.length, shared: shared.length, onlyOurs, onlyTheirs },
    rows,
    real: rows.filter((row) => row.verdict !== 'separate').length,
    auto: rows.filter((row) => row.verdict === 'separate').length,
  }
}

/** The facts block the report is written against; computed, never guessed. */
export function renderMergeFacts(facts) {
  const { counts } = facts
  const lines = [
    '## Merge facts (computed from the fork point — do not re-derive these by eye)',
    '',
    `- Fork point (merge base): \`${facts.base.slice(0, 12)}\``,
    `- Ours: \`${facts.ours}\`; theirs: \`${facts.theirs}\``,
    `- Ours changed ${counts.ours} files, theirs changed ${counts.theirs}.`,
    `- **Shared: ${counts.shared}** — the only files that can conflict.`,
    `- Ours-only ${counts.onlyOurs}, theirs-only ${counts.onlyTheirs}: disjoint by construction, each side keeps its own; do not propose touching them.`,
    '',
  ]
  if (!facts.rows.length) {
    lines.push('No shared file: this merge has no textual conflict. Say so and stop.')
    return lines.join('\n')
  }
  lines.push(`Real conflicts: **${facts.real}**; same-file-different-region: ${facts.auto}.`, '')
  lines.push('| file | ours (base lines) | theirs (base lines) | verdict |')
  lines.push('| --- | --- | --- | --- |')
  for (const row of facts.rows) {
    const verdict = row.verdict === 'same'
      ? '**conflict — same lines**'
      : row.verdict === 'adjacent'
        ? '**conflict — contexts overlap**'
        : 'auto-merge, confirm semantics'
    lines.push(`| ${row.path} | ${row.ours || '—'} | ${row.theirs || '—'} | ${verdict} |`)
  }
  return lines.join('\n')
}