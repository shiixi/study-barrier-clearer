from fastapi import FastAPI

app = FastAPI(title="Study Barrier Clearer Backend")


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "study-barrier-clearer-backend",
    }

#from fastapi import FastAPI	从 FastAPI 框架里导入创建后端应用需要的类
#app = FastAPI(...)	创建一个后端应用对象，之后所有接口都挂在这个 app 上
#@app.get("/health")	声明一个 HTTP GET 接口，路径是 /health
#def health():	当有人访问 /health 时，执行这个函数
#return {...}	FastAPI 会自动把 Python 字典转换成 JSON 返回给浏览器