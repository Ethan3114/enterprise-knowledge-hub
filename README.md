# 企业知识库中台

在本机完成知识导入、手动构建和在线对话。页面负责操作，Python 服务负责解析、检索和调用模型。密钥只保存在本机数据库里，不会留在浏览器。

## 本地运行

第一次需要安装两边的依赖：

```bash
npm install
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
npm run dev:all
```

浏览器访问 `http://127.0.0.1:4173`。

## 验证命令

```bash
# 后端测试：必须带 PYTHONPATH=backend，否则找不到 app 模块
PYTHONPATH=backend backend/.venv/bin/python -m pytest -q
npm run build
npm run test:e2e
```

端到端测试会同时启动本机服务和页面，并使用项目 `.cache/ms-playwright` 目录中的 Chromium。首次执行测试前需要安装浏览器：

```bash
PLAYWRIGHT_BROWSERS_PATH=.cache/ms-playwright npx playwright install chromium
```

## 第一版范围

- 角色：管理员、知识库管理人员、使用者。这是演示用的职责开关，不是登录。
- 文件：PDF、docx、pptx、Markdown、TXT、网页（html）、CSV、xlsx、PNG、JPG、WEBP、TIFF。旧版 doc、ppt、xls 需要另存为新格式后再上传。
- 限制：PDF、Word、PPT 单文件 100 MB；Markdown、TXT、网页、表格 20 MB；图片 10 MB；PDF 最多 200 页；表格最多 1 万行；PPT 最多 500 页；一次最多 50 个文件；一个知识库最多 200 个文件。
- 构建：文件上传后由管理员手动点击「开始构建」。
- 模型服务商：AIHubMix、通义百炼、DeepSeek，以及「自定义地址」「本机部署」（任何兼容 OpenAI 接口的服务，如 Ollama、vLLM）。各家能提供什么就配置什么。
- 识别：文字在本机提取；扫描页和图片交给已配置的云端视觉模型。
- 对话：可同时选择多个知识库，逐字返回，并记住上一轮问答。
- 应用：与在线对话平级，是可配置的 AI 小工具，详见下面「M1：应用可配置」。
- 日志：记录查询内容、Token 消耗、使用时长和调用状态。

## M1：应用可配置

「应用」从两个写死的场景，变成了可以在页面里搭的东西。

- **应用列表**（`/apps`）：卡片展示，可按类型、业务场景筛选和搜索；管理员和知识库管理人员可以新建、复制、删除；使用者只看得到「已上线」的应用。
- **新建应用**：从 5 个业务模板开始（写文章、写周报、制度问答助手、多渠道营销文案、会议纪要整理），或建空白应用。「写文章」「写周报」是内置应用，行为和以前一致，不能删除，但可以复制后修改。
- **编排页**（`/apps/:id/edit`）：左边改配置——基本信息、提示词（可插入 `{{变量}}`）、开始前的表单、模型与参数、知识库与检索参数、对话体验、安全；右边是「调试预览」，直接用还没保存的配置试跑，不会留下记录。保存的是草稿，点「上线」后使用者才能用。
- **使用页**（`/apps/:id`）：每个应用有自己的历史对话。有表单的应用先填表再生成，没有表单的是对话框。
- **过程条与点赞**：回答上方显示「知识库搜索」这一步（耗时、命中条数），回答下方有 👍👎。在线对话页同样支持。
- **清除原型数据**：只有管理员能看到入口，接口需要加 `?confirm=true`，会连同应用一起清空并恢复两个内置应用。

### 新增接口

| 接口 | 说明 |
| --- | --- |
| `GET/POST /api/apps`、`GET/PATCH/DELETE /api/apps/{id}` | 应用的列表、新建、读取、修改、删除 |
| `GET /api/app-templates`、`POST /api/apps/from-template/{key}` | 业务模板 |
| `POST /api/apps/{id}/duplicate` | 复制应用 |
| `GET/PUT /api/apps/{id}/draft` | 读写应用草稿（配置 JSON，格式见 `backend/app/app_schema.py`） |
| `POST /api/apps/{id}/debug` | 用草稿试跑，流式返回，不落库 |
| `POST /api/apps/{id}/run` | 无状态运行（兼容旧版请求） |
| `GET/POST /api/apps/{id}/conversations` | 应用下的对话 |
| `POST /api/messages/{id}/feedback` | 给回答点赞 / 点踩（`value` 为 `up`、`down` 或空字符串取消） |

