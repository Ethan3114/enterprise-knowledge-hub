"""分部分项工程三级选项树（参照 GB 50300）、专业编制大纲范本与 truth_base 工程事实字段定义。

重点深耕「主体结构 → 砌体结构 → 砌体工程」，同时完整覆盖土建主要分部分项工程，
每个三级分项自动绑定对应的标准大纲范本与固定核心事实字段清单。
"""

from __future__ import annotations

# ---------- 1. 三级分部分项工程选项树（一级分部 → 二级子分部 → 三级分项） ----------

ENGINEERING_TREE: list[dict] = [
    {
        "id": "main_structure",
        "name": "主体结构",
        "children": [
            {
                "id": "masonry_structure",
                "name": "砌体结构",
                "profile": "masonry",
                "children": [
                    {
                        "id": "aac_infill_wall",
                        "name": "蒸压加气混凝土砌块填充墙砌体工程",
                        "profile": "masonry",
                        "badge": "重点推荐",
                        "standards": "GB 50203-2011、GB 50924-2014、JGJ/T 17-2020、13J104",
                        "summary": "适用于框架/剪力墙结构蒸压加气混凝土（ALC/AAC）砌块非承重填充墙砌筑，含导墙、拉结筋、构造柱、水平系梁、顶部斜砌塞缝与防裂抗渗做法。",
                    },
                    {
                        "id": "brick_masonry",
                        "name": "砖砌体工程",
                        "profile": "masonry",
                        "standards": "GB 50203-2011、GB 50924-2014、GB 50003-2011",
                        "summary": "适用于烧结普通砖、烧结多孔砖、蒸压灰砂砖、蒸压粉煤灰砖等砖砌体工程，含盘角挂线、三一砌砖法、灰缝饱满度与构造措施。",
                    },
                    {
                        "id": "concrete_block_masonry",
                        "name": "混凝土小型空心砌块砌体工程",
                        "profile": "masonry",
                        "standards": "GB 50203-2011、JGJ/T 14-2011",
                        "summary": "适用于普通/轻骨料混凝土小型空心砌块墙体砌筑，含对孔错缝、反砌、芯柱灌孔与防裂控制。",
                    },
                    {
                        "id": "reinforced_masonry",
                        "name": "配筋砌体工程",
                        "profile": "masonry",
                        "standards": "GB 50203-2011、GB 50003-2011",
                        "summary": "适用于网状配筋砖砌体、组合砖砌体与配筋砌块砌体剪力墙，重点控制钢筋定位、灌孔混凝土密实度与抗震构造。",
                    },
                ],
            },
            {
                "id": "concrete_structure",
                "name": "混凝土结构",
                "profile": "concrete",
                "children": [
                    {
                        "id": "formwork_high_support",
                        "name": "模板与高大模板支撑工程",
                        "profile": "concrete",
                        "standards": "JGJ 162-2008、JGJ 130-2011、建办质〔2021〕48号",
                        "summary": "适用于现浇混凝土模板及高大支模架体系，含支撑选型、架体构造、荷载验算与浇筑监测。",
                    },
                    {
                        "id": "rebar_engineering",
                        "name": "钢筋工程",
                        "profile": "concrete",
                        "standards": "GB 50204-2015、JGJ 107-2016、22G101",
                        "summary": "适用于主体结构钢筋加工、机械连接/焊接、绑扎安装与保护层控制。",
                    },
                    {
                        "id": "concrete_pouring",
                        "name": "混凝土浇筑与大体积混凝土工程",
                        "profile": "concrete",
                        "standards": "GB 50204-2015、GB 50496-2018、GB 50666-2011",
                        "summary": "适用于泵送混凝土浇筑、振捣、温控测温与养护控制。",
                    },
                ],
            },
            {
                "id": "steel_structure",
                "name": "钢结构",
                "profile": "general",
                "children": [
                    {
                        "id": "steel_erection",
                        "name": "钢结构吊装与安装工程",
                        "profile": "general",
                        "standards": "GB 50205-2020、GB 50755-2012",
                        "summary": "适用于钢柱/钢梁/桁架吊装、高强螺栓紧固与测量校正。",
                    },
                    {
                        "id": "steel_welding",
                        "name": "钢结构焊接与防火涂装工程",
                        "profile": "general",
                        "standards": "GB 50661-2011、GB 51249-2017",
                        "summary": "适用于钢结构坡口焊接、无损检测及防火防腐涂装施工。",
                    },
                ],
            },
        ],
    },
    {
        "id": "foundation",
        "name": "地基与基础",
        "children": [
            {
                "id": "earthwork_pit",
                "name": "土方与基坑工程",
                "profile": "foundation",
                "children": [
                    {
                        "id": "deep_excavation_support",
                        "name": "深基坑支护与开挖工程",
                        "profile": "foundation",
                        "standards": "JGJ 120-2012、GB 50497-2019、建办质〔2021〕48号",
                        "summary": "适用于深基坑围护结构、内支撑/锚索、分层分块开挖与第三方监测。",
                    },
                    {
                        "id": "pit_dewatering",
                        "name": "基坑降排水工程",
                        "profile": "foundation",
                        "standards": "JGJ 111-2016、GB 50202-2018",
                        "summary": "适用于管井/真空井点降水、截水帷幕与周边沉降控制。",
                    },
                ],
            },
            {
                "id": "pile_foundation",
                "name": "桩基与地基处理",
                "profile": "foundation",
                "children": [
                    {
                        "id": "bored_pile",
                        "name": "旋挖/冲孔灌注桩工程",
                        "profile": "foundation",
                        "standards": "JGJ 94-2008、GB 50202-2018",
                        "summary": "适用于泥浆护壁灌注桩成孔、钢筋笼吊放与水下混凝土灌注。",
                    },
                    {
                        "id": "underground_waterproof",
                        "name": "地下室防水工程",
                        "profile": "foundation",
                        "standards": "GB 50108-2008、GB 50208-2011",
                        "summary": "适用于结构自防水混凝土、卷材防水与后浇带/穿墙管节点防水。",
                    },
                ],
            },
        ],
    },
    {
        "id": "hazardous_scaffold",
        "name": "危大工程与脚手架",
        "children": [
            {
                "id": "scaffold_platform",
                "name": "脚手架与作业平台",
                "profile": "scaffold",
                "children": [
                    {
                        "id": "floor_scaffold",
                        "name": "落地式扣件/盘扣钢管脚手架工程",
                        "profile": "scaffold",
                        "standards": "JGJ 130-2011、JGJ/T 231-2021、GB 55023-2022",
                        "summary": "适用于外脚手架基础处理、立杆步距、连墙件与防雷防坠措施。",
                    },
                    {
                        "id": "cantilever_scaffold",
                        "name": "悬挑式脚手架工程",
                        "profile": "scaffold",
                        "standards": "JGJ 130-2011、GB 55023-2022、建办质〔2021〕48号",
                        "summary": "适用于型钢悬挑梁锚固、钢丝绳卸荷、架体搭设与分段验收。",
                    },
                    {
                        "id": "unloading_platform",
                        "name": "悬挑式钢结构卸料平台工程",
                        "profile": "scaffold",
                        "standards": "JGJ 80-2016、GB 50017-2017、建办质〔2021〕48号",
                        "summary": "适用于型钢悬挑卸料平台制作、锚固安装、限载标识与安拆验收。",
                    },
                ],
            },
            {
                "id": "hoisting",
                "name": "起重吊装工程",
                "profile": "scaffold",
                "children": [
                    {
                        "id": "tower_crane",
                        "name": "塔式起重机安拆与附着工程",
                        "profile": "scaffold",
                        "standards": "JGJ 196-2010、GB/T 5031-2019",
                        "summary": "适用于塔吊基础、安装顶升、附着锚固、群塔防碰撞与拆卸。",
                    },
                ],
            },
        ],
    },
    {
        "id": "decoration_roof",
        "name": "装饰装修与屋面",
        "children": [
            {
                "id": "plaster_facade",
                "name": "抹灰与外墙饰面",
                "profile": "general",
                "children": [
                    {
                        "id": "general_plaster",
                        "name": "室内外一般抹灰工程",
                        "profile": "general",
                        "standards": "GB 50210-2018、JGJ/T 220-2010",
                        "summary": "适用于砌体/混凝土基层处理、挂网甩浆、冲筋打点与防空鼓开裂控制。",
                    },
                    {
                        "id": "roof_waterproof",
                        "name": "屋面防水与保温工程",
                        "profile": "general",
                        "standards": "GB 50345-2012、GB 50207-2012",
                        "summary": "适用于屋面找坡、防水卷材/涂膜铺贴、保温隔热与蓄水试验。",
                    },
                ],
            },
        ],
    },
]


