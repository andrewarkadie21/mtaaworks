"""
MtaaWorks matching engine: fine-tuning multilingual-e5-small on the training requests.

What this script does, in order:
  1. Loads the dataset and the SAVED train/eval split (data/train_requests.csv and
     data/eval_requests.csv), so the split is identical to evaluate_baselines.py.
  2. Chooses the number of training epochs with 5-fold cross-validation INSIDE the
     140 training requests. The 60 evaluation requests are not touched in this step.
  3. Chooses the hybrid weight (fine-tuned model + character TF-IDF) on the
     out-of-fold scores from step 2, so the weight is also chosen without the eval set.
  4. Fine-tunes one final model on all 140 training requests with those settings.
  5. Evaluates ONCE on the 60 held-out requests and compares with the zero-shot
     model and the current hybrid. Results are saved in results/.

How the model learns:
  Each training request is paired with each worker profile in its correct category
  (140 requests x 5 profiles = 700 pairs). In every batch the model is pushed to make
  a request more similar to its own profile than to the other profiles in the batch
  (in-batch negatives). Profiles from the SAME category are never used as negatives,
  because they are correct answers too.

Run from the ml-service folder (venv active). It needs the same packages as
evaluate_baselines.py (sentence-transformers, torch, scikit-learn, pandas, openpyxl):
    python finetune_matcher.py                 # full run (cross-validation + final model)
    python finetune_matcher.py --max-epochs 3  # shorter cross-validation
    python finetune_matcher.py --skip-cv --epochs 2 --weight 0.6   # reuse known settings

The fine-tuned model is saved in models/e5-small-mtaaworks/ (about 470 MB).
Do NOT commit that folder to Git; it is listed in .gitignore.
"""
import argparse
import random
import time
from pathlib import Path

import numpy as np
import pandas as pd
import torch
import torch.nn.functional as F
from sklearn.model_selection import StratifiedKFold

from evaluate_baselines import (
    load_data,
    category_scores,
    rank_metrics,
    tfidf_similarity,
    zscore_rows,
)

SEED = 42
BASE_MODEL = "intfloat/multilingual-e5-small"
PREFIX = "query: "            # same prefix as the zero-shot evaluation
OUT_DIR = Path("results")
MODEL_DIR = Path("models/e5-small-mtaaworks")
CHECK_QUERY = "My toilet is blocked need someone to come look"   # test case TC-13 / defect D-04


# --------------------------------------------------------------------------- helpers
def set_seed(seed):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)


def load_split(requests):
    """Return the saved train/eval split as index arrays into `requests`."""
    train_ids = set(pd.read_csv("data/train_requests.csv")["request_id"])
    eval_ids = set(pd.read_csv("data/eval_requests.csv")["request_id"])
    if train_ids & eval_ids:
        raise SystemExit("Train and eval files overlap - stop and check the data folder.")
    ids = requests["request_id"]
    train_idx = requests.index[ids.isin(train_ids)].values
    eval_idx = requests.index[ids.isin(eval_ids)].values
    if len(train_idx) != len(train_ids) or len(eval_idx) != len(eval_ids):
        raise SystemExit("Some request IDs in the split files are missing from the dataset.")
    return train_idx, eval_idx


def load_model(model_id, device):
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer(model_id, device=device)


def encode(model, texts, batch_size=32):
    model.eval()
    with torch.no_grad():
        return model.encode([PREFIX + t for t in texts], batch_size=batch_size,
                            normalize_embeddings=True, show_progress_bar=False)


def embed_scores(model, profiles, req_texts, categories):
    """Category scores (n_requests x n_categories): best cosine among each category's profiles."""
    p = encode(model, profiles["text"].tolist())
    r = encode(model, list(req_texts))
    return category_scores(r @ p.T, profiles["category"], categories)