流式事件新增 `step`（过程条的一步）。

### 这一版还没做

Chat Flow 和 Agent 编排、工具与插件、版本发布与回滚、推荐追问、对话里上传文件、回答的 Markdown 渲染、编排页自动保存。

## M2：知识库升级

- **新文件格式**：TXT（自动识别 UTF-8 / GBK）、网页 HTML（去掉脚本和样式，保留标题结构）、PPTX（每页一块，不需要额外依赖）。
- **新的切分方式**：按标题（一个标题下的内容一块，片段带「一级 > 二级」标题路径）、按页（PDF、PPTX 一页一块）、表格按行（可设每块几行、是否带列名）。太长的块仍会按长度细分。Word 文件选「按标题」时会按「标题 1/2/3」样式分段。
- **导入向导**（文件页 →「导入向导」，或某个文件右边的「切块设置」）：每个文件单独选切块方式，没改的沿用知识库默认；右边实时预览前 30 个片段和统计（预览不写库、不调用向量接口；语义切分预览时用递归切分近似）；点「开始导入」后按文件显示进度（解析 → 切块 → 抽取标签 → 向量化）。
- **分块管理**（「知识片段」→「按文件管理」）：按文件看每个分块，可搜索、按位置或引用次数排序、编辑正文、新增、删除、下载原文；保存时自动重新计算向量和关键词索引。引用次数只统计正式对话和应用，检索测试不计。
- **检索测试**：检索方式、候选数量、最低相关度、是否重排都能临时改，只对这一次测试有效；每条结果显示语义得分与名次、关键词名次、融合分（RRF）、重排得分。
- **知识库列表**：显示文件数、片段数、向量模型、健康度、被几个应用使用（删除前会提醒）；新增类型和代表色。
- **模型**：新增「自定义地址」「本机部署」两种服务商；模型可填上下文长度、标签、向量维度、是否支持工具调用，可把一个对话模型设为默认。
- **上限放宽**：PDF/Word/PPT 单文件 100 MB，一次最多 50 个文件（见上面的限制）。

### M2 新增接口

| 接口 | 说明 |
| --- | --- |
| `POST /api/knowledge-bases/{id}/imports` | 导入向导的「开始导入」：保存逐文件切块设置并只构建这几个文件，返回 `jobId` |
| `GET /api/imports/{jobId}` | 导入进度（每个文件的阶段和百分比） |
| `POST /api/knowledge-bases/{id}/documents/{docId}/chunk-preview` | 分块预览 |
| `PATCH /api/knowledge-bases/{id}/documents/{docId}/chunk-config` | 只保存文件的切块设置 |
| `GET/POST /api/knowledge-bases/{id}/documents/{docId}/chunks` | 某文件的分块列表（`q`、`sort=position\|hits`、`page`、`pageSize`）/ 新增分块 |
| `PATCH/DELETE /api/knowledge-bases/{id}/chunks/{chunkId}` | 编辑 / 删除分块 |
| `GET /api/knowledge-bases/{id}/documents/{docId}/file` | 下载原文件 |
| `POST /api/knowledge-bases/{id}/retrieve` | 检索测试，新增可选的临时参数 `retrievalMode`、`retrievalCount`、`scoreThreshold`、`rerankEnabled` |
| `GET /api/knowledge-bases?sameEmbeddingAs={id}` | 只列出和某知识库用同一个向量模型的库 |
| `PATCH /api/models/{id}`、`POST /api/models/{id}/default` | 修改模型元数据、设为默认对话模型 |

### M2 还没做

按段落/句子之外的更多切分方式（如按正则、自定义分隔符）、分块的合并与拆分、整库导出、批量导入文件夹、ppt/doc/xls 旧格式解析、PPTX 里的图片与表格文字。

数据文件在 `data/`。其中包含 API 密钥，不要提交到仓库。