# ---------- 2. 内置专业编制大纲范本（不入资料库，仅用于大纲生成 Prompt） ----------

MASONRY_OUTLINE_TEMPLATE = """《砌体工程专项施工方案》标准编制参考大纲（依据 GB 50203-2011、GB 50924-2014、JGJ/T 17-2020）：
1. 编制依据与适用范围（设计图纸、地质及合同文件、现行国家/行业/地方施工与验收规范、本方案适用楼栋与部位）
2. 工程概况与砌体设计参数（工程总体概况、结构形式与层高、各部位墙体材质/规格/强度等级/墙厚汇总、砌筑砂浆等级、反坎导墙与抗震构造设计要求）
3. 施工部署与进度计划（项目管理组织架构、施工流水段划分、施工顺序与工序穿插、砌体施工总进度及关键节点、垂直运输机械与劳动力配置计划）
4. 施工准备与材料进场验收（技术准备与图纸会审、现场平面布置与堆放防雨要求、砌块龄期/含水率/复试抽检、预拌/专用砂浆与拉结筋材料进场验收标准）
5. 砌体排砖排版与深化设计（门窗洞口/机电点位/剪力墙交接处排砖原则、反坎高度与顶部斜砌模数控制、构造柱/水平系梁/过梁深化布置、皮数杆制作与样板引路制度）
6. 主要施工工艺与细部节点做法（基层清理与弹线 → 厨卫/阳台混凝土反坎浇筑 → 植筋与拉结筋拉拔试验 → 砌块砌筑工艺与灰缝控制 → 构造柱/圈梁/过梁支模浇筑 → 墙顶间隙静置与斜砌塞缝 → 水电管线开槽与挂网抗裂处理）
7. 质量控制标准与实测实量管理（主控项目与一般项目验收指标、轴线位移/垂直度/表面平整度/灰缝厚度与饱满度允许偏差表、三检制与隐蔽工程验收流程、实测实量上墙制度）
8. 质量通病防治专项措施（墙体竖向/水平/斜向裂缝防治、不同材质交接处防裂挂网、门窗洞口与外墙防渗漏、卫生间返潮防渗、空鼓与瞎缝防治）
9. 成品保护与季节性施工措施（砌体边角与门窗洞口成品保护、雨季防雨防潮与砂浆稠度调整、冬期施工防冻措施、高温干燥天气养护控制）
10. 安全文明施工与绿色环保措施（高处作业与操作架安全、砌块切割与小型机具用电安全、临边洞口防护、防尘降噪与落地灰回收、现场文明施工与应急处置预案）"""