def make_pairs(req_rows, profiles):
    """Every (request, profile-of-the-same-category) pair."""
    pairs = []
    for _, r in req_rows.iterrows():
        for _, p in profiles[profiles["category"] == r["category"]].iterrows():
            pairs.append((r["text"], p["text"], r["category"]))
    return pairs


def train_epoch(model, optimizer, pairs, batch_size, temperature, device):
    """One pass over the pairs with in-batch negatives (same-category items masked out)."""
    model.train()
    order = np.random.permutation(len(pairs))
    total, steps = 0.0, 0
    for start in range(0, len(order), batch_size):
        batch = [pairs[i] for i in order[start:start + batch_size]]
        if len(batch) < 2:
            continue
        reqs = [PREFIX + b[0] for b in batch]
        profs = [PREFIX + b[1] for b in batch]
        cats = [b[2] for b in batch]

        def emb(texts):
            # `preprocess` replaced `tokenize` in newer sentence-transformers; support both.
            prep = getattr(model, "preprocess", None) or model.tokenize
            feats = prep(texts)
            feats = {k: (v.to(device) if torch.is_tensor(v) else v) for k, v in feats.items()}
            return F.normalize(model(feats)["sentence_embedding"], dim=-1)

        a, p = emb(reqs), emb(profs)
        logits = a @ p.T / temperature
        same = torch.tensor([[ci == cj for cj in cats] for ci in cats], device=device)
        eye = torch.eye(len(batch), dtype=torch.bool, device=device)
        logits = logits.masked_fill(same & ~eye, float("-inf"))
        loss = F.cross_entropy(logits, torch.arange(len(batch), device=device))

        optimizer.zero_grad()
        loss.backward()
        optimizer.step()
        total += loss.item()
        steps += 1
    return total / max(steps, 1)


def fine_tune(model_id, pairs, epochs, args, device, after_epoch=None):
    """Fine-tune a fresh copy of the base model. `after_epoch(model, e)` runs after each epoch."""
    set_seed(SEED)
    model = load_model(model_id, device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=0.01)
    if after_epoch:
        after_epoch(model, 0)                     # epoch 0 = zero-shot, for reference
    for e in range(1, epochs + 1):
        t = time.time()
        loss = train_epoch(model, optimizer, pairs, args.batch_size, args.temperature, device)
        print(f"      epoch {e}: loss {loss:.4f}  ({time.time() - t:.0f}s)")
        if after_epoch:
            after_epoch(model, e)
    return model


def choose_weight(cs_emb, cs_char, true_cats, categories):
    """Embedding weight 0..1 with the best Top-1 (ties: MRR, then the smaller weight)."""
    best = None
    for w in np.round(np.linspace(0.0, 1.0, 11), 1):
        mixed = w * zscore_rows(cs_emb) + (1 - w) * zscore_rows(cs_char)
        m, _ = rank_metrics(mixed, true_cats, categories)
        key = (round(m["top1"], 4), round(m["mrr"], 4))
        if best is None or key > best[0]:
            best = (key, float(w))
    return best[1]


