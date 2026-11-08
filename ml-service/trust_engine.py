"""
MtaaWorks trust engine.

Turns two kinds of evidence about a worker into one score between 0 and 1:

  1. Propagated trust from the vouch graph. This adapts EigenTrust
     (Kamvar et al., 2003): trust starts at pre-trusted nodes (community
     figures, and clients at a reduced weight) and flows along vouch edges,
     so a vouch from a well-trusted person is worth more than one from a
     stranger.
  2. Direct ratings, held in a Beta distribution. A worker with few ratings is
     pulled towards the neutral prior instead of being over- or under-rated,
     and the vouch evidence fades as real ratings accumulate.

The engine is stateless: Laravel sends the vouches and ratings, and gets the
scores back. Nothing here touches a database.
"""
from dataclasses import dataclass

import numpy as np
from scipy.stats import beta as beta_dist


@dataclass(frozen=True)
class TrustParams:
    # Share of trust that returns to pre-trusted nodes at every step. 0.5 limits how much a
    # ring of workers vouching for each other can amplify one genuine vouch (see
    # evaluate_collusion.py); the classic EigenTrust value of 0.15 lets a ring leak trust.
    damping: float = 0.5
    # The two settings below were chosen on development networks by evaluate_trust.py.
    vouch_strength: float = 1.0  # lambda: how many "ratings" a fully supported worker's vouches are worth
    vouch_fade: float = 20.0     # kappa: vouch influence is halved after this many ratings
    ci_level: float = 0.8        # width of the reported credible interval


def propagate_trust(node_ids, edges, pretrust, damping=0.5, tol=1e-10, max_iter=500):
    """EigenTrust-style global trust. Returns {node_id: trust}, summing to 1.

    edges: iterable of (voucher_id, vouched_id, weight). Each voucher's outgoing
    weights are normalised, so vouching for many people dilutes each vouch.
    pretrust: {node_id: weight}. If it is empty, trust is anchored uniformly.
    """
    ids = list(node_ids)
    index = {node: i for i, node in enumerate(ids)}
    n = len(ids)
    if n == 0:
        return {}

    p = np.zeros(n)
    for node, weight in pretrust.items():
        if node in index and weight > 0:
            p[index[node]] += weight
    p = p / p.sum() if p.sum() > 0 else np.full(n, 1.0 / n)

    c = np.zeros((n, n))
    for voucher, vouched, weight in edges:
        if voucher == vouched or voucher not in index or vouched not in index:
            continue
        c[index[voucher], index[vouched]] += weight
    row_sums = c.sum(axis=1)
    for i in range(n):
        c[i] = c[i] / row_sums[i] if row_sums[i] > 0 else p  # no outgoing vouches: fall back to p

    t = p.copy()
    for _ in range(max_iter):
        nxt = (1 - damping) * (c.T @ t) + damping * p
        done = np.abs(nxt - t).sum() < tol
        t = nxt
        if done:
            break
    return {node: float(t[index[node]]) for node in ids}


def confidence_label(evidence):
    return "low" if evidence < 3 else "medium" if evidence < 10 else "high"


def score_workers(workers, vouches, pretrust=None, params=TrustParams()):
    """Score every worker.

    workers: {worker_id: [ratings from 1 to 5]}
    vouches: list of (voucher_id, vouched_id, weight)
    pretrust: {node_id: weight} for community figures and (smaller) for clients
    Returns {worker_id: {score, support, lower, upper, evidence, confidence}}.
    """
    if not workers:
        return {}
    pretrust = pretrust or {}
    node_ids = set(workers) | set(pretrust)
    for voucher, vouched, _ in vouches:
        node_ids.update((voucher, vouched))

    trust = propagate_trust(sorted(node_ids), vouches, pretrust, params.damping)

    vouched_ids = {b for a, b, w in vouches if a != b and w > 0}
    mean_trust = np.mean([trust[w] for w in workers])
    results = {}
    for worker, ratings in workers.items():
        # How strongly the graph supports this worker, scaled against an average worker.
        # A worker nobody has vouched for gets no support, whatever the pre-trust setting.
        if worker in vouched_ids and mean_trust > 0:
            support = 1 - np.exp(-trust[worker] / mean_trust)
        else:
            support = 0.0

        r = np.asarray(ratings, dtype=float)
        x = (r - 1) / 4                                   # a rating of 1..5 becomes 0..1
        n = len(r)
        fade = params.vouch_fade / (params.vouch_fade + n)
        alpha = 1 + x.sum() + params.vouch_strength * support * fade
        beta_ = 1 + (1 - x).sum()

        low, high = beta_dist.interval(params.ci_level, alpha, beta_)
        evidence = alpha + beta_ - 2
        results[worker] = {
            "score": float(alpha / (alpha + beta_)),
            "support": float(support),
            "lower": float(low),
            "upper": float(high),
            "evidence": float(evidence),
            "confidence": confidence_label(evidence),
        }
    return results


def mean_rating_scores(workers, unrated_value=0.0):
    """The baseline: a plain average of ratings, with no vouches and no confidence adjustment."""
    return {w: (float(np.mean(r)) if len(r) else unrated_value) for w, r in workers.items()}