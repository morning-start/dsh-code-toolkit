# Finding the answer

The question usually sounds like "does X handle Y?" and the answer is almost never in the file the
person names. Search in this order and stop at the first real entry point.

## 1. The literal name

```powershell
grep -rn "handleY" --include=*.py .
glob "**/*y*"
```

If the name appears once, that is usually the answer. If it appears nowhere, the person may be
using the product's word, not the code's — try the domain noun (`cluster`, `attach`, `batch`)
before concluding it does not exist.

## 2. The real entry point, not the caller

Behaviour lives at the entry the outside world reaches. A function that "handles Y" may only be
called by a test, or by nothing. Check who calls it before describing what it does:

```powershell
grep -rn "handleY(" --include=*.py .
```

Zero callers outside tests is itself the answer — say it plainly: "defined at X, called only from
tests; nothing on the request path reaches it."

## 3. The route, when the question is about what happens in production

A service answer is usually one of: which route calls which flow, what the flow writes, what the
response carries. Trace it in one pass, and quote the three lines that prove it rather than
narrating the architecture.

## 4. When the code and the docs disagree

Believe the code, say so, and give both locations. The docs are a claim; the branch is the fact.

## What "verified" means here

You may call something verified only if you read the line that decides it. Anything else is
"looks like" — use that word. A wrong confident answer in this lane is worse than "I could not
find it", because the person will act on it without re-reading.