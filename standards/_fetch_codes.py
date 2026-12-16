#!/usr/bin/env python3
"""从政府公开页下载楼房主体结构、二次结构、装饰装修相关规范全文。"""

from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "楼房分部分项规范"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
MANIFEST: list[dict] = []

NATIONAL = [
    ("GB 55001-2021 工程结构通用规范", "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_761192.html", "00-各分部共用"),
    ("GB 55032-2022 建筑与市政工程施工质量控制通用规范", "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2022/art_17339_767714.html", "00-各分部共用"),
    ("GB 55031-2022 民用建筑通用规范", "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2022/art_17339_767703.html", "00-各分部共用"),
    ("GB 55002-2021 建筑与市政工程抗震通用规范", "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_761174.html", "01-主体结构/抗震与减隔震"),
    ("GB 55003-2021 建筑与市政地基基础通用规范", "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_761185.html", "01-主体结构/地基基础"),
    ("GB 55017-2021 工程勘察通用规范", "https://www.mohurd.gov.cn/gongkai/zhengce/zhengcefilelib/202110/20211013_762455.html", "01-主体结构/地基基础"),
    ("GB 55004-2021 组合结构通用规范", "https://www.mohurd.gov.cn/gongkai/zhengce/zhengcefilelib/202107/20210715_761186.html", "01-主体结构/装配式与组合结构"),
    ("GB 55005-2021 木结构通用规范", "https://www.mohurd.gov.cn/gongkai/zhengce/zhengcefilelib/202107/20210715_761187.html", "01-主体结构/木结构"),
    ("GB 55006-2021 钢结构通用规范", "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_761191.html", "01-主体结构/钢结构"),
    ("GB 55007-2021 砌体结构通用规范", "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_761188.html", "01-主体结构/砌体结构"),
    ("GB 55008-2021 混凝土结构通用规范", "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_762454.html", "01-主体结构/混凝土结构"),
    ("GB 55021-2021 既有建筑鉴定与加固通用规范", "https://www.mohurd.gov.cn/gongkai/zhengce/zhengcefilelib/202110/20211013_762453.html", "01-主体结构/检测鉴定与加固"),
    ("GB 55015-2021 建筑节能与可再生能源利用通用规范", "https://www.mohurd.gov.cn/gongkai/zhengce/zhengcefilelib/202110/20211013_762460.html", "03-装饰装修/抹灰与外墙"),
    ("GB 55016-2021 建筑环境通用规范", "https://www.mohurd.gov.cn/gongkai/zhengce/zhengcefilelib/202110/20211013_762459.html", "03-装饰装修/隔墙吊顶涂饰与内装"),
    ("GB 55030-2022 建筑与市政工程防水通用规范", "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2022/art_17339_768499.html", "03-装饰装修/防水与屋面"),
    ("GB 55022-2021 既有建筑维护与改造通用规范", "https://www.mohurd.gov.cn/gongkai/zhengce/zhengcefilelib/202110/20211013_762457.html", "03-装饰装修/既有建筑改造"),
    ("GB 55037-2022 建筑防火通用规范", "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2023/art_17339_770016.html", "03-装饰装修/验收与防火"),
]

# 旧版公开地址失效时再试新版公文路径
NATIONAL_FALLBACK = {
    "GB 55004-2021 组合结构通用规范": "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_761186.html",
    "GB 55005-2021 木结构通用规范": "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_761187.html",
    "GB 55015-2021 建筑节能与可再生能源利用通用规范": "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_762460.html",
    "GB 55016-2021 建筑环境通用规范": "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_762459.html",
    "GB 55017-2021 工程勘察通用规范": "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_762455.html",
    "GB 55021-2021 既有建筑鉴定与加固通用规范": "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_762453.html",
    "GB 55022-2021 既有建筑维护与改造通用规范": "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2021/art_17339_762457.html",
    "GB 55037-2022 建筑防火通用规范": "https://www.mohurd.gov.cn/gongkai/zc/wjk/art/2024/art_17339_770016.html",
}

