from typing import Optional

from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="Study Barrier Clearer Backend")


class ExplainRequest(BaseModel):
    page_title: Optional[str] = None
    page_url: Optional[str] = None
    selected_text: str = Field(..., min_length=1)
    user_level: str = "中国大学生"
    mode: str = "补基础"


class ExplainResponse(BaseModel):
    answer: str
    key_points: list[str]
    cached: bool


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
            f"这是一个模拟解释。你选择的内容是：{preview}\n\n"
            "真正的 AI 解释功能后面再接入。当前接口用于验证前后端 JSON 通信格式。"
        ),
        key_points=["模拟解释", "接口联调", request.mode],
        cached=False,
    )