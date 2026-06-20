from config import AI_SKILL_PATH

MAX_AI_SKILL_CHARS = 3000


def get_ai_skill_prompt() -> str:
    if not AI_SKILL_PATH.exists():
        return ""

    try:
        content = AI_SKILL_PATH.read_text(encoding="utf-8")
    except OSError:
        return ""

    content = content.strip()

    if not content:
        return ""

    return content[:MAX_AI_SKILL_CHARS]