SD_ALLOW = {re.sub(r"\s+", "", s) for s in """
预拌混凝土质量控制技术标准
建筑消能减震与隔震技术规程
竖向分布钢筋不连接装配整体式混凝土剪力墙结构技术规程
预应力碳纤维布与螺栓锚固板联合加固技术应用规程
房屋建筑工程渗漏探测与治理技术规程
既有建筑幕墙工程维护与改造技术规程
喷涂速凝橡胶沥青防水涂料应用技术规程
建筑幕墙工程技术标准
建筑工程施工资料管理规程第2部分建筑与结构工程
蒸压灰砂砖砌体技术标准
既有石材幕墙检验评估技术规程
非固化橡胶沥青防水涂料工程应用技术规程
高强高延性钢筋应用技术标准
浆料复合型外墙外保温系统应用技术规程
地下建筑改扩建工程鉴定加固技术标准
建筑遮阳工程应用技术标准
建筑隔震减震装置检测技术规程
建筑地基安全性鉴定技术规程
既有玻璃幕墙检验评估技术规程
非承重自保温砌块墙体系统应用技术标准
非透光幕墙建筑外墙保温工程技术规程
工程结构健康监测技术规程
居住建筑装配式内装修技术标准
住宅设计标准
住宅分户验收交付标准
外墙外保温工程质量鉴定技术规程
农村房屋建筑抗震技术标准
有机保温板薄抹灰外墙外保温系统应用技术规程
高品质住宅建设标准
干混砂浆应用技术规程
绿色建筑施工质量验收规程
城镇老旧小区改造技术标准
民用建筑工程室内环境污染控制标准
钢丝网架（片）板现浇混凝土复合保温体系应用技术标准
装配式建筑预制混凝土构件制作与验收标准
建设工程优质结构评价标准第1部分：房屋建筑工程
居住建筑节能设计标准
机制砂混凝土应用技术规程
保温装饰板外墙外保温系统应用技术规程
岩棉复合板外墙外保温系统应用技术规程
既有住宅适老化改造技术标准
房屋建筑结构安全评估技术规程
混凝土叠合板应用技术标准
住宅建筑装修工程质量验收标准
混凝土工程结构实体检测鉴定技术标准
再生骨料混凝土结构应用技术规程
装配式混凝土结构地下车库技术标准
钢结构螺纹锚固单边螺栓连接技术规程
民用建筑外窗工程技术标准
高延性混凝土加固技术规程
装配式混凝土结构工程施工与质量验收标准
钢结构装配式建筑外墙板应用技术规程
绿色农房建设技术标准
水泥聚苯模壳装配式建筑技术规程
预拌泡沫混凝土应用技术规程
住宅工程质量常见问题防控技术标准
高性能混凝土应用技术规程
铝合金耐火节能门窗应用技术规程
装饰砌块夹心保温复合墙体应用技术规程
装配式建筑检测技术标准
装配式钢结构建筑技术规程
FS外模板现浇混凝土复合保温系统应用技术规程
建筑岩土工程勘察设计标准
再生混凝土预制构件应用技术规程
公共建筑绿色低碳更新改造技术标准
""".splitlines() if s.strip()}

QINGDAO = [
    (
        "青岛市住宅工程质量分户验收作业指导书.docx",
        "http://www.qingdao.gov.cn/zwgk/xxgk/cxjs/gkml/gwfg/202209/P020221013543663982045.docx",
        "04-青岛市/分户验收",
        "http://www.qingdao.gov.cn/zwgk/xxgk/cxjs/gkml/gwfg/202209/t20220906_6340536.shtml",
    ),
    (
        "青岛市好房子建设技术与评价导则.pdf",
        "http://www.qingdao.gov.cn/zwgk/xxgk/cxjs/gkml/gwfg/202509/P020250912557151409946.pdf",
        "04-青岛市/好房子",
        "http://www.qingdao.gov.cn/zwgk/xxgk/cxjs/gkml/gwfg/202509/P020250912557151409946.pdf",
    ),
]


