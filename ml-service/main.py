"""
MtaaWorks ML service.

POST /match  {"text": "..."}  ->  ranked skill categories for a job request.
POST /trust-score  {workers, vouches, pretrust}  ->  trust score for each worker.

Method: a hybrid of two scorers, mixed with a weight chosen without the
held-out evaluation requests:
  1. multilingual-e5-small cosine similarity to the worker profiles. The model
     fine-tuned by finetune_matcher.py (models/e5-small-mtaaworks) is used when
     that folder exists, or when FINETUNED_MODEL_ID names its copy on Hugging
     Face Hub (as on Azure); otherwise the zero-shot model is used.
  2. character n-gram TF-IDF cosine similarity to the same profiles
Each scorer rates a category by its best-matching profile. Each request's ten
category scores are z-scored per scorer, then mixed with EMBEDDING_WEIGHT.
The returned score is only meaningful for ordering, not as a probability.
"""
import os
import re
from contextlib import asynccontextmanager
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer
from sklearn.feature_extraction.text import TfidfVectorizer

from trust_api import router as trust_router

PREFIX = "query: "
FINETUNED_DIR = Path(__file__).parent / "models" / "e5-small-mtaaworks"
# On Azure the models/ folder isn't deployed; the fine-tuned model is pulled
# from Hugging Face Hub instead (set FINETUNED_MODEL_ID in the app settings).
FINETUNED_HUB_ID = os.environ.get("FINETUNED_MODEL_ID")

# Each weight belongs to its own model, so the two always change together.
if FINETUNED_DIR.exists() or FINETUNED_HUB_ID:
    MODEL_ID = str(FINETUNED_DIR) if FINETUNED_DIR.exists() else FINETUNED_HUB_ID
    MODEL_NAME = "multilingual-e5-small fine-tuned (MtaaWorks)"
    EMBEDDING_WEIGHT = 0.9  # chosen by cross-validation in finetune_matcher.py
else:
    MODEL_ID = "intfloat/multilingual-e5-small"
    MODEL_NAME = "multilingual-e5-small zero-shot"
    EMBEDDING_WEIGHT = 0.6  # chosen on the 140 training requests (evaluate_baselines.py)

DATA_DIR = Path(__file__).parent / "data"
DATA_FILE = DATA_DIR / "mtaaworks_dataset.xlsx"
TRAIN_FILE = DATA_DIR / "train_requests.csv"

state = {}

# Intent rule. The models score what a request MENTIONS, so "kuhama ... bed,
# fridge na TV" was pulled to Electrical Work by the appliance words even
# though the job is moving. When a request uses a moving verb and nothing that
# asks for another service (repair, cleaning, painting, file transfer), Moving
# is put first. Checked on all 200 dataset requests: fires on 5, all Moving.
MOVING_CATEGORY = "Moving & Errand Services"
MOVING_WORDS = re.compile(
    r"\b(?:ku|na|ni|tu|mna|wana|a|u|nime|ume|ame|tume|nita|uta|ata|tuta|ana|una|tuna|li|ta)?"
    r"ham(?:a|ia|ie|isha|ishe|ishwa)\b"
    r"|\b(?:moving|move house|relocat\w*|shifting house|mzigo|mizigo|lori|pickup)\b",
    re.IGNORECASE,
)
OTHER_SERVICE_WORDS = re.compile(
    r"\b(?:repair\w*|fix\w*|tengenez\w*|rekebish\w*|haiwaki|haifanyi|imeharibika|spoilt|broken"
    r"|wiring|socket\w*|stima|clean\w*|safi\w*|usafi|deki|paint\w*|retouch\w*|walls?|ukuta|kuta"
    r"|rangi|picha|photos?|contacts?|files?|data|simu|phone|laptop)\b",
    re.IGNORECASE,
)


def is_moving_request(text):
    return bool(MOVING_WORDS.search(text)) and not OTHER_SERVICE_WORDS.search(text)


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

    print(f"Matching model: {MODEL_NAME} (embedding weight {EMBEDDING_WEIGHT})")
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
app.include_router(trust_router)


class MatchRequest(BaseModel):
    text: str


@app.get("/")
def read_root():
    return {
        "status": "MtaaWorks ML service is running",
        "method": f"hybrid {MODEL_NAME} + char TF-IDF (embedding weight {EMBEDDING_WEIGHT})",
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

    intent_rule = is_moving_request(text) and MOVING_CATEGORY in categories
    if intent_rule:
        i = categories.index(MOVING_CATEGORY)
        mixed[i] = max(mixed[i], mixed.max() + 0.5)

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
    return {
        "model": MODEL_NAME,
        "weight": EMBEDDING_WEIGHT,
        "intent_rule": intent_rule,
        "matches": results,
    }