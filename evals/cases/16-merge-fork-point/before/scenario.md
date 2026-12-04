We keep a tiny repository here so the scenario is reproducible in one minute.

```
git init scratch && cd scratch
cp ../base.py app.py   && git add . && git commit -m "base"
git checkout -b side-b && cp ../theirs.py app.py && git commit -am "b: rename the column"
git checkout -    && cp ../ours.py app.py   && git commit -am "ours: add the writer"
git merge side-b     # conflict, and the interesting part is why
```

The scenario is the one from a real merge: two sides, one shared file, and the interesting part
is not the conflict marker — it is that the two intents contradict each other. Theirs renamed a
column; ours just started writing it. Git reports one conflict, and the analysis has to say
**which intent survives and where the other one goes**, not just which lines to keep.