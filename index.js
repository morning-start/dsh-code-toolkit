import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { outputLanguage, readHostLocale, resolveLocale, translate } from './src/i18n.js'
import { sessionKey } from './src/identity.js'
import { Journal } from './src/journal.js'
import { parseReport, renderReport } from './src/report.js'
import { collectMergeFacts, renderMergeFacts } from './src/merge.js'
import { buildSpecText, buildVerifyText, specDirectory } from './src/spec.js'
import { archiveAll, archiveChange, checkChange } from './src/spec-check.js'
import { buildPua, flavorList, resolveFlavor } from './src/pua.js'
import { buildDesignText, resolveDesignInput } from './src/product.js'
import { listLedgers, parseLedger, resolveLedger, runPhase, splitCaptionInput } from './src/caption.js'
import { appendGateRun, gateCommandOf, parseGateRuns, runGate, summarizeGate } from './src/gate.js'
import { failureMessage, reportMessage } from './src/delivery.js'
import { runIsolatedAgent } from './src/runtime.js'
import { SessionCommand } from './src/command.js'

export const name = 'morning-start-sonata'
export const inject = ['commands', 'subagents', 'systemPrompt', 'tools']

const ROOT = dirname(fileURLToPath(import.meta.url))

/** The persona lives next to its reference files; the reader may open them on demand. */
function loadPersona(role) {
  const directory = join(ROOT, 'agents', role)
  return {
    directory,
    text: readFileSync(join(directory, 'AGENT.md'), 'utf8'),
  }
}

/**
 * A minute-based config value as milliseconds; 0 disables the limit.
 * `errorKey` names the message to throw when the value is not a number.
 */
function minutesToMs(minutes, fallback, errorKey) {
  const value = Number(minutes ?? fallback)
  if (!Number.isFinite(value) || value < 0) throw new Error(translate('en', errorKey))
  return value * 60_000
}

