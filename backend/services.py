from config import EXPLAIN_PREVIEW_LIMIT
from schemas import ExplainRequest, ExplainResponse
from session_store import add_session_item


def generate_mock_explanation(request: ExplainRequest) -> ExplainResponse:
    selected_text = request.selected_text.strip()

    if len(selected_text) > EXPLAIN_PREVIEW_LIMIT:
        preview = selected_text[:EXPLAIN_PREVIEW_LIMIT] + "..."
    else:
        preview = selected_text

    response = ExplainResponse(
        answer=(
            f"This is a mock explanation. The selected text is: {preview}\n\n"
            "The real AI explanation feature will be connected later. "
            "This endpoint is currently used to verify the JSON communication format."
        ),
        key_points=["mock explanation", "API test", request.mode],
        cached=False,
    )

    add_session_item(request=request, response=response)

    return response