CONCRETE_OUTLINE_TEMPLATE = """《混凝土与模板支架专项施工方案》标准编制参考大纲（依据 GB 50204、JGJ 162、建办质〔2021〕48号）：
1. 编制依据与适用范围
2. 工程概况与结构设计参数（结构体系、构件截面尺寸、混凝土强度等级、支模高度与跨度、危大工程辨识）
3. 施工部署与进度计划（流水段划分、施工顺序、劳动力及泵送/吊装机械计划）
4. 施工准备与材料检验（模板/架体/钢筋/商混进场检验与复试）
5. 模板支架/钢筋/混凝土核心施工工艺与细部节点
6. 关键构造与监测要求（扫地杆/剪刀撑/连墙件、浇筑顺序、沉降与位移监测）
7. 质量验收标准与实测实量控制
8. 质量通病防治与季节性施工措施
9. 安全文明施工与绿色施工管理
10. 应急救援预案与现场处置措施"""

FOUNDATION_OUTLINE_TEMPLATE = """《地基与基础（基坑/桩基）专项施工方案》标准编制参考大纲（依据 JGJ 120、GB 50202、建办质〔2021〕48号）：
1. 编制依据与适用范围
2. 工程概况与工程地质水文条件（基坑深度、支护体系、土层分布、地下水位与周边环境）
3. 施工部署与平面布置（分区施工顺序、出土路线、工期节点、机械与人员配置）
4. 施工准备与测量放线
5. 支护/桩基/降水与土方开挖核心施工工艺
6. 基坑监测与周边建构筑物保护方案（监测点布置、频率、报警值与控制值）
7. 质量检验标准与隐蔽验收要求
8. 雨季/冬期施工及渗漏水防治措施
9. 安全文明施工与环境保护措施
10. 应急救援预案（涌水涌砂、支护变形超警、管线破坏处置）"""

