import json
import re
from urllib.error import HTTPError, URLError
from urllib.request import ProxyHandler, Request, build_opener

# DeepSeek 是国内 API，强制不走系统/环境代理，避免本地代理未开启时连接被拒（WinError 10061）
_no_proxy_opener = build_opener(ProxyHandler({}))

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

EXPLAIN_MAX_TOKENS = 900
SCAN_MAX_TOKENS = 800
SCAN_DEFAULT_MAX_TERMS = 6


def generate_explanation(request: ExplainRequest) -> ExplainResponse:
    selected_text = _limit_input(request.selected_text.strip())
    settings = get_ai_runtime_settings()
    followup_question = _extract_followup_question(selected_text)

    if request.mode == "follow-up question" and _is_low_signal_followup(followup_question):
        response = ExplainResponse(
            answer="这个追问暂时看不出明确问题。请补充你想问的概念、公式或具体疑惑，我再继续解释。",
            key_points=[request.mode],
            learning_path=[],
            pitfalls=[],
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
        content = _deepseek_chat(settings, messages, max_tokens=EXPLAIN_MAX_TOKENS, temperature=0.2, json_mode=True)
    except RuntimeError as error:
        response = ExplainResponse(
            answer=f"AI 请求失败：{error}",
            key_points=["请检查后端网络", "请检查 DeepSeek API Key", request.mode],
            learning_path=[],
            pitfalls=[],
            cached=False,
            provider="deepseek-error",
            search_queries=_build_local_search_queries(selected_text),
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

    data = _parse_json_object(content)
    answer, key_points, learning_path, pitfalls, search_queries = _normalize_explain_response(
        data,
        content,
        request.mode,
        selected_text,
    )
    response = ExplainResponse(
        answer=answer,
        key_points=key_points,
        learning_path=learning_path,
        pitfalls=pitfalls,
        cached=False,
        provider="deepseek",
        search_queries=search_queries,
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
                "从“待识别文本”里找出最可能阻碍理解、最值得马上补基础的概念。"
                "最重要的硬性约束：只能依据“待识别文本”字段里真实出现的内容来识别，"
                "扫盲词必须是该文本里出现的、或该文本明确直接谈及的概念。"
                "页面标题和页面地址只是背景信息，绝不能作为提取依据，"
                "更不能因为页面属于某个学科，就臆造出该文本里根本没有的该学科概念。"
                "如果“待识别文本”是残缺词组、虚词、连接片段、孤立的助词或标点、"
                "或不包含任何完整独立概念（例如只有“的意义”“关于”“方法”“这个”这类），"
                "必须返回空的 terms 数组，并在 summary 里说明选中内容太短或不完整、无法识别扫盲词。"
                "宁可返回空，也不要牵强联想或补充文本之外的相关词。"
                "不要用规则凑数量，不要挑“概念、定理、算法、公式”这类过泛词。"
                "优先选择文本中真实出现的学科术语、专有名词、模型名、方法名、符号表达式、核心概念。"
                "同时由你判断每个词适合查什么资料，前端不会再用关键词规则区分学科。"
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
                "\"search_queries\":[\"适合中文用户的搜索词\",\"带资料意图的精确搜索词\"],"
                "\"priority\":1"
                "}"
                "]"
                "}\n\n"
                "筛选标准：\n"
                "- 只识别“待识别文本”里真实出现或它明确直接谈及的概念，不要引入文本之外的词。\n"
                "- 不得根据页面标题或页面地址所属学科去补充该文本没有的概念。\n"
                "- 若文本是残缺词组、虚词、连接片段、孤立助词/标点，或没有完整独立概念，terms 返回空数组。\n"
                "- 宁缺毋滥；残缺词组、虚词、连接片段必须返回空 terms。\n"
                "- search_queries 按本地 AI skill 中的资料类型灵活生成，体现 GitHub/词典/官方文档/B站/3Blue1Brown 等意图。\n"
                "- question 用“需要了解……”句式；brief 不超过 45 字。\n\n"
                f"待识别文本：\n{source_text}"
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

    data = _parse_scan_response(content)
    terms = _normalize_terms(data.get("terms", []), request.max_terms)
    summary = _clean_reader_text(str(data.get("summary") or ""))[:120]

    if _looks_like_raw_json_summary(summary):
        summary = "AI 返回格式异常，请减少识别范围后重试。"

    return StudyScanResponse(
        terms=terms,
        summary=summary or "已完成 AI 扫盲词识别。",
        source=_summarize_source(source_text),
        mode=request.mode,
        provider="deepseek",
    )


def _build_explain_messages(request: ExplainRequest, selected_text: str) -> list[dict[str, str]]:
    explanation_style_prompt = (
        "解释正文不要大量复述或改写原文，只在必要时引用少量关键词。"
        "正文要更像给学生补基础：先把底层原理、机制或因果关系讲清楚，"
        "再说明它和相邻概念的关系、使用场景、适用边界或自然引申。"
        "不要只给定义和结论，要补足为什么会这样、它解决什么问题、学习时应把它挂到哪条知识线上。"
        "内容可以比极简回答更饱满，但不要堆砌无关背景。"
    )
    system_prompt = _with_ai_skill(
        "你是一个面向中国大学生的实时辅学助手。回答必须用中文，"
        "目标是快速补基础，不写空泛鼓励，不扩展到无关内容。"
        f"{explanation_style_prompt}"
        "answer 字段必须是普通可读文字，不要使用 Markdown 标记。"
        "数学、物理、工程、统计和编程语境中的公式、变量、单位、上下标、希腊字母、运算符和代码表达式，"
        "必须尽量保留标准符号和原始写法，例如用 ω、Ω、π、θ、λ、k/m、x²、a_i、f=ω/(2π)、O(n log n)、arr[i]，"
        "不要改写成 omega、平方、下标 i、除以、括号里的 n 乘 log n 这类白话。"
        "返回必须是严格 JSON，不要使用 Markdown。"
    )

    if request.mode == "follow-up question":
        return [
            {
                "role": "system",
                "content": (
                    system_prompt
                    + "这是追问场景。原文和已有解释只作为上下文，不是必须复述的内容。"
                    "先识别用户追问真正想问的对象，不能为了贴合上下文强行改写追问。"
                    "只把乱码、纯符号、重复数字、明显误触或完全无法判断意图的内容视为无效追问。"
                    "只要追问能看出具体意图，就必须认真回答，不要因为主题跳到新知识点、代码示例或扩展问题而拒答。"
                    "如果追问和原知识点相关，只用一两句话说明关系，然后直接回答追问。"
                    "如果关系不大，先简短说明“这和上文关系不大，可以单独看”，然后认真讲解新问题。"
                    "如果用户要求写代码、举例、换一种讲法或继续展开，都视为有效追问。"
                    "由你判断追问适合继续查什么资料，代码不会再用固定关键词生成搜索建议。"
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
                    "请返回 JSON，格式如下：\n"
                    "{"
                    "\"answer\":\"直接给用户看的追问回答\","
                    "\"key_points\":[\"回答里的关键点，1到4条\"],"
                    "\"learning_path\":[\"理解这个回答的脉络，1到3条\"],"
                    "\"pitfalls\":[\"学习中最可能卡住的问题或误区，1到3条\"],"
                    "\"search_queries\":[\"适合继续查资料的中文搜索词\",\"带资料意图的精确搜索词\"]"
                    "}\n\n"
                    "请根据下面的原文、已有解释和追问作答：\n"
                    "- 先判断追问与原知识点的关系，但关系说明最多两句话。\n"
                    "- 若关系很弱，不要拒答；先说明可以单独看，然后认真回答追问。\n"
                    "- 若追问要求写代码、举例、类比、继续展开或补充其他基础知识，按有效问题处理。\n"
                    "- 只有追问只是无意义字符、明显误输入或无法判断意图时，才请用户补充问题。\n"
                    "- 回答重心必须放在“用户追问”本身。\n"
                    "- 不要重复已有解释里的大段内容。\n"
                    "- answer 不要大量复述原文或已有解释，要围绕追问补底层原理、关键机制、概念联系和必要引申。\n"
                    "- 不要使用 Markdown 大标题或复杂排版；如果用户要求代码，可以给简短代码片段。\n"
                    "- key_points 由你从回答内容中提炼，不要依赖“关键、要点、误区”等固定词。\n"
                    "- learning_path 要直接给用户分析理解脉络，说明应按什么顺序抓住这个问题。\n"
                    "- pitfalls 要指出学习中最可能卡住的问题、误区或容易混淆的点，不要泛泛而谈。\n"
                    "- search_queries 按本地 AI skill 灵活生成 1 到 3 个 query。\n"
                    "- answer 正文控制在 550 字以内。\n\n"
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
                "请返回 JSON，格式如下：\n"
                "{"
                "\"answer\":\"直接给用户看的简短解释\","
                "\"key_points\":[\"关键点，1到4条\"],"
                "\"learning_path\":[\"理解这段内容的脉络，1到3条\"],"
                "\"pitfalls\":[\"学习中最可能卡住的问题或误区，1到3条\"],"
                "\"search_queries\":[\"适合继续查资料的中文搜索词\",\"带资料意图的精确搜索词\"]"
                "}\n\n"
                "请解释下面选中的内容。结构要求：\n"
                "先用很少的话定位它是什么、为什么重要，不要长篇复述原文。\n"
                "重点补底层原理、机制或因果关系，说明它为什么成立、解决什么问题。\n"
                "再说明它和相邻概念的联系、适用边界、使用场景或自然引申。\n"
                "然后给一个贴近大学课程的例子，最后补一个常见误区或学习提醒。\n"
                "不要使用 Markdown、标题符号、列表符号、代码围栏。\n"
                "涉及公式时直接写成可阅读的符号表达，例如 ω²=k/m、T=2π√(m/k)。\n"
                "key_points 由你从解释内容中提炼，不要依赖固定标记词。\n"
                "learning_path 要直接给用户分析理解脉络，说明先抓什么、再看什么、最后怎么用。\n"
                "pitfalls 要指出学习中最可能遇到的问题、误区或容易混淆的点，不要泛泛而谈。\n"
                "search_queries 按本地 AI skill 生成 2 到 3 个 query。\n"
                "answer 正文控制在 550 字以内。\n\n"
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
        with _no_proxy_opener.open(request, timeout=DEEPSEEK_TIMEOUT_SECONDS) as response:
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
        learning_path=["先配置 API Key", "再选中网页内容点击补基础", "之后可继续追问具体疑惑"],
        pitfalls=["不要把 API Key 写进浏览器扩展代码", "后端未启动或 Key 未配置时不会调用 AI"],
        cached=False,
        provider="local-missing-key",
        search_queries=_build_local_search_queries(selected_text),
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


def _parse_scan_response(content: str) -> dict:
    data = _parse_json_object(content)
    summary = str(data.get("summary") or "").strip()
    terms = data.get("terms", [])

    if _looks_like_raw_json_summary(summary) or not isinstance(terms, list) or not terms:
        recovered = _recover_scan_payload(content)
        if recovered:
            return recovered

    if not summary:
        recovered_summary = _extract_json_string_field(content, "summary")
        if recovered_summary:
            data["summary"] = recovered_summary

    if not isinstance(terms, list) or not terms:
        recovered_terms = _recover_scan_terms(content)
        if recovered_terms:
            data["terms"] = recovered_terms

    return data


def _looks_like_raw_json_summary(text: str) -> bool:
    stripped = text.strip()

    if not stripped:
        return False

    if stripped.startswith(("{", "[", '"summary"', '"terms"')):
        return True

    return '"summary"' in stripped or '"terms"' in stripped


def _extract_json_string_field(content: str, field: str) -> str:
    pattern = rf'"{re.escape(field)}"\s*:\s*"((?:[^"\\]|\\.)*)"'
    match = re.search(pattern, content, re.DOTALL)

    if not match:
        return ""

    try:
        return json.loads(f'"{match.group(1)}"')
    except json.JSONDecodeError:
        return match.group(1).replace("\\n", "\n").replace('\\"', '"')


def _recover_scan_terms(content: str) -> list[dict]:
    terms: list[dict] = []
    seen: set[str] = set()

    for match in re.finditer(
        r'\{\s*"term"\s*:\s*"((?:[^"\\]|\\.)*)"(.*?)\}',
        content,
        re.DOTALL,
    ):
        try:
            term = json.loads(f'"{match.group(1)}"')
        except json.JSONDecodeError:
            term = match.group(1)

        key = str(term).strip().lower()

        if not key or key in seen:
            continue

        seen.add(key)
        tail = match.group(2)
        question = _extract_json_string_field("{" + tail, "question")
        brief = _extract_json_string_field("{" + tail, "brief")
        search_queries = _extract_json_string_list("{" + tail, "search_queries")

        terms.append(
            {
                "term": str(term).strip(),
                "question": question,
                "brief": brief,
                "search_queries": search_queries,
                "priority": 3,
            },
        )

    return terms


def _extract_json_string_list(content: str, field: str) -> list[str]:
    match = re.search(rf'"{re.escape(field)}"\s*:\s*\[(.*?)\]', content, re.DOTALL)

    if not match:
        return []

    values = re.findall(r'"((?:[^"\\]|\\.)*)"', match.group(1))
    result: list[str] = []

    for value in values:
        try:
            result.append(json.loads(f'"{value}"'))
        except json.JSONDecodeError:
            result.append(value.replace("\\n", "\n").replace('\\"', '"'))

    return result


def _recover_scan_payload(content: str) -> dict | None:
    summary = _extract_json_string_field(content, "summary")
    terms = _recover_scan_terms(content)

    if summary or terms:
        return {
            "summary": summary or "已完成 AI 扫盲词识别。",
            "terms": terms,
        }

    return None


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
            return {
                "summary": "AI 返回格式暂时无法解析，请减少识别范围后重试。",
                "terms": _recover_scan_terms(cleaned),
            }

        try:
            data = json.loads(cleaned[start : end + 1])
        except json.JSONDecodeError:
            recovered = _recover_scan_payload(cleaned)
            if recovered:
                return recovered

            return {
                "summary": "AI 返回格式暂时无法解析，请减少识别范围后重试。",
                "terms": [],
            }

    return data if isinstance(data, dict) else {"summary": "", "terms": []}


def _normalize_explain_response(
    data: dict,
    raw_content: str,
    fallback_mode: str,
    selected_text: str,
) -> tuple[str, list[str], list[str], list[str], list[str]]:
    answer = _clean_reader_text(str(data.get("answer") or ""))

    if not answer:
        answer = _clean_reader_text(raw_content.strip())

    if not answer:
        answer = "AI 没有返回解释内容。"

    key_points = _normalize_text_list(data.get("key_points"), limit=4, item_limit=80)
    if not key_points:
        key_points = [fallback_mode]

    learning_path = _normalize_text_list(data.get("learning_path"), limit=3, item_limit=90)
    pitfalls = _normalize_text_list(data.get("pitfalls"), limit=3, item_limit=90)

    search_queries = _normalize_text_list(data.get("search_queries"), limit=3, item_limit=100)
    if not search_queries:
        search_queries = _build_local_search_queries(selected_text)

    return answer, key_points, learning_path, pitfalls, search_queries


def _normalize_text_list(value: object, *, limit: int, item_limit: int) -> list[str]:
    if not isinstance(value, list):
        return []

    result: list[str] = []
    seen: set[str] = set()

    for item in value:
        text = _clean_reader_text(str(item or "")).strip()
        key = text.lower()

        if not text or key in seen:
            continue

        seen.add(key)
        result.append(text[:item_limit])

        if len(result) >= limit:
            break

    return result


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
                search_queries=[str(query).strip()[:100] for query in search_queries if str(query).strip()][:3],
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


def _build_local_search_queries(text: str) -> list[str]:
    compact = " ".join(text.split())

    if not compact:
        return []

    return [compact[:80]]


def _normalize_question(raw: dict, term: str) -> str:
    question = _clean_reader_text(str(raw.get("question") or "")).strip()

    if not question:
        question = f"需要了解“{term}”相关的基础知识吗？"

    if len(question) > 70:
        question = question[:67] + "..."

    return question
