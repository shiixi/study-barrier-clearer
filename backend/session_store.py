from schemas import ExplainRequest, ExplainResponse, SessionItem, SessionResponse

MAX_SESSION_ITEMS = 50
MAX_FOLLOWUPS_PER_ITEM = 20
MAX_STORED_SELECTED_TEXT_CHARS = 2000
MAX_STORED_ANSWER_CHARS = 4000
MAX_STORED_FOLLOWUP_CHARS = 1200

_session_items: list[SessionItem] = []
_next_session_item_id = 1


def add_session_item(
    request: ExplainRequest,
    response: ExplainResponse,
) -> SessionItem:
    global _next_session_item_id

    item = SessionItem(
        id=_next_session_item_id,
        page_title=request.page_title,
        page_url=request.page_url,
        selected_text=_trim_text(request.selected_text, MAX_STORED_SELECTED_TEXT_CHARS),
        answer=_trim_text(response.answer, MAX_STORED_ANSWER_CHARS),
        learning_path=response.learning_path,
        pitfalls=response.pitfalls,
        search_queries=response.search_queries,
        mode=request.mode,
        followups=[],
    )

    _session_items.append(item)
    del _session_items[:-MAX_SESSION_ITEMS]
    _next_session_item_id += 1
    response.session_id = item.id

    return item


def add_followup_item(
    session_id: int,
    question: str,
    response: ExplainResponse,
) -> bool:
    for item in _session_items:
        if item.id != session_id:
            continue

        item.followups.append(
            {
                "question": _trim_text(question, MAX_STORED_FOLLOWUP_CHARS),
                "answer": _trim_text(response.answer, MAX_STORED_FOLLOWUP_CHARS),
            },
        )
        del item.followups[:-MAX_FOLLOWUPS_PER_ITEM]
        return True

    return False


def has_session_item(session_id: int) -> bool:
    return any(item.id == session_id for item in _session_items)


def get_session() -> SessionResponse:
    return SessionResponse(
        items=list(_session_items),
        total=len(_session_items),
    )


def _trim_text(text: str, limit: int) -> str:
    stripped = str(text or "").strip()

    if len(stripped) <= limit:
        return stripped

    return stripped[:limit].rstrip() + "..."
