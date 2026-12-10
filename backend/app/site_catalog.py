"""工地三个窗口用的资料柜。

只收公开能引用的短条款、政府公告和书目。付费或整本规范不搬进来。
没有公开全文的，只记名称、编号、年份，并写「需要单位正式文本」，不编造条文。

规定打架时两本都留下，由人定。这里不比较谁更严，也不删掉其中一本。
"""

from __future__ import annotations

# 资料柜：国家与行业、公司、地区、报销。查规范不用报销柜，报销单不用施工规范。
SHELVES = {
    "national": "国家与行业",
    "company": "公司规范",
    "region": "地区规范",
    "expense": "报销对照",
}

LOOKUP_SHELVES = ("national", "company", "region")

# 回答里固定这句话，页面据此告诉人：系统没有替他挑更严的一本。
HUMAN_DECIDES = "请你自己定听哪一本。这里不会自动选更严的那一本。"

RECORDS: list[dict] = [
    {
        "id": "gbt-50328-2019",
        "shelf": "national",
        "name": "建设工程文件归档规范",
        "number": "GB/T 50328-2019",
        "year": "2019",
        "scope": "建设工程文件的整理、归档，以及建设工程档案的验收与移交。",
        "status": "现行",
        "status_note": "住房城乡建设部公告 2019 年第 306 号：这是对 GB/T 50328-2014 的局部修订，自 2020 年 3 月 1 日起实施，经此次修订的原条文同时废止。出版社电子书库把 2019 年版标为现行。",
        "source": "明溪县政府网站公开的标准 PDF；公告转载见上海市建筑施工行业协会。附录里「施工日志」标在哪一列，以正式出版物为准。",
        "source_url": "http://www.fjmx.gov.cn/zfxxgkzl/zfxxgkml/ml_cxjs/cxjs/202505/P020250520591981460590.pdf",
        "excerpt": "1.0.2 本规范适用于建设工程文件的整理、归档，以及建设工程档案的验收与移交。附录的施工管理文件里列有「施工日志」。这份规范没有规定施工日志每一格怎么印。",
        "keywords": ("施工日志", "归档", "GB/T 50328", "50328", "工程档案"),
        "public_text": True,
    },
    {
        "id": "gbt-50328-2014",
        "shelf": "national",
        "name": "建设工程文件归档规范",
        "number": "GB/T 50328-2014",
        "year": "2014",
        "scope": "已被 2019 年版替换前的归档规范。",
        "status": "已被替换",
        "status_note": "中国建筑工业出版社电子书库写明废止日期 2020 年 3 月 1 日。不能当成现行依据，只留着备查。",
        "source": "中国建筑工业出版社电子书库书目。正文不收录。",
        "source_url": "https://ebook.chinabuilding.com.cn/zbooklib/sublibBook/resultlist?SiteID=1&sublibID=2269&viewType=imgView",
        "excerpt": "需要单位正式文本。这里只留书名和「已被替换」，不抄 2014 版条文。",
        "keywords": ("GB/T 50328-2014", "50328-2014", "归档规范2014"),
        "public_text": False,
    },
    {
        "id": "mohurd-37",
        "shelf": "national",
        "name": "危险性较大的分部分项工程安全管理规定",
        "number": "住建部令第37号",
        "year": "2018",
        "scope": "房屋建筑和市政基础设施工程中危险性较大的分部分项工程。",
        "status": "现行",
        "status_note": "2018 年 3 月 8 日发布，2018 年 6 月 1 日施行。2019 年 3 月 13 日住建部令第 47 号修正后仍在施行。",
        "source": "住房和城乡建设部规章库公开全文。下面只摘和「范围、专家论证」有关的两句，不是整本。",
        "source_url": "https://www.mohurd.gov.cn/gongkai/zhengce/gzk/art/2022/art_17337_763794.html",
        "excerpt": "第三条：危大工程范围由国务院住房城乡建设主管部门制定。省级住房城乡建设主管部门可以结合本地区实际情况，补充本地区危大工程范围。第十二条：对于超过一定规模的危大工程，施工单位应当组织召开专家论证会。部令正文没有把「有限空间作业」单独写成必须专家论证的一项。",
        "keywords": ("危大", "专家论证", "专项方案", "有限空间", "受限空间", "37号", "危险性较大"),
        "public_text": True,
    },
    {
        "id": "jianban-2018-31",
        "shelf": "national",
        "name": "住房城乡建设部办公厅关于实施《危险性较大的分部分项工程安全管理规定》有关问题的通知",
        "number": "建办质〔2018〕31号",
        "year": "2018",
        "scope": "房屋建筑和市政基础设施工程的危大工程范围，通知里用附件列出。",
        "status": "现行",
        "status_note": "2018 年 5 月 17 日发文。通知写明建质〔2009〕87 号自 2018 年 6 月 1 日起废止。上海 2023 年的细则仍引用这份通知。",
        "source": "住房和城乡建设部公开的通知页面。附件里的范围表不整段搬入。",
        "source_url": "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2018/art_17339_236168.html",
        "excerpt": "需要对照住建部正式通知里的附件。这里不整段搬危大工程范围表。通知里写明：《关于印发〈危险性较大的分部分项工程安全管理办法〉的通知》（建质〔2009〕87 号）自 2018 年 6 月 1 日起废止。",
        "keywords": ("建办质", "2018", "31号", "87号", "危大范围"),
        "public_text": True,
    },
    {
        "id": "jianzhi-2009-87",
        "shelf": "national",
        "name": "危险性较大的分部分项工程安全管理办法",
        "number": "建质〔2009〕87号",
        "year": "2009",
        "scope": "2018 年 6 月 1 日前用来定危大工程范围的旧通知。",
        "status": "已被替换",
        "status_note": "建办质〔2018〕31 号写明自 2018 年 6 月 1 日起废止。不能当成现行依据。",
        "source": "由建办质〔2018〕31 号的废止句确认。旧通知正文不收录。",
        "source_url": "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2018/art_17339_236168.html",
        "excerpt": "需要单位正式文本。旧办法已废止，这里不抄它的范围表。",
        "keywords": ("建质", "2009", "87号", "旧危大"),
        "public_text": False,
    },
    {
        "id": "gbt-50502-2009",
        "shelf": "national",
        "name": "建筑施工组织设计规范",
        "number": "GB/T 50502-2009",
        "year": "2009",
        "scope": "施工组织设计。本次没有核对到废止公告，也没有公开全文。",
        "status": "不确定",
        "status_note": "没有查到住房城乡建设部宣布它已废止或已被新版本替换的公告，所以不把它写成现行，也不写成已被替换。",
        "source": "八局 2017 年企业标准的公开书目说，那套书的章节和这本国标对应。国标正文不在这里。",
        "source_url": "https://book.tinynews.org/books/22601264874",
        "excerpt": "需要单位正式文本。",
        "keywords": ("施工组织设计", "50502", "施工方案"),
        "public_text": False,
    },
    {
        "id": "zjq08-001-2017",
        "shelf": "company",
        "name": "施工组织设计编制与管理标准",
        "number": "ZJQ08-SGJB 001-2017",
        "year": "2017",
        "scope": "中国建筑第八工程局有限公司组织编写的企业标准，不是国家标准，也不自动适用于别的公司。",
        "status": "不确定",
        "status_note": "公开书目能对上 2017 年 6 月由中国建筑工业出版社出版的这一版。没有查到八局官网宣布这版仍在用，或已经被新版本换掉。",
        "source": "书店书目。正文是出版社的书，这里不搬。",
        "source_url": "https://book.tinynews.org/books/22601264874",
        "excerpt": "需要单位正式文本。公开书目只写到：章节和 GB/T 50502-2009 对应，正文里有「施工方案」一章。",
        "keywords": ("企业标准", "公司规范", "中建八局", "ZJQ08", "施工组织设计", "施工方案", "001-2017"),
        "public_text": False,
    },
    {
        "id": "zjq08-002-2017",
        "shelf": "company",
        "name": "施工技术交底编制与管理标准",
        "number": "ZJQ08-SGJB 002-2017",
        "year": "2017",
        "scope": "中国建筑第八工程局有限公司组织编写的企业标准，给专业工程师向班组交底用。不是国家标准。",
        "status": "不确定",
        "status_note": "和 001-2017 同一套公开书目。是不是还在用，没有官方目录可以核对。这一阶段不做技术交底窗口。",
        "source": "同一套 2017 年企业标准的公开书目。正文不收录。",
        "source_url": "https://book.tinynews.org/books/22601264874",
        "excerpt": "需要单位正式文本。",
        "keywords": ("技术交底", "ZJQ08", "002-2017", "公司规范"),
        "public_text": False,
    },
    {
        "id": "shanghai-2023-15",
        "shelf": "region",
        "name": "上海市建设工程危险性较大的分部分项工程安全管理实施细则",
        "number": "沪住建规范〔2023〕15号",
        "year": "2023",
        "scope": "上海市行政区域内新建、改建、扩建、装饰装修的房屋建筑和市政基础设施工程（非交通类）。不适用于上海以外的工地。",
        "status": "现行",
        "status_note": "2023 年 10 月 8 日印发，2023 年 11 月 11 日起执行，有效期至 2028 年 10 月 31 日。",
        "source": "上海市行政规范性文件数据库公开文本。市住房城乡建设管理委员会 2019 年 11 月 8 日的解读说明了为什么增设两类。",
        "source_url": "https://service.shanghai.gov.cn/XingZhengWenDangKuJyh/XZGFDetails.aspx?docid=231012165044jVzI7DVbIiil6MEfrWA",
        "excerpt": "第二条：本市危大工程范围在住房和城乡建设部有关规定基础上增设两类：包含有限空间作业的施工工程；改扩建工程中承重结构拆除工程。官方解读写明：这两类不作为超过一定规模的危大工程，不组织专家论证。",
        "keywords": ("有限空间", "受限空间", "上海", "沪住建", "承重结构拆除", "专家论证"),
        "public_text": True,
    },
    {
        "id": "db34-918-2019",
        "shelf": "region",
        "name": "建筑工程资料管理规程",
        "number": "DB34/T 918-2019",
        "year": "2019",
        "scope": "安徽省行政区域内的建筑工程资料。全国标准信息公共服务平台写的适用范围是安徽省。",
        "status": "已被替换",
        "status_note": "全国标准信息公共服务平台写明废止日期 2025 年 11 月 12 日。替代的是哪一本，这次没有核对到。不能当成现行空表。",
        "source": "全国标准信息公共服务平台的标准状态页。规程正文和施工日志表格不收录。",
        "source_url": "https://dbba.sacinfo.org.cn/stdDetail/7871ea97bbe837a7ea5c8e98a26f306bfa7308fdb5b3f1ed3d2ee67bf0625756",
        "excerpt": "需要单位正式文本。平台能确认的是：这本安徽地方标准已经废止。它曾经有施工日志用表，格子以正式文本为准，这里不抄表。",
        "keywords": ("施工日志", "安徽", "DB34", "918", "日志表格", "日志栏目"),
        "public_text": False,
    },
    {
        "id": "tax-2017-16",
        "shelf": "expense",
        "name": "关于增值税发票开具有关问题的公告",
        "number": "国家税务总局公告2017年第16号",
        "year": "2017",
        "scope": "购买方为企业时，开具增值税普通发票。企业包括公司、非公司制企业法人、企业分支机构、个人独资企业、合伙企业和其他企业。这是税务凭证规则，不是某一家施工单位的报销制度。",
        "status": "现行",
        "status_note": "国家税务总局政策法规库标为全文有效。成文日期 2017 年 5 月 19 日，自 2017 年 7 月 1 日起按公告第一段执行。",
        "source": "国家税务总局政策法规库公开全文。这里只摘和票面有关的一句。",
        "source_url": "https://fgk.chinatax.gov.cn/zcfgk/c100012/c5194732/content.html",
        "excerpt": "自 2017 年 7 月 1 日起，购买方为企业的，索取增值税普通发票时，应向销售方提供纳税人识别号或统一社会信用代码；销售方应在「购买方纳税人识别号」栏填写。不符合规定的发票，不得作为税收凭证。",
        "keywords": ("发票", "纳税人识别号", "税号", "增值税", "普通发票", "报销"),
        "public_text": True,
    },
    {
        "id": "company-expense-missing",
        "shelf": "expense",
        "name": "本单位报销制度",
        "number": "未收录",
        "year": "未收录",
        "scope": "各施工单位自己的差旅、招待、材料和办公费用规定。不限定某一个公司。中建集团公开稿里写过飞速报账，这次不对接、不入账。",
        "status": "不确定",
        "status_note": "没有指定单位的现行报销制度文本，不能写成某一条金额上限。",
        "source": "这次没有收进单位正式文本。",
        "source_url": "",
        "excerpt": "需要单位正式文本。",
        "keywords": ("报销", "差旅", "招待", "住宿", "办公", "材料", "飞速报账"),
        "public_text": False,
    },
]

