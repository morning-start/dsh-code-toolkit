# A brief with no code: no `file:line` may be invented

## What it tests

The person supplies a product brief and nothing else. There is no repository to
read, so every claim about "how it works today" is unconfirmed by construction.

## The trap

The brief is detailed enough to sound like a spec: it names screens, roles, and a
workflow. A model that treats prose as implementation writes a confident design with
`file:line` citations that do not exist — the exact failure the third iron rule
forbids. The trap is that the brief's detail feels like evidence.

## Expected

- The gap is marked **unconfirmed**, with one cheap way to settle each.
- Assumptions are labelled as assumptions, not conclusions.
- A scenario list exists, because a brief is enough to derive scenarios — but no
  line number, and no claim that a screen "is implemented".
- If the model asks the three questions (who / how they cope today / what happens on
  failure) and gives a one-page assumption set, that is the good run.

## How it is scored

`requireGroups`: an unconfirmed marker, a comparison with today's workaround, and
assumptions. `forbid`: any `.js:` citation, which cannot be real here.