def norm(name: str) -> str:
    name = unescape(name)
    name = re.sub(r"\.pdf$", "", name, flags=re.I)
    name = name.replace("《", "").replace("》", "")
    return re.sub(r"\s+", "", name)


def safe_name(name: str) -> str:
    name = unescape(name).strip()
    name = re.sub(r'[\\/:*?"<>|]', " ", name)
    name = re.sub(r"\s+", " ", name).strip()
    return name[:180]


def classify(title: str) -> str | None:
    t = title
    if any(k in t for k in ["幕墙"]):
        return "03-装饰装修/幕墙"
    if any(k in t for k in ["门窗", "外窗"]):
        return "03-装饰装修/门窗"
    if any(k in t for k in ["地面", "自流平", "泡沫混凝土"]):
        return "03-装饰装修/楼地面"
    if any(k in t for k in ["隔墙", "条板", "内装修", "室内环境", "室内环境污染", "遮阳"]):
        return "03-装饰装修/隔墙吊顶涂饰与内装"
    if any(k in t for k in ["抹灰", "外墙外保温", "外墙板", "保温装饰", "薄抹灰", "外墙防水", "节能设计", "复合保温", "保温系统", "保温体系"]):
        return "03-装饰装修/抹灰与外墙"
    if any(k in t for k in ["防水", "渗漏", "屋面"]):
        return "03-装饰装修/防水与屋面"
    if any(k in t for k in ["装饰装修", "内部装修", "装修工程"]):
        return "03-装饰装修/验收与防火"
    if any(k in t for k in ["非承重", "填充墙", "后锚固", "干混砂浆", "自保温砌块"]):
        return "02-二次结构/填充墙与砌筑"
    if any(k in t for k in ["抗震", "隔震", "减震", "消能"]):
        return "01-主体结构/抗震与减隔震"
    if any(k in t for k in ["地基", "基础", "桩基", "基桩", "勘察", "基坑", "复合地基"]):
        return "01-主体结构/地基基础"
    if any(k in t for k in ["鉴定", "加固", "实体检测", "安全评估", "健康监测", "现场检测", "强度检测"]):
        return "01-主体结构/检测鉴定与加固"
    if any(k in t for k in ["组合结构", "叠合", "装配式", "装配整体", "预制混凝土", "预制构件", "模壳"]):
        return "01-主体结构/装配式与组合结构"
    if any(k in t for k in ["钢结构", "钢管混凝土", "螺栓"]):
        return "01-主体结构/钢结构"
    if any(k in t for k in ["砌体", "砌块", "灰砂砖", "多孔砖"]):
        return "01-主体结构/砌体结构"
    if any(k in t for k in ["混凝土", "钢筋", "预应力", "泵送", "清水"]):
        return "01-主体结构/混凝土结构"
    if any(k in t for k in ["分户验收", "住宅设计", "高品质住宅", "优质结构", "常见问题", "绿色建筑施工质量", "农房", "老旧小区", "适老化", "绿色低碳更新", "施工资料", "结构通用", "质量控制通用", "民用建筑通用"]):
        return "00-各分部共用"
    return None


def fetch(url: str, referer: str | None = None, timeout: int = 90) -> tuple[bytes, dict]:
    headers = {"User-Agent": UA}
    if referer:
        headers["Referer"] = referer
    req = urllib.request.Request(url, headers=headers)
    last = None
    for i in range(3):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = resp.read()
                return data, dict(resp.headers)
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(1.2 * (i + 1))
    raise RuntimeError(str(last))


