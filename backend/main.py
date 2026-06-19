from fastapi import FastAPI

from config import APP_TITLE, SERVICE_NAME
from schemas import ExplainRequest, ExplainResponse
from services import generate_mock_explanation

app = FastAPI(title=APP_TITLE)


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": SERVICE_NAME,
    }


@app.post("/explain", response_model=ExplainResponse)
def explain(request: ExplainRequest):
    return generate_mock_explanation(request)