# AI 版建设记录

## 当前方向

| 模式 | 目标 | 当前输入来源 | 速度策略 | 隐私策略 |
| --- | --- | --- | --- | --- |
| 一键识别 | 对当前屏幕正文做一次扫盲词识别 | 屏幕中心阅读块；不从整页 DOM 头部扫描 | 只取当前屏幕正文并截断 | 不截图，不保存页面文本 |
| 选中内容 | 用户主动划取后，先给搜索入口，再异步用 AI 优化扫盲词 | 用户选中的可读文本 | 先显示可搜索内容，AI 成功后再替换为扫盲词 | 不截图，不保存页面文本 |

## DeepSeek 配置

API key 由用户在插件浮窗的 `AI 设置` 中填写，后端保存到本机 `data/ai_settings.json`。这个文件位于 `data/` 下，已被 `.gitignore` 忽略，不能写进扩展代码或提交到仓库。

## 本地 AI Skill

后端会自动读取本机 `data/ai_skill.md`，并把其中内容追加到 AI system prompt 中。这个文件同样位于 `data/` 下，不提交到仓库，适合保存用户自己的回答风格、学科偏好、扫盲词选择原则和禁忌。

建议格式：

```md
# 实时辅学 AI Skill

- 面向中国大学生，优先解释课程里真正卡理解的概念。
- 追问时必须忠于用户输入；如果用户输入无意义字符，不要强行联系原文。
- 数学、物理、信号与系统内容优先保留标准符号。
- 回答先解决当前问题，再补必要背景。
```

环境变量仍可作为开发兜底：如果本地设置文件里没有 key，后端会读取 `DEEPSEEK_API_KEY`。

PowerShell 开发兜底示例：

```powershell
$env:DEEPSEEK_API_KEY="你的 key"
$env:DEEPSEEK_MODEL="deepseek-v4-flash"
cd backend
uvicorn main:app --host 127.0.0.1 --port 8765 --reload
```

可选环境变量：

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
| OCR / 隐性截图 | 先不做。当前 DeepSeek 文本接口已能验证核心价值；截图需要浏览器权限、OCR 或多模态模型，而且必须做到不保存图片。 |
| 一键识别定位优化 | DOM 可能不精准，后续可以加入阅读区域判定、鼠标附近元素、滚动中心元素等策略。 |
| 历史记录总结 | 后续让 AI 基于“本次记录”生成阶段总结和复习清单。 |
| AI 提示词调优 | 重点围绕中国大学生、扫盲词、课程上下文、宁缺毋滥。 |
