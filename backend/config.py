import os
from pathlib import Path

APP_TITLE = "Study Barrier Clearer Backend"
SERVICE_NAME = "study-barrier-clearer-backend"
EXPLAIN_PREVIEW_LIMIT = 80
PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
AI_SETTINGS_PATH = DATA_DIR / "ai_settings.json"
AI_SKILL_PATH = DATA_DIR / "ai_skill.md"

DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "").strip()
DEEPSEEK_BASE_URL = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com").rstrip("/")
DEEPSEEK_MODEL = os.getenv("DEEPSEEK_MODEL", "deepseek-v4-flash").strip()
DEEPSEEK_TIMEOUT_SECONDS = float(os.getenv("DEEPSEEK_TIMEOUT_SECONDS", "12"))
DEEPSEEK_MAX_INPUT_CHARS = int(os.getenv("DEEPSEEK_MAX_INPUT_CHARS", "8000"))
DEEPSEEK_THINKING = os.getenv("DEEPSEEK_THINKING", "disabled").strip().lower()
