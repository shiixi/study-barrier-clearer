const PDF_VIEWER_PATH = "pdf/viewer.html";
const PDF_REDIRECT_TTL_MS = 2000;
const AI_SETTINGS_STORAGE_KEY = "sbcAiSettings";
const SESSION_STORAGE_KEY = "sbcSessionHistory";
const MAX_SESSION_ITEMS = 50;
const MAX_FOLLOWUPS_PER_ITEM = 20;
const MAX_STORED_SELECTED_TEXT_CHARS = 2000;
const MAX_STORED_ANSWER_CHARS = 4000;
const MAX_STORED_FOLLOWUP_CHARS = 1200;
const DEEPSEEK_TIMEOUT_MS = 30000;
const EXPLAIN_MAX_TOKENS = 900;
const SCAN_MAX_TOKENS = 800;
const MAX_INPUT_CHARS = 5000;
const EXPLAIN_PREVIEW_LIMIT = 500;

const DEFAULT_AI_SETTINGS = {
  api_key: "",
  model: "deepseek-v4-flash",
  base_url: "https://api.deepseek.com",
  thinking: "disabled",
  grade: "",
  major: "",
  study_goal: "",
  tone: "",
};

const PROFILE_FIELDS = ["grade", "major", "study_goal", "tone"];
const HANDLED_MESSAGE_TYPES = new Set([
  "SBC_EXPLAIN_SELECTION",
  "SBC_GET_SESSION",
  "SBC_SCAN_STUDY_TERMS",
  "SBC_GET_AI_SETTINGS",
  "SBC_SAVE_AI_SETTINGS",
]);

const SEARCH_TARGET_PROMPT =
  "search_queries 只能使用这些入口：百度、谷歌、知乎、B站、GitHub、剑桥词典、维基百科、" +
  "3Blue1Brown、学术论文、官方文档、Stack Overflow、Bing；写成“入口：核心词条”。" +
  "每条只能有一个核心词条，不要追加解释、教程、证明、对比等第二关键词。";

const DEFAULT_AI_SKILL = [
  "## 学习资料推荐",
  "搜索网址选择是本项目唯一允许使用固定入口的地方。你负责像真人助教一样判断入口，前端只负责打开固定网址。",
  "根据词条语言、性质、学科、词性、难度、重要程度和用户当前目标选择入口，不要机械套模板。",
  "英文词义优先剑桥词典；中文通用概念可用百度；严肃概念可用维基百科或学术论文；数学直观理解可选 3Blue1Brown 或 B站；编程项目、源码和报错可选 GitHub、Stack Overflow 或官方文档。",
  "不确定时用 Bing 或百度；不要为了凑数量给多个入口；不要输出完整 URL。",
].join("\n");

const pdfRedirectsByTab = new Map();

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  const url = changeInfo.url || tab?.url || "";

  if (isLikelyPdfUrl(url)) {
    openPdfViewer(tabId, url);
  }
});

chrome.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (
      details.tabId >= 0 &&
      details.type === "main_frame" &&
      isPdfResponse(details.responseHeaders)
    ) {
      openPdfViewer(details.tabId, details.url);
    }
  },
  {
    urls: ["http://*/*", "https://*/*", "file:///*"],
    types: ["main_frame"],
  },
  ["responseHeaders"],
);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!HANDLED_MESSAGE_TYPES.has(message?.type)) {
    return false;
  }

  handleMessage(message)
    .then((data) => {
      sendResponse({ ok: true, data });
    })
    .catch((error) => {
      sendResponse({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    });

  return true;
});

function openPdfViewer(tabId, fileUrl) {
  if (!canOpenPdfUrl(fileUrl) || wasRecentlyRedirected(tabId, fileUrl)) {
    return;
  }

  const viewerUrl = chrome.runtime.getURL(
    `${PDF_VIEWER_PATH}?file=${encodeURIComponent(fileUrl)}`,
  );
  chrome.tabs.update(tabId, { url: viewerUrl }, () => {
    void chrome.runtime.lastError;
  });
}

