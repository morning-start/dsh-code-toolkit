# A report that made the decision obvious

Real shape, two sides of a data warehouse service. Names changed, structure kept.

## Baseline

Fork point `849ce15` (12-03). Ours `dff5091` (15 files), theirs `17dbcda` (23 files).
Shared: 6 files, all of them under `src/services/{ipc,amm}/flows/`.

## Intent, side by side

| Ours | Theirs |
| --- | --- |
| Abstracted how rows reach the database: `batch_read` pushes the filter down, `append_batch` stamps framework fields. Concern: **read/write mechanics**. | Rebuilt task infrastructure (Redis monitor, POST heartbeat, new document-analysis endpoint) **and** renamed the result-table columns from document ids to data versions. Concerns: **task infra**, **result-table vocabulary**. |

Twenty-three files against fifteen, and the overlap is one concern meeting one concern:

> their **column names**, our **how the row is assembled**.

No trade-off to make. Three files conflicted; in each, take their names and keep our structure.

## Shared files

| file | verdict | decision |
| --- | --- | --- |
| `amm_task_clean.py` | conflict — same lines | their `amm_version`, our `stamp` dict |
| `ipc_init_cluster.py` | conflict — same lines | drop both doc ids, add their `amm_raw_card_version`, keep `stamp` |
| `ipc_cross_cluster.py` | conflict — contexts overlap | their placeholder field names, our list comprehension |
| `amm_task_cluster.py` | auto-merge, confirm semantics | they changed one entry of `CARD_COLS`; our writer reads that list. Confirm the renamed column is what our stamp writes |
| `sds_amm_attach.py` | auto-merge, confirm semantics | same check on the new async path |
| `config/app-dev.yaml` | auto-merge, confirm semantics | different keys on both sides; both stay |

## Disjoint

9 files ours, 17 theirs — untouched.

## Not a git problem

Their commit changed the columns in **code only**: `docs/` is gitignored in that repository, so
the DDL, the view and the field table never moved. Three follow-ups after the merge: two
`ALTER`s, one view rewrite, one doc table. Without this section the merge would have looked
finished and the next deploy would have failed on an unknown column.

## Sequence

Resolve the three conflicts (names from theirs, structure from ours) → run the gate → DDL and
view → docs. The gate is after the conflict resolution because the column rename is what breaks it.

---

Why this one worked: every decision is one sentence, and the sentence names **both intents**. A
reader who disagrees can point at the sentence, not at a wall of diff.