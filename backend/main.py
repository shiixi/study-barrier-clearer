from fastapi import FastAPI

from schemas import ExplainRequest, ExplainResponse

app = FastAPI(title="Study Barrier Clearer Backend")


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "study-barrier-clearer-backend",
    }


@app.post("/explain", response_model=ExplainResponse)
def explain(request: ExplainRequest):
    selected_text = request.selected_text.strip()

    if len(selected_text) > 80:
        preview = selected_text[:80] + "..."
    else:
        preview = selected_text

    return ExplainResponse(
        answer=(
            f"This is a mock explanation. The selected text is: {preview}\n\n"
            "The real AI explanation feature will be connected later. "
            "This endpoint is currently used to verify the JSON communication format."
        ),
        key_points=["mock explanation", "API test", request.mode],
        cached=False,
    )