"""
MtaaWorks ML service.

POST /match  {"text": "..."}  ->  ranked skill categories for a job request.
Method: zero-shot multilingual-e5-small. The request is compared with every
worker skill-profile description in the dataset; a category's score is the best
cosine similarity among its profiles.
"""
from contextlib import asynccontextmanager
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer

MODEL_ID = "intfloat/multilingual-e5-small"
PREFIX = "query: "
DATA_FILE = Path(__file__).parent / "data" / "mtaaworks_dataset.xlsx"

state = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    profiles = pd.read_excel(DATA_FILE, sheet_name="Worker Profiles").iloc[:, :4]
    profiles.columns = ["profile_id", "category", "text", "language"]
    profiles = profiles.dropna(subset=["text"]).reset_index(drop=True)
    profiles["text"] = profiles["text"].astype(str).str.strip()

    model = SentenceTransformer(MODEL_ID)
    embeddings = model.encode(
        [PREFIX + t for t in profiles["text"]], normalize_embeddings=True
    )
    state["model"] = model
    state["embeddings"] = embeddings
    state["profile_categories"] = profiles["category"].values
    state["categories"] = sorted(profiles["category"].unique())
    yield
    state.clear()


app = FastAPI(title="MtaaWorks ML service", lifespan=lifespan)


class MatchRequest(BaseModel):
    text: str


@app.get("/")
def read_root():
    return {"status": "MtaaWorks ML service is running", "model": MODEL_ID}


@app.post("/match")
def match(req: MatchRequest):
    text = req.text.strip()
    if not text:
        raise HTTPException(status_code=422, detail="text must not be empty")

    query = state["model"].encode([PREFIX + text], normalize_embeddings=True)[0]
    sims = state["embeddings"] @ query

    scored = []
    for category in state["categories"]:
        mask = state["profile_categories"] == category
        scored.append({"category": category, "score": round(float(sims[mask].max()), 4)})
    scored.sort(key=lambda item: -item["score"])
    return {"model": MODEL_ID, "matches": scored}


@app.get("/trust-score")
def trust_score(worker_id: int = 0):
    # Stub: the real trust engine is built in a later sprint.
    return {"worker_id": worker_id, "trust_score": 0.65, "confidence": "medium"}