SCAFFOLD_OUTLINE_TEMPLATE = """《脚手架与作业平台专项施工方案》标准编制参考大纲（依据 JGJ 130、GB 55023、建办质〔2021〕48号）：
1. 编制依据与适用范围
2. 工程概况与架体设计参数（建筑高度、搭设形式、立杆纵横距、步距、悬挑/锚固参数、危大等级）
3. 施工部署与进度计划
4. 材料选型与进场构配件检验（钢管/型钢/扣件/盘扣/钢丝绳/安全网）
5. 架体构造设计与搭设施工工艺（基础/悬挑梁安装、连墙件、剪刀撑、防护栏杆、卸料限载）
6. 验收程序、检查要点与使用期间维护管理
7. 监测监控与防雷接地措施
8. 架体拆除工艺与安全控制
9. 安全文明施工与个人防护要求
10. 应急救援预案与救援演练"""

GENERAL_OUTLINE_TEMPLATE = """《土建分部分项工程专项施工方案》标准编制参考大纲（依据 GB 50300、GB/T 50502）：
1. 编制依据与适用范围
2. 工程概况与设计技术参数
3. 施工部署与进度计划
4. 施工准备与材料进场验收
5. 深化设计与样板引路
6. 主要施工工艺流程与关键节点做法
7. 质量验收标准与过程控制
8. 质量通病防治与成品保护
9. 季节性施工与安全文明环保措施
10. 应急处置预案与保障措施"""

OUTLINE_TEMPLATES: dict[str, str] = {
    "masonry": MASONRY_OUTLINE_TEMPLATE,
    "concrete": CONCRETE_OUTLINE_TEMPLATE,
    "foundation": FOUNDATION_OUTLINE_TEMPLATE,
    "scaffold": SCAFFOLD_OUTLINE_TEMPLATE,
    "general": GENERAL_OUTLINE_TEMPLATE,
}


# ---------- 3. 各专业固定 truth_base 核心事实字段（程序强校验，缺则填 null） ----------

