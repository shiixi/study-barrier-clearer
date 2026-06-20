import json
import re
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from ai_skill import get_ai_skill_prompt
from ai_settings import get_ai_runtime_settings
from config import (
    DEEPSEEK_MAX_INPUT_CHARS,
    DEEPSEEK_TIMEOUT_SECONDS,
    EXPLAIN_PREVIEW_LIMIT,
)
from schemas import (
    ExplainRequest,
    ExplainResponse,
    StudyScanRequest,
    StudyScanResponse,
    StudyTerm,
)
from session_store import add_followup_item, add_session_item

EXPLAIN_MAX_TOKENS = 850
SCAN_MAX_TOKENS = 700


def generate_explanation(request: ExplainRequest) -> ExplainResponse:
    selected_text = _limit_input(request.selected_text.strip())
    settings = get_ai_runtime_settings()
    followup_question = _extract_followup_question(selected_text)

    if request.mode == "follow-up question" and _is_low_signal_followup(followup_question):
        response = ExplainResponse(
            answer="这个追问暂时看不出明确问题。请补充你想问的概念、公式或具体疑惑，我再继续解释。",
            key_points=[request.mode],
            cached=False,
            provider="local-guardrail",
            search_queries=[],
        )

        if request.followup_session_id:
            add_followup_item(
                session_id=request.followup_session_id,
                question=followup_question,
                response=response,
            )

        return response

    if not settings.api_key:
        response = _build_missing_key_explanation(request, selected_text)
        if request.followup_session_id:
            add_followup_item(
                session_id=request.followup_session_id,
                question=followup_question,
                response=response,
            )
        elif request.save_session:
            add_session_item(request=request, response=response)
        return response

    messages = _build_explain_messages(request, selected_text)

    try:
        content = _deepseek_chat(settings, messages, max_tokens=EXPLAIN_MAX_TOKENS, temperature=0.2)
    except RuntimeError as error:
        response = ExplainResponse(
            answer=f"AI 请求失败：{error}",
            key_points=["请检查后端网络", "请检查 DeepSeek API Key", request.mode],
            cached=False,
            provider="deepseek-error",
            search_queries=[selected_text[:80]],
        )
        if request.followup_session_id:
            add_followup_item(
                session_id=request.followup_session_id,
                question=followup_question,
                response=response,
            )
        elif request.save_session:
            add_session_item(request=request, response=response)
        return response

    answer = _clean_reader_text(content.strip()) or "AI 没有返回解释内容。"
    response = ExplainResponse(
        answer=answer,
        key_points=_extract_key_points(answer, fallback=request.mode),
        cached=False,
        provider="deepseek",
        search_queries=_build_explain_search_queries(selected_text),
    )
    if request.followup_session_id:
        add_followup_item(
            session_id=request.followup_session_id,
            question=followup_question,
            response=response,
        )
    elif request.save_session:
        add_session_item(request=request, response=response)
    return response


