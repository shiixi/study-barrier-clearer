from typing import Optional

from pydantic import BaseModel, Field


class ExplainRequest(BaseModel):
    page_title: Optional[str] = None
    page_url: Optional[str] = None
    selected_text: str = Field(..., min_length=1)
    user_level: str = "college student"
    mode: str = "basic explanation"


class ExplainResponse(BaseModel):
    answer: str
    key_points: list[str]
    cached: bool


class SessionItem(BaseModel):
    id: int
    page_title: Optional[str] = None
    page_url: Optional[str] = None
    selected_text: str
    answer: str
    key_points: list[str]
    mode: str


class SessionResponse(BaseModel):
    items: list[SessionItem]
    total: int
