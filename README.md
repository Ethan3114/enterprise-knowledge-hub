<div align="center">
  <h1>知枢 · 企业知识库与 AI 应用中台</h1>
  <p><strong>把分散的制度、规范与业务流程，沉淀为可编排、可追溯、带权限边界的云端 AI 应用。</strong></p>
  <p>面向企业团队的一体化知识问答、Agent 与 Chatflow 编排平台：从文档解析建库、可视化流程编排到多端发布与人工客服接管，全链路在浏览器内协作完成。</p>
  <p>
    <a href="https://rag.ethan-g.online/"><strong>在线体验 ↗</strong></a>
  </p>
  <p><sub>注：线上预览环境（<code>rag.ethan-g.online</code>）尚未同步至 <code>main</code> 分支最新的 Chatflow 节点版本，最新完整能力以本仓库代码为准。</sub></p>
  <p>
    <a href="#它解决什么问题">它解决什么问题</a> ·
    <a href="#核心用户场景与功能">核心用户场景</a> ·
    <a href="#架构与前后端实现">前后端实现</a> ·
    <a href="#权限安全与企业治理">权限与安全</a> ·
    <a href="#部署与开发">部署与开发</a> ·
    <a href="#目录与源码索引">源码索引</a>
  </p>

  <!-- IMAGE: docs/images/hero-overview.png -->
  <p><em>[配图占位：<code>docs/images/hero-overview.png</code> — 知枢中台产品总览图，组合展示统一工作台应用卡片、知识库原文溯源问答与 Chatflow 可视化编排画布（建议 16:9 宽幅主图）]</em></p>
</div>

## 它解决什么问题

企业落地大模型时，常见痛点不在模型本身，而在「资料查不准、流程串不起来、权限管不住、出错找不到人兜底」。知枢按团队里的真实分工把整套能力收进同一个云端工作台：

| 角色 | 在知枢里可以做什么 |
| --- | --- |
| **业务使用者** | 在统一工作台按场景找到开放给自己的 AI 应用，直接问答、填表生成文档、上传文件分析，随时查看原文引用来源；AI 搞不定时一键转交人工客服。 |
| **知识库管理员** | 导入多格式企业文档，实时预览并微调分块，管理分块正文与命中统计，用检索测试校验语义与关键词召回效果，并按部门或协作者控制资料可见范围。 |
| **应用开发者** | 选用简易问答、Agent 或可视化 Chatflow/Workflow 画布搭建业务应用，绑定知识库与外部工具，用评测集把关质量，按版本发布、对比、回滚或生成分享链接与 API。 |
| **平台管理员** | 统一管理成员、部门与四类角色权限，集中维护模型服务商与加密密钥库，查看全局运营看板、提问记录并筛选导出审计日志。 |

除了通用企业知识问答与流程编排，平台还内置了贴近一线工程业务的即开即用场景窗口（**查规范**、**施工日志**、**报销单**）以及**资料清洗**流水线：遇到国家规范与公司规定不一致时，系统把两本规范并排呈现，由业务人员最终判断，不擅自替人做决定。

<!-- IMAGE: docs/images/workbench-scenes.png -->
> **[配图占位：`docs/images/workbench-scenes.png`]**
> *Caption：统一工作台与场景入口——按业务场景筛选应用、查看收藏与最近对话，以及工作台内的运营指标与「查规范 / 施工日志 / 报销单」业务窗口入口。*

---

## 核心用户场景与功能

### 1. 企业知识库与可溯源混合检索

把制度手册、行业规范、合同范本与业务表格导入系统，构建高质量可维护的检索底座：

- **多格式解析**：支持 PDF、Word（`.docx`）、PPT（`.pptx`）、Excel（`.xlsx`）、CSV、Markdown、TXT、HTML 以及图片（PNG / JPG / WEBP / TIFF，结合云端视觉模型 OCR 识别扫描页）。
- **可视化切块与分块管理**：导入向导支持逐文件选择切块方式（按标题层级、按页、按表格行带表头、递归切分）并实时预览前 30 个分块；建库后可按文件搜索、排序、编辑、增删分块并自动刷新向量与关键词索引。
- **混合检索与效果调试**：支持语义检索、关键词检索与 RRF 混合检索，可选接重排模型（Rerank）；检索测试页逐条展示语义分、关键词名次、融合分与原文出处，支持按部门标签与协作者权限过滤召回结果。

