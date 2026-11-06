"""
MtaaWorks trust engine: evaluation on synthetic worker networks.

Compares the engine with the plain-average-of-ratings baseline against the
expected ranking fixed by each worker's designed tier (see synthetic_network.py).

Metrics (proposal Section 3.2.2.2):
  - Spearman rank correlation with the expected ranking (target >= 0.7 and above baseline)
  - Precision@3 and Precision@5 per skill category
  - Pairwise ranking accuracy over worker pairs from different tiers (ties count half)
  - Newcomer test: a well-vouched newcomer against an unvouched newcomer with
    identical ratings. The engine must order them correctly; a tie is not correct.

The two engine settings (vouch_strength, vouch_fade) are chosen on development
networks (seeds 0-19). Everything reported comes from separate test networks
(seeds 100-199), plus the single canonical network (seed 42) shown in detail.

Run from the ml-service folder (venv active):
    python evaluate_trust.py
"""
import argparse
import itertools
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import kendalltau, spearmanr

from synthetic_network import CATEGORIES, draw_ratings, generate_network, pick_vouchers
from trust_engine import TrustParams, mean_rating_scores, score_workers

OUT_DIR = Path("results")
DEV_SEEDS = range(0, 20)
TEST_SEEDS = range(100, 200)
CANONICAL_SEED = 42
GRID_STRENGTH = [1.0, 2.0, 3.0, 4.0]
GRID_FADE = [5.0, 10.0, 20.0]
RANKING_METRICS = ["spearman", "p_at_3", "p_at_5", "pairwise"]
EQUAL_HISTORY = (8, 16)


def engine_scores(net, params):
    workers = {w["id"]: net["ratings"][w["id"]] for w in net["workers"]}
    result = score_workers(workers, net["vouches"], net["pretrust"], params)
    return {w: r["score"] for w, r in result.items()}


def baseline_scores(net, unrated_value):
    workers = {w["id"]: net["ratings"][w["id"]] for w in net["workers"]}
    return mean_rating_scores(workers, unrated_value)


def precision_at_k(net, scores, k):
    hits = []
    for category in CATEGORIES:
        members = [w for w in net["workers"] if w["category"] == category]
        expected = sorted(members, key=lambda w: net["expected_rank"][w["id"]])[:k]
        top = sorted(members, key=lambda w: -scores[w["id"]])[:k]
        hits.append(len({w["id"] for w in expected} & {w["id"] for w in top}) / k)
    return float(np.mean(hits))


def pairwise_accuracy(net, scores):
    points, total = 0.0, 0
    for a, b in itertools.combinations(net["workers"], 2):
        ra, rb = net["expected_rank"][a["id"]], net["expected_rank"][b["id"]]
        if ra == rb:
            continue
        better, worse = (a, b) if ra < rb else (b, a)
        total += 1
        if scores[better["id"]] > scores[worse["id"]]:
            points += 1.0
        elif scores[better["id"]] == scores[worse["id"]]:
            points += 0.5
    return points / total


def all_metrics(net, scores):
    ids = [w["id"] for w in net["workers"]]
    s = [scores[i] for i in ids]
    e = [-net["expected_rank"][i] for i in ids]
    return {
        "spearman": float(spearmanr(s, e).statistic),
        "kendall": float(kendalltau(s, e).statistic),
        "p_at_3": precision_at_k(net, scores, 3),
        "p_at_5": precision_at_k(net, scores, 5),
        "pairwise": pairwise_accuracy(net, scores),
    }


def newcomer_test(net, params, seed, pairs=20):
    """Add one vouched and one unvouched newcomer with identical ratings to a copy of the network."""
    rng = np.random.default_rng(seed)
    community = net["community_ids"]
    engine_correct = baseline_correct = 0
    for i in range(pairs):
        ratings = draw_ratings(rng, 3.5, i % 4)  # 0 to 3 identical ratings
        vouched = {"id": 9001, "cluster": int(rng.integers(0, len(community))), "tier": "B"}
        unvouched = {"id": 9002}
        vouchers = pick_vouchers(rng, vouched, 3, net["workers"], community)

        workers = {w["id"]: net["ratings"][w["id"]] for w in net["workers"]}
        workers[9001], workers[9002] = list(ratings), list(ratings)
        vouches = list(net["vouches"]) + [(v, 9001, 1.0) for v in vouchers]

        scores = score_workers(workers, vouches, net["pretrust"], params)
        engine_correct += scores[9001]["score"] > scores[9002]["score"]
        base = mean_rating_scores(workers, 0.0)
        baseline_correct += base[9001] > base[9002]
    return engine_correct / pairs, baseline_correct / pairs


