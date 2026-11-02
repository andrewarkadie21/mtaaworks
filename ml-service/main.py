"""
MtaaWorks ML service.

POST /match  {"text": "..."}  ->  ranked skill categories for a job request.

Method: a hybrid of two scorers, mixed with a weight chosen on the training
split of the dataset (see evaluate_baselines.py):
  1. zero-shot multilingual-e5-small cosine similarity to the worker profiles
  2. character n-gram TF-IDF cosine similarity to the same profiles
Each scorer rates a category by its best-matching profile. Each request's ten
category scores are z-scored per scorer, then mixed with EMBEDDING_WEIGHT.
The returned score is only meaningful for ordering, not as a probability.
"""
from contextlib import asynccontextmanager
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer
from sklearn.feature_extraction.text import TfidfVectorizer

MODEL_ID = "intfloat/multilingual-e5-small"
PREFIX = "query: "
EMBEDDING_WEIGHT = 0.6  # chosen on the 140 training requests

DATA_DIR = Path(__file__).parent / "data"
DATA_FILE = DATA_DIR / "mtaaworks_dataset.xlsx"
TRAIN_FILE = DATA_DIR / "train_requests.csv"

state = {}


def zscore(values):
    std = values.std()
    return (values - values.mean()) / (std if std > 0 else 1.0)


def category_scores(sims, profile_categories, categories):
    """Best similarity among each category's worker profiles."""
    return np.array([sims[profile_categories == c].max() for c in categories])


@asynccontextmanager
async def lifespan(app: FastAPI):
    profiles = pd.read_excel(DATA_FILE, sheet_name="Worker Profiles").iloc[:, :4]
    profiles.columns = ["profile_id", "category", "text", "language"]
    profiles = profiles.dropna(subset=["text"]).reset_index(drop=True)
    profiles["text"] = profiles["text"].astype(str).str.strip()

    # TF-IDF vocabulary: profiles + training requests (the same as in evaluation).
    fit_texts = list(profiles["text"])
    if TRAIN_FILE.exists():
        fit_texts += list(pd.read_csv(TRAIN_FILE)["text"].astype(str).str.strip())
    else:
        print(f"WARNING: {TRAIN_FILE} not found; TF-IDF is fitted on profiles only.")
    tfidf = TfidfVectorizer(
        analyzer="char_wb", ngram_range=(3, 5), lowercase=True, sublinear_tf=True
    )
    tfidf.fit(fit_texts)

    model = SentenceTransformer(MODEL_ID)
    embeddings = model.encode(
        [PREFIX + t for t in profiles["text"]], normalize_embeddings=True
    )

    state["model"] = model
    state["embeddings"] = embeddings
    state["tfidf"] = tfidf
    state["tfidf_profiles"] = tfidf.transform(profiles["text"])
    state["profile_categories"] = profiles["category"].values
    state["categories"] = sorted(profiles["category"].unique())
    yield
    state.clear()


app = FastAPI(title="MtaaWorks ML service", lifespan=lifespan)


class MatchRequest(BaseModel):
    text: str


@app.get("/")
def read_root():
    return {
        "status": "MtaaWorks ML service is running",
        "method": f"hybrid e5 + char TF-IDF (embedding weight {EMBEDDING_WEIGHT})",
    }


@app.post("/match")
def match(req: MatchRequest):
    text = req.text.strip()
    if not text:
        raise HTTPException(status_code=422, detail="text must not be empty")

    categories = state["categories"]
    profile_categories = state["profile_categories"]

    query = state["model"].encode([PREFIX + text], normalize_embeddings=True)[0]
    emb_scores = category_scores(state["embeddings"] @ query, profile_categories, categories)

    request_vec = state["tfidf"].transform([text])
    tfidf_sims = (request_vec @ state["tfidf_profiles"].T).toarray()[0]
    tfidf_scores = category_scores(tfidf_sims, profile_categories, categories)

    mixed = EMBEDDING_WEIGHT * zscore(emb_scores) + (1 - EMBEDDING_WEIGHT) * zscore(tfidf_scores)

    results = [
        {
            "category": category,
            "score": round(float(mixed[i]), 4),
            "embedding_score": round(float(emb_scores[i]), 4),
            "tfidf_score": round(float(tfidf_scores[i]), 4),
        }
        for i, category in enumerate(categories)
    ]
    results.sort(key=lambda item: -item["score"])
    return {"model": MODEL_ID, "weight": EMBEDDING_WEIGHT, "matches": results}


@app.get("/trust-score")
def trust_score(worker_id: int = 0):
    # Stub: the real trust engine is built in a later sprint.
    return {"worker_id": worker_id, "trust_score": 0.65, "confidence": "medium"}