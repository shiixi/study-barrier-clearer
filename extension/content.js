const PANEL_ID = "sbc-floating-panel";
const PANEL_LAYOUT_STORAGE_KEY = "sbcPanelLayout";
const PANEL_EDGE_MARGIN = 8;
const PANEL_MIN_WIDTH = 280;
const PANEL_MIN_HEIGHT = 260;
const RESULT_EMPTY_TEXT = "\u9009\u4e2d\u7f51\u9875\u5185\u5bb9\u540e\uff0c\u8fd9\u91cc\u4f1a\u663e\u793a\u9884\u89c8\u3002";
const STUDY_TERM_LIMIT = 8;
const MAX_STUDY_CANDIDATE_SCORE = 6;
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

const CHINESE_SPECIALIZED_ENDINGS = new Set([
  "\u9635",
  "\u5411",
  "\u7fa4",
  "\u57df",
  "\u73af",
  "\u6838",
  "\u6808",
  "\u5806",
  "\u6811",
  "\u56fe",
  "\u8868",
  "\u94fe",
  "\u6808",
  "\u7801",
  "\u7a0b",
  "\u5668",
  "\u673a",
  "\u7edf",
  "\u7ed3",
  "\u6784",
  "\u6001",
  "\u6027",
  "\u7387",
  "\u503c",
  "\u91cf",
  "\u6570",
  "\u5143",
  "\u5b50",
  "\u7c7b",
  "\u578b",
  "\u5f0f",
  "\u6cd5",
  "\u8bba",
  "\u5b66",
  "\u8c31",
  "\u7a7a",
  "\u95f4",
  "\u7ef4",
  "\u5ea6",
  "\u8def",
  "\u7531",
  "\u7ebf",
  "\u7a0b",
  "\u7f16",
  "\u8bd1",
  "\u62bd",
  "\u8c61",
  "\u91cf",
  "\u5b50",
  "\u7ea0",
  "\u7f20",
  "\u5085",
  "\u91cc",
  "\u53f6",
  "\u53d8",
  "\u6362",
  "\u7269",
  "\u7406",
  "\u6d4b",
  "\u7f29",
  "\u79ef",
  "\u5377",
  "\u6c60",
  "\u6ce2",
  "\u7c92",
  "\u4f18",
  "\u5316",
  "\u56de",
  "\u5f52",
  "\u6b63",
  "\u5219",
  "\u8fc7",
  "\u62df",
]);

const CHINESE_SPECIALIZED_MARKERS = new Set([
  "\u77e9",
  "\u5411",
  "\u5f20",
  "\u6808",
  "\u5806",
  "\u6811",
  "\u56fe",
  "\u94fe",
  "\u6807",
  "\u6307",
  "\u5f15",
  "\u9012",
  "\u5f52",
  "\u95ed",
  "\u5305",
  "\u7ebf",
  "\u7a0b",
  "\u8fdb",
  "\u534f",
  "\u9501",
  "\u6b7b",
  "\u5f02",
  "\u6b65",
  "\u539f",
  "\u578b",
  "\u54cd",
  "\u5e94",
  "\u7f16",
  "\u8bd1",
  "\u79bb",
  "\u6563",
  "\u6982",
  "\u7387",
  "\u79ef",
  "\u5fae",
  "\u5bfc",
  "\u6781",
  "\u9650",
  "\u7279",
  "\u5f81",
  "\u7ef4",
  "\u5ea6",
  "\u7fa4",
  "\u57df",
  "\u73af",
  "\u6838",
  "\u8c31",
  "\u71b5",
  "\u68af",
  "\u5ea6",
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
  "\u4ecb",
  "\u7ecd",
  "\u6bb5",
  "\u63d0",
  "\u5230",
  "\u51fa",
  "\u73b0",
  "\u522b",
  "\u5207",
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
  "\u4e13\u4e1a",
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
  "\u516c\u5f0f",
  "\u5b9a\u7406",
  "\u6982\u5ff5",
  "\u539f\u7406",
  "\u7b97\u6cd5",
  "\u51fd\u6570",
  "\u53d8\u91cf",
  "\u5bf9\u8c61",
  "\u533a\u522b",
  "\u8054\u7cfb",
  "\u8bc1\u660e",
  "\u5b9a\u4e49",
  "\u80cc\u666f",
  "\u7528\u6cd5",
  "\u4f8b\u5b50",
  "\u540d\u8bcd",
  "\u672f\u8bed",
  "\u5355\u8bcd",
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
  "\u4ecb\u7ecd",
  "\u63d0\u5230",
  "\u51fa\u73b0",
  "\u522b\u5207",
  "\u524d\u534a\u6bb5",
  "\u540e\u534a\u6bb5",
  "\u4e2d\u95f4",
  "\u90a3\u4e2a",
  "\u90a3\u4e9b",
]);

