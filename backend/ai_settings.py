import json
from dataclasses import dataclass
from json import JSONDecodeError

from config import (
    AI_SETTINGS_PATH,
    DATA_DIR,
    DEEPSEEK_API_KEY,
    DEEPSEEK_BASE_URL,
    DEEPSEEK_MODEL,
    DEEPSEEK_THINKING,
)
from schemas import AiSettingsRequest, AiSettingsResponse


@dataclass(frozen=True)
class AiRuntimeSettings:
    api_key: str
    model: str
    base_url: str
    thinking: str
    source: str


def get_ai_runtime_settings() -> AiRuntimeSettings:
    stored = _read_settings_file()
    api_key = str(stored.get("api_key") or DEEPSEEK_API_KEY).strip()
    source = "local-file" if stored.get("api_key") else ("env" if DEEPSEEK_API_KEY else "none")

    return AiRuntimeSettings(
        api_key=api_key,
        model=str(stored.get("model") or DEEPSEEK_MODEL).strip(),
        base_url=str(stored.get("base_url") or DEEPSEEK_BASE_URL).strip().rstrip("/"),
        thinking=str(stored.get("thinking") or DEEPSEEK_THINKING).strip().lower(),
        source=source,
    )


def get_ai_settings_response() -> AiSettingsResponse:
    settings = get_ai_runtime_settings()

    return AiSettingsResponse(
        configured=bool(settings.api_key),
        source=settings.source,
        model=settings.model,
        base_url=settings.base_url,
        thinking=settings.thinking,
        key_hint=_mask_key(settings.api_key),
    )


def save_ai_settings(request: AiSettingsRequest) -> AiSettingsResponse:
    current = _read_settings_file()

    next_settings = {
        "api_key": _choose_value(request.api_key, current.get("api_key")),
        "model": _choose_value(request.model, current.get("model") or DEEPSEEK_MODEL),
        "base_url": _choose_value(request.base_url, current.get("base_url") or DEEPSEEK_BASE_URL).rstrip("/"),
        "thinking": _choose_value(request.thinking, current.get("thinking") or DEEPSEEK_THINKING).lower(),
    }

    if next_settings["thinking"] not in {"enabled", "disabled", ""}:
        next_settings["thinking"] = "disabled"

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    AI_SETTINGS_PATH.write_text(
        json.dumps(next_settings, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    return get_ai_settings_response()


def _read_settings_file() -> dict:
    if not AI_SETTINGS_PATH.exists():
        return {}

    try:
        data = json.loads(AI_SETTINGS_PATH.read_text(encoding="utf-8"))
    except (OSError, JSONDecodeError):
        return {}

    return data if isinstance(data, dict) else {}


def _choose_value(value: str | None, fallback: object) -> str:
    if value is None:
        return str(fallback or "").strip()

    return value.strip()


def _mask_key(api_key: str) -> str | None:
    if not api_key:
        return None

    if len(api_key) <= 10:
        return f"{api_key[:2]}***{api_key[-2:]}"

    return f"{api_key[:6]}...{api_key[-4:]}"
