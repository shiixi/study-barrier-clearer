const PANEL_ID = "sbc-floating-panel";
const PANEL_LAYOUT_STORAGE_KEY = "sbcPanelLayout";
const PANEL_EDGE_MARGIN = 8;
const PANEL_MIN_WIDTH = 280;
const PANEL_MIN_HEIGHT = 260;
const RESULT_EMPTY_TEXT = "\u9009\u4e2d\u7f51\u9875\u5185\u5bb9\u540e\uff0c\u8fd9\u91cc\u4f1a\u663e\u793a\u9884\u89c8\u3002";
const DEFAULT_STUDY_LINKS_ENABLED = true;
const AI_SELECTED_CONTEXT_LIMIT = 1800;
const AI_ONE_CLICK_CONTEXT_LIMIT = 4200;
const VISIBLE_TEXT_NODE_SCAN_LIMIT = 220;
const AI_SELECTED_SCAN_MIN_LENGTH = 2;
const LOCKED_SELECTION_VIEWS = new Set([
  "ai-settings",
  "manual-input",
  "session",
  "session-detail",
]);
let selectedScanRequestId = 0;
let explanationRequestId = 0;
let studyScanRequestId = 0;
let followupRequestId = 0;
let aiSettingsRequestId = 0;
let sessionRequestId = 0;

let lastSelectedText = "";
let lastSelectionSignature = "";
let currentView = "keyword-scan";
let studyLinksEnabled = DEFAULT_STUDY_LINKS_ENABLED;
let selectionReadTimer = 0;
let ignoreSelectionUntil = 0;
let viewStack = [];
const sessionObjectsById = new Map();
const followupContainersBySessionId = new Map();

initPanel();
document.addEventListener("selectionchange", scheduleRememberSelection);
document.addEventListener("mouseup", scheduleRememberSelection, true);
document.addEventListener("keyup", scheduleRememberSelection, true);

function initPanel() {
  if (document.getElementById(PANEL_ID)) {
    return;
  }

  const panel = document.createElement("aside");
  panel.id = PANEL_ID;
  panel.innerHTML = `
    <div class="sbc-header">
      <span class="sbc-title" data-role="drag-handle">\u5b9e\u65f6\u8f85\u5b66</span>
      <span class="sbc-status" data-role="status">\u5f85\u9009\u4e2d</span>
    </div>
    <button class="sbc-primary" type="button" data-role="explain-button">
      \u8865\u57fa\u7840
    </button>
    <button class="sbc-secondary sbc-one-click" type="button" data-role="one-click-scan-button">
      \u66f4\u65b0\u5173\u952e\u8bcd
    </button>
    <button class="sbc-secondary" type="button" data-role="paste-button">
      \u7c98\u8d34\u6587\u672c
    </button>
    <button class="sbc-secondary" type="button" data-role="session-button">
      \u672c\u6b21\u8bb0\u5f55
    </button>
    <button class="sbc-secondary" type="button" data-role="ai-settings-button">
      AI \u8bbe\u7f6e
    </button>
    <button class="sbc-secondary sbc-toggle-on" type="button" data-role="study-links-button">
      \u5b66\u4e60\u94fe\u63a5\uff1a\u5f00
    </button>
    <div class="sbc-selection" data-role="selection-preview">${RESULT_EMPTY_TEXT}</div>
    <div class="sbc-result" data-role="result">\u9009\u4e2d\u4e00\u6bb5\u5b66\u4e60\u5185\u5bb9\u540e\uff0c\u8fd9\u91cc\u4f1a\u5148\u66f4\u65b0\u5173\u952e\u8bcd\u548c\u5b66\u4e60\u94fe\u63a5\u3002\u9700\u8981\u8be6\u7ec6\u8bb2\u89e3\u65f6\uff0c\u518d\u70b9\u201c\u8865\u57fa\u7840\u201d\u3002</div>
  `;

  document.documentElement.appendChild(panel);
  panel.addEventListener("pointerdown", suppressSelectionReadBriefly, true);
  panel.addEventListener("click", suppressSelectionReadBriefly, true);
  restorePanelLayout(panel);
  enablePanelDrag(panel);
  enablePanelResize(panel);
  window.addEventListener("resize", () => keepPanelInViewport(panel));

  panel
    .querySelector('[data-role="explain-button"]')
    .addEventListener("click", explainSelection);
  panel
    .querySelector('[data-role="one-click-scan-button"]')
    .addEventListener("click", () => scanStudyTerms("one_click"));
  panel
    .querySelector('[data-role="paste-button"]')
    .addEventListener("click", showManualTextInput);
  panel
    .querySelector('[data-role="session-button"]')
    .addEventListener("click", loadSession);
  panel
    .querySelector('[data-role="ai-settings-button"]')
    .addEventListener("click", showAiSettings);
  panel
    .querySelector('[data-role="study-links-button"]')
    .addEventListener("click", toggleStudyLinks);
}

function scheduleRememberSelection() {
  clearTimeout(selectionReadTimer);
  selectionReadTimer = window.setTimeout(rememberSelection, 80);
}

function rememberSelection() {
  if (Date.now() < ignoreSelectionUntil) {
    return;
  }

  const selection = window.getSelection();

  if (!selection || doesSelectionTouchPanel(selection)) {
    return;
  }

  if (selection.rangeCount === 0 || selection.isCollapsed) {
    return;
  }

  const selectedText = getReadableSelectionText(selection);

  if (!selectedText) {
    return;
  }

  acceptSelectedText(selectedText, "\u5df2\u9009\u4e2d", {
    fromSelection: true,
    signature: getSelectionSignature(selection, selectedText),
  });
}

function suppressSelectionReadBriefly() {
  ignoreSelectionUntil = Date.now() + 250;
}

function getReadableSelectionText(selection) {
  const rawText = selection.toString().trim();
  const rangeTexts = [];
  const mathTexts = [];

  for (let index = 0; index < selection.rangeCount; index += 1) {
    const range = selection.getRangeAt(index);
    const clonedText = extractReadableTextFromNode(range.cloneContents());
    const mathText = findMathTextInRange(range);

    if (clonedText) {
      rangeTexts.push(clonedText);
    }

    if (mathText) {
      mathTexts.push(...mathText);
    }
  }

  const enhancedText = normalizeSearchText(rangeTexts.join(" "));
  const mathOnlyText = dedupeTexts(mathTexts).join(" ");

  if (mathOnlyText && shouldPreferMathText(rawText, mathOnlyText)) {
    return toReadableSearchText(mathOnlyText);
  }

  if (enhancedText && enhancedText.length >= rawText.length) {
    return toReadableSearchText(appendMissingMathText(enhancedText, mathTexts));
  }

  return toReadableSearchText(appendMissingMathText(rawText, mathTexts));
}

function extractReadableTextFromNode(node) {
  if (!node) {
    return "";
  }

  if (node.nodeType === Node.TEXT_NODE) {
    return node.nodeValue || "";
  }

  if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) {
    return "";
  }

  if (node.nodeType === Node.ELEMENT_NODE) {
    const mathText = getMathText(node);

    if (mathText) {
      return ` ${toReadableSearchText(mathText)} `;
    }

    if (node.matches("br")) {
      return "\n";
    }

    if (node.matches("script, style, noscript")) {
      return "";
    }
  }

  return [...node.childNodes].map(extractReadableTextFromNode).join(" ");
}

function findMathTextInRange(range) {
  const roots = new Set();
  const nearestRoot = findClosestMathRoot(range.commonAncestorContainer);

  if (nearestRoot) {
    roots.add(nearestRoot);
  }

  const container = getRangeScanRoot(range);
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT);

  for (let node = walker.currentNode; node; node = walker.nextNode()) {
    if (node === document.body || node === document.documentElement) {
      continue;
    }

    if (isMathElement(node) && rangeIntersectsNode(range, node)) {
      roots.add(node);
    }
  }

  return [...roots]
    .map(getMathText)
    .filter(Boolean);
}

function getRangeScanRoot(range) {
  const node = range.commonAncestorContainer;
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;

  if (!element) {
    return document.body;
  }

  if (element === document.body || element === document.documentElement) {
    return element;
  }

  return element.closest("p, li, div, section, article, main, td, th, blockquote, pre") || element;
}

function findClosestMathRoot(node) {
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;

  return element?.closest?.("math, .katex, .MathJax, [role='math'], [data-tex], [data-latex]") || null;
}

function isMathElement(element) {
  return Boolean(
    element.matches?.("math, .katex, .MathJax, [role='math'], [data-tex], [data-latex]"),
  );
}

function getMathText(element) {
  if (!element || !isMathElement(element)) {
    return "";
  }

  const annotation = element.querySelector?.("annotation[encoding*='tex' i]");
  const encoded = annotation?.textContent?.trim();

  if (encoded) {
    return toReadableSearchText(encoded);
  }

  const dataTex = element.getAttribute?.("data-tex") || element.getAttribute?.("data-latex");

  if (dataTex?.trim()) {
    return toReadableSearchText(dataTex);
  }

  const ariaLabel = element.getAttribute?.("aria-label");

  if (ariaLabel?.trim()) {
    return toReadableSearchText(ariaLabel);
  }

  const title = element.getAttribute?.("title");

  if (title?.trim()) {
    return toReadableSearchText(title);
  }

  return "";
}