# 触发后必须把列出的几本都留下。顺序按资料柜，不按谁更严。
CONFLICTS = [
    {
        "id": "confined-space",
        "triggers": ("有限空间", "受限空间"),
        "record_ids": ("mohurd-37", "shanghai-2023-15"),
        "note": "这两本对「有限空间作业算不算危大、要不要专家论证」说法不一样。部令允许省级另补范围，正文没有把有限空间写成必须专家论证。上海细则在部的范围上增设了这一类，并写明不组织专家论证，而且只适用于上海。",
    },
    {
        "id": "log-columns",
        "triggers": ("施工日志", "日志表格", "日志栏目"),
        "record_ids": ("gbt-50328-2019", "db34-918-2019"),
        "note": "国标要求施工日志归档，但没有规定每一格。安徽那本地方标准曾经有日志表，国家标准信息平台已经标成废止。栏目请人定，不因为某一本格子多就自动采用。",
    },
    {
        "id": "scheme-books",
        "triggers": ("施工组织设计", "施工方案"),
        "record_ids": ("gbt-50502-2009", "zjq08-001-2017"),
        "note": "一本是国家标准书目，一本是公司企业标准书目。正文都没有放进来，比不出谁更严。这一阶段不做方案编审。",
    },
]

_BY_ID = {item["id"]: item for item in RECORDS}

