const PANEL_ID = "sbc-floating-panel";
const PANEL_LAYOUT_STORAGE_KEY = "sbcPanelLayout";
const PANEL_EDGE_MARGIN = 8;
const PANEL_MIN_WIDTH = 280;
const PANEL_MIN_HEIGHT = 260;
const RESULT_EMPTY_TEXT = "\u9009\u4e2d\u7f51\u9875\u5185\u5bb9\u540e\uff0c\u8fd9\u91cc\u4f1a\u663e\u793a\u9884\u89c8\u3002";
const EXACT_TEXT_LIMIT = 48;
const DEFAULT_STUDY_LINKS_ENABLED = true;

const keywordRules = globalThis.SBCKeywordRules || {};
const extractStudyTerms = keywordRules.extractStudyTerms || (() => []);
const looksLikeProgrammingTerm = keywordRules.looksLikeProgrammingTerm || (() => false);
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