function rangeIntersectsNode(range, node) {
  try {
    return range.intersectsNode(node);
  } catch {
    return false;
  }
}

function shouldPreferMathText(rawText, mathText) {
  if (!rawText) {
    return true;
  }

  if (/\\[A-Za-z]+|[\^_{}]/.test(mathText) && mathText.length > rawText.length) {
    return true;
  }

  return rawText.length <= 3 && mathText.length > rawText.length;
}

function appendMissingMathText(text, mathTexts) {
  const normalized = normalizeSearchText(text);
  const missingMathTexts = dedupeTexts(mathTexts)
    .filter((mathText) => !normalized.includes(mathText));

  return normalizeSearchText([normalized, ...missingMathTexts].filter(Boolean).join(" "));
}

function dedupeTexts(texts) {
  const seen = new Set();
  const result = [];

  for (const text of texts) {
    const normalized = normalizeSearchText(text);
    const key = normalized.toLowerCase();

    if (!normalized || seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(normalized);
  }

  return result;
}

function acceptSelectedText(text, statusText, options = {}) {
  const selectedText = toReadableSearchText(text);

  if (!selectedText) {
    return;
  }

  const nextSignature = options.signature || selectedText;
  const isRepeatedSelection = options.fromSelection && nextSignature === lastSelectionSignature;

  lastSelectedText = selectedText;
  setText("selection-preview", compactText(selectedText));
  setStatus(statusText);

  if (options.fromSelection) {
    if (isRepeatedSelection) {
      return;
    }

    lastSelectionSignature = nextSignature;
  } else {
    lastSelectionSignature = nextSignature;
  }

  if (options.fromSelection && LOCKED_SELECTION_VIEWS.has(currentView)) {
    return;
  }

  viewStack = [];

  renderKeywordScanShell(selectedText);
  requestSelectedTextAiTerms(selectedText);
}

function doesSelectionTouchPanel(selection) {
  const panel = document.getElementById(PANEL_ID);

  if (!panel || selection.rangeCount === 0) {
    return false;
  }

  for (let index = 0; index < selection.rangeCount; index += 1) {
    const range = selection.getRangeAt(index);

    if (
      panel.contains(range.commonAncestorContainer) ||
      panel.contains(range.startContainer) ||
      panel.contains(range.endContainer) ||
      range.intersectsNode(panel)
    ) {
      return true;
    }
  }

  return false;
}

function getSelectionSignature(selection, text) {
  if (!selection || selection.rangeCount === 0) {
    return text;
  }

  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  const position = [
    Math.round(rect.left),
    Math.round(rect.top),
    Math.round(rect.width),
    Math.round(rect.height),
  ].join(":");

  return `${text}|${position}`;
}

function explainSelection() {
  clearPageSelection();
  invalidatePendingAiRequests();
  clearOverlayStack();
  const selectedText = lastSelectedText.trim();

  if (!selectedText) {
    setStatus("\u672a\u9009\u4e2d");
    currentView = "idle";
    setText("result", "\u8bf7\u5148\u9009\u4e2d\u4e00\u53e5\u8bdd\u6216\u4e00\u6bb5\u5185\u5bb9\u3002");
    return;
  }

  setStatus("\u8bf7\u6c42\u4e2d");
  currentView = "explanation";
  renderPendingExplanation(selectedText);
  const requestId = explanationRequestId + 1;
  explanationRequestId = requestId;

  const payload = {
    page_title: document.title || null,
    page_url: location.href,
    selected_text: selectedText,
    user_level: "college student",
    mode: "basic explanation",
  };

  chrome.runtime.sendMessage(
    {
      type: "SBC_EXPLAIN_SELECTION",
      payload,
    },
    (response) => {
      if (requestId !== explanationRequestId || currentView !== "explanation") {
        return;
      }

      if (chrome.runtime.lastError) {
        setStatus("\u9519\u8bef");
        currentView = "error";
        setText("result", `\u6269\u5c55\u901a\u4fe1\u5931\u8d25\uff1a${chrome.runtime.lastError.message}`);
        return;
      }

      if (!response?.ok) {
        setStatus("\u9519\u8bef");
        currentView = "error";
        setText("result", response?.error || "\u6269\u5c55\u8bf7\u6c42\u5931\u8d25\u3002");
        return;
      }

      setStatus(response.data.cached ? "\u7f13\u5b58" : "\u5b8c\u6210");
      currentView = "explanation";
      renderExplanation(response.data);
    },
  );
}

function renderExplanation(data) {
  const result = getRoleElement("result");
  data.selected_text = data.selected_text || lastSelectedText;
  registerSessionObject(data);
  const answerText = buildExplanationReaderText(data);

  result.textContent = "";

  appendReaderParagraphs(
    result,
    answerText || "\u540e\u7aef\u6ca1\u6709\u8fd4\u56de\u89e3\u91ca\u3002",
    "sbc-answer",
  );

  renderLearningAnalysis(result, data);
  renderFollowupChat(result, data);

  renderStudyQueryLinksSection(result, data.search_queries, {
    fallbackText: lastSelectedText,
    titleText: "继续查资料",
  });
}

function renderPendingExplanation(selectedText) {
  const result = getRoleElement("result");
  result.textContent = "";

  const summary = document.createElement("p");
  summary.className = "sbc-study-summary";
  summary.textContent = "正在生成简短解释。你可以先用下面入口查资料。";
  result.appendChild(summary);

  renderStudyLinksSection(result, selectedText, {
    includeExactSearch: true,
    titleText: "先搜索选中内容",
  });
}

function buildExplanationReaderText(data) {
  const parts = [];
  const seen = new Set();
  const addPart = (text) => {
    const readerText = toReaderText(text);
    const key = readerText.replace(/\s+/g, "");

    if (!readerText || seen.has(key)) {
      return;
    }

    seen.add(key);
    parts.push(readerText);
  };

  const answer = toReaderText(data?.answer || "");

  if (answer) {
    return answer;
  }

  for (const point of Array.isArray(data?.key_points) ? data.key_points : []) {
    addPart(point);
  }

  return parts.join("\n");
}

function renderLearningAnalysis(container, data) {
  const sections = [
    {
      title: "理解脉络",
      items: normalizeReaderList(data?.learning_path),
    },
    {
      title: "容易卡住",
      items: normalizeReaderList(data?.pitfalls),
    },
  ].filter((section) => section.items.length > 0);

  if (sections.length === 0) {
    return;
  }

  const wrapper = document.createElement("section");
  wrapper.className = "sbc-learning-analysis";

  const title = document.createElement("div");
  title.className = "sbc-learning-analysis-title";
  title.textContent = "AI 学习分析";
  wrapper.appendChild(title);

  for (const section of sections) {
    const block = document.createElement("div");
    block.className = "sbc-learning-analysis-block";

    const heading = document.createElement("div");
    heading.className = "sbc-learning-analysis-heading";
    heading.textContent = section.title;
    block.appendChild(heading);

    const list = document.createElement("ol");
    list.className = "sbc-learning-analysis-list";

    for (const item of section.items) {
      const listItem = document.createElement("li");
      listItem.textContent = item;
      list.appendChild(listItem);
    }

    block.appendChild(list);
    wrapper.appendChild(block);
  }

  container.appendChild(wrapper);
}

function normalizeReaderList(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => toReaderText(item))
    .filter(Boolean)
    .slice(0, 4);
}

function renderFollowupChat(container, explanationData) {
  registerSessionObject(explanationData);
  const wrapper = document.createElement("section");
  wrapper.className = "sbc-followup";

  const title = document.createElement("div");
  title.className = "sbc-followup-title";
  title.textContent = "继续问 AI";
  wrapper.appendChild(title);

  const messages = document.createElement("div");
  messages.className = "sbc-followup-messages";
  wrapper.appendChild(messages);
  registerFollowupContainer(explanationData, messages);

  renderSavedFollowups(messages, explanationData);

  const input = document.createElement("textarea");
  input.className = "sbc-followup-input";
  input.rows = 2;
  input.placeholder = "围绕上面的解释继续提问";
  wrapper.appendChild(input);

  const actions = document.createElement("div");
  actions.className = "sbc-inline-actions";

  const sendButton = document.createElement("button");
  sendButton.className = "sbc-inline-button";
  sendButton.type = "button";
  sendButton.textContent = "发送";
  actions.appendChild(sendButton);
  wrapper.appendChild(actions);

  const submit = () => {
    const question = input.value.trim();

    if (!question) {
      setStatus("未输入");
      return;
    }

    sendFollowupQuestion(question, explanationData, messages, input, sendButton);
  };

  sendButton.addEventListener("click", submit);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      submit();
    }
  });

  container.appendChild(wrapper);
}