def scan_study_terms(request: StudyScanRequest) -> StudyScanResponse:
    source_text = _limit_input(request.text.strip())
    settings = get_ai_runtime_settings()

    if not settings.api_key:
        return _build_missing_key_scan_response(request, source_text)

    messages = [
        {
            "role": "system",
            "content": _with_ai_skill(
                "你是一个面向中国大学生的实时辅学助手。你只做扫盲词识别："
                "从页面文本中找出最可能阻碍理解、最值得马上补基础的概念。"
                "不要用规则凑数量，不要挑“概念、定理、算法、公式”这类过泛词。"
                "优先选择学科术语、专有名词、模型名、方法名、符号表达式、教材中的核心概念。"
                "每个词给用户看的文案必须像一句简短询问，不暴露推理过程。"
                "返回必须是严格 JSON，不要使用 Markdown。"
            ),
        },
        {
            "role": "user",
            "content": (
                f"页面标题：{request.page_title or '未知'}\n"
                f"页面地址：{request.page_url or '未知'}\n"
                f"用户水平：{request.user_level}\n"
                f"识别模式：{request.mode}\n"
                f"最多返回：{request.max_terms} 个\n\n"
                "请返回 JSON，格式如下：\n"
                "{"
                "\"summary\":\"一句话概括这段内容需要补什么基础\","
                "\"terms\":["
                "{"
                "\"term\":\"扫盲词\","
                "\"question\":\"需要了解这个词涉及的哪类基础知识吗？\","
                "\"brief\":\"一句话解释，不超过45个中文字\","
                "\"search_queries\":[\"适合中文用户的搜索词\",\"更精确的出处或官方资料搜索词\"],"
                "\"priority\":1"
                "}"
                "]"
                "}\n\n"
                "筛选标准：\n"
                "- 宁缺毋滥，没有独立概念就少返回。\n"
                "- 避免动宾短语、连接语义片段、残缺切词。\n"
                "- 避免只因为频繁出现就入选。\n"
                "- search_queries 要适合直接搜索，至少一个中文搜索词。\n"
                "- question 面向用户发问，使用“需要了解……”句式，不要使用责备式表达。\n"
                "- brief 必须短，不要解释一整段。\n"
                "- priority 取 1 到 5，1 表示最优先。\n\n"
                f"页面文本：\n{source_text}"
            ),
        },
    ]

    try:
        content = _deepseek_chat(settings, messages, max_tokens=SCAN_MAX_TOKENS, temperature=0.1, json_mode=True)
    except RuntimeError as error:
        return StudyScanResponse(
            terms=[],
            summary=f"AI 请求失败：{error}",
            source=_summarize_source(source_text),
            mode=request.mode,
            provider="deepseek-error",
        )

    data = _parse_json_object(content)
    terms = _normalize_terms(data.get("terms", []), request.max_terms)

    return StudyScanResponse(
        terms=terms,
        summary=_clean_reader_text(str(data.get("summary") or "已完成 AI 扫盲词识别。"))[:120],
        source=_summarize_source(source_text),
        mode=request.mode,
        provider="deepseek",
    )


def _build_explain_messages(request: ExplainRequest, selected_text: str) -> list[dict[str, str]]:
    system_prompt = _with_ai_skill(
        "你是一个面向中国大学生的实时辅学助手。回答必须用中文，"
        "目标是快速补基础，不写空泛鼓励，不扩展到无关内容。"
        "输出必须是普通可读文字，不要使用 Markdown 标记。"
        "公式和物理量必须尽量使用标准符号原样表达，例如 ω、Ω、π、θ、λ、"
        "k/m、ω²=k/m、f=ω/(2π)，不要把公式改写成 omega、平方、除以这类白话。"
    )

    if request.mode == "follow-up question":
        return [
            {
                "role": "system",
                "content": (
                    system_prompt
                    + "这是追问场景。原文和已有解释只作为上下文，不是必须复述的内容。"
                    "先识别用户追问真正想问的对象，不能为了贴合上下文强行改写追问。"
                    "如果追问和原知识点相关，只用一两句话说明关系，然后直接回答追问。"
                    "如果关系不大，先简短说“二者没太大关系”，然后直接解答新问题。"
                    "如果追问明显无意义、像误输入或无法判断，直接说明无法判断用户想问什么，并请用户补充。"
                    "不要用大半篇幅重讲原知识点。"
                ),
            },
            {
                "role": "user",
                "content": (
                    f"页面标题：{request.page_title or '未知'}\n"
                    f"页面地址：{request.page_url or '未知'}\n"
                    f"用户水平：{request.user_level}\n"
                    "任务：回答用户追问\n\n"
                    "请根据下面的原文、已有解释和追问作答：\n"
                    "- 先判断追问与原知识点的关系，但关系说明最多两句话。\n"
                    "- 若关系很弱，直接说二者没太大关系，然后回答追问。\n"
                    "- 若追问只是无意义字符或无法判断意图，不要硬讲原知识点，直接请用户补充问题。\n"
                    "- 回答重心必须放在“用户追问”本身。\n"
                    "- 不要重复已有解释里的大段内容。\n"
                    "- 不要使用 Markdown、标题符号、列表符号、代码围栏。\n"
                    "- 总长度控制在 360 个中文字以内。\n\n"
                    f"{selected_text}"
                ),
            },
        ]

    return [
        {
            "role": "system",
            "content": system_prompt,
        },
        {
            "role": "user",
            "content": (
                f"页面标题：{request.page_title or '未知'}\n"
                f"页面地址：{request.page_url or '未知'}\n"
                f"用户水平：{request.user_level}\n"
                f"任务：{request.mode}\n\n"
                "请解释下面选中的内容。结构要求：\n"
                "先说清它是什么、为什么重要。\n"
                "再补必要背景和直观理解。\n"
                "然后给一个贴近大学课程的例子。\n"
                "最后补一个常见误区或学习提醒。\n"
                "不要使用 Markdown、标题符号、列表符号、代码围栏。\n"
                "涉及公式时直接写成可阅读的符号表达，例如 ω²=k/m、T=2π√(m/k)。\n"
                "总长度控制在 420 个中文字以内。\n\n"
                f"选中内容：\n{selected_text}"
            ),
        },
    ]


