from config import EXPLAIN_PREVIEW_LIMIT
from schemas import ExplainRequest, ExplainResponse


def generate_mock_explanation(request: ExplainRequest) -> ExplainResponse:
    selected_text = request.selected_text.strip()

    if len(selected_text) > EXPLAIN_PREVIEW_LIMIT:
        preview = selected_text[:EXPLAIN_PREVIEW_LIMIT] + "..."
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