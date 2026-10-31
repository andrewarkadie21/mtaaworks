"""
MtaaWorks matching engine: baseline evaluation.

Loads the hand-authored dataset, makes a fixed stratified 70/30 split of the
client requests, then scores each method on how well it ranks the correct
skill category for each request.

Methods:
  - TF-IDF word-level and character-level baselines (keyword-based)
  - Pretrained multilingual sentence-embedding models, used as-is (no fine-tuning)

Run from the ml-service folder (venv active):
    python evaluate_baselines.py                     # TF-IDF + MiniLM + mE5-small
    python evaluate_baselines.py --models none       # TF-IDF only (no downloads)
    python evaluate_baselines.py --models minilm e5 labse
"""
import argparse
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import train_test_split

SEED = 42
DATA_FILE = Path("data/mtaaworks_dataset.xlsx")
OUT_DIR = Path("results")

# name -> (Hugging Face model id, text prefix required by the model, if any)
EMBEDDING_MODELS = {
    "minilm": ("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2", ""),
    "e5": ("intfloat/multilingual-e5-small", "query: "),
    "labse": ("sentence-transformers/LaBSE", ""),
}


def load_data():
    profiles = pd.read_excel(DATA_FILE, sheet_name="Worker Profiles").iloc[:, :4]
    profiles.columns = ["profile_id", "category", "text", "language"]
    requests = pd.read_excel(DATA_FILE, sheet_name="Client Requests").iloc[:, :4]
    requests.columns = ["request_id", "category", "language", "text"]

    profiles = profiles.dropna(subset=["text"]).reset_index(drop=True)
    requests = requests.dropna(subset=["text"]).reset_index(drop=True)
    profiles["text"] = profiles["text"].astype(str).str.strip()
    requests["text"] = requests["text"].astype(str).str.strip()
    return profiles, requests


def validate(profiles, requests):
    """Print warnings about problems that would silently hurt the evaluation."""
    problems = []
    allowed_extra = set("\u2019\u2018\u201c\u201d\u2013\u2014\u2026")
    for df, label in ((profiles, "profile"), (requests, "request")):
        id_col = df.columns[0]
        for _, row in df.iterrows():
            odd = sorted({c for c in row["text"] if ord(c) > 127 and c not in allowed_extra})
            if odd:
                problems.append(
                    f"{row[id_col]}: unusual character(s) {odd} "
                    f"(often a look-alike letter from another alphabet; retype the word)"
                )
    dup = requests[requests["text"].str.lower().duplicated(keep=False)]
    if len(dup):
        problems.append("Duplicate requests: " + ", ".join(dup["request_id"]))
    if len(profiles) != 50:
        problems.append(f"Expected 50 profiles, found {len(profiles)}")
    if len(requests) != 200:
        problems.append(f"Expected 200 requests, found {len(requests)}")
    bad_lang = set(requests["language"]) - {"English", "Swahili", "Sheng"}
    if bad_lang:
        problems.append(f"Unexpected request language labels: {bad_lang}")
    bad_plang = set(profiles["language"].dropna()) - {"en", "sw", "mixed"}
    if bad_plang:
        problems.append(f"Unexpected profile language labels: {bad_plang}")
    if problems:
        print("DATA CHECK: please look at these before trusting the results")
        for p in problems:
            print("  -", p)
        print()
    else:
        print("DATA CHECK: OK\n")


def make_split(requests):
    """Stratified 70/30 split by category and language. Saved so it never changes."""
    n_eval = int(round(len(requests) * 0.30))
    strata = requests["category"] + "|" + requests["language"]
    train, evl = train_test_split(
        requests, test_size=n_eval, stratify=strata, random_state=SEED
    )
    train = train.sort_index()
    evl = evl.sort_index()
    OUT_DIR.mkdir(exist_ok=True)
    Path("data").mkdir(exist_ok=True)
    train.to_csv("data/train_requests.csv", index=False)
    evl.to_csv("data/eval_requests.csv", index=False)
    return train, evl


def category_scores(sim, profile_categories, categories):
    """Score each category as the best similarity among its worker profiles."""
    cols = []
    for cat in categories:
        mask = (profile_categories == cat).values
        cols.append(sim[:, mask].max(axis=1))
    return np.stack(cols, axis=1)  # shape: (n_requests, n_categories)


