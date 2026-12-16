"""命令行洗一份文件。结果写到 cleaner-output，不改原件。

用法：backend/.venv/bin/python cleaner/clean.py 文件路径
"""

from __future__ import annotations

import sys
from pathlib import Path

from pipeline import CleanError, clean_file
from secrets import token_hex


def main() -> int:
    if len(sys.argv) != 2:
        print("用法：backend/.venv/bin/python cleaner/clean.py 文件路径")
        return 2
    source = Path(sys.argv[1]).expanduser()
    try:
        result = clean_file(source, token_hex(6))
    except CleanError as error:
        print(error)
        return 1
    print(f"已写入 {result['outputDir']}")
    print(
        f"正文 {result['stats']['prose']} 段，表行 {result['stats']['tableRows']} 行，图 {result['stats']['images']} 张。"
    )
    for warning in result["warnings"]:
        print("提醒：" + warning)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
