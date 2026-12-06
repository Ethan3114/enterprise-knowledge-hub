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
- 文件：PDF、docx、Markdown、PNG、JPG、WEBP、TIFF、CSV、xlsx。旧版 doc、xls 需要另存后再上传。
- 限制：PDF 和 Word 单文件 50 MB、最多 200 页；Markdown、表格和图片 10 MB；表格最多 1 万行；一次最多 32 个文件；一个知识库最多 200 个文件。
- 构建：文件上传后由管理员手动点击「开始构建」。
- 模型服务商：OpenRouter、AIHubMix、通义百炼、DeepSeek。各家能提供什么就配置什么。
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

Chat Flow 和 Agent 编排、工具与插件、版本发布与回滚、推荐追问、对话里上传文件、回答的 Markdown 渲染、编排页自动保存。导入向导、分块编辑、检索测试增强、新文件格式属于下一阶段（M2）。

数据文件在 `data/`。其中包含 API 密钥，不要提交到仓库。
