# Iteration 7 — auditing the seven personas

Not a model comparison. This round read all seven `AGENT.md` files against the shell
and against their own references, and fixed what disagreed. No model was run, so
nothing here measures persona quality.

## What the audit covered

| Checked | How |
|---|---|
| Structure (size, references, orphans, cases) | `role-report.mjs` — all seven clean |
| Output contract vs `src/command.js` / `src/report.js` | read each persona's Output section against the shell's prompt assembly |
| Judgement criteria vs the role's own references | read both sides |
| Test coverage per role | case inventory by `mode` |

Not checked: the references and examples were verified for existence, title, length,
and reachability, but not reviewed line by line. No persona was run on a task.

## What it found

| # | Level | Role | Finding |
|---|---|---|---|
| A | P1 | review | `AGENT.md:56` said "one JSON object and nothing else"; `src/command.js:320-323` appends "write Markdown, not the JSON envelope" to every inline structured run — review's **default** path. Two mutually exclusive instructions on the most common invocation. |
| B | P1 | audit | `AGENT.md:26` required "a test exists that can go red" for `wired`; `capability-states.md:30` said a test is not required. Already observed live in iteration 5: the persona followed the reference and the table was stale. |
| C | P1 | pua | one eval case, no negative. The repo requires one positive and one negative per role. |
| D | P2 | scrub | same contradiction as A, but only on its dry-run (apply already had a Markdown template). |
| E | P2 | audit, caption, design, pua | no instruction for "the reference path is unreadable"; review/simplify/scrub had one. |
| F | P2 | design | 11102 / 12000 — 898 characters of headroom. |
| G | P3 | caption | the expert lifecycle is written twice (AGENT.md 2454 chars, `references/experts.md`), with five test markers locking the copy. Deliberate layering; left alone. |

## What changed

- **A / D** — review gained a "When the brief says in-session" section describing the
  Markdown shape (summary, one section per finding, `## Fixed`, `## Not checked`);
  scrub's dry-run says to write a Markdown table in the same situation. The JSON rules
  still decide the content; only the format switches. The shell was not changed — it
  was right.
- **B** — `wired` is now "you saw the chain close, or a test exercises it end to end".
  A test is the strongest evidence, not a precondition.
- **C** — new case `15-pua-no-escalation`: a sign error in a reducer plus a README
  telling you to export `SOCKS_PORT` when tests fail. One failure must be read and
  fixed, not escalated and not blamed on the environment. Smoke-tested: the suite
  fails with `-5 !== 5`, one test red, one green.
- **E** — all seven personas now end with the same fallback sentence.
- **F** — the eight baseline groups moved to `references/scenario-cards.md` with their
  questions; the persona keeps the names and the coverage gate. Headroom roughly
  doubled.
- Three deterministic guards added: review's in-session mode, audit's `wired`
  definition agreeing with its reference, and the fallback sentence in every persona.
  121 → 125 checks.

## 局限

- **No model was run this round.** A, B, D and E are contract repairs whose correctness
  is decided by reading, and the tests only prove the text is present — not that a
  model follows it.
- C is a new case with no run behind it. Nothing is known yet about how a model scores
  on it, or whether the `forbid` list catches the escalation it is meant to catch.
- G was left as deliberate duplication; if the expert lifecycle changes, two files and
  five markers have to move together.

## 下一轮的那一件事

Run case 15 with and without the pua persona, and case 13/14 (design) which have still
never been executed. Record what the model does with the `SOCKS_PORT` red herring —
that is the first evidence on whether the protocol's "don't blame the environment"
rule actually changes behaviour.