function sendFollowupQuestion(question, explanationData, messages, input, sendButton) {
  const requestId = followupRequestId + 1;
  followupRequestId = requestId;
  const originalText =
    toReadableSearchText(explanationData?.selected_text || "") ||
    toReadableSearchText(explanationData?.source || "") ||
    lastSelectedText.trim();
  const priorAnswer = buildExplanationReaderText(explanationData);
  const payloadText = [
    "原文：",
    originalText || "当前没有可用原文。",
    "",
    "已有解释：",
    priorAnswer || "暂无。",
    "",
    "用户追问：",
    question,
  ].join("\n");

  const questionMessage = document.createElement("p");
  questionMessage.className = "sbc-followup-user";
  questionMessage.textContent = question;
  messages.appendChild(questionMessage);

  const answerBox = document.createElement("div");
  answerBox.className = "sbc-followup-answer";
  answerBox.textContent = "正在回答...";
  messages.appendChild(answerBox);

  input.value = "";
  input.disabled = true;
  sendButton.disabled = true;
  setStatus("追问中");

  chrome.runtime.sendMessage(
    {
      type: "SBC_EXPLAIN_SELECTION",
      payload: {
        page_title: document.title || null,
        page_url: location.href,
        selected_text: limitText(payloadText, AI_ONE_CLICK_CONTEXT_LIMIT),
        user_level: "college student",
        mode: "follow-up question",
        save_session: false,
        followup_session_id: getExplanationSessionId(explanationData),
      },
    },
    (response) => {
      input.disabled = false;
      sendButton.disabled = false;

      if (requestId !== followupRequestId) {
        return;
      }

      answerBox.textContent = "";

      if (chrome.runtime.lastError) {
        setStatus("错误");
        answerBox.textContent = `扩展通信失败：${chrome.runtime.lastError.message}`;
        return;
      }

      if (!response?.ok) {
        setStatus("错误");
        answerBox.textContent = response?.error || "追问失败。";
        return;
      }

      setStatus(response.data.cached ? "缓存" : "完成");
      const answerText = buildExplanationReaderText(response.data);
      syncFollowup(explanationData, question, answerText);
    },
  );
}

function renderSavedFollowups(container, explanationData) {
  const followups = Array.isArray(explanationData?.followups)
    ? explanationData.followups
    : [];

  renderFollowupMessages(container, followups);
}

function renderFollowupMessages(container, followups) {
  container.textContent = "";

  for (const followup of followups) {
    const questionMessage = document.createElement("p");
    questionMessage.className = "sbc-followup-user";
    questionMessage.textContent = toReaderText(followup.question || "");
    container.appendChild(questionMessage);

    const answerBox = document.createElement("div");
    answerBox.className = "sbc-followup-answer";
    appendReaderParagraphs(answerBox, followup.answer || "", "sbc-followup-answer-text");
    container.appendChild(answerBox);
  }
}

function rememberFollowup(explanationData, question, answer) {
  if (!explanationData) {
    return;
  }

  if (!Array.isArray(explanationData.followups)) {
    explanationData.followups = [];
  }

  explanationData.followups.push({
    question,
    answer,
  });
}

function getExplanationSessionId(explanationData) {
  const sessionId = Number(explanationData?.session_id ?? explanationData?.id);
  return Number.isFinite(sessionId) ? sessionId : null;
}

function registerSessionObject(item) {
  const sessionId = getExplanationSessionId(item);

  if (!sessionId || !item) {
    return;
  }

  if (!Array.isArray(item.followups)) {
    item.followups = [];
  }

  const registered = sessionObjectsById.get(sessionId);

  if (registered && registered !== item) {
    mergeFollowups(item, registered.followups);
    mergeFollowups(registered, item.followups);
    return;
  }

  sessionObjectsById.set(sessionId, item);
}

function registerFollowupContainer(explanationData, container) {
  const sessionId = getExplanationSessionId(explanationData);

  if (!sessionId) {
    return;
  }

  if (!followupContainersBySessionId.has(sessionId)) {
    followupContainersBySessionId.set(sessionId, new Set());
  }

  followupContainersBySessionId.get(sessionId).add(container);
}

function syncFollowup(explanationData, question, answer) {
  const sessionId = getExplanationSessionId(explanationData);

  if (!sessionId) {
    rememberFollowup(explanationData, question, answer);
    return;
  }

  const registered = sessionObjectsById.get(sessionId) || explanationData;
  registerSessionObject(registered);
  rememberFollowup(registered, question, answer);

  if (registered !== explanationData) {
    rememberFollowup(explanationData, question, answer);
  }

  const containers = followupContainersBySessionId.get(sessionId);

  if (!containers) {
    return;
  }

  for (const container of containers) {
    renderFollowupMessages(container, registered.followups);
  }
}

function mergeFollowups(target, followups) {
  if (!Array.isArray(followups)) {
    return;
  }

  for (const followup of followups) {
    if (!Array.isArray(target.followups)) {
      target.followups = [];
    }

    const exists = target.followups.some(
      (item) => item.question === followup.question && item.answer === followup.answer,
    );

    if (!exists) {
      target.followups.push(followup);
    }
  }
}

function showAiSettings() {
  if (currentView === "ai-settings") {
    closeAiSettings();
    return;
  }

  clearPageSelection();
  invalidatePendingAiRequests();
  const requestId = aiSettingsRequestId + 1;
  aiSettingsRequestId = requestId;
  pushOverlayView("ai-settings");
  updateSessionToggle(false);
  updateManualInputToggle(false);
  setStatus("读取设置");
  currentView = "ai-settings";
  setText("result", "正在读取 AI 设置...");

  chrome.runtime.sendMessage(
    {
      type: "SBC_GET_AI_SETTINGS",
    },
    (response) => {
      if (requestId !== aiSettingsRequestId || currentView !== "ai-settings") {
        return;
      }

      if (chrome.runtime.lastError) {
        setStatus("错误");
        updateAiSettingsToggle(false);
        currentView = "error";
        setText("result", `扩展通信失败：${chrome.runtime.lastError.message}`);
        return;
      }

      if (!response?.ok) {
        setStatus("错误");
        updateAiSettingsToggle(false);
        currentView = "error";
        setText("result", response?.error || "读取 AI 设置失败。");
        return;
      }

      setStatus("AI 设置");
      updateAiSettingsToggle(true);
      renderAiSettingsForm(response.data);
    },
  );
}

function closeAiSettings() {
  updateAiSettingsToggle(false);
  restorePreviousView({
    view: "idle",
    status: "待选中",
    text: "AI 设置已关闭。选中网页内容后，这里会显示学习链接。",
  });
}

function requestSelectedTextAiTerms(selectedText) {
  if (
    currentView === "ai-settings" ||
    selectedText.length < AI_SELECTED_SCAN_MIN_LENGTH
  ) {
    return;
  }

  const requestId = selectedScanRequestId + 1;
  selectedScanRequestId = requestId;

  const payload = {
    page_title: document.title || null,
    page_url: location.href,
    text: limitText(selectedText, AI_SELECTED_CONTEXT_LIMIT),
    user_level: "college student",
    mode: "selected",
    max_terms: 5,
  };

  chrome.runtime.sendMessage(
    {
      type: "SBC_SCAN_STUDY_TERMS",
      payload,
    },
    (response) => {
      if (
        requestId !== selectedScanRequestId ||
        currentView !== "keyword-scan" ||
        lastSelectedText.trim() !== selectedText
      ) {
        return;
      }

      if (chrome.runtime.lastError || !response?.ok) {
        return;
      }

      if (!Array.isArray(response.data?.terms) || response.data.terms.length === 0) {
        return;
      }

      renderStudyScan(response.data, {
        label: "选中内容",
        text: selectedText,
        sourceType: "selection",
      });
    },
  );
}

