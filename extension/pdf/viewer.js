import * as pdfjsLib from "../vendor/pdfjs/pdf.min.mjs";

const { getDocument, GlobalWorkerOptions, TextLayer, setLayerDimensions } = pdfjsLib;

const VENDOR_BASE = chrome.runtime.getURL("vendor/pdfjs/");
GlobalWorkerOptions.workerSrc = `${VENDOR_BASE}pdf.worker.min.mjs`;

const MIN_SCALE = 0.5;
const MAX_SCALE = 3;
const CONTAINER_PADDING = 32;

const container = document.getElementById("sbc-pdf-container");
const nameLabel = document.getElementById("sbc-pdf-name");
const statusLabel = document.getElementById("sbc-pdf-status");
const pageInfo = document.getElementById("sbc-pdf-page-info");
const zoomLevel = document.getElementById("sbc-pdf-zoom-level");
const zoomInButton = document.getElementById("sbc-pdf-zoom-in");
const zoomOutButton = document.getElementById("sbc-pdf-zoom-out");

let pdfDoc = null;
let currentScale = 1;
let renderObserver = null;
const renderedPages = new Set();

main();

async function main() {
  const fileUrl = readFileParam();

  if (!fileUrl) {
    setStatus("缺少文件");
    container.textContent = "未提供 PDF 地址。";
    return;
  }

  nameLabel.textContent = decodeURIComponent(fileUrl.split("/").pop() || "PDF");
  setStatus("加载中");
  console.info("[SBC] 准备加载 PDF：", fileUrl);

  if (fileUrl.startsWith("file:") && !(await canFetch(fileUrl))) {
    setStatus("无文件权限");
    showLoadError(
      fileUrl,
      "无法读取本地文件。请在扩展详情里开启「允许访问文件 URL」（本地 PDF 支持仍在开发中）。",
    );
    return;
  }

  try {
    const loadingTask = getDocument({
      url: fileUrl,
      cMapUrl: `${VENDOR_BASE}cmaps/`,
      cMapPacked: true,
      wasmUrl: `${VENDOR_BASE}wasm/`,
      iccUrl: `${VENDOR_BASE}iccs/`,
    });

    pdfDoc = await loadingTask.promise;
  } catch (error) {
    setStatus("加载失败");
    console.error("[SBC] 加载 PDF 失败：", error);
    showLoadError(fileUrl, `${error?.name || "Error"}: ${error?.message || error}`);
    return;
  }

  currentScale = await computeFitWidthScale();
  await buildPages();
  setStatus("就绪");

  zoomInButton.addEventListener("click", () => changeScale(currentScale + 0.2));
  zoomOutButton.addEventListener("click", () => changeScale(currentScale - 0.2));
}

async function canFetch(url) {
  try {
    await fetch(url, { method: "GET" });
    return true;
  } catch {
    return false;
  }
}

function showLoadError(fileUrl, detail) {
  container.textContent = "";

  const box = document.createElement("div");
  box.className = "sbc-pdf-error";

  const title = document.createElement("p");
  title.className = "sbc-pdf-error-title";
  title.textContent = "无法加载 PDF";
  box.appendChild(title);

  const reason = document.createElement("p");
  reason.textContent = detail;
  box.appendChild(reason);

  const urlLine = document.createElement("p");
  urlLine.className = "sbc-pdf-error-url";
  urlLine.textContent = `目标地址：${fileUrl}`;
  box.appendChild(urlLine);

  const hint = document.createElement("p");
  hint.className = "sbc-pdf-error-hint";
  hint.textContent =
    "阅读器本身不需要联网；联网与否取决于这个 PDF 的来源。在线 PDF 需要能访问该网址，本地文件需开启文件访问权限。";
  box.appendChild(hint);

  container.appendChild(box);
}

function readFileParam() {
  const marker = "?file=";
  const index = location.href.indexOf(marker);

  if (index < 0) {
    return "";
  }

  let raw = location.href.slice(index + marker.length);

  if (/^https?%3A/i.test(raw) || /^file%3A/i.test(raw)) {
    try {
      raw = decodeURIComponent(raw);
    } catch {
      // keep raw
    }
  }

  return raw;
}

