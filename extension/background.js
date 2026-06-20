const DEFAULT_BACKEND_URL = "http://127.0.0.1:8765";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "SBC_EXPLAIN_SELECTION") {
    requestExplanation(message.payload)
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
  }

  if (message?.type === "SBC_GET_SESSION") {
    requestSession()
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
  }

  if (message?.type === "SBC_SCAN_STUDY_TERMS") {
    requestStudyScan(message.payload)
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
  }

  if (message?.type === "SBC_GET_AI_SETTINGS") {
    requestAiSettings()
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
  }

  if (message?.type === "SBC_SAVE_AI_SETTINGS") {
    saveAiSettings(message.payload)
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
  }

  return false;
});

async function requestExplanation(payload) {
  const response = await fetchBackend("/explain", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`本地后端返回 ${response.status}: ${errorText}`);
  }

  return response.json();
}

async function requestSession() {
  const response = await fetchBackend("/session");

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`本地后端返回 ${response.status}: ${errorText}`);
  }

  return response.json();
}

async function requestStudyScan(payload) {
  const response = await fetchBackend("/study/scan-text", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`本地后端返回 ${response.status}: ${errorText}`);
  }

  return response.json();
}

async function requestAiSettings() {
  const response = await fetchBackend("/ai/settings");

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`本地后端返回 ${response.status}: ${errorText}`);
  }

  return response.json();
}

async function saveAiSettings(payload) {
  const response = await fetchBackend("/ai/settings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`本地后端返回 ${response.status}: ${errorText}`);
  }

  return response.json();
}

async function fetchBackend(path, options) {
  try {
    return await fetch(`${DEFAULT_BACKEND_URL}${path}`, options);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `无法连接本地后端 ${DEFAULT_BACKEND_URL}。` +
        `请先启动 FastAPI 后端后再试。详情：${detail}`,
    );
  }
}
