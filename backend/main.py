from fastapi import FastAPI

from schemas import ExplainRequest, ExplainResponse
from services import generate_mock_explanation

app = FastAPI(title="Study Barrier Clearer Backend")


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "study-barrier-clearer-backend",
    }


@app.post("/explain", response_model=ExplainResponse)
def explain(request: ExplainRequest):
    return generate_mock_explanation(request)