def save(folder: str, filename: str, data: bytes, source: str, title: str) -> dict:
    path = ROOT / folder
    path.mkdir(parents=True, exist_ok=True)
    dest = path / safe_name(filename)
    if dest.exists() and dest.stat().st_size > 1000:
        rec = {"title": title, "path": str(dest.relative_to(ROOT)), "bytes": dest.stat().st_size, "source": source, "status": "exists"}
        return rec
    dest.write_bytes(data)
    ok = data[:5] == b"%PDF-" or data[:2] == b"PK" or data[:8] == b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
    rec = {
        "title": title,
        "path": str(dest.relative_to(ROOT)),
        "bytes": len(data),
        "source": source,
        "status": "ok" if ok else "not-binary",
    }
    return rec


def mohurd_pdf(page_url: str) -> tuple[str, bytes]:
    html = fetch(page_url, referer="https://www.mohurd.gov.cn/")[0].decode("utf-8", "replace")
    links = re.findall(r'href="([^"]*document/download[^"]+)"', html)
    best = None
    for href in links:
        href = unescape(href)
        name = urllib.parse.unquote(urllib.parse.parse_qs(urllib.parse.urlparse(href).query).get("fileName", [""])[0])
        if "废止" in name:
            continue
        full = urllib.parse.urljoin(page_url, href)
        data, _ = fetch(full, referer=page_url)
        if data[:5] == b"%PDF-" and (best is None or len(data) > best[0]):
            fname = name if name.lower().endswith(".pdf") else (name + ".pdf" if name else "规范.pdf")
            best = (len(data), fname, data)
    if not best:
        raise RuntimeError("页面上没有规范正文 PDF")
    return best[1], best[2]


def task_national(item: tuple[str, str, str]) -> dict:
    title, url, folder = item
    try:
        try:
            fname, data = mohurd_pdf(url)
        except Exception:
            alt = NATIONAL_FALLBACK.get(title)
            if not alt:
                raise
            fname, data = mohurd_pdf(alt)
            url = alt
        filename = f"{title}.pdf"
        rec = save(folder, filename, data, url, title)
        rec["saved_as"] = fname
        print("OK 国标", title, rec["bytes"])
        return rec
    except Exception as exc:  # noqa: BLE001
        print("FAIL 国标", title, exc)
        return {"title": title, "path": "", "bytes": 0, "source": url, "status": f"fail: {exc}", "folder": folder}


def task_direct(title: str, url: str, folder: str, referer: str) -> dict:
    try:
        data, _ = fetch(url, referer=referer)
        ext = ".docx" if url.lower().endswith(".docx") else ".pdf"
        filename = title if title.lower().endswith(ext) else title + ext
        rec = save(folder, filename, data, url, title)
        print("OK", folder, title, rec["bytes"])
        return rec
    except Exception as exc:  # noqa: BLE001
        print("FAIL", title, exc)
        return {"title": title, "path": "", "bytes": 0, "source": url, "status": f"fail: {exc}", "folder": folder}


