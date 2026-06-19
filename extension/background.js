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
    throw new Error(`Backend returned ${response.status}: ${errorText}`);
  }

  return response.json();
}

async function requestSession() {
  const response = await fetchBackend("/session");

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Backend returned ${response.status}: ${errorText}`);
  }

  return response.json();
}

async function fetchBackend(path, options) {
  try {
    return await fetch(`${DEFAULT_BACKEND_URL}${path}`, options);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Cannot reach local backend at ${DEFAULT_BACKEND_URL}. ` +
        `Start the FastAPI server and try again. Detail: ${detail}`,
    );
  }
}
