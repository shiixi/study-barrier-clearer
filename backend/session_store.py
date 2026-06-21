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
        learning_path=response.learning_path,
        pitfalls=response.pitfalls,
        search_queries=response.search_queries,
        mode=request.mode,
        followups=[],
    )

    _session_items.append(item)
    _next_session_item_id += 1
    response.session_id = item.id

    return item


def add_followup_item(
    session_id: int,
    question: str,
    response: ExplainResponse,
) -> None:
    for item in _session_items:
        if item.id != session_id:
            continue

        item.followups.append(
            {
                "question": question.strip(),
                "answer": response.answer.strip(),
            },
        )
        return


def get_session() -> SessionResponse:
    return SessionResponse(
        items=list(_session_items),
        total=len(_session_items),
    )