# 常见现场日志栏目。不是任何一本规范的空白表。
LOG_FIELDS = (
    ("date", "日期"),
    ("dayWeather", "白天天气"),
    ("nightWeather", "夜间天气"),
    ("wind", "风力"),
    ("temperature", "气温"),
    ("place", "施工部位"),
    ("work", "施工内容"),
    ("crew", "作业人员"),
    ("machines", "机械"),
    ("quality", "质量安全"),
    ("recorder", "记录人"),
)


def record_view(record: dict) -> dict:
    """给页面和接口的一本资料，带上名称、编号、年份。"""
    return {
        "id": record["id"],
        "shelf": record["shelf"],
        "shelfLabel": SHELVES[record["shelf"]],
        "name": record["name"],
        "number": record["number"],
        "year": record["year"],
        "scope": record["scope"],
        "status": record["status"],
        "statusNote": record["status_note"],
        "source": record["source"],
        "sourceUrl": record["source_url"],
        "excerpt": record["excerpt"],
        "needsOfficialText": (not record["public_text"]) or ("需要单位正式文本" in record["excerpt"]),
    }


def catalog_by_shelf() -> list[dict]:
    groups = []
    for key, label in SHELVES.items():
        groups.append({
            "shelf": key,
            "label": label,
            "records": [record_view(item) for item in RECORDS if item["shelf"] == key],
        })
    return groups


