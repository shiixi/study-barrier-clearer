const PANEL_ID = "sbc-floating-panel";
const RESULT_EMPTY_TEXT = "\u9009\u4e2d\u7f51\u9875\u5185\u5bb9\u540e\uff0c\u8fd9\u91cc\u4f1a\u663e\u793a\u9884\u89c8\u3002";
const STUDY_TERM_LIMIT = 8;
const EXACT_TEXT_LIMIT = 48;
const DEFAULT_STUDY_LINKS_ENABLED = true;

const STOP_WORDS = new Set([
  "a",
  "about",
  "after",
  "also",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "because",
  "before",
  "being",
  "between",
  "by",
  "can",
  "could",
  "every",
  "example",
  "examples",
  "for",
  "from",
  "function",
  "has",
  "have",
  "how",
  "main",
  "method",
  "methods",
  "in",
  "into",
  "is",
  "it",
  "not",
  "of",
  "on",
  "or",
  "other",
  "paragraph",
  "prevent",
  "prevents",
  "result",
  "results",
  "search",
  "should",
  "simple",
  "than",
  "that",
  "the",
  "their",
  "there",
  "these",
  "they",
  "this",
  "text",
  "term",
  "terms",
  "to",
  "through",
  "type",
  "types",
  "use",
  "uses",
  "using",
  "viewed",
  "want",
  "what",
  "when",
  "where",
  "which",
  "while",
  "why",
  "will",
  "with",
  "would",
]);

const CHINESE_TERM_ENDINGS = new Set([
  "\u5b57",
  "\u8bcd",
  "\u540d",
  "\u8bed",
  "\u53e5",
  "\u6587",
  "\u6e90",
  "\u5904",
  "\u4e49",
  "\u4f8b",
  "\u5f0f",
  "\u6570",
  "\u91cf",
  "\u503c",
  "\u5f8b",
  "\u7387",
  "\u6027",
  "\u6cd5",
  "\u7406",
  "\u8bba",
  "\u5b66",
  "\u578b",
  "\u5f62",
  "\u8868",
  "\u56fe",
  "\u5668",
  "\u4ef6",
  "\u7edf",
  "\u6784",
  "\u7a0b",
  "\u7aef",
  "\u7a97",
  "\u94fe",
  "\u6811",
  "\u6808",
  "\u5806",
  "\u7801",
  "\u7d22",
]);

const CHINESE_BAD_EDGE_CHARS = new Set([
  "\u7684",
  "\u4e86",
  "\u548c",
  "\u4e0e",
  "\u6216",
  "\u5728",
  "\u540e",
  "\u524d",
  "\u4e3a",
  "\u4e48",
  "\u4ec0",
  "\u662f",
  "\u4e0d",
  "\u5f88",
  "\u4e5f",
  "\u5c31",
  "\u90fd",
  "\u8fd8",
  "\u8fd9",
  "\u90a3",
  "\u53ca",
  "\u4ee5",
  "\u7528",
  "\u5b83",
  "\u4ed6",
  "\u5979",
  "\u6211",
  "\u4f60",
  "\u4eec",
  "\u4e2d",
  "\u5c06",
  "\u628a",
  "\u88ab",
  "\u79cd",
  "\u8f6c",
  "\u5199",
  "\u5e38",
  "\u7b2c",
  "\u4e3b",
  "\u8981",
  "\u5417",
  "\u5462",
  "\u554a",
]);