function renderAiSettingsForm(settings) {
  const result = getRoleElement("result");
  result.textContent = "";

  const summary = document.createElement("p");
  summary.className = "sbc-study-summary";
  summary.textContent = settings.configured
    ? `已配置 API Key：${settings.key_hint || "已保存"}`
    : "尚未配置 API Key。请填写你自己的 DeepSeek API Key。";
  result.appendChild(summary);

  const form = document.createElement("form");
  form.className = "sbc-settings-form";

  const apiKeyInput = createSettingsInput({
    label: "DeepSeek API Key",
    type: "password",
    placeholder: settings.configured ? "留空则保留已有密钥" : "粘贴你的 API Key",
  });
  form.appendChild(apiKeyInput.field);

  const modelInput = createSettingsInput({
    label: "模型",
    type: "text",
    value: settings.model || "deepseek-v4-flash",
    placeholder: "deepseek-v4-flash",
  });
  form.appendChild(modelInput.field);

  const baseUrlInput = createSettingsInput({
    label: "接口地址",
    type: "url",
    value: settings.base_url || "https://api.deepseek.com",
    placeholder: "https://api.deepseek.com",
  });
  form.appendChild(baseUrlInput.field);

  const thinkingField = document.createElement("label");
  thinkingField.className = "sbc-settings-field";

  const thinkingLabel = document.createElement("span");
  thinkingLabel.textContent = "思考模式";
  thinkingField.appendChild(thinkingLabel);

  const thinkingSelect = document.createElement("select");
  thinkingSelect.className = "sbc-settings-input";

  for (const option of [
    { value: "disabled", label: "关闭，优先速度" },
    { value: "enabled", label: "开启，优先质量" },
    { value: "", label: "使用模型默认" },
  ]) {
    const optionElement = document.createElement("option");
    optionElement.value = option.value;
    optionElement.textContent = option.label;
    thinkingSelect.appendChild(optionElement);
  }

  thinkingSelect.value = settings.thinking || "disabled";
  thinkingField.appendChild(thinkingSelect);
  form.appendChild(thinkingField);

  const hint = document.createElement("p");
  hint.className = "sbc-settings-hint";
  hint.textContent = "密钥会保存到本机后端的 data/ai_settings.json，不会写入扩展代码，也不会提交到 Git。";
  form.appendChild(hint);

  const actions = document.createElement("div");
  actions.className = "sbc-inline-actions";

  const saveButton = document.createElement("button");
  saveButton.className = "sbc-inline-button";
  saveButton.type = "submit";
  saveButton.textContent = "保存设置";
  actions.appendChild(saveButton);

  form.appendChild(actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveAiSettingsFromForm({
      apiKey: apiKeyInput.input.value,
      model: modelInput.input.value,
      baseUrl: baseUrlInput.input.value,
      thinking: thinkingSelect.value,
    });
  });

  result.appendChild(form);
}

function createSettingsInput({ label, type, value = "", placeholder = "" }) {
  const field = document.createElement("label");
  field.className = "sbc-settings-field";

  const labelText = document.createElement("span");
  labelText.textContent = label;
  field.appendChild(labelText);

  const input = document.createElement("input");
  input.className = "sbc-settings-input";
  input.type = type;
  input.value = value;
  input.placeholder = placeholder;
  field.appendChild(input);

  return { field, input };
}

function saveAiSettingsFromForm(values) {
  const payload = {
    api_key: values.apiKey.trim() || null,
    model: values.model.trim() || "deepseek-v4-flash",
    base_url: values.baseUrl.trim() || "https://api.deepseek.com",
    thinking: values.thinking,
  };

  setStatus("保存中");

  chrome.runtime.sendMessage(
    {
      type: "SBC_SAVE_AI_SETTINGS",
      payload,
    },
    (response) => {
      if (chrome.runtime.lastError) {
        setStatus("错误");
        updateAiSettingsToggle(false);
        currentView = "error";
        setText("result", `扩展通信失败：${chrome.runtime.lastError.message}`);
        return;
      }

      if (!response?.ok) {
        setStatus("错误");
        updateAiSettingsToggle(false);
        currentView = "error";
        setText("result", response?.error || "保存 AI 设置失败。");
        return;
      }

      setStatus("已保存");
      updateAiSettingsToggle(true);
      renderAiSettingsForm(response.data);
    },
  );
}

function scanStudyTerms(mode) {
  clearPageSelection();
  invalidatePendingAiRequests();
  clearOverlayStack();
  const context = collectOneClickScanContext();

  if (!context.text) {
    setStatus("无可读文本");
    currentView = "keyword-scan";
    setText("result", "当前页面没有采集到足够的可读文本。可以先选中一段内容，或使用“粘贴文本”。");
    return;
  }

  setStatus("识别中");
  currentView = "keyword-scan";
  renderPendingStudyScan(context, mode);
  const requestId = studyScanRequestId + 1;
  studyScanRequestId = requestId;

  const payload = {
    page_title: document.title || null,
    page_url: location.href,
    text: context.text,
    user_level: "college student",
    mode: "one_click",
    max_terms: 8,
  };

  chrome.runtime.sendMessage(
    {
      type: "SBC_SCAN_STUDY_TERMS",
      payload,
    },
    (response) => {
      if (requestId !== studyScanRequestId || currentView !== "keyword-scan") {
        return;
      }

      if (chrome.runtime.lastError) {
        setStatus("错误");
        currentView = "error";
        setText("result", `扩展通信失败：${chrome.runtime.lastError.message}`);
        return;
      }

      if (!response?.ok) {
        setStatus("错误");
        currentView = "error";
        setText("result", response?.error || "AI 扫盲词识别请求失败。");
        return;
      }

      setStatus("AI 完成");
      currentView = "keyword-scan";
      renderStudyScan(response.data, context);
    },
  );
}

function collectOneClickScanContext() {
  if (lastSelectedText.trim()) {
    return {
      text: limitText(lastSelectedText, AI_SELECTED_CONTEXT_LIMIT),
      label: "选中内容",
      sourceType: "selection",
    };
  }

  return {
    text: collectFocusedViewportText(AI_ONE_CLICK_CONTEXT_LIMIT),
    label: "当前屏幕正文",
    sourceType: "viewport",
  };
}

function getSelectionNearbyText(selection, limit, expandToBlock = false) {
  const range = selection.getRangeAt(0);
  const root = expandToBlock ? getFocusedTextBlock(range) : getRangeScanRoot(range);
  const text = extractReadableTextFromNode(root);

  return limitText(toReadableSearchText(text), limit);
}

function collectFocusedViewportText(limit) {
  const centerBlock = getViewportCenterTextBlock();

  if (centerBlock) {
    const blockText = limitText(toReadableSearchText(extractReadableTextFromNode(centerBlock)), limit);

    if (blockText.length >= 40) {
      return blockText;
    }
  }

  return collectVisiblePageText(limit);
}

function getFocusedTextBlock(range) {
  const element = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
    ? range.commonAncestorContainer
    : range.commonAncestorContainer.parentElement;

  return getReadableBlockElement(element) || getRangeScanRoot(range);
}

function getViewportCenterTextBlock() {
  const points = [
    [window.innerWidth * 0.5, window.innerHeight * 0.42],
    [window.innerWidth * 0.5, window.innerHeight * 0.55],
    [window.innerWidth * 0.38, window.innerHeight * 0.5],
    [window.innerWidth * 0.62, window.innerHeight * 0.5],
  ];

  for (const [x, y] of points) {
    const element = document.elementFromPoint(x, y);
    const block = getReadableBlockElement(element);

    if (!block || shouldSkipTextElement(block)) {
      continue;
    }

    const text = normalizeSearchText(block.innerText || block.textContent || "");

    if (text.length >= 40) {
      return block;
    }
  }

  return null;
}

function getReadableBlockElement(element) {
  if (!element) {
    return null;
  }

  return element.closest(
    "article, main, section, .content, .post, .article, .markdown-body, .prose, p, li, blockquote, pre, td, th",
  ) || element;
}

function collectVisiblePageText(limit) {
  const texts = [];
  let scanned = 0;
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (scanned >= VISIBLE_TEXT_NODE_SCAN_LIMIT) {
          return NodeFilter.FILTER_REJECT;
        }

        const text = normalizeSearchText(node.nodeValue || "");

        if (!text || text.length < 3) {
          return NodeFilter.FILTER_REJECT;
        }

        const parent = node.parentElement;

        if (!parent || shouldSkipTextElement(parent) || !isElementVisible(parent)) {
          return NodeFilter.FILTER_REJECT;
        }

        scanned += 1;
        return NodeFilter.FILTER_ACCEPT;
      },
    },
  );

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    texts.push(node.nodeValue || "");

    if (texts.join(" ").length >= limit) {
      break;
    }
  }

  return limitText(toReadableSearchText(texts.join(" ")), limit);
}

function shouldSkipTextElement(element) {
  if (document.getElementById(PANEL_ID)?.contains(element)) {
    return true;
  }

  return Boolean(
    element.closest(
      "script, style, noscript, svg, canvas, iframe, input, textarea, select, button, nav, header, footer, aside, menu, [role='navigation'], [role='banner'], [role='contentinfo'], [aria-hidden='true']",
    ),
  );
}

function isElementVisible(element) {
  const style = window.getComputedStyle(element);

  if (
    style.display === "none" ||
    style.visibility === "hidden" ||
    Number(style.opacity) === 0
  ) {
    return false;
  }

  const rect = element.getBoundingClientRect();

  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom >= 0 &&
    rect.right >= 0 &&
    rect.top <= window.innerHeight &&
    rect.left <= window.innerWidth
  );
}

function limitText(text, limit) {
  const normalized = normalizeSearchText(text);

  if (normalized.length <= limit) {
    return normalized;
  }

  const headLength = Math.floor(limit * 0.65);
  const tailLength = limit - headLength - 18;

  return `${normalized.slice(0, headLength)} [中间已截断] ${normalized.slice(-tailLength)}`;
}