TRUTH_BASE_SCHEMAS: dict[str, list[tuple[str, str]]] = {
    "masonry": [
        ("project_overview", "工程名称、建设地点、结构形式、总建筑面积、地上地下层数及标准层层高"),
        ("masonry_materials", "砌块/砖的品种、强度等级、干密度等级、规格尺寸（如蒸压加气混凝土砌块 A3.5/B06、烧结多孔砖 MU10 等）"),
        ("mortar_specs", "砌筑砂浆品种、强度等级及配套界面剂/粘结剂（如专用薄层粘结砂浆 M5.0、预拌砂浆 Mb5.0 等）"),
        ("wall_thickness_and_positions", "各部位墙体厚度与对应材料（外墙、分户墙、内隔墙、厨卫及管井墙厚度）"),
        ("curb_and_waterproof", "厨卫/阳台/屋面混凝土反坎（导墙）高度、宽度与混凝土强度等级"),
        ("tie_bars_and_mesh", "拉结筋直径、间距、长度、植筋锚固深度及拉拔检测要求，防裂耐碱玻纤网/钢丝网规格与搭接宽度"),
        ("structural_columns_and_beams", "构造柱、水平系梁（圈梁）、过梁的设置条件、截面尺寸、配筋规格与混凝土强度等级"),
        ("top_sealing_and_gaps", "墙顶留缝高度、静置间隔时间（如砌筑完成 ≥14 天）、顶砖斜砌角度或发泡塞缝构造要求"),
        ("applicable_standards", "本项目明确执行的国家、行业及地方砌体施工与验收标准规范编号及名称"),
        ("schedule_and_zones", "砌体工程施工总工期、计划开竣工日期及流水段划分"),
        ("quality_targets_and_tolerances", "工程质量目标及灰缝厚度、垂直度、平整度等关键实测实量允许偏差指标"),
        ("equipment_and_labor", "主要垂直运输机械（施工电梯/物料提升机）、砌块切割机等机具配置及劳动力计划"),
    ],
    "concrete": [
        ("project_overview", "工程名称、建设地点、结构体系、建筑面积、层数及层高"),
        ("concrete_grades", "各部位混凝土强度等级、抗渗等级及特殊性能要求"),
        ("rebar_specs", "主要钢筋牌号、直径范围及连接方式（机械连接/焊接/绑扎）"),
        ("member_dimensions", "核心梁、板、柱、剪力墙最大截面尺寸及最大跨度"),
        ("support_system", "模板类型及支撑架体系选型（盘扣/扣件）、立杆纵横距、步距及最大支模高度"),
        ("load_and_safety", "施工荷载取值、危大/超危大工程等级判定及专家论证要求"),
        ("pouring_and_curing", "混凝土浇筑方式、分层厚度、测温控温及养护周期要求"),
        ("applicable_standards", "本项目明确执行的混凝土及模板支架规范编号与名称"),
        ("schedule_and_zones", "施工总工期、流水段划分及关键节点日期"),
        ("equipment_and_labor", "泵车/地泵/塔吊型号及劳动力配置"),
    ],
    "foundation": [
        ("project_overview", "工程名称、建设地点、基坑面积、周长、开挖深度及安全等级"),
        ("geology_hydrology", "场地主要土层分布、承载力特征值及地下水位埋深"),
        ("support_and_pile", "支护结构形式、桩径/桩长/桩间距、内支撑或锚索布置参数"),
        ("dewatering_plan", "降水井/截水帷幕类型、井深、间距及水位控制目标"),
        ("excavation_sequence", "土方分层分块开挖厚度、出土路线及放坡坡度"),
        ("monitoring_thresholds", "基坑监测项目、监测频率、水平/竖向位移报警值与控制值"),
        ("surrounding_env", "基坑周边建构筑物、道路及地下管线距离与保护要求"),
        ("applicable_standards", "本项目明确执行的基坑/桩基/防水规范编号与名称"),
        ("schedule_and_zones", "基础施工工期节点及分区顺序"),
        ("equipment_and_labor", "主要钻机/挖机/降水泵型号及人员配置"),
    ],
    "scaffold": [
        ("project_overview", "工程名称、建筑高度、结构形式及架体搭设范围"),
        ("scaffold_type_and_height", "脚手架/作业平台类型、搭设总高度、悬挑分段高度及危大等级"),
        ("geometric_params", "立杆纵距、横距、步距、架体宽度及作业层荷载限值"),
        ("anchoring_and_ties", "悬挑型钢规格与锚固长度、钢丝绳规格、连墙件间距与设置方式"),
        ("material_specs", "钢管/盘扣/型钢/扣件/脚手板/安全网材质规格及壁厚要求"),
        ("safety_and_lightning", "防护栏杆高度、踢脚板、安全平网及防雷接地电阻要求"),
        ("applicable_standards", "本项目明确执行的脚手架与高处作业安全规范编号与名称"),
        ("schedule_and_zones", "搭设与拆除工期节点及施工分区"),
        ("equipment_and_labor", "主要吊装机具及架子工持证配置计划"),
    ],
    "general": [
        ("project_overview", "工程名称、建设地点、建筑面积、结构形式、层数与层高"),
        ("design_parameters", "本分项工程核心设计构造参数、厚度、尺寸与荷载要求"),
        ("material_specs", "主要材料品种、规格型号、强度等级及进场复试要求"),
        ("key_process_params", "核心施工工艺参数、养护/静置周期及关键节点做法"),
        ("quality_standards", "工程质量目标、主控项目及关键实测实量允许偏差指标"),
        ("applicable_standards", "本项目明确执行的国家、行业及地方标准规范编号与名称"),
        ("schedule_and_zones", "施工工期、关键节点日期及施工流水段划分"),
        ("equipment_and_labor", "主要施工机械设备型号及劳动力组织计划"),
        ("safety_and_env", "关键危险源管控、安全防护及绿色文明施工指标"),
    ],
}