async function computeFitWidthScale() {
  const firstPage = await pdfDoc.getPage(1);
  const baseViewport = firstPage.getViewport({ scale: 1 });
  const available = container.clientWidth - CONTAINER_PADDING;
  const scale = available / baseViewport.width;

  return clampScale(scale);
}

async function buildPages() {
  if (renderObserver) {
    renderObserver.disconnect();
  }

  container.textContent = "";
  renderedPages.clear();
  pageInfo.textContent = `第 1 / ${pdfDoc.numPages} 页`;
  zoomLevel.textContent = `${Math.round(currentScale * 100)}%`;

  renderObserver = new IntersectionObserver(onPageIntersect, {
    root: null,
    rootMargin: "200px 0px",
    threshold: 0.01,
  });

  for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber += 1) {
    const page = await pdfDoc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: currentScale });

    const pageDiv = document.createElement("div");
    pageDiv.className = "sbc-pdf-page sbc-pdf-page-loading";
    pageDiv.style.width = `${Math.floor(viewport.width)}px`;
    pageDiv.style.height = `${Math.floor(viewport.height)}px`;
    pageDiv.dataset.pageNumber = String(pageNumber);
    pageDiv.textContent = `第 ${pageNumber} 页`;

    pageDiv._sbcPage = page;
    container.appendChild(pageDiv);
    renderObserver.observe(pageDiv);
  }
}

function onPageIntersect(entries) {
  for (const entry of entries) {
    if (!entry.isIntersecting) {
      continue;
    }

    const pageDiv = entry.target;
    const pageNumber = Number(pageDiv.dataset.pageNumber);

    if (renderedPages.has(pageNumber)) {
      continue;
    }

    renderedPages.add(pageNumber);
    pageInfo.textContent = `第 ${pageNumber} / ${pdfDoc.numPages} 页`;
    renderPage(pageDiv).catch((error) => {
      renderedPages.delete(pageNumber);
      pageDiv.textContent = `第 ${pageNumber} 页渲染失败：${error?.message || error}`;
    });
  }
}

async function renderPage(pageDiv) {
  const page = pageDiv._sbcPage;
  const viewport = page.getViewport({ scale: currentScale });

  pageDiv.classList.remove("sbc-pdf-page-loading");
  pageDiv.textContent = "";

  // pdf.js 用这几个 CSS 变量定位文字层并计算字号，缺了会导致高亮与原字错位
  pageDiv.style.setProperty("--total-scale-factor", String(viewport.scale));
  pageDiv.style.setProperty("--scale-round-x", "1px");
  pageDiv.style.setProperty("--scale-round-y", "1px");

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: false });
  const outputScale = window.devicePixelRatio || 1;

  canvas.width = Math.ceil(viewport.width * outputScale);
  canvas.height = Math.ceil(viewport.height * outputScale);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;

  const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

  pageDiv.appendChild(canvas);

  await page.render({ canvasContext: context, viewport, transform }).promise;

  const textLayerDiv = document.createElement("div");
  textLayerDiv.className = "textLayer";
  setLayerDimensions(textLayerDiv, viewport);
  pageDiv.appendChild(textLayerDiv);

  const textLayer = new TextLayer({
    textContentSource: page.streamTextContent({
      includeMarkedContent: true,
      disableNormalization: true,
    }),
    container: textLayerDiv,
    viewport,
  });

  await textLayer.render();
}

async function changeScale(nextScale) {
  const clamped = clampScale(nextScale);

  if (clamped === currentScale) {
    return;
  }

  currentScale = clamped;
  setStatus("缩放中");
  await buildPages();
  setStatus("就绪");
}

function clampScale(scale) {
  if (!Number.isFinite(scale)) {
    return 1;
  }

  return Math.min(Math.max(Number(scale.toFixed(2)), MIN_SCALE), MAX_SCALE);
}

function setStatus(text) {
  statusLabel.textContent = text;
}
