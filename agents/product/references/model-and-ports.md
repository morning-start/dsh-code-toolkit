# Models, ports, and the decisions that outlive them

Source: adapted from the local skill `scenario-driven-product-design`
(`references/model-and-ports.md`), user-authored, no upstream licence; condensed to
the six actions and the three ownership questions.

The feature tree answers "what to build". This file answers "split into which
pieces, who owns each, and what moves when a piece is swapped". Use it once the
feature table exists and you still cannot say which file or table each field lives
in.

## Six judgement actions

| Action | Trigger | Move |
| --- | --- | --- |
| **Downgrade a mechanism** | something "obviously must exist" | Ask what threat it prevents. If the threat is not real here, cut it. |
| **Merge concepts** | the same rule is written twice | Lift it to a shared primitive; leave only the slice below |
| **Split a concept** | one word needs an "except" | Split into two words: fact vs request, location vs asset, stored vs view |
| **Downgrade the contract** | "strictly correct" is impossible | List two or three options, pick one, and **change the contract text** — no old wording left behind |
| **Inference to fact** | relying on a host or third party "as documented" | Write the smallest probe that answers several questions at once |
| **Reverse lookup** | adding any field, contract, case, or port | Where does the value come from? What enforces it? Which feature needs it? Why now? |

The reverse lookup is the one to run on yourself at the end of every design. A field
with no upstream port and no consumer is a field that will rot.

## Model or port: three questions

Ownership decides, not convenience:

- **We define what is valid for it** → it is a model. Validate it here, name it
  here.
- **We only borrow the capability** → it is a port. Define the smallest interface
  this product needs, not the vendor's.
- **It is only the shape of external data** → translate in an adapter. Do not model
  it, and do not let it leak past the adapter.

**Do the reversible thing first.** A choice with a wide blast radius and no clear
answer becomes a port: you can change the implementation without touching the
design. "We swapped the backend three times and the design moved one file" is the
only argument for a port that holds.

## Two products that get skipped

**The closed-set catalogue.** Every name a contract cites — event types, error
codes, capability states — is registered in exactly one place with its trigger
condition. Scattered in use sites, no one ever discovers that one action writes two
events, or that two codes mean the same thing.

**The decision table.**

```markdown
| D  | Decision | Impact | Supersedes |
|---|---|---|---|
| D7 | plans are approved by a different role | approval route, permission matrix | — |
| D9 | approval may be delegated | D7's owner check | D7 |
```

Changing your mind opens a new row that names what it replaces. Editing the old row
in place destroys the only record of why the current design looks like this.

## Pitfalls worth naming

- A port added "for flexibility" with no second implementation and no plan for one.
- A model of someone else's payload, which then spreads through your code.
- An invariant that exists only as a sentence: no failure code, no test that can go
  red.
- A closed set that grows per feature and is never re-read as a whole.
- A decision remembered in conversation instead of the table, so the next round
  re-decides it differently.
- A probe that was never run, with the design built on "the docs say so".

Every invariant in a design needs a failure code and one test that fails when it is
violated. An invariant with only wording is a hope.