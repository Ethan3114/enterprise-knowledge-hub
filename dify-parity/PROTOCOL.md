# 队列与测试适配器接口

## 在中台根目录执行

- `node dify-parity/queue.mjs next` 输出当前动作和优先级最高的可执行任务。
- `node dify-parity/queue.mjs status` 显示未完成任务、等待关系、阻塞原因和差异字段路径。
- `node dify-parity/queue.mjs verify` 仅在 DONE 时返回退出码 0。
- `node dify-parity/queue.mjs diff 左侧文件.json 右侧文件.json` 独立比较两份已脱敏的 JSON。出现差异时返回退出码 1。此命令不登记通过结果。
- `node dify-parity/catalog.mjs types文件路径 components文件路径 编译器文件路径` 读取参考版本的类型和渲染注册表。前两个参数分别指向 Dify 的 `web/app/components/workflow/types.ts` 和 `web/app/components/workflow/nodes/components.ts`。第三个参数指向受信任的已安装 `typescript/lib/typescript.js`。使用中台开发依赖或在工作目录中单独安装与 Dify 版本一致的 TypeScript。输出 JSON 可保存至 `dify-parity/work/catalog.json`。special 表示未进入普通渲染表的类型，added 和 absent 表示相对基准清单的增减项。对采用其他注册结构的版本，按真实源码改用对应的官方编译器接口重新提取，禁止忽略解析失败。

工具使用 Node.js 20 及以上版本的内置模块。所有运行数据均相对于 `dify-parity/work/`。项目初次启动时该目录为空。Agent 维护项目清单、用例、阻塞原因和文字记录。测试程序通过已提供的接口写入结果。不要修改队列工具和基准文件来改变验收结论。

## project.json

首次 DISCOVER 时由 Agent 根据实际项目完整建立。以下为字段约束。

| 字段 | 填写内容 |
| --- | --- |
| `difyCommit` | Dify 参考源码的 40 位小写 Git 提交号 |
| `engineRevision` | 依赖实际固定的执行引擎提交号或版本，内置引擎采用该 Dify 提交号 |
| `reference`、`target` | 两个不同的脱敏环境标识。核验它们对应不同实例和实际服务，避免写入令牌和访问地址 |
| `inventory` | 实际发现的类型标识数组，去重后保留所有节点、关联项和兼容变体 |
| `sharedFiles` | 影响全部节点的公共实现、样式、适配器和测试文件路径数组 |
| `tasks` | 按依赖排序的任务对象数组，结构见下文 |

任务对象用以下形式记录。这里选择条件分支说明字段。实际模式、依赖和文件路径由本项目证据确定。

```json
{
  "id": "if-else",
  "modes": ["workflow", "chatflow"],
  "related": [],
  "requires": ["start"],
  "revision": 1,
  "files": []
}
```

- `id` 为任务标识。非空标识统一使用小写英文字母、数字、点、下划线和短横线，以字母或数字开头。实际存储字段保留原值，在 coverage.md 中记录映射。不要使用 discover、regression、constructor、prototype 作为任务名。
- `modes` 从 `workflow`、`chatflow`、`pipeline` 中列出全部适用模式。动态提供方、旧数据和功能开关的差异写进计划和覆盖清单。
- `related` 填写随本节点验证的子节点、占位元素和历史别名。`requires` 只填写在前面出现的必要任务标识。没有关联项或依赖时使用空数组。
- `inventory` 必须恰好等于所有任务的 id 和 related 的并集，每个标识只归属一处。基准版本的 `baseline.json` 包含 28 组任务和 6 个关联类型。用实际注册结果扩展清单，其他版本按对应源码重建清单并记录增减依据。
- `files` 和 `sharedFiles` 均登记从中台根目录开始的真实文件相对路径，不支持通配符、目录、根目录外文件。禁止登记凭据、环境文件和运行记录。任务尚未实现时允许空数组，执行前把对应的前端、后端、样式、适配器和测试源码都登记齐全。文件移动后同步修正清单。
- 工具会校验已登记文件的 SHA-256、用例、版本、环境标识、前置任务签名。任一变化会使相关结果失效。影响部分节点的共用文件登记在每个相关任务中。对于数据库、配置、模型、插件、依赖或其他未登记的变化，将受影响任务的正整数 `revision` 加一。恢复后优先核查遗漏的变化。

## plans/<id>.json

每个文件是一个非空 JSON 数组。数组元素结构如下。这是可执行的测试输入说明，不含预填结果。

