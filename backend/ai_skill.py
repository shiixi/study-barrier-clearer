import json
from json import JSONDecodeError

from config import AI_SETTINGS_PATH, AI_SKILL_PATH

MAX_AI_SKILL_CHARS = 3000
MAX_PROFILE_VALUE_CHARS = 80

DEFAULT_AI_SKILL = """
## 学习资料推荐

搜索网址选择是本项目唯一允许使用固定入口的地方。你负责像真人助教一样判断入口，前端只负责打开固定网址。

search_queries 是字符串数组，只能写成“入口：核心词条”、真实站点名加完整 URL，或无入口的核心搜索词。
可用入口：百度、谷歌、知乎、B站、GitHub、剑桥词典、维基百科、3Blue1Brown、学术论文、官方文档、Stack Overflow、Bing。

根据词条语言、性质、学科、词性、难度、重要程度和用户当前目标选择入口，不要机械套模板：
- 英文词义优先剑桥词典；通用中文概念可用百度；严肃概念可用维基百科或学术论文。
- 数学直观理解可选 3Blue1Brown 或 B站；编程项目/源码可选 GitHub；报错和实操问题可选 Stack Overflow 或官方文档。
- 不确定时用 Bing 或百度；不要为了凑数量给多个入口。

只有在你确信这是稳定公开资料页时，才给完整 http/https 地址；不要编造 URL。否则只给“入口：核心词条”。
每条 query 只允许一个核心词条、一个专名、一个公式名或一个资料页；不要追加第二个词，也不要追加“含义、解释、教程、对比、方向、证明、几何意义”等泛化限定词。
给 URL 时冒号前必须是真实资料名或站点名，不要写“标题”“链接”“资料”这类占位词。

每个词 1 到 5 个 query；同一词条不要重复换说法。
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
