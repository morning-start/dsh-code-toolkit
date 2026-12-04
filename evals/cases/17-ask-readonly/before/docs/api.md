# cluster_group

Incoming `cluster_group` values are normalised by `src/handler.py:normalise_group` before any
comparison, so a caller may send ` gt001 ` and get `GT001` back.