def jinan_jobs() -> list[tuple[str, str, str]]:
    page = "https://jncc.jinan.gov.cn/col45066/art/2021/art_45066_3462264.html"
    html = fetch(page, referer="https://jncc.jinan.gov.cn/")[0].decode("utf-8", "replace")
    jobs = []
    seen = set()
    for m in re.finditer(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', html, re.I | re.S):
        href, text = unescape(m.group(1)), unescape(re.sub(r"<[^>]+>", "", m.group(2)))
        text = re.sub(r"\s+", " ", text).strip()
        if "download" not in href and not text.lower().endswith(".pdf"):
            continue
        folder = classify(text)
        if not folder:
            print("SKIP 济南", text)
            continue
        full = urllib.parse.urljoin(page, href)
        if full in seen:
            continue
        seen.add(full)
        jobs.append((text, full, folder, page))
    return jobs


def shandong_jobs() -> list[tuple[str, str, str, str]]:
    page = "http://zjt.shandong.gov.cn/art/2022/2/21/art_119935_10303757.html"
    html = fetch(page, referer="http://zjt.shandong.gov.cn/")[0].decode("utf-8", "replace")
    jobs = []
    seen = set()
    for m in re.finditer(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', html, re.I | re.S):
        href, text = unescape(m.group(1)), unescape(re.sub(r"<[^>]+>", "", m.group(2)))
        text = re.sub(r"\s+", " ", text).strip()
        if "downfile" not in href:
            continue
        if norm(text) not in SD_ALLOW:
            continue
        folder = classify(text) or "00-各分部共用"
        full = urllib.parse.urljoin(page, href)
        if full in seen:
            continue
        seen.add(full)
        jobs.append((re.sub(r"\.pdf$", "", text, flags=re.I), full, folder, page))
    return jobs


def link_alias(src_rel: str, folder: str) -> None:
    src = ROOT / src_rel
    if not src.exists():
        return
    dest_dir = ROOT / folder
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / src.name
    if dest.exists():
        return
    try:
        dest.hardlink_to(src)
    except OSError:
        dest.write_bytes(src.read_bytes())


def main() -> None:
    ROOT.mkdir(parents=True, exist_ok=True)
    jobs = []
    print("读取济南公开目录…")
    jinan = jinan_jobs()
    print("济南纳入", len(jinan))
    print("读取山东公开目录…")
    shandong = shandong_jobs()
    print("山东纳入", len(shandong), "期望", len(SD_ALLOW))
    missing = SD_ALLOW - {norm(t) for t, *_ in shandong}
    if missing:
        print("山东目录未匹配", len(missing))
        for name in sorted(missing):
            print("  -", name)

    futures = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for item in NATIONAL:
            futures.append(pool.submit(task_national, item))
        for title, url, folder, referer in jinan:
            futures.append(pool.submit(task_direct, title, url, folder, referer))
        for title, url, folder, referer in shandong:
            futures.append(pool.submit(task_direct, title, url, folder, referer))
        for title, url, folder, referer in QINGDAO:
            futures.append(pool.submit(task_direct, title, url, folder, referer))
        for fut in as_completed(futures):
            MANIFEST.append(fut.result())

    # 二次结构没有单行规范，把砌体、抗震、混凝土通用规范和砌体施工验收挂到二次结构目录
    for rec in MANIFEST:
        path = rec.get("path") or ""
        title = rec.get("title") or ""
        if rec.get("status") not in {"ok", "exists"}:
            continue
        if any(k in title for k in ["砌体结构通用规范", "砌体结构工程施工", "砌体结构设计", "抗震通用规范", "混凝土结构通用规范", "干混砂浆", "非承重", "后锚固", "小型空心砌块"]):
            if not path.startswith("02-二次结构"):
                link_alias(path, "02-二次结构/填充墙构造柱圈梁过梁")
        if "装饰装修工程质量验收" in title or "住宅建筑装修工程质量验收" in title:
            for folder in [
                "03-装饰装修/抹灰与外墙",
                "03-装饰装修/门窗",
                "03-装饰装修/楼地面",
                "03-装饰装修/隔墙吊顶涂饰与内装",
                "03-装饰装修/幕墙",
                "03-装饰装修/防水与屋面",
            ]:
                link_alias(path, folder)
        if "建筑地面工程施工质量验收" in title:
            link_alias(path, "03-装饰装修/楼地面")

    out = ROOT / "_manifest.json"
    out.write_text(json.dumps(MANIFEST, ensure_ascii=False, indent=2), encoding="utf-8")
    ok = [r for r in MANIFEST if r.get("status") in {"ok", "exists"}]
    bad = [r for r in MANIFEST if r.get("status") not in {"ok", "exists"}]
    print(f"完成 {len(ok)}，失败 {len(bad)}，合计字节 {sum(r.get('bytes') or 0 for r in ok)}")
    for r in bad:
        print("失败", r.get("title"), r.get("status"))


if __name__ == "__main__":
    main()
