from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def read_root():
    return {"status": "MtaaWorks ML service is running"}

@app.get("/match")
def match(query: str = ""):
    return {
        "query": query,
        "results": [
            {"worker_id": 1, "skill": "plumbing", "score": 0.87},
            {"worker_id": 5, "skill": "plumbing", "score": 0.72}
        ]
    }

@app.get("/trust-score")
def trust_score(worker_id: int = 0):
    return {
        "worker_id": worker_id,
        "trust_score": 0.65,
        "confidence": "medium"
    }