<!-- IMAGE: docs/images/kb-import-retrieve.png -->
> **[配图占位：`docs/images/kb-import-retrieve.png`]**
> *Caption：知识库导入与检索测试——左侧按标题或页码实时预览文档分块，右侧展示混合检索的得分明细、重排结果与原文定位片段。*

---

### 2. Chatflow / Workflow 可视化编排与 Agent

针对需要多步骤推理、条件路由、循环批处理或调用外部系统的复杂业务，提供类 Dify 交互习惯的可视化拖拽画布：

- **三类触发入口**：支持对话式**用户输入**（含自定义表单字段与文件上传）、**定时触发**（可视化周期与 Cron 表达式）以及 **Webhook 触发**。
- **丰富的编排节点**：
  - **AI 与知识**：AI 对话 LLM（按模型规则动态加载参数、支持结构化 JSON Schema 输出、多轮记忆、视觉识图与 Jinja2 模板）、知识库检索、文档解析、问题分类、信息提取（支持结构化字段类型声明）、问题优化（结合多轮会话补全省略与指代）、Agent 自主工具调用。
  - **逻辑与控制**：条件分支（多条件与 `IF / ELIF / ELSE` 路由）、独立迭代（接收上游数组、引用当前项与索引、按序收集结果数组）、条件循环（支持初始变量、每轮累加/赋值、终止条件与最大次数限制，同时兼容旧版按文件/按行逐项处理）、并行分支与汇合、文本拼接、变量赋值（流程全局变量）、变量聚合、列表操作。
  - **代码、外部集成与产物**：Python 代码沙箱（AST 安全白名单）、HTTP 请求（防内网 SSRF 拦截）、调用工具库（内置与 OpenAPI 导入工具）、子应用调用（仅运行已发布版本、沿用权限并阻止直接/间接递归）、导出文件（真实生成 Word `.docx`、PDF `.pdf`、Excel `.xlsx` 并输出受权下载链接）。
  - **人机协同**：表单输入、用户选择（支持受限重来回路）与转人工。
- **实时校验与在线调试**：配置自动保存并串行防覆盖，发布前校验孤立节点、未接出口、非法变量引用与死循环；支持单节点试跑、整体调试、逐字流式草稿预览与完整运行记录追踪。

<!-- IMAGE: docs/images/chatflow-canvas.png -->
> **[配图占位：`docs/images/chatflow-canvas.png`]**
> *Caption：Chatflow 可视化编排画布——展示多出口条件分支、迭代/条件循环连线、右侧节点配置面板以及上游变量与全局变量选择器。*

---

### 3. 多渠道发布、版本治理与人工客服接管

应用从草稿到上线运营形成完整闭环：

- **版本与评测门禁**：每次发布生成不可变版本号（v1、v2…），支持版本间 Diff 对比、草稿与线上版对比及一键回滚；支持批量导入评测集、自动打分并配置「未达标禁止发布」门禁。
- **免登录分享与 OpenAI 兼容 API**：普通问答、Agent 与 Chatflow 均可一键生成 `/s/<码>` 分享链接与 `zs-app-*` API 密钥；流程或 Agent 在表单、用户选择、写工具确认处暂停时，API 通过向后兼容的 `requires_action` 协议返回续答凭证，调用 `/v1/runs/{run_id}/resume` 即可无缝恢复。
- **人工接管台与站内通知**：命中转人工节点或工具后自动进入「待接单」队列并通过右上角铃铛提醒人工客服；客服原子抢单、在线回复、放回或结案，超时未接自动标红，用户侧对话自动在人工与 AI 之间无缝切换；无人响应的暂停运行由后台任务自动过期清理。