const CHINESE_CORE_NOUNS = new Set([
  "\u5f20\u91cf",
  "\u77e9\u9635",
  "\u5411\u91cf",
  "\u6307\u9488",
  "\u5f15\u7528",
  "\u8fdb\u7a0b",
  "\u7ebf\u7a0b",
  "\u534f\u7a0b",
  "\u95ed\u5305",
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
  "\u524d\u534a\u6bb5",
  "\u540e\u534a\u6bb5",
  "\u4e2d\u95f4",
  "\u4ecb\u7ecd",
  "\u63d0\u5230",
  "\u51fa\u73b0",
  "\u522b\u5207\u51fa",
  "\u522b\u5207",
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
  "\u7ed3\u5408\u5f8b",
  "\u91cf\u5b50\u7ea0\u7f20",
  "\u5085\u91cc\u53f6\u53d8\u6362",
  "\u7269\u7406\u6d4b\u91cf",
  "\u5377\u79ef",
  "\u6c60\u5316",
  "\u56de\u5f52",
  "\u6b63\u5219\u5316",
  "\u8fc7\u62df\u5408",
  "\u68af\u5ea6\u4e0b\u964d",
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
  "\u540e\u7aef",
  "\u524d\u7aef",
  "\u6d4f\u89c8\u5668",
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
let selectionReadTimer = 0;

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
    <button class="sbc-secondary" type="button" data-role="session-button">
      \u672c\u6b21\u8bb0\u5f55
    </button>
    <button class="sbc-secondary" type="button" data-role="paste-button">
      \u7c98\u8d34\u6587\u672c
    </button>
    <button class="sbc-secondary sbc-toggle-on" type="button" data-role="study-links-button">
      \u5b66\u4e60\u94fe\u63a5\uff1a\u5f00
    </button>
    <div class="sbc-selection" data-role="selection-preview">${RESULT_EMPTY_TEXT}</div>
    <div class="sbc-result" data-role="result">\u5b66\u4e60\u94fe\u63a5\u5df2\u5f00\u542f\u3002\u9009\u4e2d\u4e00\u6bb5\u6587\u5b57\u540e\uff0c\u6211\u4f1a\u81ea\u52a8\u63d0\u53d6\u53ef\u641c\u7d22\u7684\u8bcd\u6761\u3002</div>
  `;

  document.documentElement.appendChild(panel);
  restorePanelLayout(panel);
  enablePanelDrag(panel);
  enablePanelResize(panel);
  window.addEventListener("resize", () => keepPanelInViewport(panel));

  panel
    .querySelector('[data-role="explain-button"]')
    .addEventListener("click", explainSelection);
  panel
    .querySelector('[data-role="session-button"]')
    .addEventListener("click", loadSession);
  panel
    .querySelector('[data-role="paste-button"]')
    .addEventListener("click", showManualTextInput);
  panel
    .querySelector('[data-role="study-links-button"]')
    .addEventListener("click", toggleStudyLinks);
}

function scheduleRememberSelection() {
  clearTimeout(selectionReadTimer);
  selectionReadTimer = window.setTimeout(rememberSelection, 80);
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

  acceptSelectedText(selectedText, "\u5df2\u9009\u4e2d");
}

function acceptSelectedText(text, statusText) {
  const selectedText = text.trim();

  if (!selectedText) {
    return;
  }

  lastSelectedText = selectedText;
  setText("selection-preview", compactText(selectedText));
  setStatus(statusText);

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

    const button = document.createElement("button");
    button.className = "sbc-session-item-button";
    button.type = "button";
    button.addEventListener("click", () => renderSessionDetail(item, items));

    const title = document.createElement("strong");
    title.textContent = compactText(item.selected_text || "\u672a\u547d\u540d\u8bb0\u5f55");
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
  const keyPoints = Array.isArray(item.key_points) ? item.key_points : [];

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
  title.textContent = compactText(item.selected_text || "\u672a\u547d\u540d\u8bb0\u5f55");
  result.appendChild(title);

  const meta = document.createElement("p");
  meta.className = "sbc-session-meta";
  meta.textContent = item.page_title ? `\u9875\u9762\uff1a${item.page_title}` : "\u9875\u9762\u6807\u9898\u4e0d\u53ef\u7528";
  result.appendChild(meta);

  const answer = document.createElement("p");
  answer.className = "sbc-answer";
  answer.textContent = item.answer || "\u8fd9\u6761\u8bb0\u5f55\u6ca1\u6709\u89e3\u91ca\u5185\u5bb9\u3002";
  result.appendChild(answer);

  if (keyPoints.length > 0) {
    const list = document.createElement("ul");
    list.className = "sbc-key-points";

    for (const point of keyPoints) {
      const listItem = document.createElement("li");
      listItem.textContent = point;
      list.appendChild(listItem);
    }

    result.appendChild(list);
  }

  renderStudyLinksSection(result, item.selected_text || "", {
    includeExactSearch: true,
    titleText: "\u8fd9\u6761\u8bb0\u5f55\u7684\u5173\u952e\u8bcd\u548c\u7f51\u5740",
    emptyText: "\u8fd9\u6761\u8bb0\u5f55\u6682\u65f6\u6ca1\u6709\u63d0\u53d6\u5230\u660e\u663e\u5173\u952e\u8bcd\u3002",
  });
}

function showManualTextInput() {
  const result = getRoleElement("result");

  result.textContent = "";
  setStatus("\u7c98\u8d34\u6587\u672c");
  currentView = "manual-input";

  const note = document.createElement("p");
  note.className = "sbc-study-summary";
  note.textContent = "\u5982\u679c PDF \u91cc\u7684\u5212\u53d6\u65e0\u6cd5\u81ea\u52a8\u8bc6\u522b\uff0c\u5148\u590d\u5236\u6587\u5b57\uff0c\u518d\u7c98\u8d34\u5230\u8fd9\u91cc\u3002";
  result.appendChild(note);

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

    acceptSelectedText(manualText, "\u5df2\u7c98\u8d34");
  });

  actions.appendChild(useButton);
  result.appendChild(actions);
  textarea.focus();
}

function toggleStudyLinks() {
  studyLinksEnabled = !studyLinksEnabled;
  updateStudyLinksToggle();

  if (!studyLinksEnabled) {
    currentView = "idle";
    setText("result", "\u5b66\u4e60\u94fe\u63a5\u5df2\u5173\u95ed\u3002\u518d\u6b21\u70b9\u51fb\u6309\u94ae\u53ef\u91cd\u65b0\u5f00\u542f\u81ea\u52a8\u63d0\u53d6\u3002");
    return;
  }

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

  result.textContent = "";
  renderStudyLinksSection(result, selectedText, {
    includeExactSearch: true,
    titleText: "\u53ef\u80fd\u9700\u8981\u67e5\u8be2\u7684\u8bcd\u6761",
    emptyText: "\u6ca1\u6709\u63d0\u53d6\u5230\u660e\u663e\u8bcd\u6761\u3002\u53ef\u4ee5\u6362\u4e00\u6bb5\u66f4\u77ed\u7684\u5173\u952e\u8bcd\u6216\u53e5\u5b50\u3002",
    exactFallbackText: "\u672a\u63d0\u53d6\u5230\u660e\u663e\u8bcd\u6761\uff0c\u53ef\u4ee5\u76f4\u63a5\u641c\u9009\u4e2d\u539f\u6587\u3002",
  });
  currentView = "study-links";
}

function renderStudyLinksSection(result, selectedText, options = {}) {
  const terms = extractStudyTerms(selectedText);
  const exactSearchText = options.includeExactSearch
    ? buildExactSearchText(selectedText)
    : "";

  const summary = document.createElement("p");
  summary.className = "sbc-study-summary";
  summary.textContent =
    terms.length > 0
      ? options.titleText || "\u53ef\u80fd\u9700\u8981\u67e5\u8be2\u7684\u8bcd\u6761"
      : exactSearchText
        ? options.exactFallbackText || "\u53ef\u4ee5\u76f4\u63a5\u641c\u9009\u4e2d\u539f\u6587\u3002"
      : options.emptyText || "\u6ca1\u6709\u63d0\u53d6\u5230\u660e\u663e\u8bcd\u6761\u3002";
  result.appendChild(summary);

  if (terms.length === 0 && !exactSearchText) {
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
  const candidates = collectStudyCandidates(normalizedText);
  const seen = new Set();
  const accepted = [];

  for (const candidate of candidates) {
    const term = normalizeTerm(candidate.term);
    const key = term.toLowerCase();

    if (
      !term ||
      seen.has(key) ||
      isWeakTerm(term) ||
      !isIndependentStudyConcept(term)
    ) {
      continue;
    }

    seen.add(key);
    accepted.push({
      ...candidate,
      term,
      score: getCandidateScore(term, candidate),
    });
  }

  return selectBalancedStudyTerms(removeBrokenChineseSlices(accepted)).map(
    (candidate) => candidate.term,
  );
}

function collectStudyCandidates(text) {
  return [
    ...extractChineseTermCandidates(text),
    ...extractCodeTermCandidates(text),
    ...extractShortTextTermCandidates(text),
    ...extractTechnicalPhraseCandidates(text),
    ...extractSingleWordTermCandidates(text),
  ];
}

function extractChineseTermCandidates(text) {
  const knownTerms = [];

  for (const term of CHINESE_STUDY_TERMS) {
    for (const range of findAllTermRanges(text, term)) {
      knownTerms.push({
        term,
        start: range.start,
        end: range.end,
        source: "known-chinese",
      });
    }
  }

  const looseTerms = [];

  for (const match of text.matchAll(/[\u4e00-\u9fffA-Za-z0-9_+-]{2,}/g)) {
    const rawTerm = match[0];

    if (!/[\u4e00-\u9fff]/.test(rawTerm)) {
      continue;
    }

    for (const candidate of buildChineseCandidates(rawTerm, match.index ?? 0)) {
      looseTerms.push(candidate);
    }
  }

  return [...knownTerms, ...looseTerms];
}

function buildChineseCandidates(term, baseStart) {
  const candidates = [];
  const chineseRuns = splitChineseRuns(term, baseStart);

  for (const chineseRun of chineseRuns) {
    const maxLength = Math.min(5, chineseRun.text.length);

    if (
      chineseRun.text.length <= 5 &&
      isUsefulChineseCandidate(chineseRun.text)
    ) {
      candidates.push({
        term: chineseRun.text,
        start: chineseRun.start,
        end: chineseRun.end,
        source: "loose-chinese",
      });
    }

    for (let size = maxLength; size >= 2; size -= 1) {
      for (let start = 0; start <= chineseRun.text.length - size; start += 1) {
        const candidate = chineseRun.text.slice(start, start + size);

        if (isUsefulChineseCandidate(candidate)) {
          candidates.push({
            term: candidate,
            start: chineseRun.start + start,
            end: chineseRun.start + start + size,
            source: "loose-chinese",
          });
        }
      }
    }
  }

  return candidates;
}

function splitChineseRuns(term, baseStart) {
  const runs = [];
  let currentText = "";
  let currentStart = 0;

  const flush = (index) => {
    if (currentText.length >= 2) {
      runs.push({
        text: currentText,
        start: baseStart + currentStart,
        end: baseStart + index,
      });
    }

    currentText = "";
  };

  for (let index = 0; index < term.length; index += 1) {
    const char = term[index];

    if (!/[\u4e00-\u9fff]/.test(char)) {
      flush(index);
      continue;
    }

    if (!currentText) {
      currentStart = index;
    }

    currentText += char;
  }

  flush(term.length);

  let splitRuns = runs;

  for (const splitWord of CHINESE_SPLIT_WORDS) {
    splitRuns = splitRuns.flatMap((run) => splitChineseRunByWord(run, splitWord));
  }

  return splitRuns.filter((part) => part.text.length >= 2);
}

function splitChineseRunByWord(run, splitWord) {
  const parts = [];
  let searchStart = 0;
  let splitIndex = run.text.indexOf(splitWord, searchStart);

  while (splitIndex >= 0) {
    if (splitIndex > searchStart) {
      parts.push({
        text: run.text.slice(searchStart, splitIndex),
        start: run.start + searchStart,
        end: run.start + splitIndex,
      });
    }

    searchStart = splitIndex + splitWord.length;
    splitIndex = run.text.indexOf(splitWord, searchStart);
  }

  if (searchStart < run.text.length) {
    parts.push({
      text: run.text.slice(searchStart),
      start: run.start + searchStart,
      end: run.end,
    });
  }

  return parts;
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

  if (CHINESE_SPECIALIZED_ENDINGS.has(lastChar) && hasSpecializedChineseMarker(candidate)) {
    return true;
  }

  if (
    candidate.length === 2 &&
    /[\u91cf\u6570\u503c\u7c7b\u578b\u6cd5]$/.test(candidate) &&
    hasSpecializedChineseMarker(candidate)
  ) {
    return true;
  }

  return false;
}

function isIndependentStudyConcept(term) {
  if (looksLikeProgrammingTerm(term)) {
    return true;
  }

  if (/^[A-Za-z][A-Za-z-]*$/.test(term)) {
    return term.length >= 7;
  }

  if (term.includes(" ")) {
    return term
      .split(/\s+/)
      .some((word) => looksLikeProgrammingTerm(word) || word.length >= 7);
  }

  if (!/^[\u4e00-\u9fff]+$/.test(term)) {
    return true;
  }

  if (
    CHINESE_CORE_NOUNS.has(term) ||
    CHINESE_TYPE_NOUNS.has(term) ||
    isKnownChineseStudyTerm(term)
  ) {
    return true;
  }

  if (term.length < 3 || term.length > 6) {
    return false;
  }

  if (!hasSpecializedChineseMarker(term)) {
    return false;
  }

  if (!CHINESE_SPECIALIZED_ENDINGS.has(term[term.length - 1])) {
    return false;
  }

  return !looksLikeBrokenChineseTerm(term);
}

function hasSpecializedChineseMarker(term) {
  return [...term].some((char) => CHINESE_SPECIALIZED_MARKERS.has(char));
}

function looksLikeBrokenChineseTerm(term) {
  return (
    /^[\u4e8e\u4e0e\u548c\u7684\u4e3a\u5728\u5c06\u628a\u88ab]/.test(term) ||
    /[\u4e8e\u4e0e\u548c\u7684\u4e3a\u5728\u5c06\u628a\u88ab]$/.test(term) ||
    /[\u4e8e\u4e0e\u548c\u7684\u4e3a\u5728\u5c06\u628a\u88ab][\u4e00-\u9fff]{1,2}$/.test(term)
  );
}

function looksLikeBrokenChineseSlice(candidate) {
  return (
    looksLikeBrokenChineseTerm(candidate.term) ||
    (candidate.source === "loose-chinese" &&
      containsKnownChineseStudyTerm(candidate.term))
  );
}

function extractCodeTermCandidates(text) {
  return collectRegexCandidates(
    text,
    /\b(?:[A-Za-z_$][\w$]*\.[A-Za-z_$][\w$]*|[A-Za-z]+_[A-Za-z0-9_]+|[A-Z]?[a-z]+[A-Z][A-Za-z]*|[A-Z]{2,})\b/g,
    "code",
  );
}

function extractShortTextTermCandidates(text) {
  return collectRegexCandidates(
    text,
    /\b[A-Za-z][A-Za-z-]{2,}\b/g,
    "english-word",
  ).filter((candidate) => !STOP_WORDS.has(candidate.term.toLowerCase()));
}

function extractTechnicalPhraseCandidates(text) {
  const words = collectRegexCandidates(
    text,
    /\b[A-Za-z][A-Za-z-]*\b/g,
    "english-word",
  );
  const segments = [];
  let currentSegment = [];

  for (const word of words) {
    if (STOP_WORDS.has(word.term.toLowerCase())) {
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

  return segments.flatMap((segment) => buildTechnicalPhraseCandidates(segment));
}

function buildTechnicalPhraseCandidates(words) {
  const phrases = [];
  const maxPhraseLength = Math.min(3, words.length);

  for (let size = 2; size <= maxPhraseLength; size += 1) {
    for (let start = 0; start <= words.length - size; start += 1) {
      const phraseWords = words.slice(start, start + size);

      if (phraseWords.some((word) => looksLikeProgrammingTerm(word.term))) {
        phrases.push({
          term: phraseWords.map((word) => word.term).join(" "),
          start: phraseWords[0].start,
          end: phraseWords[phraseWords.length - 1].end,
          source: "technical-phrase",
        });
      }
    }
  }

  return phrases;
}

function extractSingleWordTermCandidates(text) {
  return collectRegexCandidates(
    text,
    /\b[A-Za-z][A-Za-z-]{6,}\b/g,
    "long-english-word",
  ).filter((candidate) => !STOP_WORDS.has(candidate.term.toLowerCase()));
}

function collectRegexCandidates(text, regex, source) {
  return [...text.matchAll(regex)].map((match) => ({
    term: match[0],
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
    source,
  }));
}

function findAllTermRanges(text, term) {
  const ranges = [];
  let start = text.indexOf(term);

  while (start >= 0) {
    ranges.push({
      start,
      end: start + term.length,
    });
    start = text.indexOf(term, start + term.length);
  }

  return ranges;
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

function removeBrokenChineseSlices(candidates) {
  const strongChineseCandidates = candidates.filter(
    (candidate) =>
      isChineseTerm(candidate.term) &&
      (candidate.source === "known-chinese" ||
        CHINESE_CORE_NOUNS.has(candidate.term) ||
        CHINESE_TYPE_NOUNS.has(candidate.term)),
  );

  return candidates.filter((candidate) => {
    const term = candidate.term;

    if (!isChineseTerm(term)) {
      return true;
    }

    if (looksLikeBrokenChineseSlice(candidate)) {
      return false;
    }

    if (
      strongChineseCandidates.some(
        (strongCandidate) =>
          strongCandidate.term !== term &&
          strongCandidate.start <= candidate.start &&
          strongCandidate.end >= candidate.end,
      )
    ) {
      return false;
    }

    return !candidates.some(
      (otherCandidate) =>
        otherCandidate !== candidate &&
        isChineseTerm(otherCandidate.term) &&
        otherCandidate.score <= candidate.score &&
        otherCandidate.term.length > term.length &&
        otherCandidate.start <= candidate.start &&
        otherCandidate.end >= candidate.end,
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

function getCandidateScore(term, candidate) {
  let score = getTermSortScore(term);

  if (candidate.source === "known-chinese") {
    score -= 3;
  }

  if (candidate.source === "loose-chinese") {
    score += 1;
  }

  if (candidate.source === "technical-phrase") {
    score += term.split(/\s+/).length >= 3 ? 1 : 0;
  }

  if (isChineseTerm(term) && looksLikeBoundaryFragment(term, candidate)) {
    score += 4;
  }

  return score;
}

function selectBalancedStudyTerms(candidates) {
  const sortedByQuality = candidates
    .filter((candidate) => candidate.score <= MAX_STUDY_CANDIDATE_SCORE)
    .sort(compareStudyCandidates);
  const highQuality = sortedByQuality.slice(0, Math.min(sortedByQuality.length, STUDY_TERM_LIMIT * 3));
  const selected = [];
  const selectedKeys = new Set();

  for (const candidate of pickBalancedCandidates(highQuality, STUDY_TERM_LIMIT)) {
    const key = candidate.term.toLowerCase();

    if (selectedKeys.has(key)) {
      continue;
    }

    selected.push(candidate);
    selectedKeys.add(key);
  }

  if (selected.length < Math.min(STUDY_TERM_LIMIT, highQuality.length)) {
    for (const candidate of highQuality) {
      const key = candidate.term.toLowerCase();

      if (selectedKeys.has(key) || overlapsSelectedCandidate(candidate, selected)) {
        continue;
      }

      selected.push(candidate);
      selectedKeys.add(key);

      if (selected.length >= STUDY_TERM_LIMIT) {
        break;
      }
    }
  }

  return selected.sort(compareStudyCandidates).slice(0, STUDY_TERM_LIMIT);
}

function pickBalancedCandidates(candidates, limit) {
  if (candidates.length <= limit) {
    return candidates;
  }

  const sortedByPosition = [...candidates].sort((left, right) => left.start - right.start);
  const picked = [];
  const usedIndexes = new Set();

  for (let bucket = 0; bucket < limit; bucket += 1) {
    const bucketStart = Math.floor((bucket * sortedByPosition.length) / limit);
    const bucketEnd = Math.max(
      bucketStart + 1,
      Math.floor(((bucket + 1) * sortedByPosition.length) / limit),
    );
    const bucketCandidates = sortedByPosition
      .slice(bucketStart, bucketEnd)
      .map((candidate, offset) => ({
        candidate,
        index: bucketStart + offset,
      }))
      .filter((entry) => !usedIndexes.has(entry.index));

    bucketCandidates.sort((left, right) =>
      compareStudyCandidates(left.candidate, right.candidate),
    );

    if (bucketCandidates[0]) {
      picked.push(bucketCandidates[0].candidate);
      usedIndexes.add(bucketCandidates[0].index);
    }
  }

  return picked;
}

function compareStudyCandidates(left, right) {
  if (left.score !== right.score) {
    return left.score - right.score;
  }

  const leftSpecificity = getSpecificityScore(left.term);
  const rightSpecificity = getSpecificityScore(right.term);

  if (leftSpecificity !== rightSpecificity) {
    return rightSpecificity - leftSpecificity;
  }

  if (left.start !== right.start) {
    return left.start - right.start;
  }

  return left.term.length - right.term.length;
}

function getSpecificityScore(term) {
  if (looksLikeProgrammingTerm(term)) {
    return 5;
  }

  if (isKnownChineseStudyTerm(term)) {
    return 5;
  }

  if (isChineseTerm(term)) {
    return Math.min(term.length, 5);
  }

  return Math.min(term.length / 4, 5);
}

function overlapsSelectedCandidate(candidate, selectedCandidates) {
  return selectedCandidates.some(
    (selected) =>
      candidate.start < selected.end &&
      candidate.end > selected.start &&
      (isChineseTerm(candidate.term) || isChineseTerm(selected.term)),
  );
}

function isChineseTerm(term) {
  return /^[\u4e00-\u9fff]+$/.test(term);
}

function looksLikeBoundaryFragment(term, candidate) {
  if (!isChineseTerm(term) || candidate.source !== "loose-chinese") {
    return false;
  }

  return (
    term.length <= 3 ||
    containsKnownChineseStudyTerm(term)
  ) && !(
    CHINESE_CORE_NOUNS.has(term) ||
    CHINESE_TYPE_NOUNS.has(term) ||
    isKnownChineseStudyTerm(term)
  );
}

function containsKnownChineseStudyTerm(term) {
  return CHINESE_STUDY_TERMS.some(
    (knownTerm) => knownTerm !== term && term.includes(knownTerm),
  );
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
      label: "Bing / Edge",
      className: "sbc-link-domestic",
      url: `https://www.bing.com/search?q=${encodedTerm}`,
    },
    {
      label: "\u767e\u5ea6",
      className: "sbc-link-domestic",
      url: `https://www.baidu.com/s?wd=${encodedTerm}`,
    },
    {
      label: "\u51fa\u5904",
      className: "sbc-link-domestic",
      url: buildExactBingUrl(term),
    },
    {
      label: "\u77e5\u4e4e",
      className: "sbc-link-domestic",
      url: `https://www.zhihu.com/search?type=content&q=${encodedTerm}`,
    },
    {
      label: "\u7ef4\u57fa\u767e\u79d1*",
      className: "sbc-link-limited",
      url: `https://en.wikipedia.org/w/index.php?search=${encodedTerm}`,
    },
    {
      label: "GitHub*",
      className: "sbc-link-limited",
      url: `https://github.com/search?q=${encodedTerm}&type=repositories`,
    },
  ];

  if (looksLikeProgrammingTerm(term)) {
    links.push(
      {
        label: "\u5b98\u65b9\u6587\u6863*",
        className: "sbc-link-limited",
        url: `https://www.google.com/search?q=${encodedTerm}%20official%20docs`,
      },
      {
        label: "Stack Overflow*",
        className: "sbc-link-limited",
        url: `https://stackoverflow.com/search?q=${encodedTerm}`,
      },
    );
  } else {
    links.push(
      {
        label: "\u53ef\u6c57\u5b66\u9662*",
        className: "sbc-link-limited",
        url: `https://www.khanacademy.org/search?page_search_query=${encodedTerm}`,
      },
      {
        label: "MIT OCW*",
        className: "sbc-link-limited",
        url: `https://ocw.mit.edu/search/?q=${encodedTerm}`,
      },
      {
        label: "Google*",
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
