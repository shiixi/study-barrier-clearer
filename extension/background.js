const DEFAULT_BACKEND_URL = "http://127.0.0.1:8765";

const PDF_HTTP_RULE_ID = 1001;
const PDF_FILE_RULE_ID = 1002;

const BACKEND_ROUTES = {
  SBC_EXPLAIN_SELECTION: { path: "/explain", method: "POST" },
  SBC_GET_SESSION: { path: "/session", method: "GET" },
  SBC_SCAN_STUDY_TERMS: { path: "/study/scan-text", method: "POST" },
  SBC_GET_AI_SETTINGS: { path: "/ai/settings", method: "GET" },
  SBC_SAVE_AI_SETTINGS: { path: "/ai/settings", method: "POST" },
};

async function ensurePdfRedirectRule() {
  const viewerUrl = chrome.runtime.getURL("pdf/viewer.html");

  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [PDF_HTTP_RULE_ID, PDF_FILE_RULE_ID],
      addRules: [
        {
          id: PDF_HTTP_RULE_ID,
          priority: 1,
          action: {
            type: "redirect",
            redirect: {
              regexSubstitution: `${viewerUrl}?file=\\1`,
            },
          },
          condition: {
            regexFilter: "^(https?://[^#]+\\.pdf(?:[?#].*)?)$",
            resourceTypes: ["main_frame"],
          },
        },
        {
          // 本地 PDF：需要在扩展详情里开启「允许访问文件 URL」才会生效
          id: PDF_FILE_RULE_ID,
          priority: 1,
          action: {
            type: "redirect",
            redirect: {
              regexSubstitution: `${viewerUrl}?file=\\1`,
            },
          },
          condition: {
            regexFilter: "^(file://[^#]+\\.pdf(?:[?#].*)?)$",
            resourceTypes: ["main_frame"],
          },
        },
      ],
    });
  } catch (error) {
    console.error("SBC: 注册 PDF 重定向规则失败", error);
  }
}

chrome.runtime.onInstalled.addListener(ensurePdfRedirectRule);
chrome.runtime.onStartup.addListener(ensurePdfRedirectRule);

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
