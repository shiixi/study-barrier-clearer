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

PROFILE_FIELDS = ("grade", "major", "study_goal", "tone")


@dataclass(frozen=True)
class AiRuntimeSettings:
    api_key: str
    model: str
    base_url: str
    thinking: str
    source: str


def get_ai_runtime_settings() -> AiRuntimeSettings:
    return _runtime_settings_from_stored(_read_settings_file())


def _runtime_settings_from_stored(stored: dict) -> AiRuntimeSettings:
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
    stored = _read_settings_file()
    settings = _runtime_settings_from_stored(stored)

    return AiSettingsResponse(
        configured=bool(settings.api_key),
        source=settings.source,
        model=settings.model,
        base_url=settings.base_url,
        thinking=settings.thinking,
        key_hint=_mask_key(settings.api_key),
        **_read_profile(stored),
    )


def save_ai_settings(request: AiSettingsRequest) -> AiSettingsResponse:
    current = _read_settings_file()

    next_settings = {
        "api_key": "" if request.clear_api_key else _choose_value(request.api_key, current.get("api_key")),
        "model": _choose_value(request.model, current.get("model") or DEEPSEEK_MODEL),
        "base_url": _choose_value(request.base_url, current.get("base_url") or DEEPSEEK_BASE_URL).rstrip("/"),
        "thinking": _choose_value(request.thinking, current.get("thinking") or DEEPSEEK_THINKING).lower(),
    }
    next_settings.update(_profile_from_request(request, current))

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


def _profile_from_request(request: AiSettingsRequest, current: dict) -> dict[str, str]:
    return {
        field: _choose_value(getattr(request, field), current.get(field))
        for field in PROFILE_FIELDS
    }


def _read_profile(stored: dict) -> dict[str, str]:
    return {
        field: str(stored.get(field) or "").strip()
        for field in PROFILE_FIELDS
    }


def _mask_key(api_key: str) -> str | None:
    if not api_key:
        return None

    if len(api_key) <= 10:
        return f"{api_key[:2]}***{api_key[-2:]}"

    return f"{api_key[:6]}...{api_key[-4:]}"