def resolve_engineering_item(div1: str, div2: str, div3: str) -> dict:
    """按三级名称或 ID 解析分部分项条目，返回 profile、标准规范、范本和 truth_base 字段定义。"""
    for d1 in ENGINEERING_TREE:
        if d1["id"] == div1 or d1["name"] == div1:
            for d2 in d1.get("children", []):
                if d2["id"] == div2 or d2["name"] == div2:
                    for d3 in d2.get("children", []):
                        if d3["id"] == div3 or d3["name"] == div3:
                            profile = d3.get("profile") or d2.get("profile") or "general"
                            return {
                                "div1": d1["name"],
                                "div2": d2["name"],
                                "div3": d3["name"],
                                "path": f"{d1['name']} / {d2['name']} / {d3['name']}",
                                "profile": profile,
                                "standards": d3.get("standards") or "",
                                "summary": d3.get("summary") or "",
                                "template": OUTLINE_TEMPLATES.get(profile, GENERAL_OUTLINE_TEMPLATE),
                                "truthFields": TRUTH_BASE_SCHEMAS.get(profile, TRUTH_BASE_SCHEMAS["general"]),
                            }
    # 兜底：允许自定义名称，若含「砌体/砌块/砖」自动套用砌体专业配置
    joined = f"{div1} {div2} {div3}"
    profile = "masonry" if any(k in joined for k in ("砌体", "砌块", "砖", "填充墙")) else "general"
    return {
        "div1": div1 or "主体结构",
        "div2": div2 or "砌体结构",
        "div3": div3 or "蒸压加气混凝土砌块填充墙砌体工程",
        "path": f"{div1 or '主体结构'} / {div2 or '砌体结构'} / {div3 or '砌体工程'}",
        "profile": profile,
        "standards": "GB 50203-2011、GB 50924-2014" if profile == "masonry" else "GB 50300",
        "summary": "",
        "template": OUTLINE_TEMPLATES[profile],
        "truthFields": TRUTH_BASE_SCHEMAS[profile],
    }