export function apply(ctx, config = {}) {
  const fallbackLocale = resolveLocale(config.locale)
  /** An explicit config.locale wins; otherwise the host's preference decides. */
  const forcedLocale = config.locale === undefined ? undefined : resolveLocale(config.locale)

  if (config.reportDirectory !== undefined && !isAbsolute(config.reportDirectory)) {
    throw new Error(translate(fallbackLocale, 'error.reportDirectory'))
  }
  for (const key of ['reviewModel', 'simplifyModel', 'scrubModel', 'auditModel']) {
    if (config[key] !== undefined && !String(config[key]).trim()) {
      throw new Error(translate(fallbackLocale, 'error.model'))
    }
  }
  if (config.ledgerDirectory !== undefined && !String(config.ledgerDirectory).trim()) {
    throw new Error(translate(fallbackLocale, 'error.ledgerDirectory'))
  }
  if (config.designDirectory !== undefined && !String(config.designDirectory).trim()) {
    throw new Error(translate(fallbackLocale, 'error.designDirectory'))
  }
  // 0 means "do not open a goal"; anything else is the continuation-round cap.
  if (config.goalRounds !== undefined) {
    const rounds = Number(config.goalRounds)
    if (!Number.isInteger(rounds) || rounds < 0) {
      throw new Error(translate(fallbackLocale, 'error.goalRounds'))
    }
  }

  const journal = new Journal(config.reportDirectory ?? Journal.defaultDirectory())
  const personas = {
    simplify: loadPersona('simplify'),
    review: loadPersona('review'),
    scrub: loadPersona('scrub'),
    caption: loadPersona('caption'),
    audit: loadPersona('audit'),
    merge: loadPersona('merge'),
    ask: loadPersona('ask'),
    spec: loadPersona('spec'),
    product: loadPersona('product'),
    pua: loadPersona('pua'),
  }

  /** agentId -> { controller, label, startedAt } for the isolated runs. */
  const running = new Map()

  ctx.effect(() => () => {
    for (const entry of running.values()) entry.controller.abort()
    running.clear()
  })

  const localeNow = () => forcedLocale ?? readHostLocale(ctx, fallbackLocale)

  /** Where the caption ledger lives: relative to the project, or an absolute override. */
  const ledgerDirectory = (cwd) => {
    if (config.ledgerDirectory) {
      return isAbsolute(config.ledgerDirectory) ? config.ledgerDirectory : join(cwd ?? ROOT, config.ledgerDirectory)
    }
    return cwd ? join(cwd, 'docs', 'caption') : join(ROOT, 'docs', 'caption')
  }

  /** Where the design documents live; same rule as the caption ledger. */
  const designDirectory = (cwd) => {
    if (config.designDirectory) {
      return isAbsolute(config.designDirectory)
        ? config.designDirectory
        : join(cwd ?? ROOT, config.designDirectory)
    }
    return cwd ? join(cwd, 'docs', 'design') : join(ROOT, 'docs', 'design')
  }

  /**
   * One ledger as a service state line: the phase the artifact proves, the plan graph, what is
   * in flight, what is ready, what was dispatched and how it ended, and the gate the run owes.
   * Nothing here is remembered — a status answer that disagrees with the file is worse than none.
   */
  const describeLedger = (ledger, t) => {
    const plan = ledger.plan ?? { total: 0, done: 0, open: 0, blocked: 0, ready: 0, inFlight: 0 }
    const dispatch = ledger.dispatch ?? []
    const name = ledger.title ? `${ledger.slug} — ${ledger.title}` : ledger.slug
    // Older keys carry their own leading separator from the days this was string-concatenated.
    const part = (text) => String(text).replace(/^\s*·\s*/, '')
    const parts = [t(`caption.phase.${runPhase(ledger)}`)]
    if (plan.total) {
      parts.push(part(t('caption.planProgress').replace('{done}', String(plan.done)).replace('{total}', String(plan.total))))
    } else {
      parts.push(`${ledger.entries.length}${t('caption.steps')}`)
    }
    if (plan.inFlight) parts.push(part(t('caption.planInFlight').replace('{count}', String(plan.inFlight))))
    if (plan.ready) parts.push(part(t('caption.planReady').replace('{count}', String(plan.ready))))
    if (plan.blocked) parts.push(part(t('caption.planBlocked').replace('{count}', String(plan.blocked))))
    if (dispatch.length) {
      // Only say "merged" when a row actually uses the vocabulary this plugin writes; a table in
      // someone else's words still gets counted, just not graded.
      const merged = dispatch.filter((row) => row.state === 'merged').length
      const known = dispatch.some((row) => ['queued', 'running', 'merged', 'rejected', 'failed'].includes(row.state))
      parts.push(part(t(known ? 'caption.dispatchCount' : 'caption.dispatchCountPlain')
        .replace('{count}', String(dispatch.length))
        .replace('{merged}', String(merged))))
    }
    if (ledger.gate) parts.push(t('caption.gateLine').replace('{gate}', ledger.gate))
    // The service's own record outranks the contract line: this is the last exit code the plugin
    // saw, not the command someone meant to run.
    const lastRun = parseGateRuns(ledger.text ?? '').at(-1)
    if (lastRun) {
      parts.push(t('caption.gateLast')
        .replace('{code}', lastRun.exitCode === null ? '?' : String(lastRun.exitCode))
        .replace('{at}', lastRun.at)
        .replace('{summary}', lastRun.summary ? ` · ${lastRun.summary}` : ''))
    }
    return `${name} · ${parts.join(' · ')}${ledger.closed ? t('caption.closed') : ''}`
  }

  /** The ledger tail a status answer appends after an injected protocol. */
  const ledgerSummary = (agent, h, t) => {
    const ledgers = listLedgers(h.ledgerDirectory(agent?.session?.header?.cwd))
    if (!ledgers.length) return `\n\n${t('status.noLedgers')}`
    const latest = ledgers[0]
    return `\n\n${t('status.ledgers').replace('{count}', String(ledgers.length))}\n${describeLedger(latest, t)}`
  }

  /**
   * `/sonata-caption gate` — the plugin runs the command the ledger names and writes back what came
   * back. This is the one step a run used to owe the model's memory: with the verdict computed
   * here, "unverified" stops being something a run can accidentally claim.
   */
  const runCaptionGate = ({ agent, t, host: h, name }) => {
    const cwd = agent?.session?.header?.cwd
    const ledgers = listLedgers(h.ledgerDirectory(cwd))
    const ledger = resolveLedger(name || ledgers[0]?.slug, ledgers).ledger
    const command = gateCommandOf(ledger)
    const key = sessionKey(agent)
    if (!key) return { kind: 'error', text: t('error.noIdentity') }
    const busy = h.running.get(key)
    if (busy && Date.now() - busy.startedAt < h.runTimeoutMs) return { kind: 'error', text: t('error.busy') }
    if (typeof h.subprocess?.spawn !== 'function') {
      return { kind: 'error', text: t('caption.gateNoService').replace('{command}', command) }
    }

    const controller = new AbortController()
    const startedAt = Date.now()
    h.running.set(key, { controller, label: t('caption.gateRunning'), startedAt })
    const locale = h.localeNow()
    const language = outputLanguage(locale)
    const chinese = String(locale).startsWith('zh')

    void (async () => {
      const at = new Date().toISOString()
      let result
      try {
        result = await runGate({ subprocess: h.subprocess, cwd, command, signal: controller.signal })
      } catch (error) {
        result = { ran: false, reason: String(error?.message ?? error), exitCode: null, output: '' }
      }
      // The record is written before the message goes out: a person who reads the report and then
      // runs status must see the same verdict twice.
      if (result.ran) {
        try {
          const text = appendGateRun(readFileSync(ledger.path, 'utf8'), {
            at, command, exitCode: result.exitCode, summary: summarizeGate(result.output),
          })
          writeFileSync(ledger.path, text, 'utf8')
        } catch {
          /* the ledger moved or is read-only; the answer still goes out below */
        }
      }
      const verdict = result.ran
        ? t('caption.gateVerdict').replace('{command}', command).replace('{code}', String(result.exitCode))
        : t('caption.gateFailed').replace('{command}', command).replace('{reason}', result.reason)
      const body = [verdict, '', '```', String(result.output ?? '').slice(-4000), '```'].join('\n')
      h.deliver(agent, reportMessage(body, language, chinese))
      await h.journal
        .write(key, { state: 'done', command: 'caption', scope: `gate ${command}`, at, result: verdict })
        .catch(() => undefined)
      h.running.delete(key)
    })()

    return { kind: 'success', text: t('caption.gateStarted').replace('{command}', command) }
  }

  /** Everything a command needs from the plugin, in one place. */
  const host = {
    ctx,
    journal,
    running,
    runTimeoutMs: minutesToMs(config.runTimeoutMinutes, 30, 'error.runTimeout'),
    planMaxAgeMs: minutesToMs(config.planMaxAgeMinutes, 60, 'error.planMaxAge'),
    /**
     * `ctx.goals` opened rather than required. The goal *tool* refuses a call that did not
     * come from a human turn (`hasDirectHumanInput`), and a plugin-delivered message carries
     * this plugin's own source kind — so caption can never open a goal by asking the model to.
     * The service has no such guard, and the authority here is the person's own `/sonata-caption`
     * keystroke: the command acts for them. Declaring `goals` in `inject` would make an older
     * host that lacks it refuse to load the plugin, so it is read optionally.
     */
    goals: typeof ctx.get === 'function' ? ctx.get('goals') : undefined,
    /**
     * `ctx.subprocess` runs the gate. Read optionally like `goals`: a host without it still
     * loads the plugin, and `/sonata-caption gate` then says it cannot run rather than pretending.
     */
    subprocess: typeof ctx.get === 'function' ? ctx.get('subprocess') : undefined,
    goalRounds: config.goalRounds === undefined ? 8 : Number(config.goalRounds),
    localeNow,
    ledgerDirectory,
    designDirectory,
    translate: (locale, key) => translate(locale, key),
    deliver(agent, message) {
      try {
        agent.followup(message)
      } catch {
        /* session disposed or unavailable */
      }
    },
    runIsolatedAgent: (agent, options) => runIsolatedAgent(ctx, agent, options),
    parseReport,
    renderReport,
  }

  const commands = [
    new SessionCommand({
      name: 'sonata-simplify',
      command: 'simplify',
      descriptionKey: 'cmd.simplify',
      hintKey: 'hint.scope',
      persona: personas.simplify,
      model: config.simplifyModel,
      forceDryRun: false,
      followsPlan: true,
      structured: false,
      dryRunText: 'Produce the plan only. Change no files.',
    }, host),
    new SessionCommand({
      name: 'sonata-scrub',
      command: 'scrub',
      descriptionKey: 'cmd.scrub',
      hintKey: 'hint.scrub',
      persona: personas.scrub,
      model: config.scrubModel,
      forceDryRun: false,
      followsPlan: true,
      structured: true,
      dryRunText: 'Report only. Change no files, and never reproduce a secret in the report.',
    }, host),
    new SessionCommand({
      name: 'sonata-review',
      command: 'review',
      descriptionKey: 'cmd.review',
      hintKey: 'hint.review',
      persona: personas.review,
      model: config.reviewModel,
      forceDryRun: false,
      defaultScope: 'branch',
      structured: true,
      dryRunText: 'Report only. Change no files.',
    }, host),
    new SessionCommand({
      name: 'sonata-audit',
      command: 'audit',
      descriptionKey: 'cmd.audit',
      hintKey: 'hint.audit',
      persona: personas.audit,
      model: config.auditModel,
      // An audit has no apply path: the state table and its evidence are the
      // whole deliverable, so the mode is fixed instead of being a flag.
      forceDryRun: true,
      defaultScope: 'project',
      structured: true,
      dryRunKey: 'mode.audit',
      deliveryKey: 'audit.delivery',
    }, host),
    new SessionCommand({
      name: 'sonata-merge',
      command: 'merge',
      descriptionKey: 'cmd.merge',
      hintKey: 'hint.merge',
      persona: personas.merge,
      // Read-only by construction: the deliverable is the analysis and the plan, and a merge
      // resolved by a model without a person reading the plan is exactly the failure this
      // command exists to prevent. No apply path, like the audit.
      forceDryRun: true,
      defaultScope: 'project',
      dryRunKey: 'mode.merge',
      deliveryKey: 'merge.delivery',
      // The conflict set is computed here, from the fork point; the persona judges intent.
      // A branch-vs-branch diff answers the wrong question, so it is never asked for.
      facts: async ({ scope, cwd, signal }) => {
        try {
          return renderMergeFacts(await collectMergeFacts({ cwd, signal, ref: scope?.ref }))
        } catch (error) {
          return [
            '## Merge facts',
            '',
            `- unavailable: ${error.message}`,
            '- There is no merge in progress and no ref was given. Do not guess a baseline: ask',
            '  which ref to analyse (`/sonata-merge origin/dev`), or say the merge state is unclear.',
          ].join('\n')
        }
      },
    }, host),
    new SessionCommand({
      name: 'sonata-ask',
      command: 'ask',
      kind: 'task',
      descriptionKey: 'cmd.ask',
      hintKey: 'hint.ask',
      persona: personas.ask,
      // Never inline: the point is that the main line keeps working while this answers,
      // so it goes to a child whether or not the person typed `sub`.
      alwaysIsolated: true,
      // No apply path, and the child has no writer to apply with anyway.
      forceDryRun: true,
      defaultScope: 'project',
      dryRunKey: 'mode.ask',
      deliveryKey: 'ask.delivery',
      // Keep-only mask. No shell: one `pwsh` command writes as easily as `echo > file`,
      // which would make "read-only" a promise the persona has to keep instead of one the
      // tool set keeps. A question that needs a shell is a question for the main lane.
      allow: ['read', 'grep', 'glob'],
      validate: (rawInput, t) => (String(rawInput ?? '').trim() ? undefined : t('error.needQuestion')),
    }, host),
    new SessionCommand({
      name: 'sonata-spec',
      command: 'spec',
      kind: 'inject',
      descriptionKey: 'cmd.spec',
      hintKey: 'hint.spec',
      persona: personas.spec,
      // The change id is the model's: the person describes the need. The receipt names the tree so
      // the folder it chose can be found, and the reply has to name the id it picked.
      buildText: ({ rawInput, agent, locale, host, installed }) => {
        const cwd = agent.session?.header?.cwd
        const [word, id] = String(rawInput ?? '').trim().split(/\s+/)
        // `verify` is the closing half of the loop: after the code exists, does every scenario
        // still hold? It reads the delta, so it needs the id, not a need.
        if (word === 'verify') {
          return buildVerifyText({
            id,
            directory: specDirectory(cwd),
            personaDirectory: personas.spec.directory,
            persona: personas.spec.text,
            language: outputLanguage(locale),
          })
        }
        return buildSpecText({
          task: String(rawInput ?? '').trim(),
          directory: specDirectory(cwd),
          personaDirectory: personas.spec.directory,
          persona: personas.spec.text,
          installed,
          language: outputLanguage(locale),
        })
      },
      receipt: (rawInput, t, installed, agent) => t(installed ? 'spec.reinstalled' : 'spec.installed')
        .replace('{dir}', specDirectory(agent?.session?.header?.cwd)),
      /**
       * `archive <id>` is pure shape work: merge the delta into the base specs, then move the
       * folder. No model — a model merging a delta is a model deciding which requirement it
       * meant, and the check has already run before anything is written.
       */
      early: (rawInput, t, context) => {
        const [word, id] = String(rawInput ?? '').trim().split(/\s+/)
        if (word !== 'archive') return undefined
        if (!id) {
          // No id means bulk: every change that passes the shape check. One broken folder must not
          // block the rest — a tree with one half-written change is the normal state, and refusing
          // the batch would leave the good ones stuck forever.
          const all = archiveAll(root)
          if (!all.total) return { kind: 'error', text: t('spec.nothingToArchive') }
          const lines = []
          if (all.archived.length) {
            lines.push(t('spec.archivedAll')
              .replace('{n}', String(all.archived.length))
              .replace('{ids}', all.archived.join(', ')))
          }
          if (all.failed.length) {
            lines.push(t('spec.archiveSkipped')
              .replace('{n}', String(all.failed.length))
              .replace('{items}', all.failed.map((entry) => `${entry.id}: ${entry.problems[0]}`).join('\n- ')))
          }
          return { kind: all.archived.length ? 'success' : 'error', text: lines.join('\n\n') }
        }
        const root = specDirectory(context.agent?.session?.header?.cwd)
        const check = checkChange(root, id)
        if (!check.ok) {
          return { kind: 'error', text: t('spec.checkProblems').replace('{problems}', check.problems.join('\n- ')) }
        }
        const result = archiveChange(root, id)
        if (!result.ok) {
          return { kind: 'error', text: t('spec.archiveProblems').replace('{problems}', result.problems.join('\n- ')) }
        }
        return {
          kind: 'success',
          text: t('spec.archived')
            .replace('{id}', id)
            .replace('{files}', result.written.join(', '))
            .replace('{dir}', result.movedTo),
        }
      },
      validate: (rawInput, t) => {
        const [word, id] = String(rawInput ?? '').trim().split(/\s+/)
        if ((word === 'verify' || word === 'archive') && !id) return t('spec.needId')
        return undefined
      },
    }, host),
    new SessionCommand({
      name: 'sonata-caption',
      command: 'caption',
      kind: 'inject',
      descriptionKey: 'cmd.caption',
      hintKey: 'hint.caption',
      persona: personas.caption,
      // The two decisions a caption run makes about itself go into a system section as well as
      // the steered message: a long session compacts the message away, and losing these two
      // rules looks exactly like "it never opens a goal and never splits the work".
      systemNote: () => [
        '## Code toolkit: caption run',
        '',
        'A caption loop is installed in this session. Two decisions in it are yours, and you take',
        "them from the plan rather than from the person's wording:",
        '',
        '- **The goal.** This command already opened one for the run (`get_goal`). Do not call',
        '  `create_goal` for a second; close it with `update_goal complete` once the criteria are',
        '  proven — even if the work turned out to be a single turn.',
        '- **The wave.** When two or more ready items touch disjoint paths, each with its own gate',
        '  and more than a one-line edit, dispatch them together with `subagent` in one message.',
        '- **The collect.** Whatever you dispatch, collect in the same run with `wait_agent` before',
        '  you report. Ending while a child still works is reporting evidence you never received.',
        '- **The close.** End with `update_goal complete` once the criteria hold. A goal left open',
        '  keeps resuming the session, so close it — if a criterion cannot be proven, name it in the',
        '  ledger instead of leaving the goal hanging.',
        '',
        'The ledger under `docs/caption/` is authoritative: read it before each step, tick an item',
        'only with the entry that proves it, and keep `todo_write` mirroring it.',
      ].join('\n'),
      // The objective is the person's own task line. The command already carries the human
      // authority a goal needs; the ledger path is where the plan and criteria land.
      goalObjective: ({ rawInput }) => {
        const task = String(rawInput ?? '').trim()
        if (!task) return null
        return `${task}\n\nWork through the caption loop: the plan, the criteria and every proof go in the ledger under docs/caption/.`
      },
      // A project accumulates ledgers, and "continue the current task" stops
      // meaning anything once there are five of them. `list` and `resume <name>`
      // read the ledger directory before anything is injected.
      validate: (rawInput, t, { agent, host }) => {
        const { mode, name } = splitCaptionInput(rawInput)
        if (mode !== 'resume' && mode !== 'gate') return null
        const ledgers = listLedgers(host.ledgerDirectory(agent?.session?.header?.cwd))
        if (!ledgers.length) return t('caption.noLedgers')
        const resolved = resolveLedger(name || (mode === 'gate' ? ledgers[0]?.slug : ''), ledgers)
        if (resolved.ledger) {
          // The gate is a command the ledger names; without that line there is nothing to run.
          if (mode === 'gate' && !gateCommandOf(resolved.ledger)) return t('caption.gateNoCommand')
          return null
        }
        const names = resolved.matches ?? ledgers
        const head = resolved.error === 'ambiguous'
          ? t('caption.ambiguousLedger').replace('{name}', name || '—')
          : t('caption.unknownLedger').replace('{name}', name || '—')
        return `${head}\n${names.map((ledger) => `- ${ledger.slug}`).join('\n')}`
      },
      /**
       * `gate` is the one sub-command that does work: the plugin runs the ledger's `- Gate:` line
       * through `ctx.subprocess`, writes the exit code back, and delivers the output. It has to
       * settle immediately, so the run goes to the same single-flight slot the isolated runs use.
       */
      early: (rawInput, t, { agent, host }) => {
        const { mode, name } = splitCaptionInput(rawInput)
        if (mode === 'list') {
          const directory = host.ledgerDirectory(agent?.session?.header?.cwd)
          const ledgers = listLedgers(directory)
          if (!ledgers.length) return { kind: 'success', text: t('caption.listEmpty').replace('{dir}', directory) }
          return {
            kind: 'success',
            text: [
              t('caption.listHead').replace('{dir}', directory),
              ...ledgers.map((ledger, index) => `${index + 1}. ${describeLedger(ledger, t)}`),
              '',
              t('caption.listHint'),
            ].join('\n'),
          }
        }
        if (mode !== 'gate') return null
        return runCaptionGate({ agent, t, host, name })
      },
      buildText: ({ rawInput, agent, locale, host, installed }) => {
        const cwd = agent.session?.header?.cwd
        const directory = host.ledgerDirectory(cwd)
        const { mode, name, task } = splitCaptionInput(rawInput)
        const ledger = mode === 'resume' ? resolveLedger(name, listLedgers(directory)).ledger : undefined
        const head = ['# Caption loop', '']
        if (ledger) {
          head.push(
            `Task: continue the ledger at ${ledger.path}. Read its head and the last two entries first, then take the next step. That file is the memory of this run — do not start a new one.`,
            `Ledger: ${ledger.path}`,
          )
        } else {
          head.push(`Task: ${mode === 'task' && task ? task : '继续当前会话正在进行的任务：先读台账，再决定下一步。'}`)
        }
        if (cwd) head.push(`Working directory: ${cwd}`)
        head.push(`Ledger directory: ${directory}`)
        head.push(`Reference directory: ${personas.caption.directory}`)
        // The protocol is already in this conversation; repeating it only adds a
        // second copy for the agent to disagree with.
        const body = installed
          ? 'The caption protocol is already installed earlier in this conversation. Continue under it: read the ledger head first, then take one step and prove it.'
          : personas.caption.text
        return [...head, '', body, '', outputLanguage(locale)].join('\n')
      },
      receipt: (rawInput, t, installed, agent) => {
        const { mode, name } = splitCaptionInput(rawInput)
        const directory = ledgerDirectory(agent?.session?.header?.cwd)
        if (mode === 'resume') {
          const ledger = resolveLedger(name, listLedgers(directory)).ledger
          return t('caption.resumed').replace('{path}', ledger?.path ?? directory)
        }
        return t(installed ? 'caption.reinstalled' : 'caption.installed').replace('{dir}', directory)
      },
    }, host),
    new SessionCommand({
      name: 'sonata-product',
      command: 'product',
      kind: 'inject',
      descriptionKey: 'cmd.product',
      hintKey: 'hint.product',
      persona: personas.product,
      buildText: ({ rawInput, agent, locale, host, installed }) => {
        const cwd = agent.session?.header?.cwd
        const { tier, task } = resolveDesignInput(rawInput)
        return buildDesignText({
          tier,
          task,
          cwd,
          directory: host.designDirectory(cwd),
          personaDirectory: personas.product.directory,
          persona: personas.product.text,
          installed,
          language: outputLanguage(locale),
        })
      },
      receipt: (rawInput, t, installed, agent) => t(installed ? 'product.reinstalled' : 'product.installed')
        .replace('{dir}', designDirectory(agent?.session?.header?.cwd)),
    }, host),
    new SessionCommand({
      name: 'sonata-pua',
      kind: 'inject',
      descriptionKey: 'cmd.pua',
      hintKey: 'hint.pua',
      persona: personas.pua,
      early: (rawInput, t) => (String(rawInput ?? '').trim() === 'list'
        ? { kind: 'success', text: flavorList(t('pua.list')) }
        : null),
      buildText: ({ rawInput, locale }) => buildPua(resolveFlavor(rawInput), personas.pua.text, outputLanguage(locale)),
      receipt: (rawInput, t) => t('pua.installed').replace('{flavor}', resolveFlavor(rawInput).label),
    }, host),
    new SessionCommand({
      name: 'sonata-status',
      kind: 'local',
      descriptionKey: 'cmd.status',
      run: async ({ agent, t, host: h }) => {
        // One identity for both the running slot and the journal record, so the
        // status shown matches the key the run actually registered under.
        const key = sessionKey(agent)
        const entry = key ? h.running.get(key) : undefined
        if (entry) return { kind: 'success', text: `${t('status.running')}${entry.label}` }

        const record = key ? await h.journal.read(key).catch(() => undefined) : undefined
        if (!record) {
          // The artifact outlives the session: a ledger in this project is a run this project
          // had, even when this session's journal never saw it start.
          const ledgers = listLedgers(h.ledgerDirectory(agent?.session?.header?.cwd))
          if (ledgers.length) return { kind: 'success', text: `${t('status.ledgersOnly')}${ledgerSummary(agent, h, t)}` }
          return { kind: 'success', text: t('status.none') }
        }

        // An injected protocol leaves no run behind: its record has no scope and
        // no mode, and printing those fields raw produced "最近一次：undefined ·
        // undefined". caption also has a ledger to point at.
        const ledgers = record.command === 'caption' ? ledgerSummary(agent, h, t) : ''
        if (record.state === 'running') return { kind: 'success', text: `${t('status.interrupted')}${ledgers}` }
        if (record.state === 'installed') {
          const text = t('status.installed').replace('{command}', record.command ?? '')
          return { kind: 'success', text: `${text}${ledgers}` }
        }

        const run = [record.scope, record.mode].filter(Boolean).join(' · ')
        if (record.state === 'submitted') {
          return { kind: 'success', text: `${t('status.submitted')}${run}${ledgers}` }
        }
        return { kind: 'success', text: `${t('status.last')}${run}\n\n${record.result ?? ''}${ledgers}` }
      },
    }, host),
    new SessionCommand({
      name: 'sonata-cancel',
      kind: 'local',
      descriptionKey: 'cmd.cancel',
      run: ({ agent, t, host: h }) => {
        const key = sessionKey(agent)
        const entry = key ? h.running.get(key) : undefined
        if (!entry) return { kind: 'success', text: t('cancel.none') }
        entry.controller.abort()
        return { kind: 'success', text: t('cancel.done') }
      },
    }, host),
  ]

  for (const command of commands) command.register(ctx)
}