const CHINESE_WEAK_TERMS = new Set([
  "\u4e00\u4e2a",
  "\u4e00\u79cd",
  "\u4e0a\u9762",
  "\u4e0b\u9762",
  "\u4e0d\u662f",
  "\u4e3a\u4ec0\u4e48",
  "\u4e4b\u524d",
  "\u4e4b\u540e",
  "\u4e5f\u662f",
  "\u4ec0\u4e48",
  "\u4ed6\u4eec",
  "\u4ee5\u53ca",
  "\u4f46\u662f",
  "\u4f60\u4eec",
  "\u4f7f\u7528",
  "\u5176\u4e2d",
  "\u5173\u4e8e",
  "\u53ef\u4ee5",
  "\u56e0\u4e3a",
  "\u5982\u4f55",
  "\u5982\u679c",
  "\u5b83\u4eec",
  "\u5185\u5bb9",
  "\u5bf9\u4e8e",
  "\u5c31\u662f",
  "\u5f53\u524d",
  "\u600e\u4e48",
  "\u6211\u4eec",
  "\u6216\u8005",
  "\u6240\u4ee5",
  "\u662f\u5426",
  "\u65f6\u5019",
  "\u73b0\u5728",
  "\u7531\u4e8e",
  "\u76ee\u524d",
  "\u6bb5\u843d",
  "\u770b\u5230",
  "\u9009\u4e2d",
  "\u5212\u53d6",
  "\u63d0\u53d6",
  "\u81ea\u52a8\u63d0\u53d6",
  "\u641c\u7d22",
  "\u7136\u540e",
  "\u8fd9\u4e2a",
  "\u8fd9\u4e9b",
  "\u8fdb\u884c",
  "\u901a\u8fc7",
  "\u90a3\u4e2a",
  "\u90a3\u4e9b",
]);

const CHINESE_CORE_NOUNS = new Set([
  "\u5f20\u91cf",
  "\u77e9\u9635",
  "\u5411\u91cf",
  "\u51fd\u6570",
  "\u53d8\u91cf",
  "\u5bf9\u8c61",
  "\u6307\u9488",
  "\u5f15\u7528",
  "\u8fdb\u7a0b",
  "\u7ebf\u7a0b",
  "\u534f\u7a0b",
  "\u95ed\u5305",
  "\u7b97\u6cd5",
  "\u6982\u5ff5",
  "\u5b9a\u7406",
  "\u516c\u5f0f",
]);

const CHINESE_TYPE_NOUNS = new Set([
  "\u6d6e\u70b9\u6570",
  "\u6574\u6570",
  "\u5c0f\u6570",
  "\u5e03\u5c14\u503c",
  "\u5b57\u7b26\u4e32",
  "\u6570\u7ec4",
  "\u5217\u8868",
  "\u5143\u7ec4",
  "\u5b57\u5178",
  "\u96c6\u5408",
  "\u6570\u636e\u7c7b\u578b",
  "\u5f20\u91cf\u7c7b\u578b",
]);

const CHINESE_SPLIT_WORDS = [
  "\u8f6c\u4e3a",
  "\u975e\u5e38",
  "\u6700\u5e38\u7528",
  "\u7b2c\u4e00\u79cd",
  "\u4e3b\u8981",
  "\u5176\u4e2d",
  "\u4ee5\u53ca",
  "\u5e76\u4e14",
  "\u56e0\u4e3a",
  "\u6240\u4ee5",
  "\u5982\u679c",
  "\u4f46\u662f",
  "\u7136\u540e",
  "\u5bf9\u4e8e",
  "\u5173\u4e8e",
  "\u4f5c\u4e3a",
  "\u4e00\u79cd",
  "\u8fd9\u79cd",
  "\u90a3\u79cd",
  "\u7c7b\u578b",
  "\u5199\u6cd5",
  "\u7b80\u5355",
  "\u5e38\u7528",
  "\u4e3a\u4ec0\u4e48",
  "\u600e\u4e48",
  "\u5982\u4f55",
  "\u4ec0\u4e48",
  "\u5728",
  "\u4e2d",
  "\u5c06",
  "\u628a",
  "\u88ab",
  "\u4e3a",
  "\u548c",
  "\u4e0e",
  "\u6216",
  "\u7684",
  "\u4e86",
  "\u662f",
  "\u6709",
  "\u79cd",
  "\u7b2c",
  "\u6700",
];

