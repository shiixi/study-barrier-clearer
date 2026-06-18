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

暂时没有实现的接口
接口	方法	计划作用
/explain	POST	解释选中文本里的基础障碍点
/session	GET	查看本次学习记录
/summary	POST	生成本次学习总结