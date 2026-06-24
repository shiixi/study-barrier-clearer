# AI 版建设记录

## 当前方向

| 模式 | 目标 | 当前输入来源 | 速度策略 | 隐私策略 |
| --- | --- | --- | --- | --- |
| 一键识别 | 对当前屏幕/选区做扫盲词识别 | 有选区用选区；无选区取视口块级文本 | 输入截断 2800 字；scan 最多 6 词 | 不截图，不保存页面文本 |
| 补基础 | 对当前文本生成简短解释 | 当前选区或 `contextText`，前端先截断到 1800 字 | explain max_tokens 900；thinking 默认关 | 不截图 |
| 非 AI | 原文搜索、粘贴文本、记录 | 用户主动选中/粘贴 | 不调用 AI | 不保存页面全文 |

## 学习链接

AI 返回的 `search_queries` 可以使用 `入口：核心词条`、`真实站点名：https://...` 或一个核心搜索词。前端 `extension/study-links.js` 只做轻量解析，不再维护大块正则分类：

| 目标 | 生成方式 |
| --- | --- |
| B站 | Bilibili 站内搜索 |
| 百科 | 百度百科搜索 |
| 官方文档 / 词典 / 维基 | Bing `site:` 搜索 |
| 查出处 | Bing 精确搜索 |
| 直接 URL | 原样打开 AI 给出的 http/https 地址 |
| 其他目标 | Bing 兜底，目标词保留在 query 里交给搜索引擎处理 |

浮窗「学习链接：开/关」现在真正控制是否渲染链接区块。

## DeepSeek 配置

API key 由用户在插件浮窗的 `AI 设置` 中填写，后端保存到本机 `data/ai_settings.json`。这个文件位于 `data/` 下，已被 `.gitignore` 忽略，不能写进扩展代码或提交到仓库。

## 本地 AI Skill

后端读取 `data/ai_skill.md` 并追加到 system prompt。若文件不存在，使用内置默认 skill（含资料推荐规则）。

完整示例见仓库内 `docs/ai_skill.example.md`，复制到 `data/ai_skill.md` 后可自定义。

资料推荐原则（skill 中保持）：

- AI 根据页面语境选择 `B站`、`百科`、`官方文档`、`词典`、`维基`、`查出处` 等入口；其他资料意图体现在核心词条本身。
- 前端只解析 `入口：核心词条` 和直接 URL，不再根据关键词猜测编程、数学、词典或视频意图。
- 每个 query 只保留一个核心词条、专名或公式名；同一词条不要重复换说法。

环境变量仍可作为开发兜底：如果本地设置文件里没有 key，后端会读取 `DEEPSEEK_API_KEY`。

PowerShell 开发兜底示例：

```powershell
$env:DEEPSEEK_API_KEY="你的 key"
$env:DEEPSEEK_MODEL="deepseek-v4-flash"
cd backend
uvicorn main:app --host 127.0.0.1 --port 8765 --reload
```

## 提速 / 降本 / 轻量化

| 策略 | 实现 |
| --- | --- |
| 模型选择 | 默认 `deepseek-v4-flash`，thinking 默认 `disabled` |
| 输出上限 | explain 900 tokens；scan 800 tokens |
| 输入截断 | 前端屏幕识别 2800 字；后端 `_limit_input` 8000 字 |
| 扫盲词数量 | 一键识别最多 6 个；每词最多 3 个 search_query |
| 单一请求路径 | 只有点「一键识别」才发 scan 请求，避免重复调用 |
| 链接去重 | `study-links.js` 按 URL 去重，每意图 1～3 个入口 |
| 无 key 占位 | 不调用 API，直接返回本地提示 |

## 分层上下文

| 任务 | 传给 AI 的内容 | 目的 |
| --- | --- | --- |
| 补基础 | 当前选区；没有选区才用当前上下文，最多 1800 字 | 避免把整屏内容拿去解释 |
| 一键识别 | 选区最多 1800 字；无选区时取视口最多 2800 字 | 保持扫盲覆盖面，但控制 token |
| 追问 | 原文摘要 650 字 + 已有解释 700 字 + 追问 400 字 | 减少重复传全文，由 AI 判断追问本身意图 |

## 可选环境变量

| 变量 | 默认值 | 用途 |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | 空 | DeepSeek API key；为空时返回本地占位结果 |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | DeepSeek OpenAI 兼容接口地址 |
| `DEEPSEEK_MODEL` | `deepseek-v4-flash` | 默认优先速度和成本 |
| `DEEPSEEK_TIMEOUT_SECONDS` | `12` | 单次请求超时 |
| `DEEPSEEK_MAX_INPUT_CHARS` | `8000` | 后端发送给 AI 前的最大文本长度 |
| `DEEPSEEK_THINKING` | `disabled` | 默认关闭思考模式，优先速度 |

## 后续再做

| 事项 | 说明 |
| --- | --- |
| OCR / 扫描 PDF | 文字层优先；扫描件需用户主动框选 + GLM-4V 兜底 |
| 历史记录总结 | 基于本次记录生成复习清单 |
| 请求缓存 | 相同文本短时内复用结果（待评估） |
