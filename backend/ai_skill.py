from config import AI_SKILL_PATH

MAX_AI_SKILL_CHARS = 3000

DEFAULT_AI_SKILL = """
## 学习资料推荐

根据内容灵活选择资料类型。search_queries 必须是可直接粘贴搜索的完整短语，不要只给裸词。

- 编程/API/工具：GitHub、官方文档、Stack Overflow、MDN
- 数学/证明/公式：B站讲解、3Blue1Brown、例题、直观解释
- 英文术语/缩写：词典释义、维基百科背景
- 概念扫盲：中文解释 + 权威出处

每个词 2 到 3 个 query，至少一个中文 query；同一词条不要重复换说法。
""".strip()


def get_ai_skill_prompt() -> str:
    if AI_SKILL_PATH.exists():
        try:
            content = AI_SKILL_PATH.read_text(encoding="utf-8").strip()
        except OSError:
            content = ""

        if content:
            return content[:MAX_AI_SKILL_CHARS]

    return DEFAULT_AI_SKILL