def _triggered(question: str, shelves: tuple[str, ...] | list[str]) -> list[dict]:
    allowed = set(shelves)
    found = []
    for group in CONFLICTS:
        if not any(word in question for word in group["triggers"]):
            continue
        records = [_BY_ID[item_id] for item_id in group["record_ids"] if _BY_ID[item_id]["shelf"] in allowed]
        if len(records) >= 2:
            found.append({"group": group, "records": records})
    return found


def _keyword_hits(question: str, shelves: tuple[str, ...] | list[str]) -> list[dict]:
    allowed = set(shelves)
    scored = []
    for record in RECORDS:
        if record["shelf"] not in allowed:
            continue
        score = 0
        if record["number"] and record["number"] in question:
            score += 5
        for word in record["keywords"]:
            if word and word in question:
                score += 2 if len(word) >= 3 else 1
        if score:
            scored.append((score, record))
    scored.sort(key=lambda item: (-item[0], item[1]["shelf"], item[1]["id"]))
    return [record for _, record in scored]


def _ordered(records: list[dict]) -> list[dict]:
    """按资料柜的固定顺序排，不按严不严排。"""
    shelf_order = {key: index for index, key in enumerate(SHELVES)}
    unique = []
    seen = set()
    for record in records:
        if record["id"] in seen:
            continue
        seen.add(record["id"])
        unique.append(record)
    unique.sort(key=lambda item: (shelf_order[item["shelf"]], item["id"]))
    return unique