# --------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=BASE_MODEL, help="base model id or local path")
    ap.add_argument("--max-epochs", type=int, default=5, help="largest epoch count tried in CV")
    ap.add_argument("--folds", type=int, default=5)
    ap.add_argument("--lr", type=float, default=2e-5)
    ap.add_argument("--batch-size", type=int, default=16)
    ap.add_argument("--temperature", type=float, default=0.05)
    ap.add_argument("--skip-cv", action="store_true", help="use --epochs and --weight instead of CV")
    ap.add_argument("--epochs", type=int, default=2)
    ap.add_argument("--weight", type=float, default=0.6)
    args = ap.parse_args()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    OUT_DIR.mkdir(exist_ok=True)
    profiles, requests = load_data()
    categories = sorted(profiles["category"].unique())
    train_idx, eval_idx = load_split(requests)
    train = requests.loc[train_idx]
    true_cats = requests["category"]
    print(f"Device: {device}   Train: {len(train_idx)}   Eval (held out): {len(eval_idx)}")
    print(f"Settings: lr={args.lr} batch={args.batch_size} temperature={args.temperature}\n")

    # Character TF-IDF, fitted on profiles + training requests only (as in evaluate_baselines.py)
    char_all = category_scores(
        tfidf_similarity(profiles, train, requests, "char_wb", (3, 5)),
        profiles["category"], categories)

    # ---------------------------------------------------------------- 1. cross-validation
    if args.skip_cv:
        best_epochs, best_w = args.epochs, args.weight
        print(f"Skipping CV: epochs={best_epochs}, weight={best_w}\n")
    else:
        print(f"Step 1: {args.folds}-fold cross-validation on the 140 training requests")
        skf = StratifiedKFold(n_splits=args.folds, shuffle=True, random_state=SEED)
        strata = (train["category"] + "|" + train["language"]).values
        oof = {e: np.zeros((len(train), len(categories))) for e in range(args.max_epochs + 1)}
        oof_char = np.zeros((len(train), len(categories)))
        for f, (tr, va) in enumerate(skf.split(train, strata), 1):
            print(f"   fold {f}/{args.folds}: train {len(tr)}, validate {len(va)}")
            # Character TF-IDF for this fold is fitted without the fold's validation requests
            oof_char[va] = category_scores(
                tfidf_similarity(profiles, train.iloc[tr], train.iloc[va], "char_wb", (3, 5)),
                profiles["category"], categories)
            pairs = make_pairs(train.iloc[tr], profiles)

            def record(model, e, va=va):
                oof[e][va] = embed_scores(model, profiles, train.iloc[va]["text"], categories)

            fine_tune(args.model, pairs, args.max_epochs, args, device, after_epoch=record)

        cv_rows = []
        train_true = train["category"].reset_index(drop=True)
        for e in range(args.max_epochs + 1):
            m, _ = rank_metrics(oof[e], train_true, categories)
            w = choose_weight(oof[e], oof_char, train_true, categories)
            mixed = w * zscore_rows(oof[e]) + (1 - w) * zscore_rows(oof_char)
            mh, _ = rank_metrics(mixed, train_true, categories)
            cv_rows.append({"epochs": e, "cv_top1": m["top1"], "cv_mrr": m["mrr"],
                            "hybrid_weight": w, "cv_hybrid_top1": mh["top1"], "cv_hybrid_mrr": mh["mrr"]})
        cv = pd.DataFrame(cv_rows)
        cv.to_csv(OUT_DIR / "finetune_cv.csv", index=False)
        print("\nCross-validation results (out-of-fold, training requests only):")
        print(cv.round(3).to_string(index=False))

        # Epochs: best CV Top-1 of the fine-tuned model alone (ties: MRR, then fewer epochs).
        tuned = cv[cv["epochs"] > 0].copy()
        tuned["key"] = list(zip(tuned["cv_top1"].round(4), tuned["cv_mrr"].round(4), -tuned["epochs"]))
        best = tuned.loc[tuned["key"].idxmax()]
        best_epochs, best_w = int(best["epochs"]), float(best["hybrid_weight"])
        print(f"\nChosen: epochs={best_epochs}, hybrid weight on the fine-tuned model={best_w}\n")

    # ---------------------------------------------------------------- 2. final model
    print(f"Step 2: fine-tuning the final model on all {len(train)} training requests")
    final = fine_tune(args.model, make_pairs(train, profiles), best_epochs, args, device)
    MODEL_DIR.parent.mkdir(exist_ok=True)
    final.save(str(MODEL_DIR))
    print(f"   saved to {MODEL_DIR}\n")

    # ---------------------------------------------------------------- 3. one evaluation on eval60
    print("Step 3: evaluating once on the 60 held-out requests")
    set_seed(SEED)
    zero = load_model(args.model, device)
    zs_all = embed_scores(zero, profiles, requests["text"], categories)
    ft_all = embed_scores(final, profiles, requests["text"], categories)

    # Current production hybrid: zero-shot e5 + char TF-IDF, weight chosen on train140 (as before)
    zs_w = choose_weight(zs_all[train_idx], char_all[train_idx], true_cats.loc[train_idx], categories)
    methods = {
        "TF-IDF (char 3-5)": char_all,
        "e5 zero-shot": zs_all,
        f"hybrid e5 zero-shot + char (w={zs_w:.1f})": zs_w * zscore_rows(zs_all) + (1 - zs_w) * zscore_rows(char_all),
        f"e5 fine-tuned ({best_epochs} epochs)": ft_all,
        f"hybrid e5 fine-tuned + char (w={best_w:.1f})": best_w * zscore_rows(ft_all) + (1 - best_w) * zscore_rows(char_all),
    }

    rows, lang_rows, preds = [], [], []
    ev_true = true_cats.loc[eval_idx]
    for name, cs in methods.items():
        m, ranks = rank_metrics(cs[eval_idx], ev_true, categories)
        rows.append({"method": name, "top1_eval60": m["top1"], "top3_eval60": m["top3"], "mrr_eval60": m["mrr"]})
        langs = requests.loc[eval_idx, "language"].values
        for lang in ("English", "Swahili", "Sheng"):
            mask = langs == lang
            lang_rows.append({"method": name, "language": lang, "n": int(mask.sum()),
                              "top1": float((ranks[mask] == 1).mean())})
        top = np.array(categories)[np.argmax(cs[eval_idx], axis=1)]
        for rid, t, p, rk in zip(requests.loc[eval_idx, "request_id"], ev_true, top, ranks):
            preds.append({"method": name, "request_id": rid, "true": t, "predicted": p, "rank_of_true": int(rk)})

    res = pd.DataFrame(rows)
    lang = pd.DataFrame(lang_rows).pivot(index="method", columns="language", values="top1")
    res.to_csv(OUT_DIR / "finetune_results.csv", index=False)
    lang.to_csv(OUT_DIR / "finetune_results_by_language_eval60.csv")
    pd.DataFrame(preds).to_csv(OUT_DIR / "finetune_eval_predictions.csv", index=False)

    pd.set_option("display.width", 200)
    print("\n=== Held-out evaluation (60 requests, never used for training or choosing settings) ===")
    print(res.round(3).to_string(index=False))
    print("\n=== Top-1 by language on the 60 held-out requests (20 per language) ===")
    print(lang.round(3).to_string())

    # ---------------------------------------------------------------- 4. the live test case
    print(f'\n=== Rank of Plumbing for: "{CHECK_QUERY}" ===')
    q = pd.Series([CHECK_QUERY])
    q_char = category_scores(tfidf_similarity(profiles, train, pd.DataFrame({"text": q}), "char_wb", (3, 5)),
                             profiles["category"], categories)
    q_zs = embed_scores(zero, profiles, q, categories)
    q_ft = embed_scores(final, profiles, q, categories)
    check = {
        "e5 zero-shot": q_zs,
        "hybrid zero-shot": zs_w * zscore_rows(q_zs) + (1 - zs_w) * zscore_rows(q_char),
        "e5 fine-tuned": q_ft,
        "hybrid fine-tuned": best_w * zscore_rows(q_ft) + (1 - best_w) * zscore_rows(q_char),
    }
    for name, cs in check.items():
        order = [categories[i] for i in np.argsort(-cs[0])]
        print(f"   {name:<20} Plumbing ranked {order.index('Plumbing') + 1}  (top: {order[0]})")

    print(f"\nSaved: {OUT_DIR / 'finetune_results.csv'}, {OUT_DIR / 'finetune_results_by_language_eval60.csv'},")
    print(f"       {OUT_DIR / 'finetune_eval_predictions.csv'}" + ("" if args.skip_cv else f", {OUT_DIR / 'finetune_cv.csv'}"))


if __name__ == "__main__":
    main()
