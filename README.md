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

- 账号与角色：真实的账号密码登录，4 种角色（平台管理员、应用开发者、知识库管理员、业务使用者），详见下面「M3：企业化」。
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

- **应用列表**（`/apps`）：卡片展示，可按类型、业务场景筛选和搜索；应用开发者和平台管理员可以新建、复制、删除；使用者只看得到「已发布」且对自己开放的应用。
- **新建应用**：从 5 个业务模板开始（写文章、写周报、制度问答助手、多渠道营销文案、会议纪要整理），或建空白应用。「写文章」「写周报」是内置应用，行为和以前一致，不能删除，但可以复制后修改。
- **编排页**（`/apps/:id/edit`）：左边改配置——基本信息、提示词（可插入 `{{变量}}`）、开始前的表单、模型与参数、知识库与检索参数、对话体验、安全；右边是「调试预览」，直接用还没保存的配置试跑，不会留下记录。保存的是草稿，点「发布」后使用者才能用（M3 起发布会生成版本，见下）。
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

Chat Flow 和 Agent 编排、工具与插件、推荐追问、对话里上传文件、回答的 Markdown 渲染、编排页自动保存。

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

## M3：企业化

### 登录与演示账号

第一次启动时会自动创建一个管理员：

| 账号 | 初始密码 |
| --- | --- |
| `admin` | `admin123` |

登录后请先在右上角头像菜单里「修改密码」。想一开始就用别的初始密码，启动前设置环境变量 `HUB_ADMIN_PASSWORD`（只在第一次创建管理员时生效）。忘记管理员密码时，删掉 `data/` 里的数据库会重置全部数据；也可以让另一位管理员在「成员与权限」里重置。

- **密码**：用标准库的 scrypt 加盐哈希保存，数据库里没有明文。
- **登录状态**：登录成功后浏览器拿到一个随机令牌（HttpOnly Cookie，页面脚本读不到），服务器只保存它的 sha256；7 天过期；退出、停用账号、改密码都会让旧登录立刻失效。也可以用 `Authorization: Bearer <令牌>` 调接口。
- **防猜密码**：连续输错 5 次，账号锁定 5 分钟。
- **不再认 `X-Role` 请求头**。没登录访问接口返回 401。

### 4 种角色

| 角色（代码里的 id） | 能做什么 |
| --- | --- |
| 平台管理员（`admin`） | 全部：成员与部门、模型与密钥、所有应用和知识库、审计日志、运行日志 |
| 应用开发者（`developer`，新增） | 新建、编排、发布、回滚应用，设置应用可见范围，看自己应用的对话日志 |
| 知识库管理员（`manager`） | 新建和管理知识库（导入、分块、检索测试、协作者） |
| 业务使用者（`user`） | 在工作台使用开放给自己的应用，在线对话 |

> 拆解报告里的角色 id 是 `platform_admin / app_dev / kb_admin / user`。为了不改动 M1/M2 已有的数据和接口，这里沿用原来的 `admin / manager / user`，只新增了 `developer`。

### 资源权限

- **应用可见范围**：可选「全员 / 某些部门 / 某些人」，对已发布的应用生效；上级部门能用的，下级部门也能用。开发者只能编排自己的应用或同部门的应用。
- **知识库协作者**：每个对象三档——可编辑 / 只读 / 仅通过应用使用（能通过应用间接用，看不到文件内容，也不能直接对话）。新建的知识库默认「全员仅通过应用使用」；升级前已有的知识库默认「全员只读」。
- **文件的可见范围**：文件元数据里「可见范围」如果写了部门名（例如「人事部」），检索时只有该部门（含下级）和管理员能命中；写「全员」或别的文字则不限制。
- **对话是私人的**：别人的对话记录返回 404。

### 工作台与应用版本