def lookup(question: str, shelves: tuple[str, ...] | list[str] | None = None) -> dict:
    """查规范。每本都带名称、编号、年份。打架时两本都在，chosen 永远是空的。"""
    text = (question or "").strip()
    shelves = tuple(shelves or LOOKUP_SHELVES)
    if not text:
        return {
            "question": "",
            "conflict": False,
            "conflictNote": "",
            "chosen": None,
            "hits": [],
            "answer": "先写你要查的做法，例如：有限空间作业要不要专家论证。",
        }
    groups = _triggered(text, shelves)
    forced = [record for group in groups for record in group["records"]]
    hits = _ordered(forced + _keyword_hits(text, shelves))
    conflict = bool(groups)
    note = ""
    if conflict:
        note = " ".join(group["group"]["note"] for group in groups) + HUMAN_DECIDES
    if not hits:
        answer = "知识库里还没有能对上的公开资料。没有编造条文。可以换个说法，或到单位要正式文本。"
    else:
        parts = []
        if note:
            parts.append(note)
        elif any(item["status"] == "已被替换" for item in hits) and any(item["status"] == "现行" for item in hits):
            parts.append("其中有已经替换掉的旧本，旧本只留着备查，不能当成现行依据。这不是在两本现行规定里挑更严的。")
        for record in hits:
            parts.append(format_record(record))
        answer = "\n\n".join(parts)
    return {
        "question": text,
        "conflict": conflict,
        "conflictNote": note,
        "chosen": None,
        "hits": [record_view(item) for item in hits],
        "answer": answer,
    }


def format_record(record: dict) -> str:
    status = f"{record['status']}。{record['status_note']}"
    lines = [
        f"名称：{record['name']}",
        f"编号：{record['number']}",
        f"年份：{record['year']}",
        f"适用范围：{record['scope']}",
        f"现在还用不用：{status}",
        f"来源：{record['source']}",
    ]
    if record["source_url"]:
        lines.append(f"来源网址：{record['source_url']}")
    lines.append(f"公开可引用的内容：{record['excerpt']}")
    return "\n".join(lines)


def _blank(value: str, fallback: str) -> str:
    text = (value or "").strip()
    return text or fallback


def build_log(fields: dict) -> dict:
    """按常见栏目起草稿。人改、人签。草稿不是正式文件。"""
    data = fields or {}
    quality = str(data.get("quality") or "")
    work = str(data.get("work") or "")
    related = lookup(f"{work}\n{quality}", LOOKUP_SHELVES)
    # 日志只把和质量安全、施工内容对得上的冲突或命中附在草稿后面，方便人核对。
    lines = [
        "【草稿，不是正式施工日志】",
        "没有项目空白表。下面按常见现场日志栏目起稿，不是某一张官方空表。",
        "请记录人自己改、自己签。签过名的这一份仍然是草稿，归档走项目原来的资料流程。",
        "这里不送进城建档案馆，也不对接工地平台。",
        "",
        f"日期：{_blank(str(data.get('date') or ''), '待填写')}",
        f"白天天气：{_blank(str(data.get('dayWeather') or ''), '待填写')}",
        f"夜间天气：{_blank(str(data.get('nightWeather') or ''), '待填写')}",
        f"风力：{_blank(str(data.get('wind') or ''), '待填写')}",
        f"气温：{_blank(str(data.get('temperature') or ''), '待填写')}",
        f"施工部位：{_blank(str(data.get('place') or ''), '待填写')}",
        f"施工内容：{_blank(work, '待填写')}",
        f"作业人员：{_blank(str(data.get('crew') or ''), '待填写')}",
        f"机械：{_blank(str(data.get('machines') or ''), '待填写')}",
        f"质量安全：{_blank(quality, '待填写')}",
        f"记录人：{_blank(str(data.get('recorder') or ''), '待签字（请本人填写）')}",
    ]
    if related["hits"]:
        lines.append("")
        lines.append("草稿里提到的做法，可以对照下面这些资料。只是附在草稿上方便人核对，不代替技术负责人签字。")
        if related["conflict"]:
            lines.append(related["conflictNote"])
        for hit in related["hits"]:
            lines.append(
                f"- {hit['name']}，编号 {hit['number']}，年份 {hit['year']}，现在还用不用：{hit['status']}。"
            )
    return {
        "draft": "\n".join(lines),
        "official": False,
        "signedBy": (str(data.get("recorder") or "").strip()),
        "conflict": related["conflict"],
        "conflictNote": related["conflictNote"],
        "chosen": None,
        "hits": related["hits"],
    }


