from .handler import *  # noqa: F401,F403  (imported for the helper below, not for the route)

# The route does not call normalise_group: it normalises inline, because the value it
# receives is already trusted (it comes from a validated payload).
def route_cluster(body):
    group = body["cluster_group"].strip().upper()
    return {"cluster_group": group}