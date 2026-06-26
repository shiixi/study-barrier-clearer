# Study Barrier Clearer — Code Wiki

> 项目名称：实时辅学（Study Barrier Clearer）
> 类型：浏览器扩展（Chrome / Edge，Manifest V3）
> 版本：0.1.0
> 目标用户：在网页、论文、教材 PDF 中遇到陌生概念，希望快速补基础、继续追问、顺手查资料的学习者（主要面向中国大学生）。

---

## 目录

1. [项目概览](#1-项目概览)
2. [整体架构](#2-整体架构)
3. [目录结构](#3-目录结构)
4. [主要模块职责](#4-主要模块职责)
5. [关键类与函数说明](#5-关键类与函数说明)
6. [依赖关系](#6-依赖关系)
7. [项目运行方式](#7-项目运行方式)
8. [数据流与交互流程](#8-数据流与交互流程)
9. [存储设计](#9-存储设计)
10. [扩展 API 使用](#10-扩展-api-使用)

---

## 1. 项目概览

**实时辅学** 是一个浏览器扩展，核心能力是：用户在网页或内置 PDF 阅读器中选中文本后，右侧浮窗会调用 DeepSeek AI 进行解释、识别扫盲词、生成学习资料搜索链接，并自动保存最近 50 条学习记录。

主要功能：

- **补基础**：对选中内容生成简短解释（底层原理、相邻概念、适用边界、误区提醒）。
- **一键识别**：扫描选中内容或当前屏幕可见正文，识别最值得补基础的扫盲词。
- **继续追问**：在已有解释下方继续提问 AI，追问记录会挂到对应解释下。
- **学习记录**：保存最近 50 条解释记录，支持追问历史。
- **学习资料推荐**：按词条语言、性质、学科生成固定入口的搜索链接（百度、谷歌、知乎、B 站、GitHub、剑桥词典、维基百科、3Blue1Brown、学术论文、官方文档、Stack Overflow、Bing）。
- **内置 PDF 阅读器**：自动接管在线/本地 PDF，加载 PDF.js 渲染并保留文字层以便选中。
- **浮窗交互**：拖拽、缩放、收起、锁定界面、粘贴文本、查看选中原文。

---

## 2. 整体架构

扩展采用 Manifest V3 架构，由 **Service Worker（后台）** 与 **Content Script（前台浮窗）** 两层组成，通过 `chrome.runtime.sendMessage` 通信。PDF 阅读器作为扩展内页面，复用同一套 content 脚本。

```
┌────────────────────────────────────────────────────────────────────┐
│                        浏览器扩展宿主环境                           │
│                                                                    │
│  ┌──────────────────────────────┐    ┌───────────────────────────┐  │
│  │   background.js (Service     │    │  content.js (Content      │  │
│  │   Worker，无持久 DOM)         │    │  Script，注入到所有页面)    │  │
│  │                              │    │                           │  │
│  │  - PDF URL/响应头接管          │◄──►│  - 浮窗 UI 构建/渲染        │  │
│  │  - DeepSeek AI 调用          │    │  - 选区读取（含数学公式）    │  │
│  │  - AI 设置读写                │    │  - 扫盲词/解释渲染          │  │
│  │  - 学习记录读写               │    │  - 追问交互                │  │
│  │  - 消息分发                   │    │  - 拖拽/缩放/锁定          │  │
│  └──────────────┬───────────────┘    └───────────┬───────────────┘  │
│                 │                                │                  │
│                 │ chrome.runtime.sendMessage     │                  │
│                 │                                │                  │
│                 ▼                                ▼                  │
│  ┌──────────────────────────────┐    ┌───────────────────────────┐  │
│  │  chrome.storage.local        │    │  study-links.js            │  │
│  │  - sbcAiSettings             │    │  - 固定搜索入口链接生成     │  │
│  │  - sbcSessionHistory         │    │  - 别名解析/去重           │  │
│  │  - sbcPanelLayout            │    └───────────────────────────┘  │
│  └──────────────────────────────┘                                   │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  pdf/viewer.html + viewer.js （扩展内 PDF 阅读器页面）         │  │
│  │  - 复用 study-links.js 与 content.js                         │  │
│  │  - 通过 PDF.js 渲染 canvas + textLayer                       │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  vendor/pdfjs/ （第三方依赖：PDF.js + cmaps + wasm + iccs）   │  │
│  └──────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────┘
                            │
                            ▼
                   DeepSeek Chat API
                  (https://api.deepseek.com)
```

### 架构要点

1. **前后台分离**：所有 AI 调用、网络请求、存储读写都在 Service Worker 中完成；Content Script 只负责 UI 与选区采集，通过消息把数据发给后台。
2. **无后端服务**：扩展直连 DeepSeek API，API Key 仅存在浏览器扩展本地存储，不写入代码或仓库。
3. **PDF 阅读器复用前台逻辑**：`pdf/viewer.html` 通过 `<script>` 直接引入 `study-links.js` 与 `content.js`，使浮窗在 PDF 页面内同样可用。
4. **去重与节流**：选区读取使用 80ms 防抖 + 250ms 抑制窗口；PDF 重定向使用 2 秒 TTL 防止重复跳转。

---

## 3. 目录结构

```
workspace/
├── README.md                       # 用户向说明文档
├── .gitignore                      # 忽略 .env、node_modules、dist 等
└── extension/                      # 扩展根目录（加载时选中此文件夹）
    ├── manifest.json               # 扩展声明：权限、入口、资源可见性
    ├── background.js               # Service Worker：PDF 接管 + AI + 存储
    ├── content.js                  # Content Script：浮窗 UI 与交互
    ├── study-links.js              # 固定搜索入口链接生成器（注入到 globalThis.SBCStudyLinks）
    ├── floating.css                # 浮窗样式
    ├── pdf/
    │   ├── viewer.html             # 内置 PDF 阅读器页面
    │   ├── viewer.js               # PDF.js 加载/渲染/缩放逻辑
    │   └── viewer.css              # 阅读器样式
    └── vendor/
        └── pdfjs/                  # PDF.js 依赖（预编译产物）
            ├── pdf.min.mjs         # PDF.js 主库（ESM）
            ├── pdf.worker.min.mjs  # PDF.js Worker
            ├── cmaps/              # CMap 资源（CJK 字符映射）
            ├── iccs/               # ICC 色彩配置文件
            └── wasm/               # WASM 模块（JBIG2 / OpenJPEG / QCMS）
```

---

## 4. 主要模块职责

### 4.1 [manifest.json](file:///workspace/extension/manifest.json)

扩展的元数据与权限声明。

| 字段 | 作用 |
| --- | --- |
| `manifest_version` | 3（Manifest V3） |
| `name` / `version` / `description` | "实时辅学" / 0.1.0 / 浮窗说明 |
| `permissions` | `storage`（本地存储）、`tabs`（监听标签更新）、`webRequest`（嗅探 PDF 响应头） |
| `host_permissions` | `http://*/*`、`https://*/*`、`file:///*`（嗅探/接管 PDF 与发起 AI 请求） |
| `background.service_worker` | 指向 [background.js](file:///workspace/extension/background.js) |
| `content_security_policy` | `script-src 'self' 'wasm-unsafe-eval'` —— 允许 PDF.js 加载 WASM |
| `content_scripts` | 在 `<all_urls>` 注入 `study-links.js` + `content.js` + `floating.css`，`run_at: document_idle` |
| `web_accessible_resources` | 暴露 PDF 阅读器与 PDF.js 资源给所有页面 |

### 4.2 [background.js](file:///workspace/extension/background.js) — Service Worker

后台核心，承担三类职责：

1. **PDF 接管**：监听 `chrome.tabs.onUpdated`（URL 以 `.pdf` 结尾）与 `chrome.webRequest.onHeadersReceived`（响应头为 `application/pdf` 或 `application/x-pdf`），把原页面重定向到内置阅读器 `pdf/viewer.html?file=...`。带 2 秒去重 TTL，避免重定向循环。
2. **AI 调用**：封装 DeepSeek `/chat/completions` 接口，提供「补基础解释」与「扫盲词识别」两种提示词模板，支持 `json_object` 模式、`thinking` 思考模式、30 秒超时。
3. **存储读写**：通过 `chrome.storage.local` 持久化 AI 设置（含 API Key）、学习记录（最多 50 条）、面板布局。

消息入口 `chrome.runtime.onMessage` 仅处理 `HANDLED_MESSAGE_TYPES` 中的 5 类消息，统一以 `{ ok, data }` / `{ ok: false, error }` 形式回包。

### 4.3 [content.js](file:///workspace/extension/content.js) — Content Script（浮窗）

浮窗 UI 的全部实现，约 2630 行。职责：

1. **浮窗构建**：`initPanel()` 创建 `#sbc-floating-panel`，绑定所有按钮事件。
2. **选区采集**：监听 `selectionchange` / `mouseup` / `keyup`，80ms 防抖后读取选区。`getReadableSelectionText()` 支持提取 `<math>` / KaTeX / MathJax 元素的 LaTeX 源码，避免公式被读成乱码。
3. **视图渲染**：状态机式管理 `currentView`（`keyword-scan` / `explanation` / `scan-result` / `session` / `session-detail` / `ai-settings` / `manual-input` / `source-text` / `error` / `idle`），并通过 `viewStack` 支持覆盖层视图回退。
4. **请求调度**：每个请求类型维护自增 `requestId`，回调中校验 ID 与当前视图，丢弃过期响应。
5. **追问管理**：`sessionObjectsById` 维护内存中的解释对象，`followupContainersBySessionId` 维护追问 UI 容器，实现追问的多视图同步。
6. **面板交互**：拖拽（`enablePanelDrag`）、缩放、收起、锁定（`guardLockedPanelEvent` 拦截锁定期间的非白名单事件）、视口边界约束。
7. **文本清洗**：`toReadableSearchText` / `toReaderText` 把 Markdown、LaTeX（`\frac`、`\sqrt`、上下标、希腊字母）转成可读 Unicode 文本。

### 4.4 [study-links.js](file:///workspace/extension/study-links.js) — 搜索入口生成器

IIFE 注入到 `globalThis.SBCStudyLinks`，由 content.js 调用。

- 维护 `SEARCH_TARGETS` 字典：Bing、百度、谷歌、知乎、B 站、GitHub、剑桥词典、维基百科、3Blue1Brown、学术论文、官方文档、Stack Overflow。
- `buildStudyLinksForQueries(queries)`：解析 `"入口：词条"` 格式或前缀别名，生成去重链接（默认上限 5 条）。
- `buildExactStudyLinks(text)`：用整段原文做精确匹配搜索（Bing + 「查出处」）。
- `normalizeSearchTerm`：剔除「和/与/对比/教程/证明」等噪声词，只保留首个核心词条。

### 4.5 [floating.css](file:///workspace/extension/floating.css) — 浮窗样式

定义 `#sbc-floating-panel` 的固定定位（`z-index: 2147483647`）、圆角阴影、可拖拽/缩放（`resize: both`）、收起态（`.sbc-panel-collapsed`）、锁定态（`.sbc-ui-locked`），以及按钮、学习链接、追问区、AI 设置表单、扫盲词列表等子组件样式。同时被 PDF 阅读器页面引用。

### 4.6 [pdf/viewer.html](file:///workspace/extension/pdf/viewer.html) + [viewer.js](file:///workspace/extension/pdf/viewer.js) — 内置 PDF 阅读器

- `viewer.html`：极简骨架——顶部工具栏（缩放、页码、状态）+ 主容器，并通过 `<script>` 引入 `study-links.js` 与 `content.js`，使浮窗在阅读器内同样生效。
- `viewer.js`：基于 PDF.js 实现：
  - `readFileParam()`：从 URL `?file=` 解析目标 PDF 地址（支持 URL 编码的 `http(s)` / `file` 协议）。
  - `getDocument()` 加载文档，配置 `cMapUrl` / `wasmUrl` / `iccUrl`（CJK、WASM 解码、ICC 色彩）。
  - `computeFitWidthScale()`：按容器宽度计算初始缩放。
  - `IntersectionObserver` 懒渲染：仅渲染进入视口（含 200px 预加载边距）的页面，每页渲染 canvas + `textLayer`（保留可选中文字）。
  - 缩放按钮触发 `changeScale()` 重建页面（0.5 ~ 3 倍）。

### 4.7 [vendor/pdfjs/](file:///workspace/extension/vendor/pdfjs/) — 第三方依赖

预编译的 PDF.js 产物，包含主库、Worker、CMap（CJK 字符映射）、ICC 色彩配置、WASM 模块（JBIG2 图像解码、OpenJPEG JPEG2000 解码、QCMS 色彩管理）。各子目录均带各自的 LICENSE 文件。

---

## 5. 关键类与函数说明

> 本项目无 ES `class` 定义，全部以函数 + 模块级常量/变量组织。以下按模块列出关键函数。

### 5.1 background.js

#### 常量

| 常量 | 值 | 说明 |
| --- | --- | --- |
| `PDF_VIEWER_PATH` | `"pdf/viewer.html"` | 内置阅读器路径 |
| `PDF_REDIRECT_TTL_MS` | `2000` | PDF 重定向去重窗口 |
| `AI_SETTINGS_STORAGE_KEY` | `"sbcAiSettings"` | AI 设置存储键 |
| `SESSION_STORAGE_KEY` | `"sbcSessionHistory"` | 学习记录存储键 |
| `MAX_SESSION_ITEMS` | `50` | 学习记录上限 |
| `MAX_FOLLOWUPS_PER_ITEM` | `20` | 单条解释追问上限 |
| `MAX_INPUT_CHARS` | `5000` | AI 输入截断阈值 |
| `EXPLAIN_MAX_TOKENS` / `SCAN_MAX_TOKENS` | `900` / `800` | 两种任务的最大 token |
| `DEEPSEEK_TIMEOUT_MS` | `30000` | AI 请求超时 |
| `DEFAULT_AI_SETTINGS` | `{...}` | 默认模型 `deepseek-v4-flash`、base_url、思考模式等 |
| `DEFAULT_AI_SKILL` | 字符串 | "学习资料推荐"系统提示，约束搜索入口选择 |
| `SEARCH_TARGET_PROMPT` | 字符串 | 约束 AI 只输出固定入口的 `search_queries` |
| `HANDLED_MESSAGE_TYPES` | `Set` | 受理的 5 类消息类型 |

#### PDF 接管

- `chrome.tabs.onUpdated.addListener(...)`：URL 变化时若 `isLikelyPdfUrl(url)` 为真，调用 `openPdfViewer`。
- `chrome.webRequest.onHeadersReceived.addListener(...)`：主框架响应头若 `isPdfResponse` 为真，调用 `openPdfViewer`。
- `openPdfViewer(tabId, fileUrl)`：构造 `viewer.html?file=<encoded>` 并 `chrome.tabs.update` 跳转，受 `canOpenPdfUrl` / `wasRecentlyRedirected` 保护。
- `isLikelyPdfUrl(url)`：路径以 `.pdf` 结尾。
- `isPdfResponse(headers)`：`content-type` 匹配 `application/(pdf|x-pdf)`，或 `content-disposition` 含 `.pdf`。

#### 消息处理

- `chrome.runtime.onMessage.addListener(...)`：仅处理 `HANDLED_MESSAGE_TYPES`，异步 `handleMessage` 后以 `{ok, data}` / `{ok:false, error}` 回包，`return true` 保持异步通道。
- `handleMessage(message)`：switch 分发到 `getAiSettingsResponse` / `saveAiSettings` / `getSession` / `generateExplanation` / `scanStudyTerms`。

#### AI 解释

- `generateExplanation(request)`：
  1. `limitInput` 截断输入；
  2. `extractFollowupQuestion` 提取追问标记；
  3. 追问模式下校验 session 是否存在、`isLowSignalFollowup` 低质追问拦截；
  4. `getRuntimeSettings` 读取设置；未配置 Key 返回 `buildMissingKeyExplanation` 本地占位；
  5. `deepseekChat` 调用，`parseJsonObject` 解析，`normalizeExplainResponse` 规整；
  6. `recordExplanationResponse` 写入学习记录或追问。
- `buildExplainMessages(request, selectedText, settings)`：构造 system + user 消息，区分 `basic explanation` 与 `follow-up question` 两种模式，附带 `withAiSkill`（DEFAULT_AI_SKILL + 用户画像）。
- `normalizeExplainResponse(data, rawContent, selectedText)`：规整 `answer` / `learning_path` / `pitfalls` / `search_queries`，search_queries 为空时回退 `buildLocalSearchQueries`。

#### 扫盲词识别

- `scanStudyTerms(request)`：未配置 Key 或空输入返回本地占位；否则 `deepseekChat` + `buildScanMessages` + `parseJsonObject`，`normalizeTerms` 规整（去重、限制 1~12 条、`priority` 1~5）。
- `buildScanMessages(request, sourceText, settings)`：扫盲词专用提示，强调「只识别待识别文本里真实出现或明确直接谈及的概念」，残缺词组必须返回空。
- `normalizeTerms(rawTerms, maxTerms)`：去重 + 字段裁剪 + `normalizeQuestion` 兜底文案。

#### DeepSeek 调用

- `deepseekChat(settings, messages, options)`：`AbortController` 30 秒超时，按需注入 `thinking` 与 `response_format: json_object`，返回 `choices[0].message.content` 字符串。`AbortError` 转成「请求超时」。

#### 存储与会话

- `getRuntimeSettings()`：读取并合并默认设置，清洗每个字段（`cleanBaseUrl` 去尾斜杠、`normalizeThinking` 限定枚举、`cleanProfileValue` 截断 80 字符）。
- `saveAiSettings(payload)`：合并当前设置，支持 `clear_api_key` 单独清密钥，profile 字段逐项清洗后写回。
- `getSessionHistory()` / `saveSessionHistory(history)`：学习记录读写，`normalizeStoredSessionItem` 规整结构。
- `addSessionItem(request, response)`：自增 ID、追加、`slice(-MAX_SESSION_ITEMS)` 裁剪，并把 `session_id` 回写到 response。
- `addFollowupItem(sessionId, question, response)`：把追问挂到对应解释的 `followups`，单条上限 20。
- `recordExplanationResponse(request, response, followupQuestion)`：根据 `followup_session_id` 与 `save_session` 决定写主记录还是追问。

#### 工具函数

- `parseJsonObject(content)`：剥离 ``` 围栏，容错提取首个 `{...}`。
- `cleanReaderText(text)`：去 Markdown/围栏符号、首尾空白行。
- `normalizeTextList(value, limit, itemLimit)`：列表去重 + 长度截断。
- `trimText(text, limit)` / `clampInt(value, min, max, fallback)` / `maskKey(apiKey)`：通用裁剪/范围限制/密钥脱敏。
- `storageGet(key)` / `storageSet(values)`：Promise 包装 `chrome.storage.local`。

### 5.2 content.js

#### 模块级状态

| 变量 | 说明 |
| --- | --- |
| `contextText` / `contextSource` | 当前上下文文本与来源（`idle` / `selection` / `viewport`） |
| `currentView` | 当前视图状态机值 |
| `interfaceLocked` / `panelCollapsed` | 锁定/收起标志 |
| `scanRequestId` / `explanationRequestId` / `followupRequestId` / `aiSettingsRequestId` / `sessionRequestId` | 各类请求自增 ID，用于丢弃过期回调 |
| `lastStudyScanSnapshot` / `lastExplanationSnapshot` / `lastSelectionSignature` | 最近一次快照与选区签名（文本+位置） |
| `viewStack` | 覆盖层视图快照栈（节点 + 状态 + 视图名） |
| `sessionObjectsById` / `followupContainersBySessionId` | 解释对象与追问容器的内存索引 |
| `LOCKED_SELECTION_VIEWS` | 锁定期间不被新选区打断的视图集合 |

#### 初始化与事件

- `initPanel()`：构建浮窗 DOM，绑定所有按钮，恢复布局，启用拖拽/缩放，监听 `resize`。
- `scheduleRememberSelection()`：80ms 防抖触发 `rememberSelection`，锁定/收起时跳过。
- `rememberSelection()`：读取并清洗选区，校验签名防重复，调用 `acceptSelectedText`。
- `acceptSelectedText(text, statusText, options)`：写入上下文、刷新快照、按当前视图决定是否覆盖渲染。
- `guardLockedPanelEvent(event)` / `isAllowedWhileLocked(target)`：锁定期间拦截非白名单事件（折叠、解锁、追问区、学习链接放行）。

#### 选区与文本提取

- `getReadableSelectionText(selection)`：综合 raw 文本、克隆节点 readable 文本、范围内数学元素 LaTeX，择优返回。
- `extractReadableTextFromNode(node)`：递归提取，跳过 `script/style/noscript`，`<br>` 转 `\n`，数学元素转 LaTeX。
- `findMathTextInRange(range)` / `getMathText(element)`：定位 `math/.katex/.MathJax/[role=math]/[data-tex]/[data-latex]`，优先取 `annotation[encoding*=tex]`、`data-tex`、`aria-label`、`title`。
- `doesSelectionTouchPanel(selection)`：判断选区是否落在浮窗内（避免误触发）。

#### 解释渲染

- `explainSelection()`：取选区或上下文，`compactAiText` 限长 1800 字，发 `SBC_EXPLAIN_SELECTION`，回调 `renderExplanation`。
- `renderExplanation(data)`：渲染 answer 段落、`renderLearningAnalysis`（理解脉络/容易卡住）、`renderFollowupChat`（追问区）、`renderStudyQueryLinksSection`（资料链接）。
- `renderPendingExplanation(selectedText)`：加载占位 + 即时「查出处」链接。

#### 追问

- `renderFollowupChat(container, explanationData)`：构建追问区（消息容器 + 输入框 + 发送按钮 + Enter 提交）。
- `sendFollowupQuestion(...)`：拼装「原文 + 已有解释 + 用户追问」payload（各字段限长），发 `SBC_EXPLAIN_SELECTION` 且 `mode: follow-up question`，`save_session: false`。
- `syncFollowup(...)` / `registerSessionObject(...)` / `mergeFollowups(...)`：多视图同步追问历史。

#### 扫盲词识别

- `scanStudyTerms()`：`collectOneClickScanContext` 优先取选区，否则 `collectFocusedViewportText` 取屏幕可见正文（限 2800 字），发 `SBC_SCAN_STUDY_TERMS`，回调 `renderStudyScan`。
- `collectFocusedViewportText(limit)`：在扩展视口（上下各扩 35%）内收集 `p/li/h1-6/td/blockquote/pre` 等元素文本，跳过导航/页脚/隐藏/浮窗。
- `collectPdfViewportText(limit)`：PDF 阅读器专用，遍历可见 `.sbc-pdf-page` 的 `.textLayer`。
- `createStudyTermItem(term)`：渲染单条扫盲词（标题、提问、简释、搜索链接）。

#### 视图与覆盖层

- `showAiSettings()` / `renderAiSettingsForm(settings)` / `saveAiSettingsFromForm(values)`：AI 设置表单。
- `loadSession()` / `renderSession(data)` / `renderSessionDetail(item, allItems)`：学习记录列表与详情。
- `showManualTextInput()` / `showSourceText()`：粘贴文本 / 查看原文覆盖层。
- `pushOverlayView(nextView)` / `restorePreviousView(fallback)` / `clearOverlayStack()`：覆盖层视图栈管理。
- `toggleInterfaceLock()` / `togglePanelCollapsed()`：锁定/收起，并 `invalidateLockedViewRequests` 使所有挂起请求作废。

#### 文本清洗（LaTeX → 可读 Unicode）

- `toReadableSearchText(text)`：去零宽字符、规整空白、剥离 Markdown 标记，再调用数学规整链。
- `toReaderText(text)`：轻量版，用于展示。
- `normalizeMathDisplay(text)`：希腊字母 LaTeX → Unicode（约 30 个映射）。
- `replaceLatexFractions` / `replaceLatexSqrts` / `replaceLatexPowersAndSubscripts`：分数、根号、上下标转 Unicode。
- `replaceMathSymbols`：`\cdot`/`\times`/`\leq`/`\rightarrow` 等 → 符号。
- `toSuperscript(value)` / `toSubscript(value)`：数字与部分字母转上下标 Unicode。

#### 面板布局

- `restorePanelLayout(panel)` / `savePanelLayout(panel)` / `keepPanelInViewport(panel)`：从 `sbcPanelLayout` 恢复/保存位置尺寸，约束在视口内。
- `enablePanelDrag(panel)`：标题拖拽，pointer 事件 + `setPointerCapture`。
- `clampNumber(value, min, max)`：数值范围限制。

### 5.3 study-links.js

- `SEARCH_TARGETS`：12 个固定入口配置（label / aliases / className / url 生成器）。
- `buildStudyLinksForQueries(searchQueries, options)`：去重 → `parseSearchQuery` → `buildTargetLink` → 去重，默认上限 5。
- `parseSearchQuery(rawQuery)`：优先 `parseColonTarget`（`入口：词条`），其次 `parseLeadingTarget`（前缀别名），否则默认 Bing。
- `buildExactStudyLinks(text)`：Bing + 「查出处」精确匹配。
- `normalizeSearchTerm(value)`：切分标点、剔除「和/与/对比/教程/证明」等噪声词，只留首个核心词条。
- `formatStudyLinkLabel(site, query)`：`"入口：词条"`（词条超 38 字截断）。

### 5.4 pdf/viewer.js

- `main()`：读 `?file=`、校验本地文件可读性、`getDocument` 加载、计算初始缩放、`buildPages`、绑定缩放按钮。
- `readFileParam()`：解析 URL 中的文件参数，必要时 `decodeURIComponent`。
- `canFetch(url)`：探活本地文件（用于提示开启「允许访问文件 URL」）。
- `computeFitWidthScale()`：按首页宽度与容器可用宽度计算适配缩放。
- `buildPages()`：清空容器，为每页创建占位 `.sbc-pdf-page`，`IntersectionObserver` 懒渲染。
- `onPageIntersect(entries)`：进入视口时 `renderPage`，更新页码。
- `renderPage(pageDiv)`：渲染 canvas（按 devicePixelRatio 缩放）+ `textLayer`（保留可选中文字）。
- `changeScale(nextScale)` / `clampScale(scale)`：缩放重建（0.5 ~ 3）。

---

## 6. 依赖关系

### 6.1 运行时外部依赖

| 依赖 | 用途 | 引入方式 |
| --- | --- | --- |
| **DeepSeek Chat API** | AI 解释与扫盲词识别 | `fetch` 直连 `https://api.deepseek.com/chat/completions`，需用户自备 API Key |
| **PDF.js** | PDF 解码、渲染、文字层 | 预编译产物位于 [vendor/pdfjs/](file:///workspace/extension/vendor/pdfjs/)，`viewer.js` 以 ESM 导入 `pdf.min.mjs` |
| **PDF.js WASM 模块** | JBIG2 / OpenJPEG / QCMS 解码 | `wasm/` 目录，CSP 允许 `wasm-unsafe-eval` |
| **PDF.js CMap / ICC** | CJK 字符映射 / 色彩管理 | `cmaps/` 与 `iccs/` 目录 |
| **Chrome Extension API** | 扩展能力 | `chrome.storage.local`、`chrome.tabs`、`chrome.webRequest`、`chrome.runtime`、`chrome.runtime.getURL` |

### 6.2 第三方搜索入口

study-links.js 内置 12 个搜索入口，分别指向 Bing、百度、谷歌、知乎、B 站、GitHub、剑桥词典、维基百科、3Blue1Brown（走 B 站搜索）、学术论文（百度学术）、官方文档（谷歌）、Stack Overflow。链接由前端直接打开，不经过扩展后台。

### 6.3 模块内依赖图

```
manifest.json
  ├─► background.js (service_worker)
  │     ├─► chrome.storage.local (设置/记录/布局)
  │     ├─► chrome.tabs / chrome.webRequest (PDF 接管)
  │     └─► DeepSeek API (fetch)
  ├─► content.js (content_script，注入所有页面)
  │     ├─► study-links.js (globalThis.SBCStudyLinks)
  │     ├─► chrome.runtime.sendMessage → background.js
  │     ├─► chrome.storage.local (面板布局)
  │     └─► floating.css
  └─► pdf/viewer.html (web_accessible_resources)
        ├─► floating.css
        ├─► study-links.js
        ├─► content.js (复用浮窗)
        ├─► viewer.js
        └─► vendor/pdfjs/* (ESM + worker + cmaps + wasm + iccs)
```

---

## 7. 项目运行方式

### 7.1 加载扩展（开发模式）

1. 从仓库下载并解压，或 `git clone`。
2. 打开 Chrome / Edge 的扩展管理页（`chrome://extensions` 或 `edge://extensions`）。
3. 开启「开发者模式」。
4. 选择「加载已解压的扩展程序」，选中 [extension/](file:///workspace/extension) 文件夹。
5. 加载后访问任意网页，右侧出现「实时辅学」浮窗。
6. 首次使用 AI 前，在浮窗「AI 设置」里填写自己的 DeepSeek API Key。

> 注：Edge 加载后可关闭开发者模式；Chrome 需保持开发者模式开启才能使用。
> 本地 PDF 还需在扩展详情页开启「允许访问文件 URL」。

### 7.2 日常使用

- **补基础**：选中网页/PDF 文字 → 点「补基础」→ 浮窗显示简短解释 + 理解脉络 + 容易卡住 + 资料链接 + 追问区。
- **一键识别**：点「一键识别」→ 优先扫选区，无选区则扫当前屏幕可见正文 → 返回扫盲词列表（含简释与搜索入口）。
- **继续追问**：在解释下方的输入框提问，回车或点「发送」。
- **学习记录**：点「学习记录」查看最近 50 条；点列表项查看详情与追问历史。
- **锁定界面**：点「锁定界面」后浮窗内容不再被新选区刷新，仅放行折叠/解锁/追问/学习链接。
- **隐藏浮窗**：点顶部「隐藏」收成小条，再点展开。
- **粘贴文本**：从外部粘贴文字到浮窗再解释。

### 7.3 开发与调试

- 修改源文件后，在扩展管理页点扩展卡片上的「刷新」按钮，再刷新目标网页。
- Service Worker 日志在扩展管理页对应 Service Worker 链接的 DevTools 中查看。
- Content Script 日志在目标网页的 DevTools Console 中查看。
- 项目无构建步骤、无 `package.json`、无后端服务——直接加载 `extension/` 即可。

### 7.4 PDF 支持范围

| 场景 | 支持情况 |
| --- | --- |
| 以 `.pdf` 结尾的链接 | 自动进入内置阅读器 |
| 响应头识别为 PDF 的页面 | 自动进入内置阅读器 |
| 本地 `file://` PDF | 需开启「允许访问文件 URL」 |
| 网站内嵌 PDF iframe/object | 不保证 |
| 需复杂登录/反盗链/临时权限的 PDF | 不保证 |
| 扫描版/图片版 PDF | 可显示但可能无法选中文字 |

---

## 8. 数据流与交互流程

### 8.1 选区 → 解释（核心流程）

```
用户在网页/PDF 选中文本
        │
        ▼
content.js: selectionchange → scheduleRememberSelection (80ms 防抖)
        │
        ▼
rememberSelection → getReadableSelectionText (含数学提取)
        │
        ▼
acceptSelectedText → setContextText + renderKeywordScanShell
        │  (用户点「补基础」)
        ▼
explainSelection → compactAiText(1800) → chrome.runtime.sendMessage
        │   {type:"SBC_EXPLAIN_SELECTION", payload:{...}}
        ▼
background.js: onMessage → handleMessage → generateExplanation
        │
        ├─ 校验输入/追问/低质追问
        ├─ getRuntimeSettings (无 Key → buildMissingKeyExplanation)
        ├─ buildExplainMessages (system + user)
        ├─ deepseekChat (30s 超时, json_object)
        ├─ parseJsonObject + normalizeExplainResponse
        └─ recordExplanationResponse → addSessionItem (写学习记录)
        │
        ▼
content.js 回调 (校验 requestId + currentView)
        │
        ▼
renderExplanation: answer 段落 + learning_path/pitfalls + 追问区 + 资料链接
```

### 8.2 一键识别流程

```
点「一键识别」→ scanStudyTerms
        │
        ▼
collectOneClickScanContext
   ├─ 有选区 → 选区文本 (1800 字)
   └─ 无选区 → collectFocusedViewportText (2800 字)
        │
        ▼
chrome.runtime.sendMessage {type:"SBC_SCAN_STUDY_TERMS"}
        │
        ▼
background.js: scanStudyTerms → buildScanMessages → deepseekChat
        │
        ▼
normalizeTerms (去重, 1~12 条, priority 1~5)
        │
        ▼
content.js 回调 → renderStudyScan
   每条 term → createStudyTermItem
            → buildStudyLinksForTerm → SBCStudyLinks.buildStudyLinksForQueries
            → createStudyAnchor (打开固定入口搜索)
```

### 8.3 追问流程

```
在追问区输入 → sendFollowupQuestion
        │
        ▼
拼装 payload：原文(650) + 已有解释(700) + 用户追问(400)
        │   mode:"follow-up question", save_session:false,
        │   followup_session_id:<原解释 session_id>
        ▼
chrome.runtime.sendMessage {type:"SBC_EXPLAIN_SELECTION"}
        │
        ▼
background.js: generateExplanation
   ├─ hasSessionItem 校验原记录存在
   ├─ isLowSignalFollowup 低质拦截
   ├─ deepseekChat (追问模式 system 提示)
   └─ addFollowupItem (挂到原解释 followups, 上限 20)
        │
        ▼
content.js 回调 → syncFollowup
   ├─ rememberFollowup (内存对象)
   └─ 遍历 followupContainersBySessionId 重渲染所有追问容器
```

### 8.4 PDF 接管流程

```
浏览器导航到 PDF
        │
        ├─ URL 以 .pdf 结尾 → chrome.tabs.onUpdated → openPdfViewer
        └─ 响应头 application/pdf → chrome.webRequest.onHeadersReceived → openPdfViewer
        │
        ▼
chrome.tabs.update → pdf/viewer.html?file=<encoded>
        │
        ▼
viewer.js main()
   ├─ readFileParam
   ├─ file: 协议 → canFetch 校验权限
   ├─ getDocument (cmaps + wasm + iccs)
   ├─ computeFitWidthScale
   └─ buildPages (IntersectionObserver 懒渲染)
        │
        ▼
content.js 在 viewer.html 中同样注入 → 浮窗可用
用户在 textLayer 选中文字 → 走 8.1 解释流程
```

---

## 9. 存储设计

所有数据存于 `chrome.storage.local`，三个独立键：

### 9.1 `sbcAiSettings` — AI 设置

```jsonc
{
  "api_key": "<DeepSeek API Key，明文>",
  "model": "deepseek-v4-flash",
  "base_url": "https://api.deepseek.com",
  "thinking": "disabled",      // enabled | disabled | ""(模型默认)
  "grade": "",                  // 年级/水平
  "major": "",                  // 专业/方向
  "study_goal": "",             // 当前需求
  "tone": ""                    // 语气偏好
}
```

- `saveAiSettings` 支持部分更新；`clear_api_key: true` 单独清密钥。
- `maskKey(apiKey)` 在前端回显时脱敏（如 `sk-abc...wxyz`）。
- profile 字段（grade/major/study_goal/tone）经 `cleanProfileValue` 截断 80 字符，仅用于调整提示词深度与语气，不改变任务/格式/安全约束。

### 9.2 `sbcSessionHistory` — 学习记录

```jsonc
{
  "items": [
    {
      "id": 1,
      "page_title": "<页面标题>",
      "page_url": "<页面地址>",
      "selected_text": "<原文，截断 2000 字>",
      "answer": "<解释，截断 4000 字>",
      "learning_path": ["..."],
      "pitfalls": ["..."],
      "search_queries": ["..."],
      "mode": "basic explanation",
      "followups": [
        { "question": "<追问，截断 1200 字>", "answer": "<回答，截断 1200 字>" }
      ]
    }
  ],
  "next_id": 2
}
```

- 最多 50 条主记录（`slice(-MAX_SESSION_ITEMS)`）。
- 单条最多 20 条追问（`slice(-MAX_FOLLOWUPS_PER_ITEM)`）。
- `normalizeStoredSessionItem` 在读取时规整结构，兼容历史数据形态（数组或对象）。

### 9.3 `sbcPanelLayout` — 面板布局（content.js 维护）

```jsonc
{
  "left": 16, "top": 96, "width": 300, "height": 480
}
```

- 拖拽与缩放结束后 `savePanelLayout` 持久化。
- 收起态不保存布局；窗口 resize 时 `keepPanelInViewport` 约束并保存。

---

## 10. 扩展 API 使用

| API | 用途 | 位置 |
| --- | --- | --- |
| `chrome.storage.local.get/set` | AI 设置、学习记录、面板布局 | background.js / content.js |
| `chrome.tabs.onUpdated` | 监听导航，嗅探 `.pdf` URL | background.js |
| `chrome.tabs.update` | 重定向到内置 PDF 阅读器 | background.js `openPdfViewer` |
| `chrome.webRequest.onHeadersReceived` | 嗅探 `content-type` / `content-disposition` 判定 PDF | background.js |
| `chrome.runtime.onMessage` | 接收 content.js 请求并异步回包 | background.js |
| `chrome.runtime.sendMessage` | content.js → background.js 通信 | content.js |
| `chrome.runtime.getURL` | 构造内置资源 URL（viewer / pdfjs 资源） | background.js / viewer.js |
| `chrome.runtime.lastError` | 捕获扩展通信/存储错误 | background.js / content.js |
| `web_accessible_resources` | 暴露 viewer.html 与 pdfjs 资源给页面 | manifest.json |

### 消息协议

content.js → background.js 共 5 类消息，统一返回 `{ ok: true, data }` 或 `{ ok: false, error }`：

| `type` | `payload` 关键字段 | `data` 返回 |
| --- | --- | --- |
| `SBC_EXPLAIN_SELECTION` | `selected_text`、`mode`、`page_title`、`page_url`、`user_level`、`save_session`、`followup_session_id` | `answer`、`learning_path`、`pitfalls`、`search_queries`、`provider`、`cached`、`session_id` |
| `SBC_SCAN_STUDY_TERMS` | `text`、`mode`、`max_terms`、`page_title`、`page_url` | `terms[]`、`summary`、`source`、`mode`、`provider`、`cached` |
| `SBC_GET_AI_SETTINGS` | — | `configured`、`source`、`model`、`base_url`、`thinking`、`key_hint`、profile 字段 |
| `SBC_SAVE_AI_SETTINGS` | `api_key`、`clear_api_key`、`model`、`base_url`、`thinking`、profile 字段 | 同 GET |
| `SBC_GET_SESSION` | — | `items[]`、`total` |

---

## 附录：术语表

| 术语 | 含义 |
| --- | --- |
| 扫盲词 | 在当前文本中最可能阻碍理解、最值得马上补基础的概念 |
| 补基础 | 对选中内容生成简短解释（底层原理 + 相邻概念 + 误区） |
| 一键识别 | 扫描选区或屏幕正文，批量识别扫盲词 |
| 追问 | 在已有解释下方继续提问，记录挂到原解释 |
| 学习记录 | 最近 50 条解释（含追问历史） |
| 固定入口 | study-links.js 内置的 12 个搜索平台，AI 只能从中选择 |
| textLayer | PDF.js 渲染的可选中文字层，保留原文供选区提取 |
| Service Worker | Manifest V3 的后台脚本，无持久 DOM，事件驱动 |

---

*本文档由代码静态分析生成，反映截至文档生成时的代码状态。*