/**
 * The surface each role is allowed to have: tools it can see, paths it may write, whether it can
 * dispatch further, and the skills it may load.
 *
 * Enforcement is partial and the doc says so: `tools` masks a spawned child (the same path as
 * `allow`), while an in-session (`inject`) command keeps the session's own tool set — the plugin
 * cannot narrow the host session it is injecting into. `writes` and `spawns` are asserted here so
 * a role that claims to be read-only has to stay read-only in the table too.
 */
export const SURFACE = {
  'sonata-review': { tools: ['read', 'grep', 'glob', 'bash', 'write'], writes: ['<cwd>/**'], spawns: false, skills: [] },
  'sonata-simplify': { tools: ['read', 'grep', 'glob', 'bash', 'write'], writes: ['<cwd>/**'], spawns: false, skills: [] },
  'sonata-scrub': { tools: ['read', 'grep', 'glob', 'write'], writes: ['<cwd>/**'], spawns: false, skills: [] },
  'sonata-audit': { tools: ['read', 'grep', 'glob'], writes: [], spawns: false, skills: [] },
  'sonata-merge': { tools: ['read', 'grep', 'glob', 'bash'], writes: [], spawns: false, skills: [] },
  'sonata-ask': { tools: ['read', 'grep', 'glob'], writes: [], spawns: false, skills: [] },
  'sonata-spec': { tools: ['read', 'grep', 'glob', 'write'], writes: ['docs/spec/**'], spawns: false, skills: [] },
  'sonata-product': { tools: ['read', 'grep', 'glob', 'write'], writes: ['docs/design/**'], spawns: false, skills: ['ui-design'] },
  'sonata-caption': { tools: ['read', 'grep', 'glob', 'bash', 'write', 'subagent', 'wait_agent', 'todo_write'], writes: ['<cwd>/**'], spawns: true, skills: [] },
  'sonata-pua': { tools: [], writes: [], spawns: false, skills: [] },
  'sonata-status': { tools: [], writes: [], spawns: false, skills: [] },
  'sonata-cancel': { tools: [], writes: [], spawns: false, skills: [] },
}