<!-- IMAGE: docs/images/share-and-handoff.png -->
> **[配图占位：`docs/images/share-and-handoff.png`]**
> *Caption：多端使用与人机协同——左侧为对话与免登录分享页中的表单确认、逐字回答与引用溯源，右侧为人工接管台的待接单队列与会话回复视图。*

---

### 4. 行业专窗与资料清洗工具链

- **工程施工三专窗**：内置**查规范**（覆盖国家与行业、公司、地区规范库，条款冲突并排展示由人定夺）、**施工日志**（按现场常见栏目生成草稿供人核对签字）、**报销单**（提交前对照标准核查缺项，不入账）。
- **PDF 资料清洗流水线**：集成去斜向水印、按页拆分、MinerU 版面解析与检索稿合并能力，以标准 Chatflow 代码节点方式编排，直接产出适合入库的检索稿与图片包。

<!-- IMAGE: docs/images/site-apps-and-cleaner.png -->
> **[配图占位：`docs/images/site-apps-and-cleaner.png`]**
> *Caption：行业专窗与资料清洗——展示「查规范」多本规范冲突并排对比卡片，以及批量 PDF 去水印拆分清洗后的产物下载界面。*

---

## 架构与前后端实现

一次用户请求从浏览器界面发起，经由统一 API 路由与权限层校验，按应用类型分发至问答、Agent 或 Chatflow 执行引擎，结合混合检索、模型服务商、工具库与持久化存储产出结果：

```mermaid
flowchart LR
    U[浏览器界面<br/>工作台 / 画布 / 分享页 / 接管台] --> R[FastAPI 路由与鉴权<br/>RBAC / Cookie / API Key / 续答凭证]
    R --> E1[知识库管线<br/>解析 / 切块 / 向量与全文混合检索]
    R --> E2[应用与 Agent 引擎<br/>提示词 / 工具循环 / 确认暂停]
    R --> E3[Chatflow 执行引擎<br/>拓扑调度 / 迭代循环 / 并行 / 子应用 / 导出]
    E1 --> S[(SQLite 与文件存储<br/>数据目录 / 导出文件 / Fernet 密钥库)]
    E2 --> M[多模型与工具适配<br/>DeepSeek / 通义 / AIHubMix / OpenAI 兼容 / HTTP 工具]
    E3 --> M
    E3 --> S
```

<!-- IMAGE: docs/images/architecture-layers.png -->
> **[配图占位：`docs/images/architecture-layers.png`]**
> *Caption：系统分层架构图——清晰呈现前端画布与业务视图、后端 API 路由与安全护栏、流程/Agent/RAG 三大执行引擎及数据与外部模型适配器之间的调用关系。*

### 功能与前后端源码对照

