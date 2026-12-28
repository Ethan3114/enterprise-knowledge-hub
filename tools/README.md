# 知枢可溯源工具目录（`zhishu.tool/v1`）

本目录存放通过 GitHub 溯源并注册到知枢中台工具库的可复用业务工具。每个工具占据独立子目录，包含：

- `tool.yaml`：声明式清单（`schemaVersion`、`key`、`name`、`version`、`category`、`description`、`entrypoint`、`sideEffect`、`secrets`、`parameters`、`outputs`）。
- `run.py`：执行入口，暴露 `execute(args: dict, ctx) -> dict`。

## 已内置的资料清洗原子工具

| 目录 | 工具名称 | 用途 |
| --- | --- | --- |
| `tools/pdf_strip_watermark` | PDF 去水印 | 去除可分离斜字/浅色字/水印图层/注释/半透明小图，输出新 PDF |
| `tools/pdf_split` | PDF 物理拆页 | 按页数上限（默认 200 页）与单包体积（默认 200MB 自动二分）物理切分 PDF |
| `tools/mineru_parse_pdf` | MinerU 文档解析 | 调用 `mineru.net`（`vlm` + 表格 + 公式），支持 `sync` / `submit` / `poll` |
| `tools/markdown_merge_assets` | 多片 Markdown 与图片合并 | 按页序拼接多片 Markdown、图片加片号防重名打包 `images.zip` |
| `tools/markdown_table_normalize` | 检索稿与表格规范化 | 可选 RAG 预处理：表格转「列名：内容」逐行块、空格填 `/`、同表头跨页合并 |

## 上线与溯源方式

1. 开发者在 GitHub 提交并合并工具代码（禁止在网页黑盒修改执行代码）。
2. 在知枢「工具库 → 从 GitHub 注册工具」输入仓库（如 `Ethan3114/enterprise-knowledge-hub`）、路径（如 `tools/pdf_strip_watermark`）与分支/Tag/Commit。
3. 中台锁定不可变 `commitSha` 与内容校验值 `codeSha256`，保存快照，并在工具卡片、画布节点及审计日志中提供直达 GitHub 源码的溯源链接。
4. 业务人员在 Chatflow / Workflow 画布中只需直接选择工具并连线传参，无需接触代码。
