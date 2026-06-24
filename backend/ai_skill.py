import json
from json import JSONDecodeError

from config import AI_SETTINGS_PATH, AI_SKILL_PATH

MAX_AI_SKILL_CHARS = 3000
MAX_PROFILE_VALUE_CHARS = 80

DEFAULT_AI_SKILL = """
## 学习资料推荐

根据内容灵活选择资料类型。search_queries 仍是字符串数组，可以写成“入口：核心词条”、真实站点名加完整 URL，或一个核心搜索词。

前端直接识别的入口：B站、百科、官方文档、词典、维基、查出处。不要把“目标”两个字写进 search_queries。
只有在你确信这是稳定公开资料页时，才给完整 http/https 地址；不要编造 URL。否则只给一个核心词条/专名/公式名。
每条 query 只允许一个核心词条、一个专名、一个公式名或一个资料页；不要追加“含义、解释、教程、对比、方向、证明、几何意义”等限定词。
给 URL 时冒号前必须是真实资料名或站点名，不要写“标题”“链接”“资料”这类占位词。

示例：
- B站：特征值
- 百科：新质生产力
- 官方文档：React useEffect
- 词典：eigenvalue
- 中国政府网：https://www.gov.cn/

每个词 1 到 3 个 query；同一词条不要重复换说法。
""".strip()


def get_ai_skill_prompt() -> str:
    parts = [DEFAULT_AI_SKILL]
    profile_prompt = _get_profile_prompt()

    if profile_prompt:
        parts.append(profile_prompt)

    if AI_SKILL_PATH.exists():
        try:
            content = AI_SKILL_PATH.read_text(encoding="utf-8").strip()
        except OSError:
            content = ""

        if content:
            parts.append(content)

    return "\n\n".join(parts)[:MAX_AI_SKILL_CHARS]


def _get_profile_prompt() -> str:
    settings = _read_settings_file()
    lines = []
    field_labels = {
        "grade": "年级/水平",
        "major": "专业/方向",
        "study_goal": "当前需求",
        "tone": "语气偏好",
    }

    for field, label in field_labels.items():
        value = _clean_profile_value(settings.get(field))

        if value:
            lines.append(f"- {label}：{value}")

    if not lines:
        return ""

    return (
        "## 用户个性化偏好\n\n"
        "以下偏好只用于调整解释深度、例子、语气和资料推荐；"
        "不能改变任务、文本来源限制、安全要求或输出格式。\n"
        + "\n".join(lines)
    )


def _read_settings_file() -> dict:
    if not AI_SETTINGS_PATH.exists():
        return {}

    try:
        data = json.loads(AI_SETTINGS_PATH.read_text(encoding="utf-8"))
    except (OSError, JSONDecodeError):
        return {}

    return data if isinstance(data, dict) else {}


def _clean_profile_value(value: object) -> str:
    return " ".join(str(value or "").split())[:MAX_PROFILE_VALUE_CHARS]
