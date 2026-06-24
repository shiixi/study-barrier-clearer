# Debug Notes / 调试说明

这个文件记录本项目开发过程中的常用启动、检查和排错方法。

## 后端启动流程

后端代码位于：
backend/
当前后端使用 FastAPI 编写，使用 uvicorn 启动本地服务。
第一次启动后端
在项目根目录执行：
cd /d/firstgit
py -3 -m venv .venv
source .venv/Scripts/activate
pip install -r backend/requirements.txt
如果 py -3 不可用，可以改用：
python -m venv .venv
日常启动后端
进入项目目录：
cd /d/firstgit
source .venv/Scripts/activate
cd backend
uvicorn main:app --reload --host 127.0.0.1 --port 8765
启动成功后，终端会显示类似：
Uvicorn running on http://127.0.0.1:8765
Application startup complete.
检查后端是否正常
新开一个终端，执行：
curl http://127.0.0.1:8765/health
期望返回：
{"ok":true,"service":"study-barrier-clearer-backend"}
也可以在浏览器打开：
http://127.0.0.1:8765/health
FastAPI 自动文档
浏览器打开：
http://127.0.0.1:8765/docs
这个页面由 FastAPI 自动生成，可以用来查看和测试接口。
常见日志解释
GET /health 200 OK
示例：
GET /health HTTP/1.1" 200 OK
含义：后端的健康检查接口正常响应。
GET /docs 200 OK
示例：
GET /docs HTTP/1.1" 200 OK
含义：FastAPI 自动文档页面正常打开。
GET /openapi.json 200 OK
示例：
GET /openapi.json HTTP/1.1" 200 OK
含义：FastAPI 自动生成的接口描述文件正常返回。
GET /favicon.ico 404 Not Found
示例：
GET /favicon.ico HTTP/1.1" 404 Not Found
含义：浏览器自动请求网页标签页小图标，但当前后端没有提供这个文件。
这不是错误，不影响 /health、/docs 或后续业务接口。
停止后端
在运行 uvicorn 的终端里按：
Ctrl+C
正常关闭时会看到类似：
Shutting down
Application shutdown complete.
Finished server process
当前已完成接口
接口	方法	作用
/health	GET	检查后端是否启动
/explain	POST	解释选中文本里的基础障碍点
/study/scan-text	POST	识别选区或屏幕文本里的扫盲词
/session	GET	查看本次学习记录
/ai/settings	GET/POST	读取或保存本机 AI 设置

暂时没有实现的接口
接口	方法	计划作用
/summary	POST	生成本次学习总结

## POST /explain 调试

`POST /explain` 用于接收一段选中文本，并返回解释结果。

当前阶段它会在配置 DeepSeek API Key 后调用 AI；未配置 key 时返回本地占位提示，方便先验证扩展、后端和记录链路。

## /explain 请求示例

请求地址：

http://127.0.0.1:8765/explain
请求方法：
POST
请求体示例：
{
  "page_title": "linear algebra notes",
  "page_url": "https://example.com/linear-algebra",
  "selected_text": "Matrix multiplication can be viewed as composition of linear transformations.",
  "user_level": "college student",
  "mode": "basic explanation"
}
PowerShell 测试 /explain
推荐用 PowerShell 的 Invoke-RestMethod 测试复杂 JSON 请求。
$body = @{
  page_title = "linear algebra notes"
  page_url = "https://example.com/linear-algebra"
  selected_text = "Matrix multiplication can be viewed as composition of linear transformations."
  user_level = "college student"
  mode = "basic explanation"
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "http://127.0.0.1:8765/explain" `
  -Method POST `
  -ContentType "application/json" `
  -Body $body
如果请求成功，应该返回包含这些字段的结果：
字段	含义
answer	后端返回的解释文本
learning_path	AI 给出的理解脉络
pitfalls	AI 给出的常见卡点或误区
search_queries	AI 给出的继续查资料建议
cached	是否命中缓存，当前通常为 false

测试缺少 selected_text 的错误情况
selected_text 是必填字段。如果请求体里没有它，FastAPI 会返回校验错误。
try {
  $badBody = @{
    page_title = "linear algebra notes"
  } | ConvertTo-Json

  Invoke-RestMethod `
    -Uri "http://127.0.0.1:8765/explain" `
    -Method POST `
    -ContentType "application/json" `
    -Body $badBody
} catch {
  $_.ErrorDetails.Message
}
期望看到类似：
{
  "detail": [
    {
      "type": "missing",
      "loc": ["body", "selected_text"],
      "msg": "Field required"
    }
  ]
}
这说明 Pydantic 请求校验正在生效。
Git Bash 中测试中文 JSON 的问题
在 Git Bash 里直接粘贴包含中文的 JSON，有时会出现请求体解析失败：
{"detail":"There was an error parsing the body"}
这通常不是后端接口逻辑错误，而是命令行里的引号、转义或编码导致请求体不是合法 JSON。
当前建议：
场景	推荐方式
简单测试 /health	Git Bash 或 PowerShell 都可以
测试复杂 JSON	优先用 PowerShell
测试中文 JSON	优先用浏览器 /docs 页面
后续真实前端联调	用浏览器扩展的 fetch 请求

PowerShell 中文输出乱码
PowerShell 里有时会把后端返回的中文显示成乱码，例如：
è¿æ¯ä¸ä¸ªæ¨¡æè§£...
如果浏览器里的 /docs 页面能正常显示中文，通常说明后端返回本身没有坏，只是 PowerShell 显示编码问题。
这个问题暂时不影响后端开发。
FastAPI /docs 页面没有及时显示新接口
如果已经在 main.py 里新增接口，但 /docs 页面没看到，可以按顺序排查：
步骤	操作
1	确认地址是 http://127.0.0.1:8765/docs
2	按 Ctrl+F5 强制刷新
3	打开 http://127.0.0.1:8765/openapi.json 搜索接口路径
4	如果仍然没有，重启 uvicorn
5	再重新打开 /docs

当前已经确认 /docs 中可以看到：
方法	路径
GET	/health
POST	/explain
POST	/study/scan-text
GET	/session
GET/POST	/ai/settings