function renderStudyScan(data, context) {
  const result = getRoleElement("result");
  const terms = Array.isArray(data.terms) ? data.terms : [];

  result.textContent = "";

  const summary = document.createElement("p");
  summary.className = "sbc-study-summary";
  summary.textContent = toReaderText(data.summary || "AI 已完成扫盲词识别。");
  result.appendChild(summary);

  if (context.sourceType !== "selection") {
    const meta = document.createElement("p");
    meta.className = "sbc-ai-meta";
    meta.textContent = `来源：${context.label}；模式：一键识别；服务：${formatProvider(data.provider)}`;
    result.appendChild(meta);
  }

  if (data.source) {
    const source = document.createElement("p");
    source.className = "sbc-ai-source";
    source.textContent = `采集片段：${toReaderText(data.source)}`;
    result.appendChild(source);
  }

  if (terms.length === 0) {
    const empty = document.createElement("p");
    empty.className = "sbc-session-empty";
    empty.textContent = "暂时没有识别出可用扫盲词。若尚未配置 API Key，请点击“AI 设置”填写。";
    result.appendChild(empty);
    return;
  }

  const list = document.createElement("ol");
  list.className = "sbc-ai-term-list";

  for (const term of terms) {
    list.appendChild(createStudyTermItem(term));
  }

  result.appendChild(list);
}

function renderKeywordScanShell(selectedText) {
  const result = getRoleElement("result");
  result.textContent = "";
  currentView = "keyword-scan";

  const summary = document.createElement("p");
  summary.className = "sbc-study-summary";
  summary.textContent = "正在根据当前选中文本识别关键词。需要详细讲解时，再点“补基础”。";
  result.appendChild(summary);

  renderStudyLinksSection(result, selectedText, {
    includeExactSearch: studyLinksEnabled,
    titleText: "先搜索选中的原文",
    emptyText: studyLinksEnabled
      ? "选中内容过长。关键词识别完成后会显示更适合学习的入口。"
      : "原文搜索入口已关闭。关键词识别完成后会显示更适合学习的入口。",
    exactFallbackText: "可以先直接搜选中原文。",
  });
}

function createStudyTermItem(term) {
  const item = document.createElement("li");
  item.className = "sbc-ai-term-item";

  const title = document.createElement("strong");
  title.className = "sbc-study-term";
  title.textContent = term.term || "未命名扫盲词";
  item.appendChild(title);

  const question = document.createElement("p");
  question.className = "sbc-ai-term-question";
  question.textContent =
    term.question || `需要了解“${term.term || "这个概念"}”相关的基础知识吗？`;
  item.appendChild(question);

  if (term.brief) {
    const brief = document.createElement("p");
    brief.className = "sbc-ai-term-brief";
    brief.textContent = toReaderText(term.brief);
    item.appendChild(brief);
  }

  const links = document.createElement("div");
  links.className = "sbc-study-links";

  for (const link of buildStudyLinksForTerm(term)) {
    links.appendChild(createStudyAnchor(link));
  }

  item.appendChild(links);
  return item;
}

function buildStudyLinksForTerm(term) {
  const queries = Array.isArray(term.search_queries)
    ? term.search_queries
        .map((query) => toReadableSearchText(String(query || "")))
        .filter(Boolean)
    : [];
  const fallbackQuery = toReadableSearchText(term.term || "");
  const searchQueries = queries.length > 0
    ? queries
    : [fallbackQuery].filter(Boolean);

  return buildAiStudyLinks(searchQueries);
}

function buildAiStudyLinks(searchQueries) {
  const links = [];

  searchQueries.slice(0, 3).forEach((query, index) => {
    const encodedText = encodeURIComponent(query);
    const suffix = index === 0 ? "" : String(index + 1);

    links.push(
      {
        label: `Bing${suffix}`,
        className: "sbc-link-domestic",
        url: `https://www.bing.com/search?q=${encodedText}`,
      },
      {
        label: `百度${suffix}`,
        className: "sbc-link-domestic",
        url: `https://www.baidu.com/s?wd=${encodedText}`,
      },
    );
  });

  const primaryQuery = searchQueries[0];
  if (primaryQuery) {
    const encodedText = encodeURIComponent(primaryQuery);
    links.push(
      {
        label: "查出处",
        className: "sbc-link-domestic",
        url: buildExactBingUrl(primaryQuery),
      },
      {
        label: "Wikipedia",
        className: "sbc-link-limited",
        url: `https://en.wikipedia.org/w/index.php?search=${encodedText}`,
      },
    );
  }

  return dedupeLinks(links).slice(0, 8);
}

function renderPendingStudyScan(context, mode) {
  const result = getRoleElement("result");
  result.textContent = "";

  const summary = document.createElement("p");
  summary.className = "sbc-study-summary";
  summary.textContent = "正在识别当前屏幕正文的扫盲词。已先展示采集片段。";
  result.appendChild(summary);

  const source = document.createElement("p");
  source.className = "sbc-ai-source";
  source.textContent = `采集片段：${compactText(context.text)}`;
  result.appendChild(source);

  renderStudyLinksSection(result, context.text, {
    includeExactSearch: true,
    titleText: "先搜索采集内容",
  });
}

function formatProvider(provider) {
  if (provider === "deepseek") {
    return "DeepSeek";
  }

  if (provider === "local-missing-key") {
    return "本地占位";
  }

  if (provider === "deepseek-error") {
    return "DeepSeek 错误";
  }

  return provider || "未知";
}

function loadSession() {
  if (currentView === "session" || currentView === "session-detail") {
    closeSession();
    return;
  }

  clearPageSelection();
  invalidatePendingAiRequests();
  updateAiSettingsToggle(false);
  updateManualInputToggle(false);
  const requestId = sessionRequestId + 1;
  sessionRequestId = requestId;
  pushOverlayView("session");
  setStatus("\u8bfb\u53d6\u4e2d");
  updateSessionToggle(true);
  currentView = "session";
  setText("result", "\u6b63\u5728\u8bfb\u53d6\u672c\u6b21\u8bb0\u5f55...");

  chrome.runtime.sendMessage(
    {
      type: "SBC_GET_SESSION",
    },
    (response) => {
      if (requestId !== sessionRequestId || currentView !== "session") {
        return;
      }

      if (chrome.runtime.lastError) {
        setStatus("\u9519\u8bef");
        updateSessionToggle(false);
        currentView = "error";
        setText("result", `\u6269\u5c55\u901a\u4fe1\u5931\u8d25\uff1a${chrome.runtime.lastError.message}`);
        return;
      }

      if (!response?.ok) {
        setStatus("\u9519\u8bef");
        updateSessionToggle(false);
        currentView = "error";
        setText("result", response?.error || "\u8bfb\u53d6\u672c\u6b21\u8bb0\u5f55\u5931\u8d25\u3002");
        return;
      }

      setStatus("\u672c\u6b21\u8bb0\u5f55");
      currentView = "session";
      renderSession(response.data);
    },
  );
}

function closeSession() {
  updateSessionToggle(false);
  restorePreviousView({
    view: "idle",
    status: "待选中",
    text: "本次记录已关闭。选中网页内容后，这里会显示学习链接。",
  });
}

function renderSession(data) {
  const result = getRoleElement("result");
  const items = Array.isArray(data.items) ? data.items : [];
  const latestItems = items.slice().reverse();

  for (const item of items) {
    registerSessionObject(item);
  }

  result.textContent = "";
  currentView = "session";
  setStatus("\u672c\u6b21\u8bb0\u5f55");
  updateSessionToggle(true);

  const summary = document.createElement("p");
  summary.className = "sbc-session-summary";
  summary.textContent = `\u672c\u6b21\u8bb0\u5f55\uff1a${data.total ?? items.length} \u6761`;
  result.appendChild(summary);

  if (latestItems.length === 0) {
    const empty = document.createElement("p");
    empty.className = "sbc-session-empty";
    empty.textContent = "\u8fd8\u6ca1\u6709\u4fdd\u5b58\u8fc7\u89e3\u91ca\u3002";
    result.appendChild(empty);
    return;
  }

  const list = document.createElement("ol");
  list.className = "sbc-session-list";

  for (const item of latestItems) {
    const listItem = document.createElement("li");

    const button = document.createElement("button");
    button.className = "sbc-session-item-button";
    button.type = "button";
    button.addEventListener("click", () => renderSessionDetail(item, items));

    const title = document.createElement("strong");
    title.textContent = compactText(toReadableSearchText(item.selected_text || "\u672a\u547d\u540d\u8bb0\u5f55"));
    button.appendChild(title);

    const meta = document.createElement("span");
    meta.className = "sbc-session-meta";
    meta.textContent = item.page_title ? `\u9875\u9762\uff1a${item.page_title}` : "\u9875\u9762\u6807\u9898\u4e0d\u53ef\u7528";
    button.appendChild(meta);

    listItem.appendChild(button);

    list.appendChild(listItem);
  }

  result.appendChild(list);
}

