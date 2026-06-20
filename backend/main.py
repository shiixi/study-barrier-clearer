from fastapi import FastAPI

from ai_settings import get_ai_settings_response, save_ai_settings
from config import APP_TITLE, SERVICE_NAME
from schemas import (
    AiSettingsRequest,
    AiSettingsResponse,
    ExplainRequest,
    ExplainResponse,
    SessionResponse,
    StudyScanRequest,
    StudyScanResponse,
)
from services import generate_explanation, scan_study_terms
from session_store import get_session

app = FastAPI(title=APP_TITLE)


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": SERVICE_NAME,
    }


@app.post("/explain", response_model=ExplainResponse)
def explain(request: ExplainRequest):
    return generate_explanation(request)


@app.post("/study/scan-text", response_model=StudyScanResponse)
def study_scan_text(request: StudyScanRequest):
    return scan_study_terms(request)


@app.get("/ai/settings", response_model=AiSettingsResponse)
def ai_settings():
    return get_ai_settings_response()


@app.post("/ai/settings", response_model=AiSettingsResponse)
def update_ai_settings(request: AiSettingsRequest):
    return save_ai_settings(request)


@app.get("/session", response_model=SessionResponse)
def session():
    return get_session()
