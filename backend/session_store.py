from schemas import ExplainRequest, ExplainResponse, SessionItem, SessionResponse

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
        selected_text=request.selected_text.strip(),
        answer=response.answer,
        key_points=response.key_points,
        mode=request.mode,
    )

    _session_items.append(item)
    _next_session_item_id += 1

    return item


def get_session() -> SessionResponse:
    return SessionResponse(
        items=list(_session_items),
        total=len(_session_items),
    )
