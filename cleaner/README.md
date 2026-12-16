# 数据清洗

这是知枢旁边的一个本机工具。它不上传，不改原件，也不改已经洗好的副本。

知枢现有的文章切分会把 Markdown 表、HTML 表按句号剪开，列名留不住；插图也不会跟着检索结果出来。所以不要把 MinerU 或 MarkItDown 转出的 Markdown 直接丢进知识库。先用这里洗成「列名：格子」和图片文件。

## 打开

```bash
backend/.venv/bin/python cleaner/serve.py
```

浏览器打开 http://127.0.0.1:8765 ，先点「看一次示例」。

洗一份自己的文件：

```bash
backend/.venv/bin/python cleaner/clean.py 文件路径
```

结果在 `cleaner-output/`。这个目录不进 git。

## 服务器上洗 PDF

线上知识库在香港那台轻量服务器。PDF 用 MinerU 的 `basic` 档，小模型走 ONNX，没有独显也能跑，大约要 2GB 内存。模型和清洗环境放在 `cleaner/.mineru-venv`，不放进知枢自己的运行环境。

```bash
python3.12 -m venv cleaner/.mineru-venv
cleaner/.mineru-venv/bin/python -m pip install -U "mineru>=4.0,<5"
export MINERU_MODEL_SOURCE=modelscope
export MINERU_MODEL_SMALL_BACKEND=onnx
export MINERU_MODEL_ONNX_DEVICE=cpu
cleaner/.mineru-venv/bin/mineru-kit models download --tier basic --small-backend onnx --source modelscope
cleaner/.mineru-venv/bin/mineru-kit parse 文件.pdf -o 输出目录 --tier basic
```

Word、Excel、幻灯片仍用本机直接读格子和插图。MinerU 转出的 Markdown 不要直接丢进知枢现有切分，表还是会被句号剪开。

## 洗完是什么样

- 正文按章节留下。封面、目录、前言在能认出正式章节时跳过。
- 每一行表是一条可检索的话：`相关内容：检试验；相关要求：按方案`。空格子写成 `/`。
- 检索命中的就是这一行。交给模型的资料也是这一行（表不太长时带上整张表）。
- 图保存在 `images/`。搜到同一页或同一节的文字时，结果里带上这张图。模型仍只读文字，页面把图显示出来。
- 列名不同的两张表不合并。列名相同才当成跨页的一张表接上。
- 格子里原来是 `r~` 就还是 `r~`，不补后半句。`未定` 不会被改成 `/`。
- 有密码的 PDF 不打开。`.doc` 请另存为 `.docx`。

超过 100MB 的文件这里可以洗，但知枢上传时仍然会拒绝。PDF 页数不在这里设 200 页上限。
