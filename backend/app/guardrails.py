"""内容护栏：敏感词检查。

  入口：用户的提问里出现敏感词 → 直接拒绝回答（不把它交给模型）；
  出口：模型的回答里出现敏感词 → 把敏感词替换成 *（回答里的其他内容照常显示）。

出口检查需要看到完整的一段话才能替换，所以配置了敏感词的应用会「先攒着再一起显示」，
没配置敏感词的应用仍然是逐字流式输出。
"""


def find_word(words: list[str], text: str) -> str | None:
    """返回文字里命中的第一个敏感词（忽略大小写），没有就返回 None。"""
    lowered = text.lower()
    for word in words:
        if word and word.lower() in lowered:
            return word
    return None


def mask(words: list[str], text: str) -> tuple[str, int]:
    """把文字里的敏感词换成等长的 *，返回（新文字，替换了几处）。"""
    count = 0
    result = text
    for word in sorted((item for item in words if item), key=len, reverse=True):
        lowered, target, index = result.lower(), word.lower(), 0
        pieces: list[str] = []
        while True:
            found = lowered.find(target, index)
            if found < 0:
                pieces.append(result[index:])
                break
            pieces.append(result[index:found])
            pieces.append("*" * len(word))
            count += 1
            index = found + len(word)
        result = "".join(pieces)
    return result, count
