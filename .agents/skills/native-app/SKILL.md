---
name: native-app
description: 使用知枢原生应用 DSL 与命令行工具 ./zhishu-app，从自然语言业务需求直接创建、校验、测试、修复并导入 Chatflow 或 Workflow 草稿，全程无需操作浏览器或拖动画布。
---

# 知枢原生应用开发技能（Native App DSL）

当用户描述业务需求、要求在知枢中台创建、修改、验证、导入或导出 **Chatflow** / **Workflow** 应用时，按本技能执行。本技能只支持知枢原生格式 `zhishu.app/v1`，**不兼容任何第三方平台格式**。

## 一、标准工作流（强制顺序）

### 第 1 步：确认登录态并查询能力与可用资源
在编写任何 YAML 前，先向中台查询最新节点 Schema 和当前账号有权访问的资源（严禁凭记忆编造字段名或资源 ID）：

```bash
./zhishu-app whoami
./zhishu-app nodes
./zhishu-app nodes --type branch
./zhishu-app resources
```

- 如果未登录，先由用户或隔离环境凭据文件执行：
  `./zhishu-app login --api-url <URL> --username <账号> --password-file <密码文件>`
- **安全红线**：绝不读取、打印或写入密钥明文、密码或 API Key；绝不直接读写 SQLite 数据库。

### 第 2 步：先写定固定业务测试用例（TDD 约束）
根据用户需求，**先在 `app.yaml` 的 `tests` 块中写定业务测试用例**，至少明确：
1. `input` 与 `fields`（测试输入；如有暂停节点，补充 `resumes`）；
2. `mustVisit`（必须执行成功的节点 ID 列表）；
3. `forbidVisit`（严禁执行的节点 ID 列表，尤其是互斥分支）；
4. `expectedOrder` / `expectedBranches`（关键顺序与分支出口断言）；
5. `assertions`（输出包含/不含、数组长度与顺序、节点输出内容、工具调用、转人工等断言）。

> **红线**：一旦根据业务需求写定测试预期，后续测试失败时**严禁通过删改断言、放宽预期或写死测试答案来糊弄通过**，必须修复流程配置或连线本身。

### 第 3 步：编写原生 `app.yaml`
- 顶层结构：
  - `formatVersion: zhishu.app/v1`
  - `app`: `name`、`type`（`chatflow` 或 `workflow`）、`description`、`scene`、`icon`、`color`
  - `resources`（可选）：声明 `@alias` 对应的 `models` / `knowledgeBases` / `tools` / `subapps`
  - `draft`: 完整应用草稿（`flow.nodes` 可省略 `position`，导入与预览时自动排版，已有坐标保持不变）
  - `assets`（可选）：仅列出打包时实际引用的 `assets/...` 本地附件
  - `tests`: 第 2 步写定的业务测试用例
- **变量写法**：严格使用 `{{节点名称.字段}}`、`{{全局.变量名}}`、`{{系统.当前日期}}`（注意是节点的 `title` 而不是 `id`）。
- **出口检查**：写完动态节点（如 `branch` / `classify` / `choice` / `iteration` / `loop`）后，可用 `./zhishu-app nodes --type <type> --config '<json>'` 核对实际可用出口和输出字段。
- **无需付费模型优先**：规则分流、列表批处理、文本拼接、Python 沙箱代码、条件循环等场景优先使用中台本地节点（`branch`、`code`、`iteration`、`loop`、`text_join`、`list_op`、`reply`），避免不必要的大模型调用。

### 第 4 步：静态与资源校验
```bash
./zhishu-app validate path/to/app.yaml
```
- 退出码 `0` 表示通过；退出码 `3` 表示语法（含重复键）、Schema、敏感明文、资源绑定或流程图结构有误。
- 根据返回的 `diagnostics[]`（含 `path`、`nodeId`、`edgeId`、`message`、`hint`）直接修复 YAML；若存在重名或跨环境资源，通过 `--binding <kind>.<alias>=<realId>` 显式绑定。

### 第 5 步：真实执行业务测试与自动修复
```bash
./zhishu-app test path/to/app.yaml
```
- 命令会在独立测试应用中加载完整候选草稿，真实调用 `POST /api/apps/{id}/flow/run`（遇到 `form`/`choice`/`confirm` 暂停时自动用 `resumes` 调 `POST /api/runs/{runId}/resume`），并通过 `GET /api/flow-runs/{runId}` 核对真实状态、执行节点顺序、分支路径与最终输出。
- 退出码 `4` 表示业务测试未通过（`waiting` / `failed` / 跳过均判定为失败）。
- **修复闭环**：阅读 `results[].failures` 中的 `expectedPath`、`actualPath`、`branchDecisions`、`nodeId` 和 `hint`，修改 `app.yaml` 后**只重测相关流程**，直到全部用例通过。若同一原因连续失败且缺少外部前提条件，如实报告阻塞原因并停止，不篡改用例。

### 第 6 步：导入前预检与导入草稿
测试全部通过后再预检并导入：
```bash
# 新建未发布草稿（默认，不执行、不启用触发器、不发布）
./zhishu-app preview path/to/app.yaml
./zhishu-app import path/to/app.yaml

# 更新已有应用（必须提供原草稿指纹防止并发覆盖）
./zhishu-app preview path/to/app.yaml --target-app <appId>
./zhishu-app import path/to/app.yaml --target-app <appId> --expected-fingerprint <draftFingerprint>
```

### 第 7 步：导出与打包（双向往返）
```bash
./zhishu-app export <appId> --format yaml --out exported.app.yaml
./zhishu-app export <appId> --format zip --out exported.zhishu-app.zip
./zhishu-app pack path/to/app.yaml --out bundle.zhishu-app.zip
./zhishu-app unpack bundle.zhishu-app.zip --out ./unpacked
```

## 二、退出码速查
| 退出码 | 含义 | 处理动作 |
|---|---|---|
| `0` | 成功 | 进入下一步 |
| `2` | 参数或本地文件错误 | 修正命令参数或文件路径 |
| `3` | YAML / Schema / 敏感配置 / 资源解析 / 流程校验失败 | 按 `diagnostics[].path`、`nodeId`、`hint` 修改 YAML 或补充 `--binding` |
| `4` | 业务用例运行失败或路径/输出不符 | 按 `expectedPath` vs `actualPath` 修复流程逻辑并重测，不改测试预期 |
| `5` | 未登录 / 无权限 / 并发指纹冲突（401/403/409） | 登录、申请权限，或重新预览获取最新 `draftFingerprint` |