- **工作台**（`/workbench`，使用者登录后的首页）：问候、本月应用调用/覆盖员工/新增知识片段、按场景筛选和搜索、收藏、最近使用（点进去回到上次那次对话）。
- **发布与回滚**：编排页右上角「发布」要写一句版本说明，生成不可变的 v1、v2……「版本」标签里能对比任意两个版本、对比线上版本和当前草稿，一键回滚到历史版本（回滚不改动你的草稿）。使用者运行的永远是「线上版本」，编辑草稿不会影响他们。「下线」后版本记录保留。
- **应用日志**（编排页「对话日志」标签）：每次对话记录应用、版本、用户、渠道（工作台 / 在线对话 / 调试）、轮次、Token、结果（已解决 / 未命中 / 出错）、反馈，可筛选，点一行看执行步骤和命中的资料。「调试」产生的日志默认不混进业务日志。

### 密钥加密存储

模型服务商的 API 密钥现在加密后才写进数据库（`enc:v1:` 开头）。主密钥优先读环境变量 `HUB_SECRET_KEY`；没设置就自动生成并保存在 `data/secret.key`（仅本人可读）。旧数据库里的明文密钥会在启动时自动加密。**请备份 `secret.key` 或 `HUB_SECRET_KEY`，丢了就解不开已保存的密钥，需要重新填写。** 加密用的是标准库组合（HMAC 派生密钥流 + 完整性校验），不引入新依赖；如果以后允许安装依赖，建议换成成熟的 `cryptography`（Fernet）。

### M3 新增接口

| 接口 | 说明 |
| --- | --- |
| `POST /api/auth/login`、`POST /api/auth/logout`、`GET /api/auth/session`、`GET /api/me`、`POST /api/me/password` | 登录、退出、启动时确认登录状态、我是谁、改自己的密码 |
| `GET/POST /api/users`、`PATCH /api/users/{id}` | 成员管理（仅平台管理员；启用/停用、重置密码、改角色和部门） |
| `GET/POST /api/departments`、`PATCH/DELETE /api/departments/{id}` | 部门（读取所有人可用，修改仅管理员；支持上下级） |
| `GET /api/directory` | 部门和成员的简要名单，选可见范围/协作者用 |
| `GET /api/audit-logs` | 审计日志（仅管理员）：创建成员、改角色、发布/回滚、改权限、删除、清空数据等 |
| `POST /api/apps/{id}/publish`、`POST /api/apps/{id}/unpublish` | 发布（必须写版本说明）/ 下线 |
| `GET /api/apps/{id}/versions`、`GET /api/apps/{id}/versions/{n}/diff?against=previous\|live\|draft\|<版本号>`、`POST /api/apps/{id}/versions/{n}/rollback` | 版本列表、对比、回滚 |
| `GET/PUT /api/apps/{id}/visibility` | 应用可见范围 |
| `GET/PUT /api/knowledge-bases/{id}/members` | 知识库协作者与三档权限 |
| `GET /api/workbench`、`POST/DELETE /api/apps/{id}/favorite`、`GET /api/me/recent` | 工作台、收藏、最近使用 |
| `GET /api/apps/{id}/logs?filter=&channel=&range=&q=`、`GET /api/logs/{id}` | 应用日志（筛选：点踩 / 未命中 / 出错；渠道；时间范围；关键词）和一条日志的执行明细 |

升级说明：已有数据库启动时自动补表补列；原有应用成为「全员可见」，已上线的应用自动生成 v1；原有对话归到第一个管理员名下。

### M3 还没做

单点登录（SSO/LDAP/企业微信）、找回密码（邮件/短信）、按人数/部门的用量配额、应用级「转人工」（日志里的「转人工」结果只是预留）、版本之间的评测对比（版本里预留了评测摘要字段）、行级审计导出、多租户。工具/Agent、评测、看板、渠道属于后续阶段。

数据文件在 `data/`。其中包含密钥主文件 `secret.key` 和已加密的 API 密钥，不要提交到仓库。
