"""
MtaaWorks trust engine: collusion test.

Attack: five new workers form a ring and vouch for each other (20 vouches), with no
ratings. A few established workers are then persuaded to give genuine vouches to ONE
ring member, so trust can flow in. We look at the other four ring members, who have no
vouch from outside the ring, and compare them with an honest newcomer who has three
independent vouches. A robust engine scores those four close to an unvouched newcomer
(0.5) and well below the honest newcomer.

Run from the ml-service folder (venv active):
    python evaluate_collusion.py
"""
from pathlib import Path

import numpy as np
import pandas as pd

from synthetic_network import generate_network, pick_vouchers
from trust_engine import TrustParams, score_workers

RING = [9101, 9102, 9103, 9104, 9105]
HONEST = 9201
TEST_SEEDS = range(100, 200)
OUT_DIR = Path("results")


def attack(seed, params, infiltrating):
    net = generate_network(seed)
    rng = np.random.default_rng(seed)
    workers = {w["id"]: net["ratings"][w["id"]] for w in net["workers"]}
    vouches = list(net["vouches"])
    for node in RING + [HONEST]:
        workers[node] = []
    for a in RING:
        for b in RING:
            if a != b:
                vouches.append((a, b, 1.0))
    established = [w["id"] for w in net["workers"] if w["tier"] == "A"]
    for voucher in rng.choice(established, size=infiltrating, replace=False) if infiltrating else []:
        vouches.append((int(voucher), RING[0], 1.0))
    target = {"id": HONEST, "cluster": int(rng.integers(0, 5)), "tier": "B"}
    for voucher in pick_vouchers(rng, target, 3, net["workers"], net["community_ids"]):
        vouches.append((voucher, HONEST, 1.0))

    scores = score_workers(workers, vouches, net["pretrust"], params)
    ring_outsiders = np.mean([scores[r]["score"] for r in RING[1:]])
    return ring_outsiders, scores[HONEST]["score"]


def main():
    OUT_DIR.mkdir(exist_ok=True)
    rows = []
    for damping in (0.15, TrustParams().damping):
        params = TrustParams(damping=damping)
        for infiltrating in (0, 1, 3):
            results = [attack(seed, params, infiltrating) for seed in TEST_SEEDS]
            ring = np.array([r[0] for r in results])
            honest = np.array([r[1] for r in results])
            rows.append({
                "damping": damping,
                "outside_vouches_into_ring": infiltrating,
                "ring_members_without_outside_vouch": round(ring.mean(), 3),
                "honest_vouched_newcomer": round(honest.mean(), 3),
                "ring_beats_honest": f"{np.mean(ring > honest):.0%}",
            })
    table = pd.DataFrame(rows)
    table.to_csv(OUT_DIR / "trust_results_collusion.csv", index=False)
    print(f"Unvouched newcomer scores 0.500. Test networks: seeds {TEST_SEEDS.start}-{TEST_SEEDS.stop - 1}.\n")
    print(table.to_string(index=False))
    print(f"\nEngine default damping is {TrustParams().damping}; 0.15 is shown for comparison.")


if __name__ == "__main__":
    main()