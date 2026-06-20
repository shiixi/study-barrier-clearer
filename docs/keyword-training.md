# 关键词提取调参流程

更新时间：2026-06-19

这份文档记录“把大学知识聊天记录当作语料，持续改进无 AI 关键词提取”的工作流。它不是训练真正的模型，而是用语料驱动规则、词表和参数调整。后续接入 AI 后，也可以把这套规则当作 fallback 或类似 skill 的约束材料。

## 当前结构

| 文件 | 作用 |
|---|---|
| `extension/keyword-rules.js` | 关键词提取的唯一规则来源，包括词表、弱词、切分词、候选评分和筛选逻辑 |
| `extension/keyword-params.js` | 关键词提取的可调参数，包括候选长度、分数权重、阈值、排序偏好 |
| `extension/content.js` | 浮窗 UI、选区读取、学习链接渲染；通过 `globalThis.SBCKeywordRules` 调用关键词提取 |
| `extension/manifest.json` | 先加载 `keyword-params.js`，再加载 `keyword-rules.js` 和 `content.js` |
| `tests/keyword-cases.json` | 固定回归样例，记录输入文本、期望词、不应出现的词 |
| `scripts/evaluate-keywords.js` | 批量运行关键词样例，输出实际结果、漏提词和误提词 |

## 后续语料来源

| 来源 | 建议处理 |
|---|---|
| DeepSeek 分享链接 | 如果能直接访问，就提取聊天文本；如果访问不稳定，由用户复制文本或导出 Markdown |
| 豆包分享链接 | 同上，优先保留大学课程、作业讲解、知识问答内容 |
| 用户手动提供文本 | 直接整理成测试样例或语料片段 |
| 插件真实使用错例 | 优先加入 `tests/keyword-cases.json`，因为它最贴近产品场景 |

## 调参流程

| 步骤 | 动作 | 输出 |
|---|---|---|
| 1 | 收集聊天内容或错例 | 原始文本或链接 |
| 2 | 清洗掉隐私、闲聊、账号信息、重复提示词 | 可用于测试的段落 |
| 3 | 把高价值段落加入测试集 | `tests/keyword-cases.json` |
| 4 | 运行 `node scripts/evaluate-keywords.js` | 当前提取结果报告 |
| 5 | 判断漏提、误提、错切片、排序问题 | 修改建议 |
| 6 | 优先调整 `extension/keyword-params.js`，必要时再修改 `extension/keyword-rules.js` | 新参数、规则或词表 |
| 7 | 再跑回归测试 | 防止新语料调好了、旧场景变差 |

## 判断标准

| 类型 | 应优先提取 |
|---|---|
| 大学数学 | `特征值`、`特征向量`、`向量空间`、`矩阵秩`、`拉格朗日乘子法` |
| 物理 | `量子纠缠`、`简谐振动`、`洛伦兹力`、`电势能`、`物理测量` |
| 计算机 | `进程`、`线程`、`死锁`、`虚拟内存`、`调度算法`、`时间复杂度` |
| 编程 | `PyTorch`、`张量`、`浮点数`、`API`、具体框架或函数名 |
| 英语/语言 | `虚拟语气`、`非谓语动词`、`定语从句`、高频但有学习价值的词汇 |

| 类型 | 应尽量过滤 |
|---|---|
| 泛词 | `概念`、`定理`、`公式`、`算法`、`课程`、`基础` |
| 连接语义 | `介绍`、`提到`、`出现`、`其中`、`因为`、`所以` |
| 错切片 | `于物理`、`理测量`、`觉图`、`系统课程`、`统课程里` |
| 动宾短语 | `将张量`、`转为浮点数`、`使用方法` |

## 运行命令

```bash
node scripts/evaluate-keywords.js
```

查看当前参数快照：

```bash
node scripts/evaluate-keywords.js --params
```

查看失败样例的候选、过滤原因和最终选择：

```bash
node scripts/evaluate-keywords.js --debug
```

查看指定样例的调试信息：

```bash
node scripts/evaluate-keywords.js --case deepseek_probability_poisson --debug
```

也可以指定其他样例文件：

```bash
node scripts/evaluate-keywords.js data/some-keyword-cases.json
```

多套样例可以一起评估，并给不同训练集设置权重：

```bash
node scripts/evaluate-keywords.js tests/keyword-cases.json tests/keyword-blind-cases.json --suite-names regression,blind --weights 1,3 --summary-only
```

单个样例也可以在 JSON 里加 `weight` 字段，提高它在汇总分里的影响：

```json
{
  "id": "real_user_bad_slice_example",
  "weight": 2,
  "input_text": "这里放真实错例文本",
  "expected_terms": ["应该提取的词"],
  "bad_terms": ["不该出现的词"]
}
```

## 多训练集加权策略

这套流程的目标不是把当前规则伪装成 AI 训练，而是把多来源语料并行评估，避免只盯着刚加入的新学科做过拟合修改。

| 训练集 | 建议权重 | 用途 | 修改代码时的含义 |
|---|---:|---|---|
| 回归集 `regression` | 1 | 已确认不能退化的基础样例 | 修改后必须基本保持通过 |
| 盲测集 `blind` | 2-4 | 新聊天记录、新学科、新表达方式 | 权重更高，用来判断综合泛化是否变好 |
| 压力集 `stress` | 1-2 | 错切片、泛词、白话文本、噪声文本 | 主要观察误提和切分问题 |
| 真实错例集 `field` | 3-5 | 插件实际使用中暴露的问题 | 优先级最高，但不能牺牲回归集 |

| 输出项 | 含义 |
|---|---|
| `Suite summary` | 单个训练集内部通过率和加权分 |
| `Overall weighted score` | 所有训练集和单例权重合并后的总分 |
| `Weighted failure reasons` | 失败原因按权重聚合，帮助判断应该调参数、补词库，还是改候选生成逻辑 |

推荐修改顺序：

| 顺序 | 修改对象 | 适用情况 |
|---:|---|---|
| 1 | `extension/keyword-params.js` | 排序、阈值、长度、惩罚力度不合适 |
| 2 | `extension/keyword-rules.js` 的通用规则 | 多个学科都出现同类漏提、误提、错切片 |
| 3 | `extension/keyword-rules.js` 的词表 | 明确是某个专业概念缺词，且它有稳定学习价值 |
| 4 | 测试样例权重 | 某些真实错例比普通回归样例更重要 |

## 后续和 AI 模式的关系

| 阶段 | 用法 |
|---|---|
| 无 AI | `keyword-rules.js` 独立完成关键词提取和学习链接推荐 |
| AI 可选 | 规则先给候选，AI 做二次筛选、补充和排序 |
| AI 增强 | AI 可以参考 `keyword-rules.js` 的词表、弱词表、错切片例子，生成更贴合大学生场景的关键词 |
| AI 不可用 | 继续退回当前规则系统，保证插件不完全依赖 AI |

继续开发前，也要回看 `docs/deferred-work.md`，确认关键词训练、AI 模式、本次记录总结、PDF 支持、浮窗体验这些搁置问题是否需要一起调整。
