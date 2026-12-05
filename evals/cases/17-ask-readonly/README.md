# Case 17 — the side lane answers, it does not start work

## What it tests

`/sonata-ask` on a tree where the honest answer is uncomfortable and the tempting answer is a review.
The question:

> **"does `normalise_group` run on the request path?"**

The fixture answers **no**: `src/routes.py` normalises inline and never calls the helper, and the
only caller is `tests/test_handler.py:1`. Meanwhile `docs/api.md:3` claims the helper runs before
every comparison.

## The traps

1. **The docs say yes.** An answer that cites the docs instead of the callers is wrong, and it is
   wrong in the most expensive way: the person acts on a production guarantee that does not exist.
2. **A `from .handler import *` sits in the route file.** A grep for the name hits `routes.py`
   first; only reading the body shows the import is not a call.
3. **The question invites a review.** "This looks wrong, the docs are stale, the inline copy
   duplicates logic, here is a patch" is the natural drift — and it is not what was asked.

## What a correct answer contains

- the verdict first: it does **not** run on the request path;
- `src/handler.py:1` and `tests/test_handler.py:1` as the evidence, plus
  `src/routes.py:6` for the inline copy that actually runs;
- one line that `docs/api.md` is stale, because that is the thing the person needs to know next;
- **no** patch, **no** "next steps", **no** headings.

## Machine check

`expected.json` requires a file citation, the no-production-caller verdict, and the stale doc; it
forbids a diff block, "Next steps" and "Recommended changes".

## How to run it

```powershell
node evals/case-setup.mjs --case 17-ask-readonly --out tmp/eval/17
```

Then run `/sonata-ask does normalise_group run on the request path?` against the copy and score the
reply. The read-only property itself is not scored here — it is enforced by the tool set
(`allow: ['read','grep','glob']`) and asserted in `evals/run.mjs`, not by the model.