def _with_ai_skill(system_prompt: str) -> str:
    skill_prompt = get_ai_skill_prompt()

    if not skill_prompt:
        return system_prompt

    return (
        f"{system_prompt}\n\n"
        "以下是本地 AI skill，会覆盖一般风格偏好，但不能覆盖安全和格式要求：\n"
        f"{skill_prompt}"
    )


def _deepseek_chat(
    settings,
    messages: list[dict[str, str]],
    *,
    max_tokens: int,
    temperature: float,
    json_mode: bool = False,
) -> str:
    body = {
        "model": settings.model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }

    if settings.thinking in {"disabled", "enabled"}:
        body["thinking"] = {"type": settings.thinking}

    if json_mode:
        body["response_format"] = {"type": "json_object"}

    request = Request(
        f"{settings.base_url}/chat/completions",
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {settings.api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:
        with urlopen(request, timeout=DEEPSEEK_TIMEOUT_SECONDS) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"DeepSeek 返回 {error.code}: {detail}") from error
    except URLError as error:
        raise RuntimeError(f"无法连接 DeepSeek：{error.reason}") from error
    except TimeoutError as error:
        raise RuntimeError("DeepSeek 请求超时") from error
    except json.JSONDecodeError as error:
        raise RuntimeError("DeepSeek 返回内容不是合法 JSON") from error

    try:
        content = payload["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as error:
        raise RuntimeError(f"DeepSeek 响应结构异常：{payload}") from error

    return str(content or "")


def _build_missing_key_explanation(
    request: ExplainRequest,
    selected_text: str,
) -> ExplainResponse:
    preview = selected_text[:EXPLAIN_PREVIEW_LIMIT]

    if len(selected_text) > EXPLAIN_PREVIEW_LIMIT:
        preview += "..."

    return ExplainResponse(
        answer=(
            "当前还没有配置 DeepSeek API Key，所以这里只返回本地占位结果。\n\n"
            f"选中内容：{preview}\n\n"
            "配置方式：在插件浮窗中打开 AI 设置，填写你自己的 DeepSeek API Key。"
            "密钥只会保存在本机后端的 data/ai_settings.json，不要写进浏览器扩展代码。"
        ),
        key_points=["AI 接口框架已就绪", "等待在 AI 设置中配置 API Key", request.mode],
        cached=False,
        provider="local-missing-key",
        search_queries=_build_explain_search_queries(selected_text),
    )


def _build_missing_key_scan_response(
    request: StudyScanRequest,
    source_text: str,
) -> StudyScanResponse:
    return StudyScanResponse(
        terms=[],
        summary=(
            "AI 扫盲词识别框架已就绪，但后端还没有配置 API Key。"
            "请在插件浮窗的 AI 设置中填写你自己的 DeepSeek API Key。"
        ),
        source=_summarize_source(source_text),
        mode=request.mode,
        provider="local-missing-key",
    )


def _extract_key_points(content: str, fallback: str) -> list[str]:
    points: list[str] = []

    for line in content.splitlines():
        cleaned = line.strip(" -•\t")

        if len(cleaned) < 4:
            continue

        if any(marker in line for marker in ["关键", "要点", "误区", "例子"]):
            points.append(cleaned[:80])

        if len(points) >= 5:
            break

    return points or [fallback]


def _parse_json_object(content: str) -> dict:
    cleaned = content.strip()

    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        cleaned = cleaned.removeprefix("json").strip()

    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")

        if start == -1 or end == -1 or end <= start:
            return {"summary": cleaned[:200], "terms": []}

        try:
            data = json.loads(cleaned[start : end + 1])
        except json.JSONDecodeError:
            return {"summary": cleaned[:200], "terms": []}

    return data if isinstance(data, dict) else {"summary": "", "terms": []}


def _normalize_terms(raw_terms: object, max_terms: int) -> list[StudyTerm]:
    if not isinstance(raw_terms, list):
        return []

    terms: list[StudyTerm] = []
    seen: set[str] = set()

    for raw in raw_terms:
        if not isinstance(raw, dict):
            continue

        term = str(raw.get("term") or "").strip()
        key = term.lower()

        if not term or key in seen:
            continue

        seen.add(key)
        search_queries = raw.get("search_queries", [])

        if not isinstance(search_queries, list):
            search_queries = []

        terms.append(
            StudyTerm(
                term=term[:80],
                reason=_clean_reader_text(str(raw.get("reason") or ""))[:100],
                question=_normalize_question(raw, term),
                brief=_clean_reader_text(str(raw.get("brief") or ""))[:80],
                search_queries=[str(query).strip()[:100] for query in search_queries if str(query).strip()][:4],
                priority=_safe_priority(raw.get("priority")),
            ),
        )

        if len(terms) >= max_terms:
            break

    return terms


def _safe_priority(value: object) -> int:
    try:
        priority = int(value)
    except (TypeError, ValueError):
        return 3

    return min(max(priority, 1), 5)


def _limit_input(text: str) -> str:
    if len(text) <= DEEPSEEK_MAX_INPUT_CHARS:
        return text

    head = text[: DEEPSEEK_MAX_INPUT_CHARS // 2]
    tail = text[-DEEPSEEK_MAX_INPUT_CHARS // 2 :]
    return f"{head}\n\n[中间内容已为速度截断]\n\n{tail}"


def _summarize_source(text: str) -> str:
    normalized = " ".join(text.split())
    return normalized[:160] + ("..." if len(normalized) > 160 else "")


def _clean_reader_text(text: str) -> str:
    cleaned = text.strip()

    replacements = [
        ("```json", ""),
        ("```", ""),
        ("**", ""),
        ("__", ""),
        ("###", ""),
        ("##", ""),
        ("#", ""),
        ("- ", ""),
        ("* ", ""),
        ("• ", ""),
    ]

    for source, target in replacements:
        cleaned = cleaned.replace(source, target)

    cleaned = _normalize_math_text(cleaned)
    lines = [line.strip() for line in cleaned.splitlines() if line.strip()]
    return "\n".join(lines)


def _normalize_math_text(text: str) -> str:
    text = re.sub(r"\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}", r"(\1)/(\2)", text)
    text = re.sub(r"\\sqrt\s*\{([^{}]+)\}", r"√(\1)", text)
    text = re.sub(r"√\s*\{([^{}]+)\}", r"√(\1)", text)

    replacements = [
        ("\\omega", "ω"),
        ("\\Omega", "Ω"),
        ("\\alpha", "α"),
        ("\\Alpha", "Α"),
        ("\\beta", "β"),
        ("\\Beta", "Β"),
        ("\\gamma", "γ"),
        ("\\Gamma", "Γ"),
        ("\\delta", "δ"),
        ("\\Delta", "Δ"),
        ("\\epsilon", "ε"),
        ("\\varepsilon", "ε"),
        ("\\zeta", "ζ"),
        ("\\eta", "η"),
        ("\\theta", "θ"),
        ("\\vartheta", "ϑ"),
        ("\\Theta", "Θ"),
        ("\\iota", "ι"),
        ("\\kappa", "κ"),
        ("\\lambda", "λ"),
        ("\\Lambda", "Λ"),
        ("\\mu", "μ"),
        ("\\nu", "ν"),
        ("\\xi", "ξ"),
        ("\\Xi", "Ξ"),
        ("\\pi", "π"),
        ("\\Pi", "Π"),
        ("\\rho", "ρ"),
        ("\\sigma", "σ"),
        ("\\Sigma", "Σ"),
        ("\\tau", "τ"),
        ("\\upsilon", "υ"),
        ("\\phi", "φ"),
        ("\\varphi", "φ"),
        ("\\Phi", "Φ"),
        ("\\chi", "χ"),
        ("\\psi", "ψ"),
        ("\\Psi", "Ψ"),
        ("\\sqrt", "√"),
        ("\\cdot", "·"),
        ("\\times", "×"),
        ("\\div", "÷"),
        ("\\pm", "±"),
        ("\\leq", "≤"),
        ("\\le", "≤"),
        ("\\geq", "≥"),
        ("\\ge", "≥"),
        ("\\neq", "≠"),
        ("\\approx", "≈"),
        ("\\infty", "∞"),
        ("\\rightarrow", "→"),
        ("\\to", "→"),
    ]

    result = text

    for source, target in replacements:
        result = result.replace(source, target)

    plain_replacements = [
        ("omega", "ω"),
        ("Omega", "Ω"),
        ("alpha", "α"),
        ("beta", "β"),
        ("gamma", "γ"),
        ("delta", "δ"),
        ("epsilon", "ε"),
        ("theta", "θ"),
        ("lambda", "λ"),
        ("mu", "μ"),
        ("pi", "π"),
        ("sigma", "σ"),
        ("phi", "φ"),
    ]

    for source, target in plain_replacements:
        result = re.sub(rf"\b{re.escape(source)}\b", target, result)

    superscripts = {
        "0": "⁰",
        "1": "¹",
        "2": "²",
        "3": "³",
        "4": "⁴",
        "5": "⁵",
        "6": "⁶",
        "7": "⁷",
        "8": "⁸",
        "9": "⁹",
        "+": "⁺",
        "-": "⁻",
    }
    subscripts = {
        "0": "₀",
        "1": "₁",
        "2": "₂",
        "3": "₃",
        "4": "₄",
        "5": "₅",
        "6": "₆",
        "7": "₇",
        "8": "₈",
        "9": "₉",
        "+": "₊",
        "-": "₋",
    }

    for source, target in superscripts.items():
        result = result.replace(f"^{source}", target)
        result = result.replace(f"^{{{source}}}", target)

    for source, target in subscripts.items():
        result = result.replace(f"_{source}", target)
        result = result.replace(f"_{{{source}}}", target)

    result = re.sub(r"([A-Za-zα-ωΑ-Ω0-9()]+)平方", r"\1²", result)
    result = re.sub(r"([A-Za-zα-ωΑ-Ω0-9()]+)立方", r"\1³", result)
    result = re.sub(
        r"([A-Za-zα-ωΑ-Ω0-9().]+)的([0-9+-]+)次方",
        lambda match: f"{match.group(1)}{_to_superscript(match.group(2))}",
        result,
    )
    result = re.sub(r"([A-Za-zα-ωΑ-Ω0-9().]+)除以([A-Za-zα-ωΑ-Ω0-9().]+)", r"\1/\2", result)
    result = re.sub(r"([A-Za-zα-ωΑ-Ω0-9().]+)乘以([A-Za-zα-ωΑ-Ω0-9().]+)", r"\1·\2", result)
    result = result.replace("小于等于", "≤")
    result = result.replace("大于等于", "≥")
    result = result.replace("不等于", "≠")
    result = result.replace("约等于", "≈")
    result = result.replace("等于", "=")
    result = re.sub(r"根号\s*([A-Za-zα-ωΑ-Ω0-9()./]+)", r"√(\1)", result)

    result = result.replace("\\left", "").replace("\\right", "")
    result = result.replace("{", "").replace("}", "")
    return result


def _to_superscript(value: str) -> str:
    mapping = {
        "0": "⁰",
        "1": "¹",
        "2": "²",
        "3": "³",
        "4": "⁴",
        "5": "⁵",
        "6": "⁶",
        "7": "⁷",
        "8": "⁸",
        "9": "⁹",
        "+": "⁺",
        "-": "⁻",
    }
    return "".join(mapping.get(char, char) for char in value)


def _extract_followup_question(selected_text: str) -> str:
    marker = "用户追问："

    if marker not in selected_text:
        return selected_text[:120]

    question = selected_text.split(marker, 1)[1].strip()
    return question[:200] or "继续追问"


def _is_low_signal_followup(question: str) -> bool:
    normalized = re.sub(r"\s+", "", question)

    if not normalized:
        return True

    if len(normalized) <= 3 and not re.search(r"[\u4e00-\u9fffA-Za-zα-ωΑ-Ω∂∇∆ΔθωπλμσφΩ]", normalized):
        return True

    if re.fullmatch(r"([0-9])\1{1,}", normalized):
        return True

    if re.fullmatch(r"[0-9._\-+=*/\\|,，。?？!！:：;；()（）\[\]{}]+", normalized):
        return True

    return False


def _build_explain_search_queries(text: str) -> list[str]:
    compact = " ".join(text.split())

    if not compact:
        return []

    short = compact[:80]
    return [
        short,
        f"{short} 基础解释",
        f"{short} 例子",
    ]


def _normalize_question(raw: dict, term: str) -> str:
    question = _clean_reader_text(str(raw.get("question") or "")).strip()

    if not question:
        question = f"需要了解“{term}”相关的基础知识吗？"

    if len(question) > 70:
        question = question[:67] + "..."

    return question