| 产品能力模块 | 前端实现 | 后端实现 |
| --- | --- | --- |
| **应用外壳、工作台与运营看板** | `index.html`、`public/teacher-app.js`、`public/teacher.css`、`scripts/teacher_boot.js`、`scripts/teacher_features.js`、`scripts/build_teacher_ui.py` | `backend/app/main.py`、`routes.py`、`routes_apps.py`、`routes_insights.py`、`app_store.py`、`insights.py`、`app_logs.py` |
| **工程专窗（查规范 / 施工日志 / 报销单）** | `public/site-apps.js`、`public/site-apps.css` | `backend/app/routes_site.py`、`site_catalog.py`、`site_run.py`、`site_seed.py` |
| **知识库导入、切块与混合检索** | 知识库文件向导、分块管理与检索测试视图（集成于 `public/teacher-app.js`） | `backend/app/routes_kb.py`、`parsing.py`、`parse_formats.py`、`chunking.py`、`chunk_structured.py`、`chunk_preview.py`、`pipeline.py`、`retrieval.py`、`vector_cache.py`、`store_kb.py` |
| **Chatflow 画布、节点面板与运行时** | `HubCanvasRail`、`HubStartPanel`、`HubLlmPanel`、`HubNodePanel`（`scripts/teacher_features.js` / `public/teacher-app.js`）、`public/dify-llm.css` | `backend/app/routes_flow.py`、`flow_nodes.py`、`flow_schema.py`、`flow_validate.py`、`flow_validate_control.py`、`flow_service.py`、`flow_engine.py`、`flow_entry.py`、`flow_vars.py`、`flow_llm.py`、`flow_jinja.py`、`flow_debug.py`、`flow_store.py`、`flow_diff.py`、`flow_schedule.py`、`flow_trigger.py` |
| **Chatflow 各节点执行器** | 统一面板按 `hubType` 渲染配置与多出口连线（`HUB_FLOW_KIND` / `__hubConnectNode` / `__hubConnectCanvas`） | `flow_exec_basic.py`（开始/分支/拼接/回复/转人工/结束）、`flow_exec_ai.py`（检索/解析/分类/提取/优化/Agent）、`flow_exec_loop.py`（独立迭代/条件与逐项循环）、`flow_exec_code.py`（Python 沙箱）、`flow_exec_http.py`（HTTP）、`flow_exec_extra.py`（赋值/聚合/列表）、`flow_exec_tool.py`（工具）、`flow_exec_subapp.py`（子应用）、`flow_exec_export.py`（Word/PDF/Excel 生成与受权下载）、`flow_exec_trigger.py`（定时/Webhook） |
| **Agent、多模型适配与工具/密钥库** | 模型参数规则面板、工具配置、密钥库弹窗（`__hubSecrets`） | `backend/app/agent_engine.py`、`agent_store.py`、`clients.py`、`model_params.py`、`model_param_rules.json`、`routes_tools.py`、`tool_runner.py`、`tool_params.py`、`openapi_import.py`、`provider_vault.py`、`secret_box.py`、`ssrf.py` |
| **版本发布、评测门禁与外部渠道** | 版本对比回滚、评测集页、分享链接与 API 密钥管理、免登录访客页（`hubGuestPage`） | `backend/app/routes_enterprise.py`、`routes_eval.py`、`routes_external.py`、`app_versions.py`、`eval_runner.py`、`eval_scoring.py`、`eval_gate.py`、`guest_run.py`、`guest_store.py`、`external_run.py`、`external_pause.py`、`rate_limit.py` |
| **人工接管台、站内通知与权限审计** | 接管处理弹窗（`__hubHandoff`）、铃铛通知（`HubBell`）、部门与审计日志视图 | `backend/app/routes_handoff.py`、`routes_auth.py`、`handoff_store.py`、`handoff_flow.py`、`notify.py`、`run_expiry.py`、`auth.py`、`access.py`、`audit.py`、`store_users.py` |
| **PDF 去水印与资料清洗** | 内置「资料清洗」Chatflow 应用模板 | `cleaner/`（`clean.py`、`strip_slanted_text.py`、`extract_pdf.py`、`extract_office.py`、`normalize.py`）、`backend/app/clean_flow.py`、`clean_job.py`、`clean_pdf.py`、`hubclean.py`、`mineru_api.py` |

---

## 权限、安全与企业治理

围绕云端团队协作与对外服务场景，安全控制全部下沉在服务端强制执行：

- **身份认证与 RBAC 细粒度权限**：密码采用 scrypt 加盐哈希存储，会话令牌通过 HttpOnly Cookie 或 Bearer Token 校验，连续输错 5 次自动锁定；内置 4 类角色，应用支持按部门/成员设置可见范围，知识库支持「可编辑 / 只读 / 仅通过应用使用」三档协作者权限，对话记录按个人隔离，导出文件下载严格校验登录态（401）与文件归属/应用编辑权限（403）。
- **密钥库隔离与 Fernet 加密**：模型服务商 API Key 与 HTTP 工具鉴权密钥统一存入密钥库并采用 `cryptography.fernet` 加密保存（`enc:v2:`）；服务商密钥与工具密钥按用途严格隔离，防止工具调用外泄模型密钥；浏览器端永不保存或回显明文。
- **流程与外部调用护栏**：代码节点通过 AST 检查限制白名单模块与内置函数；HTTP 请求与自定义工具内置防 SSRF 校验，拒绝访问内网与云元数据地址；子应用节点强制只运行已发布版本并阻断直接与间接递归；免登录分享链接与对外 API 对具有写入副作用的工具默认关闭（或强制访客逐次确认），并叠加限流与续答凭证过期机制。
- **前端防 XSS 与安全渲染**：回答内容按不可信数据处理，Markdown 渲染禁用原始 HTML，外链按白名单协议放行并附 `noopener noreferrer`，禁止加载远程追踪图片。
- **全链路审计与灾备**：登录成功/失败、权限变更、发布回滚、人工接管与数据操作全部写入审计日志，支持按时间与关键词筛选并导出防公式注入的 UTF-8 BOM CSV。运维备份只需保留数据目录（`KNOWLEDGE_HUB_DATA`）并单独保管主密钥（`HUB_SECRET_KEY` / `secret.key`）。