```json
[
  {
    "id": "workflow-order-both-match",
    "mode": "workflow",
    "area": "special",
    "input": {
      "amount": 12000,
      "thresholds": [10000, 1000],
      "operations": ["connect", "run", "swap", "save", "reopen", "run"]
    }
  }
]
```

每条用例的 id 全任务内唯一，mode 必须在该任务的 modes 内，input 为非空对象。输入包含全部有意义的操作、值、初始条件和可核对的真实资源标识。保密内容由适配器在运行时注入。每个模式都必须有以下类别，按规格逐项增加用例。

| area | 至少观察的行为 |
| --- | --- |
| editor | 真实创建、字段显示与联动、鼠标和键盘、计算样式、变量选择与连线 |
| validation | 默认值、必填、合法边界、无效输入、前后端校验 |
| persistence | 保存前后、重新登录打开、配置类型、引用、连线与旧版本兼容 |
| execution | 真实输入输出、状态、变量和下游数据。无独立调试入口时在整条流程验证 |
| error | 真实无效配置或执行错误、错误类别、传播和恢复 |
| workflow | 与上下游组合运行，核实实际经过的节点与最终结果 |
| debug | 页面、运行事件与历史中的输入输出及状态 |
| special | 当前节点特有的每个操作分支和边界，见 NODES.md |

每个 related 类型还需用 `related.<完整标识>` 作为独立 area，覆盖适用模式。例如 `related.loop-start`。同一个完整场景可以收集多个观察点。每条用例仍须执行其真实操作或读取本次同一运行的确切观察，不能用同一结果填满不同类别。类别检查只保障最低覆盖范围，逐项规格审查同样必须执行。

## 接入真实测试

在中台的测试目录编写 Node.js 或 TypeScript 测试入口。直接导入 `dify-parity/queue.mjs` 导出的函数，按测试文件位置确定相对路径。后端沿用中台实际语言和测试框架，由适配器通过真实接口或项目已有集成测试入口取得结果。所有函数在中台根目录启动。

1. 实现两个独立的异步函数 `observeDify(c)` 和 `observeTarget(c)`。收到的 c 均为当前用例对象的独立副本。实现每种场景的具体操作和断言，返回脱敏、规范化的非空 JSON 观察对象。返回真实属性、类型、状态、响应和数据关系。禁止仅返回成功布尔值、预期值或固定对象。对照前断言确实到达目标页面、请求成功发出、实际处理程序被执行，避免两个空页面或相同故障被视为一致。
2. 对预期错误，用真实响应和事件核验错误类型、输出和后续行为。其他异常直接使测试失败。禁止捕获错误后填充默认数据。使用 `TESTING.md` 规定的规范化方式，禁止把字段缺失转为 null，禁止将 JSON 数字转为字符串。
3. 单项入口通过 `status().next.id` 自动取得当前任务。已具备计划时调用 `await compareTask({ id, dify: observeDify, target: observeTarget })`。重测受影响节点时测试程序可按实际依赖传入对应标识。不要让用户传入节点名。
4. compareTask 按计划顺序分别调用两个适配器。首次实际调用之前将该项标记为未完成。双方数据写入 `results/<id>.json`。异常中断后重新执行当前任务。存在差异时命令失败，next 显示差异路径和用例编号。禁止手动修改 results 和 quality.json。
5. 为全量测试建立单独的项目命令。运行项目检查、逐个重测任务，并调用 certify。流程如下，函数名称表示测试入口内必须实现的真实调用。

```js
const batch = randomUUID()
for (const task of project.tasks) {
  await compareTask({ id: task.id, batch, dify: observeDify, target: observeTarget })
}
const checks = await runProjectChecks()
certify(batch, checks)
```

从 `node:crypto` 导入 randomUUID。project 读取实际 project.json。runProjectChecks 必须运行真实命令并核验覆盖、失败、跳过和退出状态，返回每次实际执行生成的对象数组。各对象包含 kind、脱敏后的 command 和真实整数 exitCode。必须包含 frontend、backend、e2e、inventory 四类。inventory 要再次对照源码、菜单、模式、任务清单及用例覆盖关系，清单遗漏必须使检查失败。所有检查退出码为 0 才可调用 certify。报告保存当前批次的证据摘要，任何节点重测后需要重新全量验收。

## blocks.json 与恢复

此文件按需创建，内容为 JSON 对象。键是受阻任务 id，值是包含原因、用例和解除条件的非空文本。全局发现或回归受阻才使用 discover 或 regression 键。无阻塞时用空对象。依赖等待由队列计算。解除条件满足后移除相应键，环境变化时增加 revision，执行 next。每轮重新读取实际文件，保留用户修改。
