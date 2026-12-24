# 知枢原生应用 DSL 与 Agent 命令行使用说明

知枢中台提供原生应用描述格式 `zhishu.app/v1`、安全应用包（ZIP）、自动排版与根目录命令行工具 `./zhishu-app`，支持本机 Agent 或开发者在不打开浏览器、不拖动画布的前提下，完成 **Chatflow** 与 **Workflow** 应用的编写、校验、真实运行测试、自动修复、导入草稿与导出往返。

> 仅支持本中台的 `chatflow` 与 `workflow` 两类应用，不兼容第三方平台 DSL。

## 1. 给本机 Agent 的自然语言创建指令示例

将下面这类指令直接交给启用了 `.agents/skills/native-app/SKILL.md` 的本机 Agent：

> 请按 `.agents/skills/native-app/SKILL.md` 为知枢中台创建一个售后分流 Chatflow 应用并导入为未发布草稿：先查询可用节点与资源，再先写定业务测试用例（输入“如何退款”必须走售后回复且不得走物流回复，输入“怎么查物流”必须走物流回复且不得走售后回复），接着编写原生 `app.yaml`（可省略坐标由中台自动排版），依次运行 `./zhishu-app validate`、`./zhishu-app test` 验证通过后再执行 `./zhishu-app import` 导入，最后返回测试应用 ID、运行编号和草稿应用 ID。

## 2. 命令行速查（项目根目录直接执行）

### 登录与能力查询
```bash
# 登录中台（密码从受保护文件读取，不回显明文；会话缓存于 .cache/native-dsl/session.json）
./zhishu-app --api-url http://127.0.0.1:8001 login --username admin --password-file /path/to/admin.secret

# 查看当前登录用户、可用节点 Schema（含必填项/默认值/动态出口/变量写法）与有权访问的资源
./zhishu-app whoami
./zhishu-app nodes
./zhishu-app nodes --type branch
./zhishu-app nodes --type branch --config '{"conditions":[{"id":"refund","label":"退款","match":"all","rules":[]}]}'
./zhishu-app resources
```

### 生成模板、校验、测试、预检与导入
```bash
# 生成模板
./zhishu-app init --type chatflow --name 售后助手 --out ./my-app/app.yaml

# 静态语法（拒重复键/未知版本/多余字段）、安全扫描、资源权限解析与流程图校验
./zhishu-app validate examples/native-apps/chatflow-aftersales-routing/app.yaml

# 独立测试应用中通过 /api/apps/{id}/flow/run 与 /api/flow-runs/{runId} 真实运行业务用例
./zhishu-app test examples/native-apps/chatflow-aftersales-routing/app.yaml

# 导入前预检（查看应用摘要、资源绑定、自动排版节点与更新差异）
./zhishu-app preview examples/native-apps/chatflow-aftersales-routing/app.yaml

# 导入为新建未发布草稿（默认不执行、不启用触发器、不发布）
./zhishu-app import examples/native-apps/chatflow-aftersales-routing/app.yaml

# 更新已有应用（必须显式提供 target-app 及从 preview 取得的 expected-fingerprint）
./zhishu-app preview app.yaml --target-app <appId>
./zhishu-app import app.yaml --target-app <appId> --expected-fingerprint <draftFingerprint>

# 跨环境资源重名或缺失时显式绑定
./zhishu-app import app.yaml --binding models.deepseek=<modelId> --binding knowledgeBases.policy=<kbId>
```

### 导出与安全应用包（ZIP）
```bash
# 从中台导出为单文件 YAML 或 ZIP 应用包（自动别名化资源，不含密钥/运行记录/知识库原文）
./zhishu-app export <appId> --format yaml --out exported.app.yaml
./zhishu-app export <appId> --format zip --out exported.zhishu-app.zip

# 本地打包/安全解包（仅允许根目录 app.yaml 与声明的 assets/ 附件，禁止路径穿越与符号链接）
./zhishu-app pack examples/native-apps/workflow-batch-summary/app.yaml --out workflow.zhishu-app.zip
./zhishu-app unpack workflow.zhishu-app.zip --out ./unpacked
```

## 3. 页面导入与导出
- **应用列表页**点击 **「导入应用」**：支持上传 `.yaml`/`.yml`/`.zip` 或直接粘贴 YAML，先点击 **「预检与预览」** 查看摘要、诊断、差异与资源绑定下拉框，确认无误后点击 **「确认导入」** 进入已自动排版好的画布。
- **应用编辑页**（Chatflow / Workflow）右上角点击 **「导出」**：可选择导出单文件 `app.yaml` 或 `.zip` 应用包。

## 4. 两份可运行样例
1. `examples/native-apps/chatflow-aftersales-routing/app.yaml`：Chatflow 退款/物流双分支与路径断言样例。
2. `examples/native-apps/workflow-batch-summary/app.yaml`：Workflow 三项列表逐项迭代处理与汇总样例。

## 5. 退出码约定
- `0`：成功
- `2`：命令行参数或本地文件错误
- `3`：YAML/Schema/敏感配置/资源绑定/流程结构校验失败
- `4`：业务测试用例未通过（含路径错误、分支接反、暂停未续答或运行失败）
- `5`：未登录、无权限或并发修改指纹冲突（401/403/409）
