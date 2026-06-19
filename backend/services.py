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
            f"这是一个临时解释结果。你选中的内容是：{preview}\n\n"
            "真实 AI 解释功能会后续接入。当前接口主要用于验证浏览器扩展和本地后端的通信流程。"
        ),
        key_points=["临时解释", "接口测试", request.mode],
        cached=False,
    )

    add_session_item(request=request, response=response)

    return response