function renderSessionDetail(item, allItems) {
  const result = getRoleElement("result");

  result.textContent = "";
  setStatus("\u8bb0\u5f55\u8be6\u60c5");
  currentView = "session-detail";

  const backButton = document.createElement("button");
  backButton.className = "sbc-inline-button";
  backButton.type = "button";
  backButton.textContent = "\u8fd4\u56de\u8bb0\u5f55";
  backButton.addEventListener("click", () =>
    renderSession({
      items: allItems,
      total: allItems.length,
    }),
  );
  result.appendChild(backButton);

  const title = document.createElement("p");
  title.className = "sbc-session-detail-title";
  title.textContent = compactText(toReadableSearchText(item.selected_text || "\u672a\u547d\u540d\u8bb0\u5f55"));
  result.appendChild(title);

  const meta = document.createElement("p");
  meta.className = "sbc-session-meta";
  meta.textContent = item.page_title ? `\u9875\u9762\uff1a${item.page_title}` : "\u9875\u9762\u6807\u9898\u4e0d\u53ef\u7528";
  result.appendChild(meta);

  appendReaderParagraphs(
    result,
    buildExplanationReaderText(item) || "\u8fd9\u6761\u8bb0\u5f55\u6ca1\u6709\u89e3\u91ca\u5185\u5bb9\u3002",
    "sbc-answer",
  );

  renderLearningAnalysis(result, item);
  renderFollowupChat(result, item);

  if (Array.isArray(item.search_queries) && item.search_queries.length > 0) {
    renderStudyQueryLinksSection(result, item.search_queries, {
      fallbackText: item.selected_text || "",
      titleText: "继续查资料",
    });
  } else {
    renderStudyLinksSection(result, item.selected_text || "", {
      includeExactSearch: true,
      titleText: "",
      emptyText: "\u8fd9\u6761\u8bb0\u5f55\u7684\u539f\u6587\u8fc7\u957f\u3002\u8bf7\u5355\u72ec\u9009\u4e2d\u4e00\u4e2a\u5173\u952e\u8bcd\u518d\u641c\u7d22\u3002",
    });
  }
}

function showManualTextInput() {
  if (currentView === "manual-input") {
    closeManualTextInput();
    return;
  }

  clearPageSelection();
  invalidatePendingAiRequests();
  updateAiSettingsToggle(false);
  updateSessionToggle(false);
  updateManualInputToggle(true);
  pushOverlayView("manual-input");
  const result = getRoleElement("result");

  result.textContent = "";
  setStatus("\u7c98\u8d34\u6587\u672c");
  currentView = "manual-input";

  const textarea = document.createElement("textarea");
  textarea.className = "sbc-manual-input";
  textarea.placeholder = "\u5728\u8fd9\u91cc\u7c98\u8d34\u4ece PDF \u6216\u7f51\u9875\u590d\u5236\u7684\u6587\u5b57";
  textarea.rows = 5;
  result.appendChild(textarea);

  const actions = document.createElement("div");
  actions.className = "sbc-inline-actions";

  const useButton = document.createElement("button");
  useButton.className = "sbc-inline-button";
  useButton.type = "button";
  useButton.textContent = "\u4f7f\u7528\u8fd9\u6bb5\u6587\u5b57";
  useButton.addEventListener("click", () => {
    const manualText = textarea.value.trim();

    if (!manualText) {
      setStatus("\u672a\u8f93\u5165");
      return;
    }

    clearOverlayStack();
    updateManualInputToggle(false);
    currentView = "keyword-scan";
    acceptSelectedText(manualText, "\u5df2\u7c98\u8d34", {
      fromSelection: false,
    });
  });

  actions.appendChild(useButton);
  result.appendChild(actions);
  textarea.focus();
}

function closeManualTextInput() {
  updateManualInputToggle(false);
  restorePreviousView({
    view: "idle",
    status: "待选中",
    text: "粘贴文本已关闭。选中网页内容后，这里会显示学习链接。",
  });
}

function toggleStudyLinks() {
  clearPageSelection();
  invalidatePendingAiRequests();
  clearOverlayStack();
  studyLinksEnabled = !studyLinksEnabled;
  updateStudyLinksToggle();

  if (!studyLinksEnabled) {
    currentView = "idle";
    setText("result", "\u539f\u6587\u641c\u7d22\u5165\u53e3\u5df2\u5173\u95ed\u3002\u9009\u4e2d\u5185\u5bb9\u540e\u4ecd\u4f1a\u8bc6\u522b\u5173\u952e\u8bcd\uff0c\u4f46\u4e0d\u663e\u793a\u76f4\u63a5\u641c\u539f\u6587\u7684\u5165\u53e3\u3002");
    return;
  }

  if (lastSelectedText.trim()) {
    renderKeywordScanShell(lastSelectedText);
    requestSelectedTextAiTerms(lastSelectedText);
  } else {
    currentView = "keyword-scan";
    setText("result", "\u539f\u6587\u641c\u7d22\u5165\u53e3\u5df2\u5f00\u542f\u3002\u9009\u4e2d\u4e00\u6bb5\u5185\u5bb9\u540e\uff0c\u8fd9\u91cc\u4f1a\u5148\u8bc6\u522b\u5173\u952e\u8bcd\u3002");
  }
}

function updateStudyLinksToggle() {
  const button = getRoleElement("study-links-button");
  button.textContent = studyLinksEnabled ? "\u5b66\u4e60\u94fe\u63a5\uff1a\u5f00" : "\u5b66\u4e60\u94fe\u63a5\uff1a\u5173";
  button.classList.toggle("sbc-toggle-on", studyLinksEnabled);
}

function updateAiSettingsToggle(isOpen) {
  const button = getRoleElement("ai-settings-button");
  button.textContent = isOpen ? "关闭 AI 设置" : "AI 设置";
  button.classList.toggle("sbc-toggle-on", isOpen);
}

function updateSessionToggle(isOpen) {
  const button = getRoleElement("session-button");
  button.textContent = isOpen ? "关闭记录" : "本次记录";
  button.classList.toggle("sbc-toggle-on", isOpen);
}

function updateManualInputToggle(isOpen) {
  const button = getRoleElement("paste-button");
  button.textContent = isOpen ? "关闭粘贴" : "粘贴文本";
  button.classList.toggle("sbc-toggle-on", isOpen);
}

function pushOverlayView(nextView) {
  if (currentView === nextView) {
    return;
  }

  const result = getRoleElement("result");
  viewStack.push({
    view: currentView,
    status: getRoleElement("status").textContent,
    nodes: Array.from(result.childNodes),
  });
}

function restorePreviousView(fallback) {
  const snapshot = viewStack.pop();
  const result = getRoleElement("result");

  if (!snapshot) {
    currentView = fallback.view;
    setStatus(fallback.status);
    setText("result", fallback.text);
    return;
  }

  currentView = snapshot.view;
  setStatus(snapshot.status || fallback.status);
  result.replaceChildren(...snapshot.nodes);
  updateAiSettingsToggle(currentView === "ai-settings");
  updateSessionToggle(currentView === "session" || currentView === "session-detail");
  updateManualInputToggle(currentView === "manual-input");
}

function clearOverlayStack() {
  viewStack = [];
  updateAiSettingsToggle(false);
  updateSessionToggle(false);
  updateManualInputToggle(false);
}

function clearPageSelection() {
  const selection = window.getSelection();

  if (selection && !selection.isCollapsed) {
    selection.removeAllRanges();
  }
}

function invalidatePendingAiRequests() {
  selectedScanRequestId += 1;
  explanationRequestId += 1;
  studyScanRequestId += 1;
}

function renderStudyLinksForText(selectedText) {
  const result = getRoleElement("result");

  result.textContent = "";
  renderStudyLinksSection(result, selectedText, {
    includeExactSearch: true,
    titleText: "\u641c\u7d22\u9009\u4e2d\u7684\u539f\u6587",
    emptyText: "\u9009\u4e2d\u5185\u5bb9\u8fc7\u957f\u3002\u975e AI \u72b6\u6001\u4e0b\uff0c\u8bf7\u5355\u72ec\u9009\u4e2d\u4e00\u4e2a\u5173\u952e\u8bcd\u6216\u77ed\u8bed\u3002",
    exactFallbackText: "\u53ef\u4ee5\u76f4\u63a5\u641c\u9009\u4e2d\u539f\u6587\u3002",
  });
  currentView = "keyword-scan";
}