const CHINESE_STUDY_TERMS = [
  "\u5173\u952e\u8bcd",
  "\u51fa\u5904",
  "\u6765\u6e90",
  "\u5b9a\u4e49",
  "\u80cc\u666f",
  "\u7528\u6cd5",
  "\u4f8b\u5b50",
  "\u5185\u5bb9",
  "\u6bb5\u843d",
  "\u6587\u672c",
  "\u516c\u5f0f",
  "\u5b9a\u7406",
  "\u6982\u5ff5",
  "\u539f\u7406",
  "\u533a\u522b",
  "\u8054\u7cfb",
  "\u8bc1\u660e",
  "\u7ed3\u5408\u5f8b",
  "\u7b97\u6cd5",
  "\u51fd\u6570",
  "\u53d8\u91cf",
  "\u5f20\u91cf",
  "\u6d6e\u70b9\u6570",
  "\u6574\u6570",
  "\u5c0f\u6570",
  "\u5e03\u5c14\u503c",
  "\u5b57\u7b26\u4e32",
  "\u6570\u7ec4",
  "\u5217\u8868",
  "\u5143\u7ec4",
  "\u5b57\u5178",
  "\u96c6\u5408",
  "\u6570\u636e\u7c7b\u578b",
  "\u5f20\u91cf\u7c7b\u578b",
  "\u5bf9\u8c61",
  "\u7f51\u9875",
  "\u63d2\u4ef6",
  "\u6d6e\u7a97",
  "\u9009\u4e2d",
  "\u5212\u53d6",
  "\u63d0\u53d6",
  "\u81ea\u52a8\u63d0\u53d6",
  "\u540e\u7aef",
  "\u524d\u7aef",
  "\u6d4f\u89c8\u5668",
  "\u641c\u7d22",
  "\u540d\u8bcd",
  "\u672f\u8bed",
  "\u5355\u8bcd",
  "\u77e9\u9635\u4e58\u6cd5",
  "\u7ebf\u6027\u53d8\u6362",
  "\u590d\u5408\u51fd\u6570",
  "\u6982\u7387\u5206\u5e03",
  "\u65f6\u95f4\u590d\u6742\u5ea6",
  "\u7a7a\u95f4\u590d\u6742\u5ea6",
  "\u6570\u636e\u7ed3\u6784",
  "\u64cd\u4f5c\u7cfb\u7edf",
  "\u8ba1\u7b97\u673a\u7f51\u7edc",
  "\u7f16\u8bd1\u539f\u7406",
  "\u79bb\u6563\u6570\u5b66",
  "\u7ebf\u6027\u4ee3\u6570",
  "\u5fae\u79ef\u5206",
  "\u968f\u673a\u53d8\u91cf",
  "\u6781\u9650",
  "\u5bfc\u6570",
  "\u79ef\u5206",
  "\u5411\u91cf",
  "\u77e9\u9635",
  "\u7279\u5f81\u503c",
  "\u7279\u5f81\u5411\u91cf",
  "\u9012\u5f52",
  "\u6307\u9488",
  "\u5f15\u7528",
  "\u8fdb\u7a0b",
  "\u7ebf\u7a0b",
  "\u6b7b\u9501",
  "\u534f\u7a0b",
  "\u5f02\u6b65",
  "\u56de\u8c03",
  "\u95ed\u5305",
  "\u539f\u578b\u94fe",
  "\u54cd\u5e94\u6a21\u578b",
];

let lastSelectedText = "";
let currentView = "study-links";
let studyLinksEnabled = DEFAULT_STUDY_LINKS_ENABLED;

initPanel();
document.addEventListener("selectionchange", rememberSelection);