def rank_metrics(cat_scores, true_cats, categories):
    cat_index = {c: i for i, c in enumerate(categories)}
    order = np.argsort(-cat_scores, axis=1)
    ranks = []
    for row, true in zip(order, true_cats):
        ranks.append(int(np.where(row == cat_index[true])[0][0]) + 1)
    ranks = np.array(ranks)
    return {
        "top1": float((ranks == 1).mean()),
        "top3": float((ranks <= 3).mean()),
        "mrr": float((1.0 / ranks).mean()),
    }, ranks


def tfidf_similarity(profiles, train, requests, analyzer, ngram_range):
    # IDF is fitted on profiles + training requests only (never on eval requests).
    vec = TfidfVectorizer(
        analyzer=analyzer, ngram_range=ngram_range, lowercase=True, sublinear_tf=True
    )
    vec.fit(pd.concat([profiles["text"], train["text"]]))
    p = vec.transform(profiles["text"])
    r = vec.transform(requests["text"])
    return (r @ p.T).toarray()  # rows are L2-normalised, so this is cosine


def embedding_similarity(profiles, requests, model_id, prefix):
    from sentence_transformers import SentenceTransformer

    model = SentenceTransformer(model_id)
    p = model.encode(
        [prefix + t for t in profiles["text"]],
        normalize_embeddings=True,
        show_progress_bar=False,
    )
    r = model.encode(
        [prefix + t for t in requests["text"]],
        normalize_embeddings=True,
        show_progress_bar=False,
    )
    return r @ p.T


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", nargs="*", default=["minilm", "e5"],
                    help="embedding models to run: minilm e5 labse, or 'none'")
    args = ap.parse_args()
    chosen = [] if args.models == ["none"] else args.models

    profiles, requests = load_data()
    validate(profiles, requests)
    categories = sorted(profiles["category"].unique())
    print(f"Profiles: {len(profiles)}   Requests: {len(requests)}   Categories: {len(categories)}")

    train, evl = make_split(requests)
    print(f"Split -> train: {len(train)}   eval (held out): {len(evl)}\n")

    all_req = requests.copy()
    eval_idx = evl.index.values

    methods = {}
    methods["TF-IDF (word)"] = tfidf_similarity(profiles, train, all_req, "word", (1, 2))
    methods["TF-IDF (char 3-5)"] = tfidf_similarity(profiles, train, all_req, "char_wb", (3, 5))
    for key in chosen:
        model_id, prefix = EMBEDDING_MODELS[key]
        print(f"Loading {model_id} ...")
        methods[f"{key} (zero-shot)"] = embedding_similarity(profiles, all_req, model_id, prefix)

    rows, lang_rows = [], []
    for name, sim in methods.items():
        cs = category_scores(sim, profiles["category"], categories)
        m_eval, _ = rank_metrics(cs[eval_idx], all_req.loc[eval_idx, "category"], categories)
        m_all, ranks_all = rank_metrics(cs, all_req["category"], categories)
        rows.append({
            "method": name,
            "top1_eval60": m_eval["top1"], "top3_eval60": m_eval["top3"], "mrr_eval60": m_eval["mrr"],
            "top1_all200": m_all["top1"], "top3_all200": m_all["top3"], "mrr_all200": m_all["mrr"],
        })
        for lang in sorted(all_req["language"].unique()):
            mask = (all_req["language"] == lang).values
            lang_rows.append({"method": name, "language": lang,
                              "n": int(mask.sum()),
                              "top1": float((ranks_all[mask] == 1).mean())})

    res = pd.DataFrame(rows)
    lang = pd.DataFrame(lang_rows).pivot(index="method", columns="language", values="top1")
    res.to_csv(OUT_DIR / "baseline_results.csv", index=False)
    lang.to_csv(OUT_DIR / "baseline_results_by_language.csv")

    pd.set_option("display.width", 200)
    print("\n=== Overall (60 held-out requests, and all 200 for the zero-shot methods) ===")
    print(res.round(3).to_string(index=False))
    print("\n=== Top-1 accuracy by request language (all 200 requests) ===")
    print(lang.round(3).to_string())
    print(f"\nSaved: {OUT_DIR / 'baseline_results.csv'}, {OUT_DIR / 'baseline_results_by_language.csv'}")


if __name__ == "__main__":
    main()