function renderStudyLinksSection(result, selectedText, options = {}) {
  const exactSearchText = options.includeExactSearch
    ? buildExactSearchText(selectedText)
    : "";

  const summary = document.createElement("p");
  summary.className = "sbc-study-summary";
  const summaryText =
    exactSearchText
      ? options.titleText ?? "\u641c\u7d22\u9009\u4e2d\u7684\u539f\u6587"
      : options.emptyText || "\u9009\u4e2d\u5185\u5bb9\u8fc7\u957f\u3002\u8bf7\u5355\u72ec\u9009\u4e2d\u4e00\u4e2a\u5173\u952e\u8bcd\u6216\u77ed\u8bed\u3002";

  if (summaryText) {
    summary.textContent = summaryText;
    result.appendChild(summary);
  }

  if (!exactSearchText) {
    return;
  }

  if (exactSearchText) {
    const exactLinks = document.createElement("div");
    exactLinks.className = "sbc-exact-search";

    const exactTitle = document.createElement("span");
    exactTitle.className = "sbc-exact-title";
    exactTitle.textContent = "\u641c\u7d22\u5168\u6587";
    exactLinks.appendChild(exactTitle);

    const legend = document.createElement("p");
    legend.className = "sbc-link-legend";
    legend.textContent = "\u84dd\u8272\u4e3a\u56fd\u5185\u8f83\u5e38\u7528\u5165\u53e3\uff1b\u6a59\u8272\u8868\u793a\u56fd\u5185\u8bbf\u95ee\u53ef\u80fd\u4e0d\u7a33\u5b9a\u3002";
    exactLinks.appendChild(legend);

    const fullText = document.createElement("textarea");
    fullText.className = "sbc-full-search-text";
    fullText.readOnly = true;
    fullText.rows = Math.min(4, Math.max(2, Math.ceil(exactSearchText.length / 56)));
    fullText.value = exactSearchText;
    exactLinks.appendChild(fullText);

    const links = document.createElement("div");
    links.className = "sbc-study-links";

    for (const link of buildExactStudyLinks(exactSearchText)) {
      links.appendChild(createStudyAnchor(link));
    }

    exactLinks.appendChild(links);
    result.appendChild(exactLinks);
  }
}

function renderStudyQueryLinksSection(result, searchQueries, options = {}) {
  const queries = Array.isArray(searchQueries)
    ? searchQueries
        .map((query) => toReadableSearchText(String(query || "")))
        .filter(Boolean)
    : [];
  const fallbackQuery = toReadableSearchText(options.fallbackText || "");
  const finalQueries = queries.length > 0
    ? queries
    : [fallbackQuery].filter(Boolean);

  if (finalQueries.length === 0) {
    return;
  }

  const exactLinks = document.createElement("div");
  exactLinks.className = "sbc-exact-search";

  const exactTitle = document.createElement("span");
  exactTitle.className = "sbc-exact-title";
  exactTitle.textContent = options.titleText || "继续查资料";
  exactLinks.appendChild(exactTitle);

  const legend = document.createElement("p");
  legend.className = "sbc-link-legend";
  legend.textContent = "搜索词由 AI 根据当前内容生成；蓝色为国内较常用入口，橙色表示国内访问可能不稳定。";
  exactLinks.appendChild(legend);

  const links = document.createElement("div");
  links.className = "sbc-study-links";

  for (const link of buildAiStudyLinks(finalQueries)) {
    links.appendChild(createStudyAnchor(link));
  }

  exactLinks.appendChild(links);
  result.appendChild(exactLinks);
}

function buildExactSearchText(text) {
  return toReadableSearchText(text);
}

function normalizeSearchText(text) {
  return text
    .replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t\r\n]+/g, " ")
    .trim();
}

function toReadableSearchText(text) {
  let readable = normalizeSearchText(text);

  if (!readable) {
    return "";
  }

  readable = readable
    .replace(/\$\$([^$]+)\$\$/g, " $1 ")
    .replace(/\$([^$]+)\$/g, " $1 ")
    .replace(/\\\((.*?)\\\)/g, " $1 ")
    .replace(/\\\[(.*?)\\\]/g, " $1 ")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/#{1,6}\s*/g, "")
    .replace(/^\s*[-*+]\s+/g, "");

  readable = normalizeMathDisplay(readable);
  readable = replaceLatexFractions(readable);
  readable = replaceLatexSqrts(readable);
  readable = replaceLatexPowersAndSubscripts(readable);
  readable = replaceMathSymbols(readable);

  return normalizeSearchText(
    readable
      .replace(/\\left\b|\\right\b/g, "")
      .replace(/\\,/g, " ")
      .replace(/[{}]/g, "")
      .replace(/\\([A-Za-z]+)/g, "$1"),
  );
}

function toReaderText(text) {
  let readable = normalizeMathDisplay(String(text || ""));
  readable = replaceLatexFractions(readable);
  readable = replaceLatexSqrts(readable);
  readable = replaceLatexPowersAndSubscripts(readable);
  readable = replaceMathSymbols(readable);

  return normalizeSearchText(readable
    .replace(/```(?:json|javascript|python|text)?/gi, "")
    .replace(/```/g, "")
    .replace(/\$\$([^$]+)\$\$/g, "$1")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\\\((.*?)\\\)/g, "$1")
    .replace(/\\\[(.*?)\\\]/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, ""));
}

function appendReaderParagraphs(container, text, className) {
  const paragraphs = splitReaderParagraphs(text);

  for (const paragraph of paragraphs) {
    const element = document.createElement("p");
    element.className = className;
    element.textContent = paragraph;
    container.appendChild(element);
  }
}

function splitReaderParagraphs(text) {
  const cleaned = toReaderText(text);

  if (!cleaned) {
    return ["暂无可显示内容。"];
  }

  const existingParagraphs = cleaned
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  if (existingParagraphs.length > 1) {
    return existingParagraphs;
  }

  const sentences = cleaned
    .split(/(?<=[。！？!?])\s*/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  if (sentences.length <= 2) {
    return [cleaned];
  }

  const paragraphs = [];

  for (let index = 0; index < sentences.length; index += 2) {
    paragraphs.push(sentences.slice(index, index + 2).join(""));
  }

  return paragraphs;
}

function replaceLatexSqrts(text) {
  let result = text;
  result = result.replace(/\\sqrt\s*\{([^{}]+)\}/g, "√($1)");
  result = result.replace(/√\s*\{([^{}]+)\}/g, "√($1)");
  result = result.replace(/\\sqrt\s+([A-Za-z0-9.]+)/g, "√$1");
  return result;
}

function replaceMathSymbols(text) {
  let result = text;
  result = result.replace(/\\cdot\b/g, "·");
  result = result.replace(/\\times\b/g, "×");
  result = result.replace(/\\div\b/g, "÷");
  result = result.replace(/\\pm\b/g, "±");
  result = result.replace(/\\leq?\b/g, "≤");
  result = result.replace(/\\geq?\b/g, "≥");
  result = result.replace(/\\neq\b/g, "≠");
  result = result.replace(/\\approx\b/g, "≈");
  result = result.replace(/\\infty\b/g, "∞");
  result = result.replace(/\\rightarrow\b|\\to\b/g, "→");
  return result;
}

function replaceLatexFractions(text) {
  let result = text;
  result = result.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "($1)/($2)");
  return result;
}

function replaceLatexPowersAndSubscripts(text) {
  let result = text;
  result = result.replace(/\^\{([^{}]+)\}/g, (_, value) => toSuperscript(value));
  result = result.replace(/\^([A-Za-z0-9+\-=()])/g, (_, value) => toSuperscript(value));
  result = result.replace(/_\{([^{}]+)\}/g, (_, value) => toSubscript(value));
  result = result.replace(/_([A-Za-z0-9+\-=()])/g, (_, value) => toSubscript(value));
  return result;
}