function initPanel() {
  if (document.getElementById(PANEL_ID)) {
    return;
  }

  const panel = document.createElement("aside");
  panel.id = PANEL_ID;
  panel.innerHTML = `
    <div class="sbc-header">
      <span class="sbc-title">\u5b9e\u65f6\u8f85\u5b66</span>
      <span class="sbc-status" data-role="status">\u5f85\u9009\u4e2d</span>
    </div>
    <button class="sbc-primary" type="button" data-role="explain-button">
      \u8865\u57fa\u7840
    </button>
    <button class="sbc-secondary" type="button" data-role="session-button">
      \u672c\u6b21\u8bb0\u5f55
    </button>
    <button class="sbc-secondary sbc-toggle-on" type="button" data-role="study-links-button">
      \u5b66\u4e60\u94fe\u63a5\uff1a\u5f00
    </button>
    <div class="sbc-selection" data-role="selection-preview">${RESULT_EMPTY_TEXT}</div>
    <div class="sbc-result" data-role="result">\u5b66\u4e60\u94fe\u63a5\u5df2\u5f00\u542f\u3002\u9009\u4e2d\u4e00\u6bb5\u6587\u5b57\u540e\uff0c\u6211\u4f1a\u81ea\u52a8\u63d0\u53d6\u53ef\u641c\u7d22\u7684\u8bcd\u6761\u3002</div>
  `;

  document.documentElement.appendChild(panel);

  panel
    .querySelector('[data-role="explain-button"]')
    .addEventListener("click", explainSelection);
  panel
    .querySelector('[data-role="session-button"]')
    .addEventListener("click", loadSession);
  panel
    .querySelector('[data-role="study-links-button"]')
    .addEventListener("click", toggleStudyLinks);
}

