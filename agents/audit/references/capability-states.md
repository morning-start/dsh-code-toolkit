# The five states, in detail

Source: adapted from the local skill `scenario-driven-product-design`
(`references/audit-and-evidence.md`), user-authored, no upstream licence; rewritten
for this plugin's output contract. The state names are that skill's 通/半/假/断/无.

The summary in `AGENT.md` is enough to label an obvious row. This file is for the
rows that sit between two states, which is where an audit is worth reading.

## Choosing between two neighbouring states

**`fake` vs `missing`.** The difference is a claim, not code. If a doc, a comment,
a changelog, a menu label, or a test asserts the capability and the production
chain is absent, it is `fake` — the cost is that somebody is counting on it. If
nothing claims it, it is `missing`, and it is design's material rather than a
defect. Never downgrade a false claim to `missing`: that erases the very thing the
audit found.

**`half` vs `broken`.** Both have a real entry point. Ask whether the missing part
is *absent* or *present but wrong*: a handler that was never called from anywhere
is `half`; a handler that is called, with the wrong argument or behind an early
return, is `broken`. `half` means "wire it"; `broken` means "repair the flow".

**`half` vs `fake`.** Is there production code that *does the job*? A handler with
logic and a test, reachable only through nothing, is `half`. A stub that returns
`{ ok: true }`, or an exported function nothing imports, is `fake` — no work
exists behind the claim.

**`wired` vs `half`.** One test decides most cases: is there a test that goes red
when you break the chain? No test is not automatically `half` — a small project can
be honestly wired without one — but it does mean you must have seen the chain
yourself, and if you did not, the state is unverified rather than `wired`.

**`broken` vs a normal bug.** A bug in a path that runs is review material. `broken`
is reserved for the capability being unreachable or permanently wrong: the branch
that always returns early, the state that never leaves `draft`, the queue consumer
that was never registered.

## Granularity: what counts as one capability

A capability is a unit a person would ask for and could be told "yes" or "no"
about. Choose the level where the answer is meaningful:

- Too coarse: "the editor". Every project has a dozen states inside it.
- Too fine: "the save icon". Its state is the state of "save a document".
- Right: "save a document locally", "share a document with a teammate", "restore a
  deleted document".

Two signs you have split it wrongly:

- **Two rows always share a state.** They are one capability; merge them.
- **One row needs "except".** It is two capabilities; split it (the exception is
  where the states differ).

Contexts that share a handler but differ in an entry point are separate rows only
when they can independently fail — a command and its keyboard shortcut share the
same chain, so they are one row; a desktop app and its mobile client do not.

## What a state is not

- **Not a priority.** A `fake` capability nobody wants is still `fake`; the design
  decides whether it is worth building. Do not encode "important" into the state.
- **Not a measure of quality.** `wired` says the chain closes, not that the code
  is good.
- **Not permanent.** Record the evidence you have now. The next audit re-labels;
  that is the point of a fixed vocabulary.

## The five searches that decide the label

Do these in order. Each one narrows the state without needing to read the whole tree
twice:

1. **Production directories**, symbol only — exclude tests and comments. A hit here
   means the code exists; it says nothing about reachability.
2. **Test directories**, same symbol. If the only caller is a test, the capability is
   `fake` or `half` no matter how green the suite is — the test is exercising the
   module, not the feature.
3. **The entry module / registration table**, by name. This is where `fake` and
   `half` separate: present in the table with a real handler is `half` at worst;
   absent from every registration path is `fake`.
4. **Walk the entry**: control or command → handler → interface call. An empty
   callback or a handler that returns success without calling anything is `broken`
   even though every name exists.
5. **Run the real path once** if you can. Only this turns the other four into
   `wired`; without it the ceiling is "the chain looks closed".

Comments and docs are not searched as evidence at any step. A name in a comment is
not a caller; that is the specific artefact `fake` describes.

## Recording the trail

Each row needs the first absent link, not the last one you looked at. If the entry
point is missing, say that and stop — do not also report the missing interface,
because there is nothing yet for an interface to serve. A row whose evidence is the
*furthest* link reads as a design note; a row whose evidence is the *first* absent
link reads as a defect.