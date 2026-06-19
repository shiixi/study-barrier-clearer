const PANEL_ID = "sbc-floating-panel";
const RESULT_EMPTY_TEXT = "Select text on the page, then click the button.";

let lastSelectedText = "";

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
      <span class="sbc-title">Study Helper</span>
      <span class="sbc-status" data-role="status">Ready</span>
    </div>
    <button class="sbc-primary" type="button" data-role="explain-button">
      Explain basics
    </button>
    <div class="sbc-selection" data-role="selection-preview">${RESULT_EMPTY_TEXT}</div>
    <div class="sbc-result" data-role="result"></div>
  `;

  document.documentElement.appendChild(panel);

  panel
    .querySelector('[data-role="explain-button"]')
    .addEventListener("click", explainSelection);
}

function rememberSelection() {
  const selectedText = window.getSelection()?.toString().trim() ?? "";

  if (!selectedText) {
    return;
  }

  lastSelectedText = selectedText;
  setText("selection-preview", compactText(selectedText));
  setStatus("Text selected");
}

async function explainSelection() {
  const selectedText = lastSelectedText.trim();

  if (!selectedText) {
    setStatus("No text");
    setText("result", "Select a sentence or paragraph first.");
    return;
  }

  setStatus("Loading");
  setText("result", "Asking local backend...");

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
        setStatus("Error");
        setText("result", chrome.runtime.lastError.message);
        return;
      }

      if (!response?.ok) {
        setStatus("Error");
        setText("result", response?.error || "Unknown extension error.");
        return;
      }

      setStatus(response.data.cached ? "Cached" : "Done");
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
  answer.textContent = data.answer || "No answer returned.";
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