function normalizeMathDisplay(text) {
  const replacements = [
    ["\\omega", "ω"],
    ["\\Omega", "Ω"],
    ["\\alpha", "α"],
    ["\\Alpha", "Α"],
    ["\\beta", "β"],
    ["\\Beta", "Β"],
    ["\\gamma", "γ"],
    ["\\Gamma", "Γ"],
    ["\\delta", "δ"],
    ["\\Delta", "Δ"],
    ["\\epsilon", "ε"],
    ["\\varepsilon", "ε"],
    ["\\zeta", "ζ"],
    ["\\eta", "η"],
    ["\\theta", "θ"],
    ["\\vartheta", "ϑ"],
    ["\\Theta", "Θ"],
    ["\\iota", "ι"],
    ["\\kappa", "κ"],
    ["\\lambda", "λ"],
    ["\\Lambda", "Λ"],
    ["\\mu", "μ"],
    ["\\nu", "ν"],
    ["\\xi", "ξ"],
    ["\\Xi", "Ξ"],
    ["\\pi", "π"],
    ["\\Pi", "Π"],
    ["\\rho", "ρ"],
    ["\\sigma", "σ"],
    ["\\Sigma", "Σ"],
    ["\\tau", "τ"],
    ["\\upsilon", "υ"],
    ["\\phi", "φ"],
    ["\\varphi", "φ"],
    ["\\Phi", "Φ"],
    ["\\chi", "χ"],
    ["\\psi", "ψ"],
    ["\\Psi", "Ψ"],
  ];
  let result = text;

  for (const [source, target] of replacements) {
    result = result.split(source).join(target);
  }

  for (const [source, target] of [
    ["omega", "ω"],
    ["Omega", "Ω"],
    ["alpha", "α"],
    ["beta", "β"],
    ["gamma", "γ"],
    ["delta", "δ"],
    ["epsilon", "ε"],
    ["theta", "θ"],
    ["lambda", "λ"],
    ["mu", "μ"],
    ["pi", "π"],
    ["sigma", "σ"],
    ["phi", "φ"],
  ]) {
    result = result.replace(new RegExp(`\\b${source}\\b`, "g"), target);
  }

  result = result.replace(/([A-Za-zα-ωΑ-Ω0-9()]+)平方/g, "$1²");
  result = result.replace(/([A-Za-zα-ωΑ-Ω0-9()]+)立方/g, "$1³");
  result = result.replace(/([A-Za-zα-ωΑ-Ω0-9().]+)的([0-9+-]+)次方/g, (_, base, power) => `${base}${toSuperscript(power)}`);
  result = result.replace(/([A-Za-zα-ωΑ-Ω0-9().]+)除以([A-Za-zα-ωΑ-Ω0-9().]+)/g, "$1/$2");
  result = result.replace(/([A-Za-zα-ωΑ-Ω0-9().]+)乘以([A-Za-zα-ωΑ-Ω0-9().]+)/g, "$1·$2");
  result = result.replace(/小于等于/g, "≤");
  result = result.replace(/大于等于/g, "≥");
  result = result.replace(/不等于/g, "≠");
  result = result.replace(/约等于/g, "≈");
  result = result.replace(/等于/g, "=");
  result = result.replace(/根号\s*([A-Za-zα-ωΑ-Ω0-9()./]+)/g, "√($1)");

  return result;
}

function toSuperscript(value) {
  const map = {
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
    "=": "⁼",
    "(": "⁽",
    ")": "⁾",
    "n": "ⁿ",
    "i": "ⁱ",
  };

  return String(value).split("").map((char) => map[char] || char).join("");
}

function toSubscript(value) {
  const map = {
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
    "=": "₌",
    "(": "₍",
    ")": "₎",
    "a": "ₐ",
    "e": "ₑ",
    "h": "ₕ",
    "i": "ᵢ",
    "j": "ⱼ",
    "k": "ₖ",
    "l": "ₗ",
    "m": "ₘ",
    "n": "ₙ",
    "o": "ₒ",
    "p": "ₚ",
    "r": "ᵣ",
    "s": "ₛ",
    "t": "ₜ",
    "u": "ᵤ",
    "v": "ᵥ",
    "x": "ₓ",
  };

  return String(value).split("").map((char) => map[char] || char).join("");
}

function buildExactStudyLinks(text) {
  const encodedText = encodeURIComponent(text);

  return [
    {
      label: "Bing / Edge",
      className: "sbc-link-domestic",
      url: `https://www.bing.com/search?q=${encodedText}`,
    },
    {
      label: "\u767e\u5ea6",
      className: "sbc-link-domestic",
      url: `https://www.baidu.com/s?wd=${encodedText}`,
    },
    {
      label: "\u67e5\u51fa\u5904",
      className: "sbc-link-domestic",
      url: buildExactBingUrl(text),
    },
    {
      label: "Google",
      className: "sbc-link-limited",
      url: `https://www.google.com/search?q=${encodedText}`,
    },
    {
      label: "\u7ef4\u57fa\u767e\u79d1",
      className: "sbc-link-limited",
      url: `https://en.wikipedia.org/w/index.php?search=${encodedText}`,
    },
  ];
}

function buildExactBingUrl(term) {
  return `https://www.bing.com/search?q=${encodeURIComponent(`"${term}"`)}`;
}

function dedupeLinks(links) {
  const seen = new Set();
  const result = [];

  for (const link of links) {
    if (!link.url || seen.has(link.url)) {
      continue;
    }

    seen.add(link.url);
    result.push(link);
  }

  return result;
}

function createStudyAnchor(link) {
  const anchor = document.createElement("a");
  anchor.href = link.url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  anchor.textContent = link.label;
  anchor.className = link.className;
  return anchor;
}

function compactText(text) {
  const normalized = text.replace(/\s+/g, " ");
  return normalized.length > 120 ? `${normalized.slice(0, 120)}...` : normalized;
}

function restorePanelLayout(panel) {
  if (!canUseExtensionStorage()) {
    return;
  }

  chrome.storage.local.get(PANEL_LAYOUT_STORAGE_KEY, (data) => {
    const layout = data?.[PANEL_LAYOUT_STORAGE_KEY];

    if (!layout || typeof layout !== "object") {
      return;
    }

    const width = clampNumber(layout.width, PANEL_MIN_WIDTH, window.innerWidth - PANEL_EDGE_MARGIN * 2);
    const height = clampNumber(layout.height, PANEL_MIN_HEIGHT, window.innerHeight - PANEL_EDGE_MARGIN * 2);
    const left = clampNumber(layout.left, PANEL_EDGE_MARGIN, window.innerWidth - width - PANEL_EDGE_MARGIN);
    const top = clampNumber(layout.top, PANEL_EDGE_MARGIN, window.innerHeight - height - PANEL_EDGE_MARGIN);

    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.right = "auto";

    if (Number.isFinite(width)) {
      panel.style.width = `${width}px`;
    }

    if (Number.isFinite(height)) {
      panel.style.height = `${height}px`;
    }
  });
}

function enablePanelDrag(panel) {
  const handle = panel.querySelector('[data-role="drag-handle"]');

  if (!handle) {
    return;
  }

  handle.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    panel.setPointerCapture(event.pointerId);
    panel.classList.add("sbc-dragging");

    const rect = panel.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const startLeft = rect.left;
    const startTop = rect.top;

    const onPointerMove = (moveEvent) => {
      const width = panel.offsetWidth;
      const height = panel.offsetHeight;
      const nextLeft = clampNumber(
        startLeft + moveEvent.clientX - startX,
        PANEL_EDGE_MARGIN,
        window.innerWidth - width - PANEL_EDGE_MARGIN,
      );
      const nextTop = clampNumber(
        startTop + moveEvent.clientY - startY,
        PANEL_EDGE_MARGIN,
        window.innerHeight - height - PANEL_EDGE_MARGIN,
      );

      panel.style.left = `${nextLeft}px`;
      panel.style.top = `${nextTop}px`;
      panel.style.right = "auto";
    };

    const onPointerUp = () => {
      panel.classList.remove("sbc-dragging");
      panel.releasePointerCapture(event.pointerId);
      panel.removeEventListener("pointermove", onPointerMove);
      panel.removeEventListener("pointerup", onPointerUp);
      panel.removeEventListener("pointercancel", onPointerUp);
      savePanelLayout(panel);
    };

    panel.addEventListener("pointermove", onPointerMove);
    panel.addEventListener("pointerup", onPointerUp);
    panel.addEventListener("pointercancel", onPointerUp);
  });
}

function enablePanelResize(panel) {
  panel.addEventListener("pointerup", () => savePanelLayout(panel));
}

function savePanelLayout(panel) {
  if (!canUseExtensionStorage()) {
    return;
  }

  const rect = panel.getBoundingClientRect();
  chrome.storage.local.set({
    [PANEL_LAYOUT_STORAGE_KEY]: {
      left: Math.round(rect.left),
      top: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    },
  });
}

function keepPanelInViewport(panel) {
  const rect = panel.getBoundingClientRect();
  const width = Math.min(rect.width, window.innerWidth - PANEL_EDGE_MARGIN * 2);
  const height = Math.min(rect.height, window.innerHeight - PANEL_EDGE_MARGIN * 2);

  panel.style.width = `${Math.max(width, PANEL_MIN_WIDTH)}px`;
  panel.style.height = `${Math.max(height, PANEL_MIN_HEIGHT)}px`;
  panel.style.left = `${clampNumber(
    rect.left,
    PANEL_EDGE_MARGIN,
    window.innerWidth - panel.offsetWidth - PANEL_EDGE_MARGIN,
  )}px`;
  panel.style.top = `${clampNumber(
    rect.top,
    PANEL_EDGE_MARGIN,
    window.innerHeight - panel.offsetHeight - PANEL_EDGE_MARGIN,
  )}px`;
  panel.style.right = "auto";
  savePanelLayout(panel);
}

function canUseExtensionStorage() {
  return (
    typeof chrome !== "undefined" &&
    Boolean(chrome.storage?.local)
  );
}

function clampNumber(value, min, max) {
  if (!Number.isFinite(value)) {
    return min;
  }

  if (max < min) {
    return min;
  }

  return Math.min(Math.max(value, min), max);
}

function setStatus(value) {
  setText("status", value);
}

function setText(role, value) {
  getRoleElement(role).textContent = value;
}

function getRoleElement(role) {
  return document
    .getElementById(PANEL_ID)
    .querySelector(`[data-role="${role}"]`);
}
