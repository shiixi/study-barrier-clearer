# Extension Debug Notes / 浏览器扩展调试说明

这个文件记录 V0.1 浏览器扩展的加载和联调方式。

## 当前扩展能力

当前 `extension/` 是一个不需要构建步骤的 Manifest V3 扩展。

已实现的最小闭环：

```text
网页中选中文本
  ↓
右侧浮窗显示选中文本预览
  ↓
点击「补基础」
  ↓
background.js 请求 http://127.0.0.1:8765/explain
  ↓
浮窗展示后端返回的解释、理解脉络和易错点
```

本次记录检查：

```text
点击「本次记录」
  ->
background.js requests http://127.0.0.1:8765/session
  ->
floating panel shows total records and latest saved explanations
```

## 文件说明

| 文件 | 作用 |
|---|---|
| `extension/manifest.json` | 扩展配置，声明 content script、background 和本地后端权限 |
| `extension/content.js` | 注入网页，创建浮窗、读取选中文本、展示结果 |
| `extension/floating.css` | 浮窗样式 |
| `extension/background.js` | 转发请求到本地 FastAPI 后端 |

## 加载扩展

Edge 和 Chrome 的开发版加载流程基本一致。

1. 打开扩展管理页。

```text
edge://extensions
```

或：

```text
chrome://extensions
```

2. 打开开发人员模式。

3. 点击加载解压缩的扩展。

4. 选择项目里的目录：

```text
D:\firstgit\extension
```

5. 打开任意普通网页，右侧应出现 `实时辅学` 浮窗。

## 联调后端

先启动本地后端：

```bash
cd /d/firstgit
source .venv/Scripts/activate
cd backend
uvicorn main:app --reload --host 127.0.0.1 --port 8765
```

确认后端健康检查正常：

```text
http://127.0.0.1:8765/health
```

然后在网页中选中一段文字，点击浮窗里的：

```text
补基础
```

如果成功，浮窗会展示 AI 解释；未配置 API Key 时会展示本地占位提示。

点击浮窗里的：

```text
本次记录
```

如果成功，浮窗会展示当前后端进程中的学习记录数量，以及最近几条记录。

## 常见问题

| 现象 | 可能原因 | 处理 |
|---|---|---|
| 页面右侧没有浮窗 | 扩展没有加载、页面不允许 content script、页面还没刷新 | 确认扩展已启用，然后刷新网页 |
| 浮窗显示 `No text` | 还没有选中文本 | 先选中一段文字 |
| 浮窗显示 `Failed to fetch` | 后端没启动或端口不对 | 启动 `127.0.0.1:8765` 后端 |
| 浮窗显示 `Backend returned 422` | 请求字段不符合后端 schema | 检查 `selected_text` 是否为空 |
| `本次记录` 显示 0 条记录 | 后端刚重启，或还没有成功点过「补基础」 | 先完成一次解释 |
| 修改扩展代码后没生效 | 浏览器还在用旧扩展脚本 | 在扩展管理页点击重新加载，再刷新网页 |

## 当前限制

- 后端地址暂时写死为 `http://127.0.0.1:8765`。
- 记录仍保存在后端内存中，重启后会清空。
- PDF 不再自动重定向接管所有 `.pdf` 页面；当前优先走文字复制/粘贴和文字层兜底，扫描件暂不做 OCR。