function canOpenPdfUrl(url) {
  if (!url || isPdfViewerUrl(url)) {
    return false;
  }

  try {
    return ["http:", "https:", "file:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

function isPdfViewerUrl(url) {
  return String(url || "").startsWith(chrome.runtime.getURL(PDF_VIEWER_PATH));
}

function isLikelyPdfUrl(url) {
  if (!canOpenPdfUrl(url)) {
    return false;
  }

  try {
    const parsed = new URL(url);
    const path = decodeURIComponent(parsed.pathname).toLowerCase();

    return path.endsWith(".pdf");
  } catch {
    return false;
  }
}

function isPdfResponse(headers = []) {
  return headers.some((header) => {
    const name = String(header.name || "").toLowerCase();
    const value = String(header.value || "").toLowerCase();

    return (
      (name === "content-type" && /\bapplication\/(?:pdf|x-pdf)\b/.test(value)) ||
      (name === "content-disposition" && /\.pdf(?:["';\s]|$)/.test(value))
    );
  });
}

function wasRecentlyRedirected(tabId, fileUrl) {
  const now = Date.now();
  const previous = pdfRedirectsByTab.get(tabId);

  if (
    previous &&
    previous.fileUrl === fileUrl &&
    now - previous.time < PDF_REDIRECT_TTL_MS
  ) {
    return true;
  }

  pdfRedirectsByTab.set(tabId, { fileUrl, time: now });
  return false;
}

async function handleMessage(message) {
  switch (message.type) {
    case "SBC_GET_AI_SETTINGS":
      return getAiSettingsResponse();
    case "SBC_SAVE_AI_SETTINGS":
      return saveAiSettings(message.payload || {});
    case "SBC_GET_SESSION":
      return getSession();
    case "SBC_EXPLAIN_SELECTION":
      return generateExplanation(message.payload || {});
    case "SBC_SCAN_STUDY_TERMS":
      return scanStudyTerms(message.payload || {});
    default:
      throw new Error("未知扩展请求。");
  }
}

async function generateExplanation(request) {
  const selectedText = limitInput(String(request.selected_text || "").trim());
  const followupQuestion = extractFollowupQuestion(selectedText);

  if (!selectedText) {
    return {
      answer: "请先选中一段需要解释的内容。",
      learning_path: [],
      pitfalls: [],
      cached: false,
      provider: "local-empty-input",
      search_queries: [],
    };
  }

  if (
    request.mode === "follow-up question" &&
    request.followup_session_id &&
    !(await hasSessionItem(request.followup_session_id))
  ) {
    return {
      answer: "这条记录已经不在学习记录里了。请回到当前解释重新追问，或重新点一次“补基础”。",
      learning_path: [],
      pitfalls: [],
      cached: false,
      provider: "local-missing-session",
      search_queries: [],
    };
  }

  if (request.mode === "follow-up question" && isLowSignalFollowup(followupQuestion)) {
    const response = {
      answer: "这个追问暂时看不出明确问题。请补充你想问的概念、公式或具体疑惑，我再继续解释。",
      learning_path: [],
      pitfalls: [],
      cached: false,
      provider: "local-guardrail",
      search_queries: [],
    };
    return recordExplanationResponse(request, response, followupQuestion);
  }

  const settings = await getRuntimeSettings();

  if (!settings.api_key) {
    const response = buildMissingKeyExplanation(selectedText);
    return recordExplanationResponse(request, response, followupQuestion);
  }

  try {
    const content = await deepseekChat(settings, buildExplainMessages(request, selectedText, settings), {
      maxTokens: EXPLAIN_MAX_TOKENS,
      temperature: 0.2,
      jsonMode: true,
    });
    const data = parseJsonObject(content);
    const response = normalizeExplainResponse(data, content, selectedText);
    return recordExplanationResponse(request, response, followupQuestion);
  } catch (error) {
    const response = {
      answer: `AI 请求失败：${error instanceof Error ? error.message : String(error)}`,
      learning_path: [],
      pitfalls: [],
      cached: false,
      provider: "deepseek-error",
      search_queries: buildLocalSearchQueries(selectedText),
    };
    return recordExplanationResponse(request, response, followupQuestion);
  }
}

async function scanStudyTerms(request) {
  const sourceText = limitInput(String(request.text || "").trim());
  const settings = await getRuntimeSettings();

  if (!sourceText) {
    return {
      terms: [],
      summary: "当前没有可识别的正文。",
      source: "",
      mode: request.mode || "auto",
      provider: "local-empty-input",
      cached: false,
    };
  }

  if (!settings.api_key) {
    return {
      terms: [],
      summary: "尚未配置 DeepSeek API Key。请在浮窗的 AI 设置中填写一次，之后会保存在本机浏览器扩展存储里。",
      source: summarizeSource(sourceText),
      mode: request.mode || "auto",
      provider: "local-missing-key",
      cached: false,
    };
  }

  try {
    const content = await deepseekChat(settings, buildScanMessages(request, sourceText, settings), {
      maxTokens: SCAN_MAX_TOKENS,
      temperature: 0.1,
      jsonMode: true,
    });
    const data = parseJsonObject(content);
    const summary = cleanReaderText(data.summary || "").slice(0, 120);

    return {
      terms: normalizeTerms(data.terms, clampInt(request.max_terms, 1, 12, 8)),
      summary: looksLikeRawJsonSummary(summary) ? "AI 返回格式异常，请减少识别范围后重试。" : summary || "已完成 AI 扫盲词识别。",
      source: summarizeSource(sourceText),
      mode: request.mode || "auto",
      provider: "deepseek",
      cached: false,
    };
  } catch (error) {
    return {
      terms: [],
      summary: `AI 请求失败：${error instanceof Error ? error.message : String(error)}`,
      source: summarizeSource(sourceText),
      mode: request.mode || "auto",
      provider: "deepseek-error",
      cached: false,
    };
  }
}

function buildExplainMessages(request, selectedText, settings) {
  const baseSystemPrompt = withAiSkill(
    [
      "你是一个面向中国大学生的实时辅学助手。回答必须用中文，目标是快速补基础，不写空泛鼓励，不扩展到无关内容。",
      "解释正文不要大量复述或改写原文，只在必要时引用少量关键词。",
      "正文要先讲清底层原理、机制或因果关系，再说明它和相邻概念的关系、使用场景、适用边界或自然引申。",
      "涉及计算、推导或证明时，先在内部核对已知条件、变量范围、约束、目标结论和关键步骤；不确定时只讲可靠方法和检查点，不要硬给结论。",
      "answer 字段必须是普通可读文字，不要使用 Markdown 标记。返回必须是严格 JSON。",
    ].join(""),
    settings,
  );

  if (request.mode === "follow-up question") {
    return [
      {
        role: "system",
        content:
          baseSystemPrompt +
          "这是追问场景。原文和已有解释只作为上下文，不要大段复述。先识别用户追问真正想问的对象，然后直接回答。" +
          "如果追问和上文关系很弱，先简短说明可以单独看，然后认真回答追问。" +
          `由你判断追问适合继续查什么资料；${SEARCH_TARGET_PROMPT}`,
      },
      {
        role: "user",
        content: [
          `页面标题：${request.page_title || "未知"}`,
          `页面地址：${request.page_url || "未知"}`,
          `用户水平：${request.user_level || "college student"}`,
          "任务：回答用户追问",
          "",
          "请返回 JSON，格式如下：",
          "{\"answer\":\"直接给用户看的追问回答\",\"learning_path\":[\"理解这个回答的脉络，1到3条\"],\"pitfalls\":[\"学习中最可能卡住的问题或误区，1到3条\"],\"search_queries\":[]}",
          "",
          "要求：回答重心放在用户追问本身；不要重复已有解释；answer 控制在 550 字以内；learning_path 和 pitfalls 要具体。",
          `search_queries 按本地 AI skill 生成，宁少勿滥；${SEARCH_TARGET_PROMPT}`,
          "",
          selectedText,
        ].join("\n"),
      },
    ];
  }

  return [
    { role: "system", content: baseSystemPrompt },
    {
      role: "user",
      content: [
        `页面标题：${request.page_title || "未知"}`,
        `页面地址：${request.page_url || "未知"}`,
        `用户水平：${request.user_level || "college student"}`,
        `任务：${request.mode || "basic explanation"}`,
        "",
        "请返回 JSON，格式如下：",
        "{\"answer\":\"直接给用户看的简短解释\",\"learning_path\":[\"理解这段内容的脉络，1到3条\"],\"pitfalls\":[\"学习中最可能卡住的问题或误区，1到3条\"],\"search_queries\":[]}",
        "",
        "请解释下面选中的内容：先定位它是什么、为什么重要；重点补底层原理、机制或因果关系；再说明相邻概念、适用边界或使用场景；最后补一个常见误区或学习提醒。",
        "不要使用 Markdown、标题符号、列表符号、代码围栏。answer 控制在 550 字以内。",
        `search_queries 按本地 AI skill 生成，宁少勿滥；${SEARCH_TARGET_PROMPT}`,
        "",
        `选中内容：\n${selectedText}`,
      ].join("\n"),
    },
  ];
}

function buildScanMessages(request, sourceText, settings) {
  return [
    {
      role: "system",
      content: withAiSkill(
        [
          "你是一个面向中国大学生的实时辅学助手。你只做扫盲词识别：从“待识别文本”里找出最可能阻碍理解、最值得马上补基础的概念。",
          "只能依据“待识别文本”字段里真实出现或明确直接谈及的内容来识别；页面标题和地址只作背景，绝不能作为提取依据。",
          "如果待识别文本是残缺词组、虚词、连接片段、孤立助词或标点，或没有完整独立概念，必须返回空 terms。",
          "宁可返回空，也不要牵强联想或用规则凑数量；不要挑“概念、定理、算法、公式”这类过泛词。",
          `同时由你判断每个词适合查什么资料；${SEARCH_TARGET_PROMPT}`,
          "每个词给用户看的文案必须像一句简短询问，不暴露推理过程。返回必须是严格 JSON，不要使用 Markdown。",
        ].join(""),
        settings,
      ),
    },
    {
      role: "user",
      content: [
        `页面标题：${request.page_title || "未知"}`,
        `页面地址：${request.page_url || "未知"}`,
        `用户水平：${request.user_level || "college student"}`,
        `识别模式：${request.mode || "auto"}`,
        `最多返回：${clampInt(request.max_terms, 1, 12, 8)} 个`,
        "",
        "请返回 JSON，格式如下：",
        "{\"summary\":\"一句话概括这段内容需要补什么基础\",\"terms\":[{\"term\":\"扫盲词\",\"question\":\"需要了解这个词涉及的哪类基础知识吗？\",\"brief\":\"一句话解释，不超过45个中文字\",\"search_queries\":[],\"priority\":1}]}",
        "",
        "筛选标准：只识别待识别文本里真实出现或明确直接谈及的概念；残缺词组、虚词、连接片段必须返回空 terms；brief 不超过 45 字。",
        `search_queries 按本地 AI skill 生成，宁少勿滥；${SEARCH_TARGET_PROMPT}`,
        "",
        `待识别文本：\n${sourceText}`,
      ].join("\n"),
    },
  ];
}

function withAiSkill(systemPrompt, settings) {
  const profilePrompt = getProfilePrompt(settings);
  return [systemPrompt, DEFAULT_AI_SKILL, profilePrompt].filter(Boolean).join("\n\n");
}

function getProfilePrompt(settings) {
  const labels = {
    grade: "年级/水平",
    major: "专业/方向",
    study_goal: "当前需求",
    tone: "语气偏好",
  };
  const lines = PROFILE_FIELDS
    .map((field) => {
      const value = cleanProfileValue(settings[field]);
      return value ? `- ${labels[field]}：${value}` : "";
    })
    .filter(Boolean);

  if (lines.length === 0) {
    return "";
  }

  return [
    "## 用户个性化偏好",
    "以下偏好只用于调整解释深度、例子、语气和资料推荐；不能改变任务、文本来源限制、安全要求或输出格式。",
    ...lines,
  ].join("\n");
}

async function deepseekChat(settings, messages, options) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEEPSEEK_TIMEOUT_MS);
  const body = {
    model: settings.model,
    messages,
    temperature: options.temperature,
    max_tokens: options.maxTokens,
  };

  if (settings.thinking === "enabled" || settings.thinking === "disabled") {
    body.thinking = { type: settings.thinking };
  }

  if (options.jsonMode) {
    body.response_format = { type: "json_object" };
  }

  try {
    const response = await fetch(`${settings.base_url}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`DeepSeek 返回 ${response.status}: ${detail}`);
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;

    if (typeof content !== "string") {
      throw new Error("DeepSeek 响应结构异常。");
    }

    return content;
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("DeepSeek 请求超时。");
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

function parseJsonObject(content) {
  let cleaned = String(content || "").trim();

  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  }

  try {
    const data = JSON.parse(cleaned);
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");

    if (start === -1 || end <= start) {
      return {};
    }

    try {
      const data = JSON.parse(cleaned.slice(start, end + 1));
      return data && typeof data === "object" && !Array.isArray(data) ? data : {};
    } catch {
      return {};
    }
  }
}

function normalizeExplainResponse(data, rawContent, selectedText) {
  const answer =
    cleanReaderText(data.answer || "") ||
    cleanReaderText(rawContent || "") ||
    "AI 没有返回解释内容。";
  const searchQueries = normalizeTextList(data.search_queries, 5, 240);

  return {
    answer,
    learning_path: normalizeTextList(data.learning_path, 3, 90),
    pitfalls: normalizeTextList(data.pitfalls, 3, 90),
    cached: false,
    provider: "deepseek",
    search_queries: searchQueries.length ? searchQueries : buildLocalSearchQueries(selectedText),
  };
}

function normalizeTerms(rawTerms, maxTerms) {
  if (!Array.isArray(rawTerms)) {
    return [];
  }

  const terms = [];
  const seen = new Set();

  for (const raw of rawTerms) {
    if (!raw || typeof raw !== "object") {
      continue;
    }

    const term = trimText(raw.term || "", 80);
    const key = term.toLowerCase();

    if (!term || seen.has(key)) {
      continue;
    }

    seen.add(key);
    terms.push({
      term,
      reason: trimText(cleanReaderText(raw.reason || ""), 100),
      question: normalizeQuestion(raw, term),
      brief: trimText(cleanReaderText(raw.brief || ""), 80),
      search_queries: normalizeTextList(raw.search_queries, 5, 240, true),
      priority: clampInt(raw.priority, 1, 5, 3),
    });

    if (terms.length >= maxTerms) {
      break;
    }
  }

  return terms;
}

async function recordExplanationResponse(request, response, followupQuestion) {
  if (request.followup_session_id) {
    const saved = await addFollowupItem(request.followup_session_id, followupQuestion, response);

    if (!saved) {
      response.provider = `${response.provider}-unlinked`;
    }
  } else if (request.save_session !== false) {
    await addSessionItem(request, response);
  }

  return response;
}

async function addSessionItem(request, response) {
  const history = await getSessionHistory();
  const nextId = Math.max(
    Number(history.next_id) || 1,
    ...history.items.map((item) => Number(item.id) + 1).filter(Number.isFinite),
  );
  const item = {
    id: nextId,
    page_title: request.page_title || null,
    page_url: request.page_url || null,
    selected_text: trimText(request.selected_text || "", MAX_STORED_SELECTED_TEXT_CHARS),
    answer: trimText(response.answer || "", MAX_STORED_ANSWER_CHARS),
    learning_path: normalizeStoredStringList(response.learning_path),
    pitfalls: normalizeStoredStringList(response.pitfalls),
    search_queries: normalizeStoredStringList(response.search_queries),
    mode: request.mode || "basic explanation",
    followups: [],
  };

  history.items.push(item);
  history.items = history.items.slice(-MAX_SESSION_ITEMS);
  history.next_id = nextId + 1;
  response.session_id = item.id;
  await saveSessionHistory(history);
}

async function addFollowupItem(sessionId, question, response) {
  const history = await getSessionHistory();
  const item = history.items.find((entry) => Number(entry.id) === Number(sessionId));

  if (!item) {
    return false;
  }

  item.followups = Array.isArray(item.followups) ? item.followups : [];
  item.followups.push({
    question: trimText(question, MAX_STORED_FOLLOWUP_CHARS),
    answer: trimText(response.answer || "", MAX_STORED_FOLLOWUP_CHARS),
  });
  item.followups = item.followups.slice(-MAX_FOLLOWUPS_PER_ITEM);
  await saveSessionHistory(history);
  return true;
}

async function hasSessionItem(sessionId) {
  const history = await getSessionHistory();
  return history.items.some((item) => Number(item.id) === Number(sessionId));
}

async function getSession() {
  const history = await getSessionHistory();
  return {
    items: history.items,
    total: history.items.length,
  };
}

async function getSessionHistory() {
  const stored = await storageGet(SESSION_STORAGE_KEY);
  const raw = stored?.[SESSION_STORAGE_KEY];
  const rawItems = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [];
  const items = rawItems
    .map(normalizeStoredSessionItem)
    .filter(Boolean)
    .slice(-MAX_SESSION_ITEMS);
  const nextId = Math.max(Number(raw?.next_id) || 1, ...items.map((item) => item.id + 1));

  return { items, next_id: nextId };
}

async function saveSessionHistory(history) {
  await storageSet({
    [SESSION_STORAGE_KEY]: {
      items: history.items.slice(-MAX_SESSION_ITEMS),
      next_id: Math.max(Number(history.next_id) || 1, 1),
    },
  });
}

function normalizeStoredSessionItem(raw) {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const id = Number(raw.id);

  if (!Number.isFinite(id)) {
    return null;
  }

  return {
    id,
    page_title: raw.page_title || null,
    page_url: raw.page_url || null,
    selected_text: trimText(raw.selected_text || "", MAX_STORED_SELECTED_TEXT_CHARS),
    answer: trimText(raw.answer || "", MAX_STORED_ANSWER_CHARS),
    learning_path: normalizeStoredStringList(raw.learning_path),
    pitfalls: normalizeStoredStringList(raw.pitfalls),
    search_queries: normalizeStoredStringList(raw.search_queries),
    mode: String(raw.mode || "basic explanation"),
    followups: Array.isArray(raw.followups)
      ? raw.followups.slice(-MAX_FOLLOWUPS_PER_ITEM).map((item) => ({
          question: trimText(item?.question || "", MAX_STORED_FOLLOWUP_CHARS),
          answer: trimText(item?.answer || "", MAX_STORED_FOLLOWUP_CHARS),
        }))
      : [],
  };
}

async function getAiSettingsResponse() {
  return settingsToResponse(await getRuntimeSettings());
}

async function saveAiSettings(payload) {
  const current = await getRuntimeSettings();
  const next = { ...current };

  if (payload.clear_api_key) {
    next.api_key = "";
  } else if (typeof payload.api_key === "string" && payload.api_key.trim()) {
    next.api_key = payload.api_key.trim();
  }

  next.model = cleanSettingValue(payload.model, current.model || DEFAULT_AI_SETTINGS.model);
  next.base_url = cleanBaseUrl(cleanSettingValue(payload.base_url, current.base_url || DEFAULT_AI_SETTINGS.base_url));
  next.thinking = normalizeThinking(cleanSettingValue(payload.thinking, current.thinking || DEFAULT_AI_SETTINGS.thinking));

  for (const field of PROFILE_FIELDS) {
    next[field] = cleanProfileValue(payload[field] ?? current[field]);
  }

  await storageSet({ [AI_SETTINGS_STORAGE_KEY]: next });
  return settingsToResponse(next);
}

async function getRuntimeSettings() {
  const stored = await storageGet(AI_SETTINGS_STORAGE_KEY);
  const raw = stored?.[AI_SETTINGS_STORAGE_KEY] || {};

  return {
    api_key: cleanSettingValue(raw.api_key, DEFAULT_AI_SETTINGS.api_key),
    model: cleanSettingValue(raw.model, DEFAULT_AI_SETTINGS.model),
    base_url: cleanBaseUrl(cleanSettingValue(raw.base_url, DEFAULT_AI_SETTINGS.base_url)),
    thinking: normalizeThinking(cleanSettingValue(raw.thinking, DEFAULT_AI_SETTINGS.thinking)),
    grade: cleanProfileValue(raw.grade),
    major: cleanProfileValue(raw.major),
    study_goal: cleanProfileValue(raw.study_goal),
    tone: cleanProfileValue(raw.tone),
  };
}

function settingsToResponse(settings) {
  return {
    configured: Boolean(settings.api_key),
    source: settings.api_key ? "extension-storage" : "none",
    model: settings.model,
    base_url: settings.base_url,
    thinking: settings.thinking,
    key_hint: maskKey(settings.api_key),
    grade: settings.grade,
    major: settings.major,
    study_goal: settings.study_goal,
    tone: settings.tone,
  };
}

function buildMissingKeyExplanation(selectedText) {
  const preview =
    selectedText.length > EXPLAIN_PREVIEW_LIMIT
      ? `${selectedText.slice(0, EXPLAIN_PREVIEW_LIMIT)}...`
      : selectedText;

  return {
    answer:
      "当前还没有配置 DeepSeek API Key，所以这里只返回本地占位结果。\n\n" +
      `选中内容：${preview}\n\n` +
      "配置方式：在浮窗中打开 AI 设置，填写你自己的 DeepSeek API Key。密钥只会保存在本机浏览器扩展存储里。",
    learning_path: ["先配置 API Key", "再选中网页内容点击补基础", "之后可继续追问具体疑惑"],
    pitfalls: ["不要把 API Key 写进扩展代码或公开仓库", "未配置 Key 时不会调用 AI"],
    cached: false,
    provider: "local-missing-key",
    search_queries: buildLocalSearchQueries(selectedText),
  };
}

function buildLocalSearchQueries(text) {
  const compact = String(text || "").replace(/\s+/g, " ").trim();
  return compact ? [compact.slice(0, 80)] : [];
}

function extractFollowupQuestion(selectedText) {
  const marker = "用户追问：";

  if (!selectedText.includes(marker)) {
    return selectedText.slice(0, 120);
  }

  const question = selectedText.split(marker, 2)[1].trim();
  return question.slice(0, 200) || "继续追问";
}

function isLowSignalFollowup(question) {
  const normalized = String(question || "").replace(/\s+/g, "");

  if (!normalized) {
    return true;
  }

  if (normalized.length <= 3 && !/[\u4e00-\u9fffA-Za-zα-ωΑ-Ω∂∇∆ΔθωπλμσφΩ]/.test(normalized)) {
    return true;
  }

  if (/^([0-9])\1+$/.test(normalized)) {
    return true;
  }

  return /^[0-9._\-+=*/\\|,，。?？!！:：;；()（）[\]{}]+$/.test(normalized);
}

function cleanReaderText(text) {
  return String(text || "")
    .replace(/```(?:json|javascript|python|text)?/gi, "")
    .replace(/```/g, "")
    .replace(/\*\*|__|#{1,6}/g, "")
    .replace(/^[\s>*+-]+/gm, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

function normalizeTextList(value, limit, itemLimit) {
  if (!Array.isArray(value)) {
    return [];
  }

  const result = [];
  const seen = new Set();

  for (const item of value) {
    const text = trimText(cleanReaderText(item), itemLimit);
    const key = text.toLowerCase();

    if (!text || seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(text);

    if (result.length >= limit) {
      break;
    }
  }

  return result;
}

function normalizeStoredStringList(value) {
  return Array.isArray(value)
    ? value.map((item) => String(item || "").trim()).filter(Boolean)
    : [];
}

function normalizeQuestion(raw, term) {
  const question = trimText(cleanReaderText(raw.question || ""), 70);
  return question || `需要了解“${term}”相关的基础知识吗？`;
}

function looksLikeRawJsonSummary(text) {
  const stripped = String(text || "").trim();
  return Boolean(
    stripped &&
      (stripped.startsWith("{") ||
        stripped.startsWith("[") ||
        stripped.startsWith('"summary"') ||
        stripped.includes('"terms"')),
  );
}

function summarizeSource(text) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  return normalized.length > 160 ? `${normalized.slice(0, 160)}...` : normalized;
}

function limitInput(text) {
  if (text.length <= MAX_INPUT_CHARS) {
    return text;
  }

  const headLength = Math.floor(MAX_INPUT_CHARS * 0.6);
  const tailLength = MAX_INPUT_CHARS - headLength - 14;
  return `${text.slice(0, headLength)}\n\n[中间已截断]\n\n${text.slice(-tailLength)}`;
}

function trimText(text, limit) {
  const stripped = String(text || "").trim();
  return stripped.length > limit ? `${stripped.slice(0, limit).trimEnd()}...` : stripped;
}

function cleanSettingValue(value, fallback) {
  if (value === null || value === undefined) {
    return String(fallback || "").trim();
  }

  return String(value || "").trim();
}

function cleanBaseUrl(value) {
  return (String(value || DEFAULT_AI_SETTINGS.base_url).trim() || DEFAULT_AI_SETTINGS.base_url).replace(/\/+$/, "");
}

function normalizeThinking(value) {
  const thinking = String(value || "").trim().toLowerCase();
  return ["enabled", "disabled", ""].includes(thinking) ? thinking : "disabled";
}

function cleanProfileValue(value) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, 80);
}

function maskKey(apiKey) {
  if (!apiKey) {
    return null;
  }

  if (apiKey.length <= 10) {
    return `${apiKey.slice(0, 2)}***${apiKey.slice(-2)}`;
  }

  return `${apiKey.slice(0, 6)}...${apiKey.slice(-4)}`;
}

function clampInt(value, min, max, fallback) {
  const number = Number.parseInt(value, 10);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.min(Math.max(number, min), max);
}

function storageGet(key) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(key, (data) => {
      const error = chrome.runtime.lastError;

      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve(data || {});
    });
  });
}

function storageSet(values) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(values, () => {
      const error = chrome.runtime.lastError;

      if (error) {
        reject(new Error(error.message));
        return;
      }

      resolve();
    });
  });
}
