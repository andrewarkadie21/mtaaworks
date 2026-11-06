"""
Synthetic worker network for evaluating the trust engine.

50 workers in 5 skill categories and 5 community clusters. Each worker is given
one of five designed trust tiers, which fixes the expected ranking in advance:

  tier  description                         expected rank (1 = most trustworthy)
  A     highly vouched and highly rated     1
  C     unvouched but highly rated          2
  B     highly vouched but new and unrated  3
  D     unvouched and newly registered      4
  E     vouched but poorly rated            5

Per category: 3 x A, 2 x C, 2 x B, 1 x D, 2 x E. Top-3 therefore means "the A
workers" and top-5 means "the A and C workers", so Precision@3 and @5 have no ties.
"""
import numpy as np

CATEGORIES = ["plumbing", "electrical", "carpentry", "cleaning", "painting"]
N_CLUSTERS = 5
PER_CATEGORY = {"A": 3, "C": 2, "B": 2, "D": 1, "E": 2}
EXPECTED_RANK = {"A": 1, "C": 2, "B": 3, "D": 4, "E": 5}
IN_VOUCHES = {"A": (3, 5), "B": (3, 5), "E": (2, 3), "C": (0, 1), "D": (0, 1)}  # [low, high)
VOUCHER_WEIGHT = {"A": 4.0, "C": 2.0, "B": 1.0, "E": 1.0, "D": 0.25}
COMMUNITY_BASE_ID = 101  # one community figure per cluster: ids 101..105


def draw_ratings(rng, mean, n):
    return [int(np.clip(round(rng.normal(mean, 0.7)), 1, 5)) for _ in range(n)]


def pick_vouchers(rng, target, count, workers, community_ids, exclude=()):
    """Choose who vouches for `target`: mostly their own cluster, sometimes a community figure."""
    chosen = []
    for _ in range(count):
        if rng.random() < 0.2:
            voucher = community_ids[target["cluster"]]
        else:
            same = rng.random() < 0.8
            pool = [
                w for w in workers
                if w["id"] != target["id"]
                and w["id"] not in chosen and w["id"] not in exclude
                and ((w["cluster"] == target["cluster"]) == same)
            ] or [w for w in workers if w["id"] != target["id"] and w["id"] not in chosen]
            weights = np.array([VOUCHER_WEIGHT[w["tier"]] for w in pool])
            voucher = pool[rng.choice(len(pool), p=weights / weights.sum())]["id"]
        if voucher not in chosen:
            chosen.append(voucher)
    return chosen


def generate_network(seed, unvouched_history=(4, 9)):
    """unvouched_history: how many ratings an unvouched but highly rated (tier C) worker has.

    Tier A workers have 8 to 15 ratings. Tier C defaults to a shorter history (4 to 8),
    because workers outside the vouching network tend to be newer. Pass (8, 16) to give
    both tiers the same history length.
    """
    rng = np.random.default_rng(seed)

    workers = []
    wid = 1
    for category in CATEGORIES:
        for tier, count in PER_CATEGORY.items():
            for _ in range(count):
                workers.append({"id": wid, "category": category, "tier": tier, "cluster": 0})
                wid += 1
    clusters = np.repeat(np.arange(N_CLUSTERS), len(workers) // N_CLUSTERS)
    rng.shuffle(clusters)
    for worker, cluster in zip(workers, clusters):
        worker["cluster"] = int(cluster)

    community_ids = {c: COMMUNITY_BASE_ID + c for c in range(N_CLUSTERS)}

    ratings = {}
    for w in workers:
        if w["tier"] in ("A", "C"):
            low, high = (8, 16) if w["tier"] == "A" else unvouched_history
            ratings[w["id"]] = draw_ratings(rng, float(np.clip(rng.normal(4.5, 0.2), 4.0, 4.9)), int(rng.integers(low, high)))
        elif w["tier"] == "E":
            ratings[w["id"]] = draw_ratings(rng, float(np.clip(rng.normal(2.0, 0.3), 1.2, 2.8)), int(rng.integers(8, 16)))
        else:
            ratings[w["id"]] = []

    vouches = []
    for w in workers:
        low, high = IN_VOUCHES[w["tier"]]
        count = int(rng.integers(low, high))
        for voucher in pick_vouchers(rng, w, count, workers, community_ids):
            vouches.append((voucher, w["id"], 1.0))

    return {
        "workers": workers,
        "ratings": ratings,
        "vouches": vouches,
        "pretrust": {cid: 1.0 for cid in community_ids.values()},
        "community_ids": community_ids,
        "expected_rank": {w["id"]: EXPECTED_RANK[w["tier"]] for w in workers},
    }