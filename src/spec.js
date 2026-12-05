import { join } from 'node:path'

/**
 * The spec tree in this repository is `docs/spec/`, not OpenSpec's own `openspec/`: the method is
 * borrowed, the layout follows this project's habit. No config key — the location is a decision
 * already made, and a second knob would let two trees drift apart.
 */
export function specDirectory(cwd) {
  return join(cwd ?? '.', 'docs', 'spec')
}

const DEFAULT_TASK = 'no need was given with the command: ask which behaviour the change should establish, in one sentence, and stop. Do not invent a need to have something to write.'

/**
 * The verification protocol: after code exists, does every scenario in the delta actually hold?
 *
 * This is the step both sides of the loop would otherwise skip — the spec was written, the build
 * was completed, and nobody ever re-read the acceptance criteria against the tree.
 */
export function buildVerifyText({ id, directory, personaDirectory, persona, language }) {
  return [
    '# Verify one change against its delta',
    '',
    `Change: ${id}`,
    `Read ${directory}/changes/${id}/specs/ — every requirement and scenario in it.`,
    '',
    'For each scenario, decide from the code whether it holds: **holds**, **partial**, or **cannot',
    'tell**. Evidence is a `file:line` you read, or the reason nothing can prove it (the behaviour',
    'lives in a system this tree does not contain, the scenario needs runtime data, the code has no',
    'such branch). Never mark a scenario that you did not trace as held.',
    '',
    'Output one table, then one line per gap:',
    '',
    '| requirement | scenario | verdict | evidence |',
    '| --- | --- | --- | --- |',
    '',
    'Then: `summary: <n> hold, <n> partial, <n> cannot tell`. If every scenario holds, say so in',
    'that line and stop. If any does not, list what would make it hold — one line each, no plan,',
    'no code: the person decides whether that is a fix or a spec change.',
    '',
    `Reference directory: ${personaDirectory}`,
    '',
    persona,
    '',
    language,
  ]
    .filter((line) => line !== '')
    .join('\n')
}

/**
 * The injected protocol.
 *
 * The change id is deliberately the model's to choose: the person describes the need, not the
 * filing system, and a person-invented id drifts from what the change turned out to be. The text
 * therefore names the folder by placeholder and asks for the chosen id back in the reply.
 */
export function buildSpecText({ task, directory, personaDirectory, persona, installed, language }) {
  const changes = `${directory}/changes`
  const head = installed
    ? 'The spec protocol is already installed in this conversation. Continue under it: re-read what you already wrote before adding, and never rewrite a settled requirement without a new change.'
    : ''
  return [
    '# Spec change',
    '',
    `Task: ${task || DEFAULT_TASK}`,
    '',
    head,
    `You write the change, not the code. Root: ${directory}`,
    '',
    `Create exactly one folder, ${changes}/<change-id>/, where <change-id> is two to four kebab-case`,
    'words naming the change itself — not the ticket, not the mechanism it happens to use. Four files:',
    '',
    '- `proposal.md` — why it exists, what changes for the user, and what the rollout costs',
    '- `specs/<capability>.md` — the delta: ADDED / MODIFIED / REMOVED requirements, each with scenarios',
    '- `design.md` — the approach, the alternatives rejected, and what it breaks',
    '- `tasks.md` — ordered steps, each one verifiable',
    '',
    `Read ${directory}/specs/ before writing the delta: a requirement that already exists is`,
    'MODIFIED or REMOVED, never ADDED a second time. If the specs folder is absent, create it from',
    'what this change establishes and say so in your reply.',
    '',
    'Delta grammar — plain Markdown, no custom syntax:',
    '',
    '```markdown',
    '## ADDED Requirements',
    '',
    '### Requirement: <name>',
    'The system SHALL <observable behaviour>.',
    '',
    '#### Scenario: <name>',
    '- **WHEN** <trigger>',
    '- **THEN** <observable result>',
    '```',
    '',
    'Three cases where you must not write a folder at all — name which one and stop: the request is',
    'already covered by an existing requirement; it is really two changes (propose both ids); or it is',
    'too vague to test (ask the smallest question that unblocks a scenario, never invent a threshold).',
    '',
    `Reference directory: ${personaDirectory}`,
    '',
    persona,
    '',
    language,
  ]
    .filter((line) => line !== '')
    .join('\n')
}