from typing import Optional

from pydantic import BaseModel, Field


class ExplainRequest(BaseModel):
    page_title: Optional[str] = None
    page_url: Optional[str] = None
    selected_text: str = Field(..., min_length=1)
    user_level: str = "college student"
    mode: str = "basic explanation"
    save_session: bool = True
    followup_session_id: Optional[int] = None


class ExplainResponse(BaseModel):
    answer: str
    key_points: list[str]
    learning_path: list[str] = Field(default_factory=list)
    pitfalls: list[str] = Field(default_factory=list)
    cached: bool
    provider: str = "local"
    search_queries: list[str] = Field(default_factory=list)
    session_id: Optional[int] = None


class StudyTerm(BaseModel):
    term: str
    reason: str = ""
    question: str = ""
    brief: str
    search_queries: list[str] = Field(default_factory=list)
    priority: int = Field(default=3, ge=1, le=5)


class StudyScanRequest(BaseModel):
    page_title: Optional[str] = None
    page_url: Optional[str] = None
    text: str = Field(..., min_length=1)
    user_level: str = "college student"
    mode: str = Field(default="auto", pattern="^(auto|one_click|selected)$")
    max_terms: int = Field(default=8, ge=1, le=12)


class StudyScanResponse(BaseModel):
    terms: list[StudyTerm]
    summary: str
    source: str
    mode: str
    provider: str
    cached: bool = False


class AiSettingsRequest(BaseModel):
    api_key: Optional[str] = None
    model: Optional[str] = None
    base_url: Optional[str] = None
    thinking: Optional[str] = Field(default=None, pattern="^(|enabled|disabled)$")
    grade: Optional[str] = None
    major: Optional[str] = None
    study_goal: Optional[str] = None
    tone: Optional[str] = None


class AiSettingsResponse(BaseModel):
    configured: bool
    source: str
    model: str
    base_url: str
    thinking: str
    key_hint: Optional[str] = None
    grade: str = ""
    major: str = ""
    study_goal: str = ""
    tone: str = ""


class SessionItem(BaseModel):
    id: int
    page_title: Optional[str] = None
    page_url: Optional[str] = None
    selected_text: str
    answer: str
    key_points: list[str]
    learning_path: list[str] = Field(default_factory=list)
    pitfalls: list[str] = Field(default_factory=list)
    search_queries: list[str] = Field(default_factory=list)
    mode: str
    followups: list[dict[str, str]] = Field(default_factory=list)


class SessionResponse(BaseModel):
    items: list[SessionItem]
    total: int
