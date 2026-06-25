const DEFAULT_BACKEND_URL = "http://127.0.0.1:8765";

const BACKEND_ROUTES = {
  SBC_EXPLAIN_SELECTION: { path: "/explain", method: "POST" },
  SBC_GET_SESSION: { path: "/session", method: "GET" },
  SBC_SCAN_STUDY_TERMS: { path: "/study/scan-text", method: "POST" },
  SBC_GET_AI_SETTINGS: { path: "/ai/settings", method: "GET" },
  SBC_SAVE_AI_SETTINGS: { path: "/ai/settings", method: "POST" },
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const route = BACKEND_ROUTES[message?.type];

  if (!route) {
    return false;
  }

  requestBackendJson(route, message.payload)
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

async function requestBackendJson(route, payload) {
  const options = { method: route.method };

  if (route.method === "POST") {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(payload || {});
  }

  const response = await fetchBackend(route.path, options);

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`本地后端返回 ${response.status}: ${errorText}`);
  }

  return response.json();
}

async function fetchBackend(path, options = {}) {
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