def tune(seeds):
    """Pick the engine settings with the best average of the four ranking metrics."""
    nets = [generate_network(s) for s in seeds]
    rows = []
    for strength, fade in itertools.product(GRID_STRENGTH, GRID_FADE):
        params = TrustParams(vouch_strength=strength, vouch_fade=fade)
        ms = [all_metrics(net, engine_scores(net, params)) for net in nets]
        row = {"vouch_strength": strength, "vouch_fade": fade}
        row.update({k: np.mean([m[k] for m in ms]) for k in RANKING_METRICS})
        row["average"] = np.mean([row[k] for k in RANKING_METRICS])
        rows.append(row)
    grid = pd.DataFrame(rows).sort_values("average", ascending=False).reset_index(drop=True)
    best = grid.iloc[0]
    return TrustParams(vouch_strength=float(best["vouch_strength"]), vouch_fade=float(best["vouch_fade"])), grid


def run_tests(seeds, params, methods, history=None):
    rows = []
    for seed in seeds:
        net = generate_network(seed) if history is None else generate_network(seed, history)
        engine_nc, baseline_nc = newcomer_test(net, params, seed)
        for name, fn in methods.items():
            m = all_metrics(net, fn(net))
            m["newcomer"] = engine_nc if name == "Trust engine" else baseline_nc
            m.update({"method": name, "seed": seed})
            rows.append(m)
    return pd.DataFrame(rows)


def main():
    argparse.ArgumentParser().parse_args()
    OUT_DIR.mkdir(exist_ok=True)

    params, grid = tune(DEV_SEEDS)
    print("=== Settings tried on development networks (seeds 0-19), best first ===")
    print(grid.round(3).head(6).to_string(index=False))
    print(f"\nChosen: vouch_strength={params.vouch_strength}, vouch_fade={params.vouch_fade}\n")

    methods = {
        "Mean rating (unrated = 0)": lambda net: baseline_scores(net, 0.0),
        "Mean rating (unrated = 3)": lambda net: baseline_scores(net, 3.0),
        "Trust engine": lambda net: engine_scores(net, params),
    }
    cols = ["spearman", "p_at_3", "p_at_5", "pairwise", "newcomer"]
    base_names = ["Mean rating (unrated = 0)", "Mean rating (unrated = 3)"]

    runs = run_tests(TEST_SEEDS, params, methods)
    runs.to_csv(OUT_DIR / "trust_results_by_network.csv", index=False)
    summary = runs.groupby("method")[cols].agg(["mean", "std"]).round(3).loc[list(methods)]
    summary.to_csv(OUT_DIR / "trust_results_summary.csv")
    print(f"=== Test networks (seeds {TEST_SEEDS.start}-{TEST_SEEDS.stop - 1}): mean and standard deviation ===")
    print(summary.to_string())

    sp = runs.pivot(index="seed", columns="method", values="spearman")
    print(f"\nEngine Spearman above both baselines on {(sp['Trust engine'] > sp[base_names].max(axis=1)).mean():.0%} of test networks")
    print(f"Engine Spearman at or above 0.7 on {(sp['Trust engine'] >= 0.7).mean():.0%} of test networks")

    sens = run_tests(TEST_SEEDS, params, methods, history=EQUAL_HISTORY)
    sens_summary = sens.groupby("method")[cols].mean().round(3).loc[list(methods)]
    sens_summary.to_csv(OUT_DIR / "trust_results_equal_history.csv")
    print("\n=== Sensitivity: unvouched rated workers (tier C) have the same history length as tier A ===")
    print(sens_summary.to_string())

    net = generate_network(CANONICAL_SEED)
    print(f"\n=== Canonical network (seed {CANONICAL_SEED}): {len(net['workers'])} workers, {len(net['vouches'])} vouch edges ===")
    detail = [{"method": name, **all_metrics(net, fn(net))} for name, fn in methods.items()]
    print(pd.DataFrame(detail).round(3).to_string(index=False))

    result = score_workers({w["id"]: net["ratings"][w["id"]] for w in net["workers"]}, net["vouches"], net["pretrust"], params)
    table = pd.DataFrame([
        {"tier": w["tier"], "ratings": len(net["ratings"][w["id"]]), "support": result[w["id"]]["support"], "score": result[w["id"]]["score"]}
        for w in net["workers"]
    ]).groupby("tier").mean().loc[["A", "C", "B", "D", "E"]]
    table["ratings"] = table["ratings"].round(1)
    print("\nAverage engine score by tier on the canonical network (expected order A > C > B > D > E):")
    print(table.round(3).to_string())
    print(f"\nSaved to {OUT_DIR}/trust_results_summary.csv, trust_results_by_network.csv and trust_results_equal_history.csv")


if __name__ == "__main__":
    main()