function rememberSelection() {
  const selection = window.getSelection();

  if (!selection || doesSelectionTouchPanel(selection)) {
    return;
  }

  const selectedText = selection.toString().trim();

  if (!selectedText) {
    return;
  }

  lastSelectedText = selectedText;
  setText("selection-preview", compactText(selectedText));
  setStatus("\u5df2\u9009\u4e2d");

  if (studyLinksEnabled) {
    renderStudyLinksForText(selectedText);
  }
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

function explainSelection() {
  const selectedText = lastSelectedText.trim();

  if (!selectedText) {
    setStatus("\u672a\u9009\u4e2d");
    currentView = "idle";
    setText("result", "\u8bf7\u5148\u9009\u4e2d\u4e00\u53e5\u8bdd\u6216\u4e00\u6bb5\u5185\u5bb9\u3002");
    return;
  }

  setStatus("\u8bf7\u6c42\u4e2d");
  currentView = "explanation";
  setText("result", "\u6b63\u5728\u8bf7\u6c42\u672c\u5730\u540e\u7aef...");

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
  const keyPoints = Array.isArray(data.key_points) ? data.key_points : [];

  result.textContent = "";

  const answer = document.createElement("p");
  answer.className = "sbc-answer";
  answer.textContent = data.answer || "\u540e\u7aef\u6ca1\u6709\u8fd4\u56de\u89e3\u91ca\u3002";
  result.appendChild(answer);

  if (keyPoints.length > 0) {
    const list = document.createElement("ul");
    list.className = "sbc-key-points";

    for (const point of keyPoints) {
      const item = document.createElement("li");
      item.textContent = point;
      list.appendChild(item);
    }

    result.appendChild(list);
  }
}

function loadSession() {
  setStatus("\u8bfb\u53d6\u4e2d");
  currentView = "session";
  setText("result", "\u6b63\u5728\u8bfb\u53d6\u672c\u6b21\u8bb0\u5f55...");

  chrome.runtime.sendMessage(
    {
      type: "SBC_GET_SESSION",
    },
    (response) => {
      if (chrome.runtime.lastError) {
        setStatus("\u9519\u8bef");
        currentView = "error";
        setText("result", `\u6269\u5c55\u901a\u4fe1\u5931\u8d25\uff1a${chrome.runtime.lastError.message}`);
        return;
      }

      if (!response?.ok) {
        setStatus("\u9519\u8bef");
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

function renderSession(data) {
  const result = getRoleElement("result");
  const items = Array.isArray(data.items) ? data.items : [];
  const latestItems = items.slice(-5).reverse();

  result.textContent = "";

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

    const title = document.createElement("strong");
    title.textContent = compactText(item.selected_text || "\u672a\u547d\u540d\u8bb0\u5f55");
    listItem.appendChild(title);

    const meta = document.createElement("span");
    meta.className = "sbc-session-meta";
    meta.textContent = item.page_title ? `\u9875\u9762\uff1a${item.page_title}` : "\u9875\u9762\u6807\u9898\u4e0d\u53ef\u7528";
    listItem.appendChild(meta);

    list.appendChild(listItem);
  }

  result.appendChild(list);
}

function toggleStudyLinks() {
  studyLinksEnabled = !studyLinksEnabled;
  updateStudyLinksToggle();

  if (!studyLinksEnabled) {
    setStatus("\u94fe\u63a5\u5173\u95ed");
    currentView = "idle";
    setText("result", "\u5b66\u4e60\u94fe\u63a5\u5df2\u5173\u95ed\u3002\u518d\u6b21\u70b9\u51fb\u6309\u94ae\u53ef\u91cd\u65b0\u5f00\u542f\u81ea\u52a8\u63d0\u53d6\u3002");
    return;
  }

  setStatus("\u94fe\u63a5\u5f00\u542f");

  if (lastSelectedText.trim()) {
    renderStudyLinksForText(lastSelectedText);
  } else {
    currentView = "study-links";
    setText("result", "\u5b66\u4e60\u94fe\u63a5\u5df2\u5f00\u542f\u3002\u9009\u4e2d\u4e00\u6bb5\u6587\u5b57\u540e\uff0c\u6211\u4f1a\u81ea\u52a8\u63d0\u53d6\u53ef\u641c\u7d22\u7684\u8bcd\u6761\u3002");
  }
}

function updateStudyLinksToggle() {
  const button = getRoleElement("study-links-button");
  button.textContent = studyLinksEnabled ? "\u5b66\u4e60\u94fe\u63a5\uff1a\u5f00" : "\u5b66\u4e60\u94fe\u63a5\uff1a\u5173";
  button.classList.toggle("sbc-toggle-on", studyLinksEnabled);
}

function renderStudyLinksForText(selectedText) {
  const result = getRoleElement("result");
  const terms = extractStudyTerms(selectedText);
  const exactSearchText = buildExactSearchText(selectedText);

  result.textContent = "";

  const summary = document.createElement("p");
  summary.className = "sbc-study-summary";
  summary.textContent =
    terms.length > 0
      ? "\u53ef\u80fd\u9700\u8981\u67e5\u8be2\u7684\u8bcd\u6761"
      : exactSearchText
        ? "\u672a\u63d0\u53d6\u5230\u660e\u663e\u8bcd\u6761\uff0c\u53ef\u4ee5\u76f4\u63a5\u641c\u9009\u4e2d\u539f\u6587\u3002"
      : "\u6ca1\u6709\u63d0\u53d6\u5230\u660e\u663e\u8bcd\u6761\u3002\u53ef\u4ee5\u6362\u4e00\u6bb5\u66f4\u77ed\u7684\u5173\u952e\u8bcd\u6216\u53e5\u5b50\u3002";
  result.appendChild(summary);

  if (terms.length === 0 && !exactSearchText) {
    setStatus("\u65e0\u8bcd\u6761");
    currentView = "study-links";
    return;
  }

  const legend = document.createElement("p");
  legend.className = "sbc-link-legend";
  legend.textContent = "\u84dd\u8272\u4e3a\u56fd\u5185\u8f83\u5e38\u7528\u5165\u53e3\uff1b\u6a59\u8272 * \u8868\u793a\u56fd\u5185\u8bbf\u95ee\u53ef\u80fd\u4e0d\u7a33\u5b9a\u3002";
  result.appendChild(legend);

  if (exactSearchText) {
    const exactLinks = document.createElement("div");
    exactLinks.className = "sbc-exact-search";

    const exactTitle = document.createElement("span");
    exactTitle.className = "sbc-exact-title";
    exactTitle.textContent = "\u641c\u9009\u4e2d\u539f\u6587";
    exactLinks.appendChild(exactTitle);

    const links = document.createElement("div");
    links.className = "sbc-study-links";

    for (const link of buildExactStudyLinks(exactSearchText)) {
      links.appendChild(createStudyAnchor(link));
    }

    exactLinks.appendChild(links);
    result.appendChild(exactLinks);
  }

  if (terms.length > 0) {
    const list = document.createElement("ol");
    list.className = "sbc-study-term-list";

    for (const term of terms) {
      list.appendChild(renderStudyTerm(term));
    }

    result.appendChild(list);
  }

  setStatus(terms.length > 0 ? "\u5b66\u4e60\u94fe\u63a5" : "\u539f\u6587\u641c\u7d22");
  currentView = "study-links";
}

function renderStudyTerm(term) {
  const item = document.createElement("li");

  const label = document.createElement("span");
  label.className = "sbc-study-term";
  label.textContent = term;
  item.appendChild(label);

  const links = document.createElement("div");
  links.className = "sbc-study-links";

  for (const link of buildStudyLinks(term)) {
    links.appendChild(createStudyAnchor(link));
  }

  item.appendChild(links);

  return item;
}

function extractStudyTerms(text) {
  const normalizedText = text.replace(/\s+/g, " ");
  const candidates = [
    ...extractChineseTerms(normalizedText),
    ...extractCodeTerms(normalizedText),
    ...extractShortTextTerms(normalizedText),
    ...extractPhraseTerms(normalizedText),
    ...extractSingleWordTerms(normalizedText),
  ];
  const seen = new Set();
  const terms = [];

  for (const candidate of candidates) {
    const term = normalizeTerm(candidate);
    const key = term.toLowerCase();

    if (!term || seen.has(key) || isWeakTerm(term)) {
      continue;
    }

    seen.add(key);
    terms.push(term);
  }

  return sortStudyTerms(removeNestedLooseChineseTerms(terms)).slice(
    0,
    STUDY_TERM_LIMIT,
  );
}

function extractChineseTerms(text) {
  const knownTerms = CHINESE_STUDY_TERMS.filter((term) => text.includes(term));
  const matches = text.match(/[\u4e00-\u9fffA-Za-z0-9_+-]{2,}/g) ?? [];
  const looseTerms = matches
    .filter((term) => /[\u4e00-\u9fff]/.test(term))
    .flatMap((term) => buildChineseCandidates(term));

  return [...knownTerms, ...looseTerms];
}

function buildChineseCandidates(term) {
  const candidates = [];
  const chineseRuns = splitChineseRuns(term);

  for (const chineseRun of chineseRuns) {
    const maxLength = Math.min(5, chineseRun.length);

    if (chineseRun.length <= 5 && isUsefulChineseCandidate(chineseRun)) {
      candidates.push(chineseRun);
    }

    for (let size = maxLength; size >= 2; size -= 1) {
      for (let start = 0; start <= chineseRun.length - size; start += 1) {
        const candidate = chineseRun.slice(start, start + size);

        if (isUsefulChineseCandidate(candidate)) {
          candidates.push(candidate);
        }
      }
    }
  }

  return candidates;
}

function splitChineseRuns(term) {
  let normalized = term.replace(/[^\u4e00-\u9fff]+/g, " ");

  for (const splitWord of CHINESE_SPLIT_WORDS) {
    normalized = normalized.split(splitWord).join(" ");
  }

  return normalized.split(/\s+/).filter((part) => part.length >= 2);
}

function isUsefulChineseCandidate(candidate) {
  if (
    CHINESE_WEAK_TERMS.has(candidate) ||
    candidate.length < 2 ||
    candidate.length > 5
  ) {
    return false;
  }

  if (isKnownChineseStudyTerm(candidate)) {
    return true;
  }

  const firstChar = candidate[0];
  const lastChar = candidate[candidate.length - 1];

  if (
    CHINESE_BAD_EDGE_CHARS.has(firstChar) ||
    CHINESE_BAD_EDGE_CHARS.has(lastChar)
  ) {
    return false;
  }

  if (CHINESE_TERM_ENDINGS.has(lastChar)) {
    return true;
  }

  if (candidate.length === 2 && /[\u91cf\u6570\u503c\u8bcd\u7c7b\u578b\u6cd5]$/.test(candidate)) {
    return true;
  }

  return false;
}

function extractCodeTerms(text) {
  return (
    text.match(
      /\b(?:[A-Za-z_$][\w$]*\.[A-Za-z_$][\w$]*|[A-Za-z]+_[A-Za-z0-9_]+|[A-Z]?[a-z]+[A-Z][A-Za-z]*|[A-Z]{2,})\b/g,
    ) ?? []
  );
}

function extractShortTextTerms(text) {
  const matches = text.match(/\b[A-Za-z][A-Za-z-]{2,}\b/g) ?? [];

  return matches.filter((word) => !STOP_WORDS.has(word.toLowerCase()));
}

function extractPhraseTerms(text) {
  const words = text.match(/\b[A-Za-z][A-Za-z-]*\b/g) ?? [];
  const segments = [];
  let currentSegment = [];

  for (const word of words) {
    if (STOP_WORDS.has(word.toLowerCase())) {
      if (currentSegment.length > 0) {
        segments.push(currentSegment);
      }

      currentSegment = [];
      continue;
    }

    currentSegment.push(word);
  }

  if (currentSegment.length > 0) {
    segments.push(currentSegment);
  }

  return segments.flatMap((segment) => buildPhraseCandidates(segment));
}

function buildPhraseCandidates(words) {
  const phrases = [];
  const maxPhraseLength = Math.min(4, words.length);

  for (let size = 2; size <= maxPhraseLength; size += 1) {
    for (let start = 0; start <= words.length - size; start += 1) {
      phrases.push(words.slice(start, start + size).join(" "));
    }
  }

  return phrases;
}

function extractSingleWordTerms(text) {
  const matches = text.match(/\b[A-Za-z][A-Za-z-]{6,}\b/g) ?? [];

  return matches.filter((word) => !STOP_WORDS.has(word.toLowerCase()));
}

function normalizeTerm(term) {
  return term
    .replace(/^[^A-Za-z_$\u4e00-\u9fff]+|[^A-Za-z0-9_$+\-\u4e00-\u9fff]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isWeakTerm(term) {
  const lowerTerm = term.toLowerCase();
  const words = lowerTerm.split(/\s+/);

  if (words.every((word) => STOP_WORDS.has(word))) {
    return true;
  }

  if (CHINESE_WEAK_TERMS.has(term)) {
    return true;
  }

  if (/^[\u4e00-\u9fff]+$/.test(term) && term.length > 6) {
    return true;
  }

  return term.length < 2;
}

function sortStudyTerms(terms) {
  return [...terms].sort((left, right) => {
    const leftScore = getTermSortScore(left);
    const rightScore = getTermSortScore(right);

    if (leftScore !== rightScore) {
      return leftScore - rightScore;
    }

    return left.length - right.length;
  });
}

function removeNestedLooseChineseTerms(terms) {
  return terms.filter((term) => {
    if (!/^[\u4e00-\u9fff]+$/.test(term) || isKnownChineseStudyTerm(term)) {
      return true;
    }

    if (
      CHINESE_STUDY_TERMS.some(
        (knownTerm) => knownTerm !== term && term.includes(knownTerm),
      )
    ) {
      return false;
    }

    return !terms.some(
      (otherTerm) =>
        otherTerm !== term &&
        /^[\u4e00-\u9fff]+$/.test(otherTerm) &&
        isKnownChineseStudyTerm(otherTerm) &&
        otherTerm.includes(term),
    );
  });
}

function isKnownChineseStudyTerm(term) {
  return CHINESE_STUDY_TERMS.includes(term);
}

function getTermSortScore(term) {
  if (CHINESE_CORE_NOUNS.has(term)) {
    return 0;
  }

  if (looksLikeProgrammingTerm(term)) {
    return 1;
  }

  if (CHINESE_TYPE_NOUNS.has(term)) {
    return 2;
  }

  if (isKnownChineseStudyTerm(term)) {
    return 3;
  }

  if (/^[\u4e00-\u9fff]+$/.test(term)) {
    return term.length <= 4 ? 4 : 6;
  }

  const wordCount = term.split(/\s+/).length;

  if (wordCount === 2) {
    return 5;
  }

  if (wordCount === 1 && term.length >= 7 && term.length <= 18) {
    return 5;
  }

  if (wordCount === 1) {
    return 6;
  }

  if (wordCount >= 3 && wordCount <= 4) {
    return 7;
  }

  return 8;
}

function buildExactSearchText(text) {
  const normalized = text.replace(/\s+/g, " ").trim();

  if (!normalized || normalized.length > EXACT_TEXT_LIMIT) {
    return "";
  }

  return normalized;
}

function buildStudyLinks(term) {
  const encodedTerm = encodeURIComponent(term);
  const links = [
    {
      label: "\uD83D\uDD0E Bing / Edge",
      className: "sbc-link-domestic",
      url: `https://www.bing.com/search?q=${encodedTerm}`,
    },
    {
      label: "\uD83D\uDD0E \u767e\u5ea6",
      className: "sbc-link-domestic",
      url: `https://www.baidu.com/s?wd=${encodedTerm}`,
    },
    {
      label: "\uD83D\uDCDC \u51fa\u5904",
      className: "sbc-link-domestic",
      url: buildExactBingUrl(term),
    },
    {
      label: "\uD83D\uDCDA \u77e5\u4e4e",
      className: "sbc-link-domestic",
      url: `https://www.zhihu.com/search?type=content&q=${encodedTerm}`,
    },
    {
      label: "\uD83D\uDCD6 \u7ef4\u57fa\u767e\u79d1*",
      className: "sbc-link-limited",
      url: `https://en.wikipedia.org/w/index.php?search=${encodedTerm}`,
    },
    {
      label: "\uD83D\uDCBB GitHub*",
      className: "sbc-link-limited",
      url: `https://github.com/search?q=${encodedTerm}&type=repositories`,
    },
  ];

  if (looksLikeProgrammingTerm(term)) {
    links.push(
      {
        label: "\uD83D\uDCC4 \u5b98\u65b9\u6587\u6863*",
        className: "sbc-link-limited",
        url: `https://www.google.com/search?q=${encodedTerm}%20official%20docs`,
      },
      {
        label: "\uD83D\uDCAC Stack Overflow*",
        className: "sbc-link-limited",
        url: `https://stackoverflow.com/search?q=${encodedTerm}`,
      },
    );
  } else {
    links.push(
      {
        label: "\uD83C\uDF93 \u53ef\u6c57\u5b66\u9662*",
        className: "sbc-link-limited",
        url: `https://www.khanacademy.org/search?page_search_query=${encodedTerm}`,
      },
      {
        label: "\uD83C\uDF93 MIT OCW*",
        className: "sbc-link-limited",
        url: `https://ocw.mit.edu/search/?q=${encodedTerm}`,
      },
      {
        label: "\uD83D\uDD0E Google*",
        className: "sbc-link-limited",
        url: `https://www.google.com/search?q=${encodedTerm}`,
      },
    );
  }

  return links;
}

function buildExactStudyLinks(text) {
  const encodedText = encodeURIComponent(text);

  return [
    {
      label: "\uD83D\uDD0E Bing / Edge",
      className: "sbc-link-domestic",
      url: `https://www.bing.com/search?q=${encodedText}`,
    },
    {
      label: "\uD83D\uDD0E \u767e\u5ea6",
      className: "sbc-link-domestic",
      url: `https://www.baidu.com/s?wd=${encodedText}`,
    },
    {
      label: "\uD83D\uDCDC \u67e5\u51fa\u5904",
      className: "sbc-link-domestic",
      url: buildExactBingUrl(text),
    },
  ];
}

function buildExactBingUrl(term) {
  return `https://www.bing.com/search?q=${encodeURIComponent(`"${term}"`)}`;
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

function looksLikeProgrammingTerm(term) {
  return (
    /[_.$]/.test(term) ||
    /\b[A-Z][a-z]+[A-Z][A-Za-z]*\b/.test(term) ||
    /\b(API|DOM|JSON|HTTP|CSS|HTML|Python|JavaScript|FastAPI|Pydantic|React|Vue|Node|SQL)\b/i.test(term)
  );
}

function compactText(text) {
  const normalized = text.replace(/\s+/g, " ");
  return normalized.length > 120 ? `${normalized.slice(0, 120)}...` : normalized;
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