<!-- IMAGE: docs/images/security-audit-vault.png -->
> **[配图占位：`docs/images/security-audit-vault.png`]**
> *Caption：企业治理与安全面板——展示密钥库用途隔离、部门与四角色权限管理，以及支持条件筛选与 CSV 导出的审计日志页面。*

---

## 部署与开发

### 云端部署关键配置

服务由 Python FastAPI 后端（`uvicorn app.main:app --app-dir backend`）与前端静态资源构成，可通过 Nginx / Caddy 等反向代理将 `/api` 与 `/v1` 转发至后端端口。生产部署常用环境变量：

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `KNOWLEDGE_HUB_DATA` | `data/` | SQLite 数据库、上传附件、导出文件与索引持久化目录 |
| `HUB_SECRET_KEY` | 数据目录下 `secret.key` | Fernet 主密钥，建议通过环境变量注入并与数据备份分开保管 |
| `HUB_ADMIN_PASSWORD` | `admin123` | 首次初始化管理员账号 `admin` 的密码（默认首次登录强制改密） |
| `HUB_RUN_WAIT_TTL_MIN` | `120` | 已登录会话暂停等待自动过期时间（分钟） |
| `HUB_GUEST_RUN_TTL_MIN` | `30` | 免登录分享 / API 续答凭证有效期（分钟） |
| `HUB_HANDOFF_SLA_MIN` | `30` | 转人工待接单超时标红提醒阈值（分钟） |

### 开发者本地启动与测试

如需在开发机调试前端界面或运行回归测试（需要 Node.js 与 Python 3.11+）：

```bash
npm install
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
npm run dev:all
```

常用自动化验证命令：

```bash
# 后端单元测试与接口回归
PYTHONPATH=backend:backend/tests backend/.venv/bin/pytest -q

# 前端类型检查与构建
npm run build

# 端到端浏览器测试（首次需安装 Playwright Chromium）
npm run test:e2e
```

<!-- IMAGE: docs/images/debug-and-trace.png -->
> **[配图占位：`docs/images/debug-and-trace.png`]**
> *Caption：在线调试与运行追踪——展示单节点试跑、节点输入输出变量核查、步骤耗时及运行记录面板。*

---

## 目录与源码索引

| 目录 / 文件 | 说明 |
| --- | --- |
| [`index.html`](index.html) · [`public/`](public/) | 前端加载入口、工作台与画布页面脚本、样式及工程专窗脚本 |
| [`scripts/`](scripts/) | 前端引导与扩展能力源码（`teacher_boot.js`、`teacher_features.js`）、构建与开发启动脚本 |
| [`backend/app/`](backend/app/) | FastAPI 服务、RAG 检索管线、Agent 与 Chatflow 引擎、权限与安全治理模块 |
| [`backend/tests/`](backend/tests/) | 后端单元测试与全链路流程、权限、加密审计集成测试 |
| [`cleaner/`](cleaner/) | PDF 去水印、拆分、版面解析与检索稿清洗工具链 |
| [`e2e/`](e2e/) | Playwright 端到端浏览器自动化测试与本地测试辅助服务 |
| [`standards/`](standards/) | 公开工程规范目录与示例结构 |