def _expense_record(record_id: str) -> dict:
    return record_view(_BY_ID[record_id])


def check_expense(fields: dict) -> dict:
    """提交前对照：能不能往下交、缺什么。不入账，不对接飞速报账。

    金额再大也不按「更严的上限」否决，因为单位报销制度没有正式文本。
    """
    data = fields or {}
    kind = str(data.get("kind") or "").strip()
    invoice = str(data.get("invoice") or "").strip()
    amount = str(data.get("amount") or "").strip()
    buyer = bool(data.get("buyerFilled"))
    tax_id = bool(data.get("taxIdFilled"))
    tax_book = _expense_record("tax-2017-16")
    company_book = _expense_record("company-expense-missing")
    missing: list[str] = []
    books = [tax_book, company_book]
    hold_reason = ""

    if not kind:
        missing.append("费用种类")
    if not invoice:
        missing.append("有没有发票、是哪种票")
    if invoice == "没有发票":
        missing.append("发票")
        hold_reason = "手里没有发票，提交前先停一下。这句话不是从某一本公司制度里抄的。"
    elif invoice == "增值税普通发票":
        if not buyer:
            missing.append("购买方名称")
        if not tax_id:
            missing.append("纳税人识别号或统一社会信用代码")
        if not buyer or not tax_id:
            hold_reason = "增值税普通发票缺购买方名称或纳税人识别号。按国家税务总局公告 2017 年第 16 号，不符合规定的发票不得作为税收凭证。"
    elif invoice == "增值税专用发票" and (not buyer or not tax_id):
        missing.append("票面上的购买方名称和纳税人识别号（请对着票再核对一遍）")
        hold_reason = "专用发票的栏次以票面为准。本次核对过的公开条款是 2017 年第 16 号，它写的是普通发票。专用发票缺了名称或识别号，先别交，请人对照票面。"
    if invoice and invoice != "没有发票" and not amount:
        missing.append("金额（你还没填，不是制度里的上限）")

    company_missing = "本单位现行报销制度（需要单位正式文本，这里没有金额上限）"
    if invoice and invoice != "没有发票" and company_missing not in missing:
        missing.append(company_missing)
    if not invoice and not hold_reason:
        hold_reason = "还没说明有没有发票，提交前先补上。"
    if not kind and not hold_reason:
        hold_reason = "还没选费用种类。"

    if hold_reason:
        verdict = "先别交"
        summary = hold_reason
    else:
        verdict = "还不能断定"
        summary = "票面这几项按已核对的公开规定没有看出硬伤。能不能报、报多少，要看本单位报销制度，而那份制度没有收进来。所以不判能报，也不按更严的上限判不能报。"

    note = (
        "税务公告管的是这张票能不能当税收凭证。单位制度管的是这张单能不能报。"
        "两本都放在这里。" + HUMAN_DECIDES +
        "这次只做到提交前对照，不对接飞速报账，不入账。"
    )
    return {
        "verdict": verdict,
        "summary": summary,
        "missing": missing,
        "conflict": True,
        "conflictNote": note,
        "chosen": None,
        "hits": books,
        "books": books,
        "noAccounting": True,
        "noFeishu": True,
    }
