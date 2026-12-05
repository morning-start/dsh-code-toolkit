/**
 * The product command's input and prompt.
 *
 * The skill this protocol comes from grades its own answer by effort: a
 * thirty-minute judgement, a half-day design, a full plan. That is worth keeping,
 * but not as a config option nobody reads — it is the first word of the command,
 * so `/sonata-product quick` and `/sonata-product` are different sizes of answer.
 *
 * Only the first word is a tier: a task that happens to contain "quick" later in
 * the sentence is not silently re-sized.
 */

/** Tiers that can be named explicitly; `default` is what no tier means. */
export const DESIGN_TIERS = ['quick', 'full']

const DEFAULT_TIER = 'default'

const DEFAULT_TIER_BRIEF = [
  'Tier: default — a half-day design.',
  'Base maps, eight to twelve scenarios, three P0 cards, one batch table with its',
  'dependencies, and documents 01–03. Give the one-page conclusion first.',
].join(' ')

const TIER_BRIEF = {
  quick: [
    'Tier: quick — a thirty-minute judgement, one page.',
    'One document: the one-page conclusions, five scenarios with a one-line failure',
    'form each, and a batch table of at most three items. No scenario cards, no',
    'appendix. Say at the top that this is the quick tier.',
  ].join(' '),
  full: [
    'Tier: full — a plan someone will build from.',
    'All four base maps, every scenario, three P0 cards, the multi-angle matrix, the',
    'batch table with dependencies, the not-doing table and the progress table, plus',
    'every document that applies to this project. The one-page conclusion still comes',
    'first, and fifteen pages of appendix never replace it.',
  ].join(' '),
}

/** Split the first word off as a tier when it names one. */
export function resolveDesignInput(rawInput) {
  const text = String(rawInput ?? '').trim()
  const match = /^(quick|full)\b[\s,:，：]*/i.exec(text)
  if (match) return { tier: match[1].toLowerCase(), task: text.slice(match[0].length).trim() }
  return { tier: DEFAULT_TIER, task: text }
}

/** The instruction that tells the agent how large an answer to give. */
export function tierBrief(tier) {
  return TIER_BRIEF[tier] ?? DEFAULT_TIER_BRIEF
}

const DEFAULT_TASK = 'design the next step for the project in this session: read its own rules and goals first, then produce the maps and the plan.'

/**
 * The text injected into the conversation: where the documents go, which tier
 * this run is, and the protocol itself — unless it is already installed, in which
 * case repeating 10 KB of protocol only gives the agent two copies to disagree
 * with.
 */
export function buildDesignText({ tier, task, cwd, directory, personaDirectory, persona, installed, language }) {
  const head = ['# Scenario-driven design', '', `Task: ${task || DEFAULT_TASK}`]
  if (cwd) head.push(`Working directory: ${cwd}`)
  head.push(`Design directory: ${directory}`)
  head.push(`Reference directory: ${personaDirectory}`)
  const body = installed
    ? 'The design protocol is already installed earlier in this conversation. Continue under it: re-read the documents you already wrote before adding to them, and never rewrite a settled decision without opening a new one.'
    : persona
  return [...head, '', tierBrief(tier), '', body, '', language].join('\n')
}