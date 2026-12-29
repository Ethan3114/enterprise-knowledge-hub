"use strict";
/* 定制应用专属工作区：土建施工方案生成（GB 50300 三级分部分项 + PRD V2.2 五步人机闭环） */
(function () {
  const H = window.__hub;
  if (!H) return;
  const k = H.React;
  const n = H.jsx;

  const STATUS_META = {
    outline: { label: "待确认大纲", tone: "blue" },
    writing: { label: "写作中", tone: "orange" },
    paused: { label: "已暂停", tone: "red" },
    done: { label: "已完成", tone: "green" },
    failed: { label: "失败", tone: "red" },
  };
  const CH_STATUS = {
    pending: { label: "等待", tone: "" },
    writing: { label: "写作中", tone: "blue" },
    compressing: { label: "压缩中", tone: "blue" },
    auditing: { label: "审计中", tone: "purple" },
    rewriting: { label: "重写中", tone: "orange" },
    passed: { label: "通过", tone: "green" },
    manual: { label: "待人工", tone: "red" },
    failed: { label: "失败", tone: "red" },
  };
  const STEP_LABELS = {
    outline: "大纲生成",
    truth_base: "关键事实提炼",
    write: "章节初稿",
    compress: "字数压缩",
    audit: "技术审计",
    rewrite: "定点重写",
  };

  function fmtSize(b) {
    const v = Number(b || 0);
    if (v < 1024) return v + " B";
    if (v < 1048576) return (v / 1024).toFixed(1) + " KB";
    return (v / 1048576).toFixed(2) + " MB";
  }

  function renderHighlightedBody(text, criticalIssues) {
    const str = String(text || "");
    if (!str) return n.jsx("span", { className: "faint", children: "（本章暂无内容）" });
    const critQuotes = (criticalIssues || [])
      .filter((x) => x.severity === "CRITICAL" && x.quote && x.quote.length >= 4)
      .map((x) => ({
        quote: x.quote,
        tip: "应为：" + (x.expected || "见项目资料") + "（依据：" + (x.basisFile || "项目资料") + "）",
      }));

    // 先高亮 CRITICAL 原句，再高亮 [待补充：...]
    let segments = [{ kind: "text", text: str }];
    critQuotes.forEach((cq) => {
      const next = [];
      segments.forEach((seg) => {
        if (seg.kind !== "text") { next.push(seg); return; }
        const idx = seg.text.indexOf(cq.quote);
        if (idx < 0) { next.push(seg); return; }
        if (idx > 0) next.push({ kind: "text", text: seg.text.slice(0, idx) });
        next.push({ kind: "critical", text: cq.quote, tip: cq.tip });
        if (idx + cq.quote.length < seg.text.length) next.push({ kind: "text", text: seg.text.slice(idx + cq.quote.length) });
      });
      segments = next;
    });

    const out = [];
    let keyIdx = 0;
    segments.forEach((seg) => {
      if (seg.kind === "critical") {
        out.push(n.jsx("span", { className: "civil-hl-critical", title: seg.tip, children: seg.text }, "c" + (keyIdx++)));
        return;
      }
      const parts = seg.text.split(/(\[待补充(?:[：:][^\]]+)?\])/g);
      parts.forEach((p) => {
        if (!p) return;
        if (/^\[待补充(?:[：:][^\]]+)?\]$/.test(p)) {
          out.push(n.jsx("span", { className: "civil-hl-missing", children: p }, "m" + (keyIdx++)));
        } else {
          out.push(n.jsx("span", { children: p }, "t" + (keyIdx++)));
        }
      });
    });
    return out;
  }

  /* ---------- 运行日志弹窗 ---------- */
  function CivilLogsModal({ planId, onClose }) {
    const [logs, setLogs] = k.useState([]);
    const [loading, setLoading] = k.useState(true);
    const [openId, setOpenId] = k.useState("");
    k.useEffect(() => {
      let alive = true;
      H.hubApi("GET", "/custom/civil/plans/" + encodeURIComponent(planId) + "/logs")
        .then((res) => { if (alive) setLogs(Array.isArray(res) ? res : []); })
        .catch(() => {})
        .finally(() => { if (alive) setLoading(false); });
      return () => { alive = false; };
    }, [planId]);

    return n.jsx("div", {
      className: "hub-var-mask",
      onMouseDown: (e) => { if (e.target === e.currentTarget) onClose(); },
      children: n.jsxs("div", { className: "hub-var-modal is-wide", style: { width: "min(960px, calc(100vw - 32px))" }, children: [
        n.jsxs("div", { className: "hub-var-title", children: [
          n.jsx("span", { children: "模型调用运行日志（共 " + logs.length + " 条）" }),
          n.jsx("button", { type: "button", className: "btn sm ghost", onClick: onClose, children: "关闭" }),
        ] }),
        n.jsx("div", { className: "hub-var-body", children: loading
          ? n.jsx("p", { className: "faint", children: "正在读取日志…" })
          : !logs.length
            ? n.jsx("div", { className: "hub-empty-box", children: "暂无模型调用记录。" })
            : logs.map((lg) => {
                const open = openId === lg.id;
                return n.jsxs("div", { className: "hub-trace-card", onClick: () => setOpenId(open ? "" : lg.id), children: [
                  n.jsxs("div", { className: "row", style: { gap: 8, flexWrap: "wrap" }, children: [
                    n.jsx("span", { className: "tag " + (lg.status === "ok" ? "green" : "red"), children: lg.status === "ok" ? "成功" : "失败" }),
                    n.jsx("strong", { style: { fontSize: 13 }, children: (STEP_LABELS[lg.step] || lg.step) + (lg.chapterId ? " · 第 " + lg.chapterId + " 章" : "") }),
                    n.jsx("span", { className: "faint", children: "第 " + lg.attempt + " 次 · " + (lg.modelName || "") + " · " + lg.durationMs + "ms" }),
                    n.jsx("span", { className: "grow" }),
                    n.jsx("span", { className: "faint", children: String(lg.createdAt || "").replace("T", " ").slice(0, 19) }),
                  ] }),
                  lg.error ? n.jsx("div", { style: { color: "#d92d20", fontSize: 12, marginTop: 4 }, children: lg.error }) : null,
                  open ? n.jsxs("div", { style: { marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }, onClick: (e) => e.stopPropagation(), children: [
                    n.jsx("div", { className: "faint", children: "完整输入 Prompt" }),
                    n.jsx("pre", { className: "hub-pre", style: { maxHeight: 200 }, children: lg.promptText }),
                    n.jsx("div", { className: "faint", children: "完整输出 Response" }),
                    n.jsx("pre", { className: "hub-pre", style: { maxHeight: 220 }, children: lg.responseText || "（空）" }),
                  ] }) : null,
                ] }, lg.id);
              }),
        }),
      ] }),
    });
  }

  /* ---------- 主工作区组件 ---------- */
  function HubCivilPlanApp() {
    const params = H.useParams();
    const navigate = H.useNavigate();
    const appId = params.appId || "";

    const [app, setApp] = k.useState(null);
    const [catalog, setCatalog] = k.useState({ tree: [], defaults: {} });
    const [kbs, setKbs] = k.useState([]);
    const [models, setModels] = k.useState([]);
    const [docs, setDocs] = k.useState([]);
    const [plans, setPlans] = k.useState([]);
    const [view, setView] = k.useState("list"); // list | docs | settings | create | outline | writing | review
    const [activePlan, setActivePlan] = k.useState(null);
    const [activeChapterId, setActiveChapterId] = k.useState(1);
    const [editMode, setEditMode] = k.useState(false);
    const [editDraft, setEditDraft] = k.useState("");
    const [showLogs, setShowLogs] = k.useState(false);
    const [showRefs, setShowRefs] = k.useState(false);
    const [showAllMissing, setShowAllMissing] = k.useState(false);
    const [busy, setBusy] = k.useState(false);
    const [uploading, setUploading] = k.useState(false);
    const [msg, setMsg] = k.useState("");
    const [err, setErr] = k.useState("");

    // 创建方案表单状态
    const [div1, setDiv1] = k.useState("主体结构");
    const [div2, setDiv2] = k.useState("砌体结构");
    const [div3, setDiv3] = k.useState("蒸压加气混凝土砌块填充墙砌体工程");
    const [titleIn, setTitleIn] = k.useState("");
    const [wordsIn, setWordsIn] = k.useState(12000);
    const [reqIn, setReqIn] = k.useState("");
    const [selKbs, setSelKbs] = k.useState([]);
    const [selModel, setSelModel] = k.useState("");

    // 大纲编辑态
    const [outlineRows, setOutlineRows] = k.useState([]);

    const toast = (text) => {
      setMsg(text);
      setTimeout(() => setMsg((cur) => (cur === text ? "" : cur)), 2800);
    };

    const reloadDocs = async () => {
      const res = await H.hubTry("/custom/civil/apps/" + encodeURIComponent(appId) + "/docs");
      if (res.ok && Array.isArray(res.data)) setDocs(res.data);
    };
    const reloadPlans = async () => {
      const res = await H.hubTry("/custom/civil/apps/" + encodeURIComponent(appId) + "/plans");
      if (res.ok && Array.isArray(res.data)) setPlans(res.data);
    };

    const openPlan = async (planId, preferredView) => {
      setErr("");
      setEditMode(false);
      setShowRefs(false);
      try {
        const d = await H.hubApi("GET", "/custom/civil/plans/" + encodeURIComponent(planId));
        setActivePlan(d);
        setOutlineRows((d.outline || []).map((x) => ({
          chapter_id: x.chapter_id,
          title: x.title || "",
          key_points: Array.isArray(x.key_points) ? x.key_points.join("\n") : "",
          data_needed: Array.isArray(x.data_needed) ? x.data_needed.join("、") : "",
          suggested_words: Number(x.suggested_words || 1200),
        })));
        if (preferredView) {
          setView(preferredView);
        } else if (d.status === "done") {
          setActiveChapterId((d.chapters && d.chapters[0] && d.chapters[0].chapterId) || 1);
          setView("review");
        } else if (d.status === "writing" || d.status === "paused") {
          setView("writing");
        } else {
          setView("outline");
        }
      } catch (e) {
        setErr(e.message || "加载方案失败");
      }
    };

    k.useEffect(() => {
      if (!appId) return undefined;
      let alive = true;
      Promise.all([
        H.hubTry("/apps/" + encodeURIComponent(appId)),
        H.hubTry("/custom/civil/catalog"),
        H.hubTry("/knowledge-bases"),
        H.hubModels(),
        H.hubTry("/custom/civil/apps/" + encodeURIComponent(appId) + "/docs"),
        H.hubTry("/custom/civil/apps/" + encodeURIComponent(appId) + "/plans"),
      ]).then(([aRes, cRes, kbRes, mList, dRes, pRes]) => {
        if (!alive) return;
        if (aRes.ok && aRes.data) {
          setApp(aRes.data);
          const dr = aRes.data.draft || {};
          if (Array.isArray(dr.knowledgeBaseIds)) setSelKbs(dr.knowledgeBaseIds);
          if (dr.model && dr.model.modelConfigId) setSelModel(dr.model.modelConfigId);
        }
        if (cRes.ok && cRes.data) setCatalog(cRes.data);
        if (kbRes.ok && Array.isArray(kbRes.data)) setKbs(kbRes.data);
        if (Array.isArray(mList)) {
          setModels(mList);
          setSelModel((cur) => cur || (mList[0] && mList[0].id) || "");
        }
        if (dRes.ok && Array.isArray(dRes.data)) setDocs(dRes.data);
        if (pRes.ok && Array.isArray(pRes.data)) setPlans(pRes.data);
      });
      return () => { alive = false; };
    }, [appId]);

    // 轮询：写作长任务每 3 秒查进度；资料库有 processing（MinerU 精洗中）时每 3 秒查状态
    k.useEffect(() => {
      if (view !== "writing" || !activePlan || !activePlan.id) return undefined;
      if (activePlan.status !== "writing" && !activePlan.isRunning) return undefined;
      const timer = window.setInterval(async () => {
        const res = await H.hubTry("/custom/civil/plans/" + encodeURIComponent(activePlan.id));
        if (!res.ok || !res.data) return;
        setActivePlan(res.data);
        if (res.data.status === "done") {
          setActiveChapterId((res.data.chapters && res.data.chapters[0] && res.data.chapters[0].chapterId) || 1);
          setView("review");
          reloadPlans();
          toast("全文写作完成！");
        } else if (res.data.status === "paused" || res.data.status === "failed") {
          reloadPlans();
        }
      }, 3000);
      return () => window.clearInterval(timer);
    }, [view, activePlan && activePlan.id, activePlan && activePlan.status, activePlan && activePlan.isRunning]);

    k.useEffect(() => {
      if (view !== "docs") return undefined;
      if (!docs.some((d) => d.status === "processing")) return undefined;
      const timer = window.setInterval(() => { reloadDocs(); }, 3000);
      return () => window.clearInterval(timer);
    }, [view, docs]);

    // 三级联动树节点计算
    const tree = catalog.tree || [];
    const curD1 = tree.find((x) => x.name === div1) || tree[0] || { children: [] };
    const curD2List = curD1.children || [];
    const curD2 = curD2List.find((x) => x.name === div2) || curD2List[0] || { children: [] };
    const curD3List = curD2.children || [];
    const curD3 = curD3List.find((x) => x.name === div3) || curD3List[0] || null;

    const pickD1 = (item) => {
      setDiv1(item.name);
      const d2 = (item.children || [])[0];
      if (d2) {
        setDiv2(d2.name);
        const d3 = (d2.children || [])[0];
        if (d3) setDiv3(d3.name);
      }
    };
    const pickD2 = (item) => {
      setDiv2(item.name);
      const d3 = (item.children || [])[0];
      if (d3) setDiv3(d3.name);
    };

    const uploadDocs = async (fileList) => {
      const arr = Array.from(fileList || []);
      if (!arr.length) return;
      setUploading(true);
      setErr("");
      try {
        for (const f of arr) {
          const fd = new FormData();
          fd.append("file", f);
          const res = await fetch("/api/custom/civil/apps/" + encodeURIComponent(appId) + "/docs", {
            method: "POST", credentials: "same-origin", body: fd,
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.detail || ("上传失败：" + f.name));
        }
        await reloadDocs();
        toast("已上传 " + arr.length + " 份项目资料");
      } catch (e) {
        setErr(e.message || "上传失败");
      } finally {
        setUploading(false);
      }
    };

    const runMineruOnDoc = async (doc) => {
      setErr("");
      try {
        await H.hubApi("POST", "/custom/civil/apps/" + encodeURIComponent(appId) + "/docs/" + encodeURIComponent(doc.id) + "/mineru", {});
        await reloadDocs();
        toast("已启动 MinerU 精洗解析「" + doc.filename + "」");
      } catch (e) {
        setErr(e.message || "启动 MinerU 精洗失败");
      }
    };

    const removeDoc = async (doc) => {
      if (!window.confirm("确定删除资料「" + doc.filename + "」？")) return;
      try {
        await H.hubApi("DELETE", "/custom/civil/apps/" + encodeURIComponent(appId) + "/docs/" + encodeURIComponent(doc.id));
        await reloadDocs();
      } catch (e) { setErr(e.message || "删除失败"); }
    };

    const saveBaseSettings = async () => {
      setBusy(true); setErr("");
      try {
        await H.hubApi("PUT", "/custom/civil/apps/" + encodeURIComponent(appId) + "/settings", {
          modelConfigId: selModel || null,
          kbIds: selKbs,
        });
        toast("底座配置已保存");
      } catch (e) { setErr(e.message || "保存失败"); }
      finally { setBusy(false); }
    };

    const submitCreatePlan = async (ev) => {
      ev.preventDefault();
      setErr("");
      const t = titleIn.trim();
      if (!t) { setErr("请填写方案标题"); return; }
      const tw = Number(wordsIn || 0);
      if (tw < 2000 || tw > 18000) { setErr("全文不能超过 2 万字，目标字数需在 2,000 至 18,000 之间"); return; }
      setBusy(true);
      try {
        const created = await H.hubApi("POST", "/custom/civil/apps/" + encodeURIComponent(appId) + "/plans", {
          title: t,
          div1: curD1.name || div1,
          div2: curD2.name || div2,
          div3: (curD3 && curD3.name) || div3,
          targetWords: tw,
          requirements: reqIn,
          kbIds: selKbs,
          modelConfigId: selModel || null,
        });
        await reloadPlans();
        setTitleIn("");
        setReqIn("");
        await openPlan(created.id, "outline");
        toast("已创建方案，请点击「生成大纲」");
      } catch (e) {
        setErr(e.message || "创建方案失败");
      } finally {
        setBusy(false);
      }
    };

    const doGenerateOutline = async () => {
      if (!activePlan) return;
      setBusy(true); setErr("");
      try {
        const updated = await H.hubApi("POST", "/custom/civil/plans/" + encodeURIComponent(activePlan.id) + "/outline/generate", {});
        setActivePlan(updated);
        setOutlineRows((updated.outline || []).map((x) => ({
          chapter_id: x.chapter_id,
          title: x.title || "",
          key_points: Array.isArray(x.key_points) ? x.key_points.join("\n") : "",
          data_needed: Array.isArray(x.data_needed) ? x.data_needed.join("、") : "",
          suggested_words: Number(x.suggested_words || 1200),
        })));
        toast("大纲已生成（共 " + (updated.outline || []).length + " 章）");
      } catch (e) {
        setErr(e.message || "生成大纲失败");
      } finally {
        setBusy(false);
      }
    };

    const outlineWordSum = outlineRows.reduce((acc, r) => acc + (Number(r.suggested_words) || 0), 0);

    const doSaveOutline = async () => {
      if (!activePlan) return null;
      if (!outlineRows.length) { setErr("大纲至少保留 1 章"); return null; }
      if (outlineWordSum > 18000) { setErr("大纲建议字数合计超过 18,000，全文不能超过 2 万字"); return null; }
      const payload = outlineRows.map((r, i) => ({
        chapter_id: i + 1,
        title: r.title,
        key_points: r.key_points,
        data_needed: r.data_needed,
        suggested_words: Number(r.suggested_words) || 1000,
      }));
      const updated = await H.hubApi("PUT", "/custom/civil/plans/" + encodeURIComponent(activePlan.id) + "/outline", { outline: payload });
      setActivePlan(updated);
      return updated;
    };

    const doStartWriting = async () => {
      if (!activePlan) return;
      setBusy(true); setErr("");
      try {
        if (view === "outline") {
          const saved = await doSaveOutline();
          if (!saved) { setBusy(false); return; }
        }
        const started = await H.hubApi("POST", "/custom/civil/plans/" + encodeURIComponent(activePlan.id) + "/write", {});
        setActivePlan(started);
        setView("writing");
        reloadPlans();
      } catch (e) {
        setErr(e.message || "启动写作失败");
      } finally {
        setBusy(false);
      }
    };

    const doSaveChapter = async () => {
      if (!activePlan) return;
      setBusy(true); setErr("");
      try {
        const updated = await H.hubApi(
          "PUT",
          "/custom/civil/plans/" + encodeURIComponent(activePlan.id) + "/chapters/" + encodeURIComponent(activeChapterId),
          { body: editDraft }
        );
        setActivePlan(updated);
        setEditMode(false);
        toast("本章已保存");
      } catch (e) {
        setErr(e.message || "保存失败");
      } finally {
        setBusy(false);
      }
    };

    const removePlan = async (ev, plan) => {
      ev.stopPropagation();
      if (!window.confirm("确定删除施工方案「" + plan.title + "」？")) return;
      try {
        await H.hubApi("DELETE", "/custom/civil/apps/" + encodeURIComponent(appId) + "/plans/" + encodeURIComponent(plan.id));
        await reloadPlans();
        toast("已删除方案");
      } catch (e) { setErr(e.message || "删除失败"); }
    };

    const readyDocsCount = docs.filter((d) => d.status === "ready").length;
    const activeChapter = activePlan && (activePlan.chapters || []).find((c) => c.chapterId === activeChapterId) || (activePlan && activePlan.chapters && activePlan.chapters[0]) || null;

    return n.jsxs("div", { className: "civil-shell", "data-custom-app": "civil_plan", children: [
      /* 顶部导航栏 */
      n.jsxs("div", { className: "civil-topbar", children: [
        n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => navigate("/apps"), children: "← 应用列表" }),
        n.jsx("strong", { style: { fontSize: 15 }, children: (app && app.name) || "土建施工方案生成" }),
        n.jsx("span", { className: "tag teal", children: "定制应用 · 土建工程" }),
        n.jsxs("div", { className: "seg", style: { marginLeft: 8 }, children: [
          n.jsx("button", { type: "button", className: (view === "list" || view === "outline" || view === "writing" || view === "review") ? "active" : "", onClick: () => { setView("list"); reloadPlans(); }, children: "方案列表 (" + plans.length + ")" }),
          n.jsx("button", { type: "button", className: view === "docs" ? "active" : "", onClick: () => { setView("docs"); reloadDocs(); }, children: "项目资料库 (" + readyDocsCount + "/" + docs.length + ")" }),
          n.jsx("button", { type: "button", className: view === "settings" ? "active" : "", onClick: () => setView("settings"), children: "底座设置" }),
        ] }),
        n.jsx("span", { className: "grow" }),
        msg ? n.jsx("span", { className: "tag green", children: msg }) : null,
        n.jsx("button", {
          type: "button",
          className: "btn sm primary",
          onClick: () => {
            setErr("");
            if (!titleIn && curD3) setTitleIn("XX工程" + curD3.name + "专项施工方案");
            setView("create");
          },
          children: "+ 创建施工方案",
        }),
      ] }),

      n.jsx("div", { className: "civil-main", children: n.jsxs("div", { className: "civil-wrap", children: [
        err ? n.jsx("div", { className: "hub-err", children: err }) : null,

        /* ===== 视图 1：方案列表 ===== */
        view === "list" ? n.jsxs(n.Fragment, { children: [
          n.jsxs("div", { className: "civil-card row", style: { gap: 16, flexWrap: "wrap", background: "linear-gradient(135deg, #f5f8ff, #f0fdf9)" }, children: [
            n.jsxs("div", { className: "grow", children: [
              n.jsx("strong", { style: { fontSize: 16 }, children: "土建分部分项工程专项施工方案工作台" }),
              n.jsx("p", { className: "muted", style: { margin: "4px 0 0", fontSize: 13 }, children: "基于 GB 50300 三级分部分项体系 + 双源资料融合（项目资料 MinerU 精洗 + 平台规范库）+ 关键参数锁定与逐章审计重写，严控数字一致性与全文字数（< 2 万字）。" }),
            ] }),
            n.jsxs("div", { className: "row", style: { gap: 8 }, children: [
              n.jsx("button", { type: "button", className: "btn sm", onClick: () => setView("docs"), children: "管理项目资料 (" + readyDocsCount + ")" }),
              n.jsx("button", { type: "button", className: "btn sm primary", onClick: () => { setErr(""); setTitleIn("XX项目" + ((curD3 && curD3.name) || "砌体工程") + "专项施工方案"); setView("create"); }, children: "+ 创建新方案" }),
            ] }),
          ] }),
          !plans.length
            ? n.jsxs("div", { className: "civil-card", style: { textAlign: "center", padding: "48px 20px" }, children: [
                n.jsx("p", { style: { fontSize: 15, fontWeight: 600, marginBottom: 6 }, children: "还没有创建施工方案" }),
                n.jsx("p", { className: "faint", style: { marginBottom: 16 }, children: "建议先在「项目资料库」上传设计总说明/图纸/合同（支持 MinerU 精洗），再创建方案生成大纲与全文。" }),
                n.jsxs("div", { className: "row", style: { justifyContent: "center", gap: 10 }, children: [
                  n.jsx("button", { type: "button", className: "btn", onClick: () => setView("docs"), children: "上传项目资料" }),
                  n.jsx("button", { type: "button", className: "btn primary", onClick: () => { setTitleIn("XX项目蒸压加气混凝土砌块填充墙砌体工程专项施工方案"); setView("create"); }, children: "创建第一份方案" }),
                ] }),
              ] })
            : n.jsx("div", { className: "civil-plan-grid", children: plans.map((p) => {
                const sm = STATUS_META[p.status] || { label: p.status, tone: "" };
                return n.jsxs("div", { className: "civil-plan-card", onClick: () => openPlan(p.id), children: [
                  n.jsxs("div", { className: "row", style: { alignItems: "flex-start", gap: 8 }, children: [
                    n.jsx("strong", { style: { fontSize: 15, flex: 1 }, children: p.title }),
                    n.jsx("span", { className: "tag " + sm.tone, children: sm.label }),
                  ] }),
                  n.jsx("div", { className: "faint", style: { fontSize: 12 }, children: p.engineeringPath }),
                  n.jsxs("div", { className: "row faint", style: { fontSize: 12, marginTop: "auto", paddingTop: 6, borderTop: "1px solid #f2f4f7" }, children: [
                    n.jsx("span", { children: "目标 " + Number(p.targetWords || 0).toLocaleString() + " 字" }),
                    p.totalChapters ? n.jsx("span", { children: "· 进度 " + p.doneChapters + "/" + p.totalChapters + " 章" }) : null,
                    p.manualChapters ? n.jsx("span", { style: { color: "#d92d20" }, children: "· " + p.manualChapters + " 章待人工" }) : null,
                    n.jsx("span", { className: "grow" }),
                    n.jsx("button", { type: "button", className: "btn sm ghost danger", style: { height: 22, padding: "0 6px" }, onClick: (ev) => removePlan(ev, p), children: "删除" }),
                  ] }),
                ] }, p.id);
              }) }),
        ] }) : null,

        /* ===== 视图 2：项目资料库 ===== */
        view === "docs" ? n.jsxs("div", { className: "civil-card", children: [
          n.jsxs("div", { className: "row", style: { justifyContent: "space-between", marginBottom: 14 }, children: [
            n.jsxs("div", { children: [
              n.jsx("strong", { style: { fontSize: 15 }, children: "本项目专属资料库" }),
              n.jsx("div", { className: "faint", children: "上传本项目设计总说明、地勘报告、合同、图纸会审纪要等（支持 PDF / .docx / .md / .txt，单文件 ≤ 100MB）。扫描件或复杂表格 PDF 可一键走「MinerU 精洗」。" }),
            ] }),
            n.jsxs("label", { className: "btn sm primary", style: { cursor: uploading ? "wait" : "pointer" }, children: [
              uploading ? "上传解析中…" : "+ 上传项目资料",
              n.jsx("input", { type: "file", multiple: true, accept: ".pdf,.docx,.md,.txt", style: { display: "none" }, disabled: uploading, onChange: (e) => { uploadDocs(e.target.files); e.target.value = ""; } }),
            ] }),
          ] }),
          !docs.length
            ? n.jsx("div", { className: "hub-empty-box", children: "项目资料库还是空的，点击右上角上传本项目资料（或稍后在创建方案时直接挂载平台已有规范知识库）。" })
            : n.jsxs("table", { className: "table", children: [
                n.jsx("thead", { children: n.jsxs("tr", { children: [
                  n.jsx("th", { children: "文件名" }),
                  n.jsx("th", { children: "大小" }),
                  n.jsx("th", { children: "解析方式" }),
                  n.jsx("th", { children: "状态" }),
                  n.jsx("th", { children: "操作" }),
                ] }) }),
                n.jsx("tbody", { children: docs.map((d) => n.jsxs("tr", { children: [
                  n.jsxs("td", { children: [
                    n.jsx("strong", { style: { fontSize: 13 }, children: d.filename }),
                    d.error ? n.jsx("div", { style: { fontSize: 11, color: d.status === "no_text" ? "#b54708" : "#d92d20", marginTop: 2 }, children: d.error }) : null,
                  ] }),
                  n.jsx("td", { className: "faint", children: fmtSize(d.size) }),
                  n.jsx("td", { children: n.jsx("span", { className: "tag", children: d.parseMode === "mineru" ? "MinerU 精洗" : "快速提取" }) }),
                  n.jsx("td", { children: d.status === "ready"
                    ? n.jsx("span", { className: "tag green", children: "可用（切成 " + d.chunkCount + " 段）" })
                    : d.status === "processing"
                      ? n.jsx("span", { className: "tag blue", children: "MinerU 精洗中…" })
                      : d.status === "no_text"
                        ? n.jsx("span", { className: "tag orange", children: "无文字，检索不到" })
                        : n.jsx("span", { className: "tag red", children: "失败" }) }),
                  n.jsx("td", { children: n.jsxs("div", { className: "row", style: { gap: 6 }, children: [
                    d.canMineru && d.status !== "processing"
                      ? n.jsx("button", { type: "button", className: "btn sm", onClick: () => runMineruOnDoc(d), children: "MinerU 精洗" })
                      : null,
                    n.jsx("button", { type: "button", className: "btn sm ghost danger", onClick: () => removeDoc(d), children: "删除" }),
                  ] }) }),
                ] }, d.id)) }),
              ] }),
        ] }) : null,

        /* ===== 视图 3：底座设置 ===== */
        view === "settings" ? n.jsxs("div", { className: "civil-card", style: { maxWidth: 680 }, children: [
          n.jsx("strong", { style: { fontSize: 15, display: "block", marginBottom: 4 }, children: "平台底座能力配置" }),
          n.jsx("p", { className: "faint", style: { marginBottom: 16 }, children: "直接复用平台已接入的模型供应商、企业规范知识库与 MinerU 服务账号，无需单独配置密钥。" }),
          n.jsxs("div", { className: "hub-var-group", style: { marginBottom: 14 }, children: [
            n.jsx("label", { className: "hub-var-label", children: "默认写作与审计模型" }),
            n.jsxs("select", { className: "hub-var-select", value: selModel, onChange: (e) => setSelModel(e.target.value), children: [
              n.jsx("option", { value: "", children: "自动选用平台首个可用 LLM" }),
              models.map((m) => n.jsx("option", { value: m.id, children: m.name }, m.id)),
            ] }),
          ] }),
          n.jsxs("div", { className: "hub-var-group", style: { marginBottom: 16 }, children: [
            n.jsx("label", { className: "hub-var-label", children: "默认挂载的平台知识库（如企业施工规范库）" }),
            !kbs.length ? n.jsx("p", { className: "faint", children: "平台暂无知识库，可前往左侧「知识库」创建规范库。" })
              : n.jsx("div", { className: "col", style: { gap: 6 }, children: kbs.map((kb) => n.jsxs("label", { className: "hub-var-check-row", children: [
                  n.jsx("input", {
                    type: "checkbox",
                    checked: selKbs.includes(kb.id),
                    onChange: (e) => setSelKbs((prev) => e.target.checked ? prev.concat([kb.id]) : prev.filter((x) => x !== kb.id)),
                  }),
                  kb.name + "（" + (kb.documentCount || kb.documents || 0) + " 份文档）",
                ] }, kb.id)) }),
          ] }),
          n.jsx("button", { type: "button", className: "btn primary", disabled: busy, onClick: saveBaseSettings, children: busy ? "保存中…" : "保存底座配置" }),
        ] }) : null,

        /* ===== 视图 4：创建施工方案（三级分部分项树） ===== */
        view === "create" ? n.jsxs("form", { className: "civil-card", onSubmit: submitCreatePlan, style: { display: "flex", flexDirection: "column", gap: 16 }, children: [
          n.jsxs("div", { className: "row", style: { justifyContent: "space-between" }, children: [
            n.jsx("strong", { style: { fontSize: 16 }, children: "创建土建专项施工方案" }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => setView("list"), children: "返回列表" }),
          ] }),
          readyDocsCount === 0 ? n.jsxs("div", { className: "hub-err", style: { background: "#fffaeb", borderColor: "#fedf89", color: "#93370d", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 0 }, children: [
            n.jsx("span", { children: "项目资料库目前没有可用文字资料。没有项目资料时，系统会对缺失的工程参数标注 [待补充] 而不编造；建议先上传设计说明或合同。" }),
            n.jsx("button", { type: "button", className: "btn sm", style: { flex: "none" }, onClick: () => setView("docs"), children: "去上传资料" }),
          ] }) : null,

          n.jsxs("div", { className: "hub-var-group", children: [
            n.jsx("label", { className: "hub-var-label", children: "选择分部分项工程（GB 50300 一级分部 → 二级子分部 → 三级分项）" }),
            n.jsxs("div", { className: "civil-tree-grid", children: [
              n.jsxs("div", { className: "civil-tree-col", children: [
                n.jsx("div", { className: "civil-tree-head", children: "一级：分部工程" }),
                n.jsx("div", { className: "civil-tree-list", children: tree.map((d1) => n.jsx("button", {
                  type: "button",
                  className: "civil-tree-opt" + (curD1.name === d1.name ? " is-on" : ""),
                  onClick: () => pickD1(d1),
                  children: d1.name,
                }, d1.id)) }),
              ] }),
              n.jsxs("div", { className: "civil-tree-col", children: [
                n.jsx("div", { className: "civil-tree-head", children: "二级：子分部工程" }),
                n.jsx("div", { className: "civil-tree-list", children: curD2List.map((d2) => n.jsx("button", {
                  type: "button",
                  className: "civil-tree-opt" + (curD2.name === d2.name ? " is-on" : ""),
                  onClick: () => pickD2(d2),
                  children: d2.name,
                }, d2.id)) }),
              ] }),
              n.jsxs("div", { className: "civil-tree-col", children: [
                n.jsx("div", { className: "civil-tree-head", children: "三级：分项工程" }),
                n.jsx("div", { className: "civil-tree-list", children: curD3List.map((d3) => n.jsxs("button", {
                  type: "button",
                  className: "civil-tree-opt" + (curD3 && curD3.name === d3.name ? " is-on" : ""),
                  onClick: () => { setDiv3(d3.name); if (!titleIn || titleIn.startsWith("XX项目")) setTitleIn("XX项目" + d3.name + "专项施工方案"); },
                  children: [
                    n.jsx("span", { children: d3.name }),
                    d3.badge ? n.jsx("span", { className: "tag orange", style: { height: 18, fontSize: 10 }, children: d3.badge }) : null,
                  ],
                }, d3.id)) }),
              ] }),
            ] }),
            curD3 ? n.jsxs("div", { className: "hub-preview-box", style: { marginTop: 8 }, children: [
              n.jsxs("div", { children: [n.jsx("strong", { children: "已选：" }), curD1.name, " / ", curD2.name, " / ", curD3.name] }),
              curD3.standards ? n.jsxs("div", { className: "faint", style: { marginTop: 2 }, children: ["内置适用规范：", curD3.standards] }) : null,
              curD3.summary ? n.jsx("div", { className: "faint", style: { marginTop: 2 }, children: curD3.summary }) : null,
            ] }) : null,
          ] }),

          n.jsxs("div", { className: "hub-kv-row", style: { alignItems: "flex-start", gap: 12 }, children: [
            n.jsxs("div", { className: "hub-var-group", style: { flex: 2 }, children: [
              n.jsx("label", { className: "hub-var-label", children: "方案标题 *" }),
              n.jsx("input", { className: "hub-var-input", placeholder: "例如：A区住宅楼蒸压加气混凝土砌块填充墙砌体工程专项施工方案", value: titleIn, onChange: (e) => setTitleIn(e.target.value) }),
            ] }),
            n.jsxs("div", { className: "hub-var-group", style: { flex: 1 }, children: [
              n.jsx("label", { className: "hub-var-label", children: "目标总字数（默认 12,000，上限 18,000）*" }),
              n.jsx("input", {
                className: "hub-var-input",
                type: "number",
                min: 2000,
                max: 25000,
                style: Number(wordsIn) > 18000 ? { borderColor: "#f04438", background: "#fef3f2" } : undefined,
                value: wordsIn,
                onChange: (e) => setWordsIn(e.target.value),
              }),
              Number(wordsIn) > 18000 ? n.jsx("div", { style: { color: "#d92d20", fontSize: 11 }, children: "全文不能超过 2 万字，目标字数最多 18,000" }) : null,
            ] }),
          ] }),

          n.jsxs("div", { className: "hub-var-group", children: [
            n.jsx("label", { className: "hub-var-label", children: "补充编制要求（可选）" }),
            n.jsx("textarea", { className: "hub-var-textarea", placeholder: "例如：重点细化卫生间 200mm 高 C20 素混凝土反坎及不同材质交接处 300mm 宽耐碱玻纤网防裂做法；工期紧需强调流水段穿插。", value: reqIn, onChange: (e) => setReqIn(e.target.value) }),
          ] }),

          n.jsxs("div", { className: "hub-kv-row", style: { alignItems: "flex-start", gap: 12 }, children: [
            n.jsxs("div", { className: "hub-var-group", style: { flex: 1 }, children: [
              n.jsx("label", { className: "hub-var-label", children: "写作模型（复用平台模型库）" }),
              n.jsxs("select", { className: "hub-var-select", value: selModel, onChange: (e) => setSelModel(e.target.value), children: [
                n.jsx("option", { value: "", children: "自动选用平台首个可用 LLM" }),
                models.map((m) => n.jsx("option", { value: m.id, children: m.name }, m.id)),
              ] }),
            ] }),
            n.jsxs("div", { className: "hub-var-group", style: { flex: 1 }, children: [
              n.jsx("label", { className: "hub-var-label", children: "挂载平台规范知识库（双源融合，可多选）" }),
              !kbs.length ? n.jsx("div", { className: "faint", style: { fontSize: 12, paddingTop: 6 }, children: "暂无平台知识库（将仅使用本项目资料）" })
                : n.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 6 }, children: kbs.map((kb) => n.jsx("button", {
                    type: "button",
                    className: "btn sm" + (selKbs.includes(kb.id) ? " primary" : ""),
                    onClick: () => setSelKbs((prev) => prev.includes(kb.id) ? prev.filter((x) => x !== kb.id) : prev.concat([kb.id])),
                    children: (selKbs.includes(kb.id) ? "✓ " : "+ ") + kb.name,
                  }, kb.id)) }),
            ] }),
          ] }),

          n.jsxs("div", { className: "row", style: { justifyContent: "flex-end", gap: 10 }, children: [
            n.jsx("button", { type: "button", className: "btn", onClick: () => setView("list"), children: "取消" }),
            n.jsx("button", { type: "submit", className: "btn primary", disabled: busy || Number(wordsIn) > 18000, children: busy ? "创建中…" : "创建并进入大纲" }),
          ] }),
        ] }) : null,

        /* ===== 视图 5：大纲生成与表格化编辑 ===== */
        view === "outline" && activePlan ? n.jsxs("div", { className: "civil-card", style: { display: "flex", flexDirection: "column", gap: 14 }, children: [
          n.jsxs("div", { className: "row", style: { gap: 10, flexWrap: "wrap" }, children: [
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => { setView("list"); reloadPlans(); }, children: "← 方案列表" }),
            n.jsx("strong", { style: { fontSize: 16 }, children: activePlan.title }),
            n.jsx("span", { className: "tag blue", children: activePlan.engineeringPath }),
            n.jsx("span", { className: "grow" }),
            n.jsx("button", { type: "button", className: "btn sm", onClick: () => setShowLogs(true), children: "运行日志" }),
            n.jsx("button", { type: "button", className: "btn sm", disabled: busy, onClick: doGenerateOutline, children: busy ? "生成大纲中…" : (outlineRows.length ? "重新生成大纲" : "AI 生成大纲") }),
            n.jsx("button", {
              type: "button",
              className: "btn sm primary",
              disabled: busy || !outlineRows.length || outlineWordSum > 18000,
              onClick: doStartWriting,
              children: "确认大纲并一键写全文",
            }),
          ] }),
          activePlan.error ? n.jsx("div", { className: "hub-err", style: { marginTop: 0 }, children: activePlan.error }) : null,
          !outlineRows.length
            ? n.jsxs("div", { className: "hub-empty-box", style: { padding: "36px 20px" }, children: [
                n.jsx("p", { style: { margin: "0 0 12px", fontSize: 14, color: "#1d2939" }, children: "尚未生成章节大纲。系统将按内置「" + activePlan.div3 + "」专业范本生成 8–13 章结构化大纲。" }),
                n.jsx("button", { type: "button", className: "btn primary", disabled: busy, onClick: doGenerateOutline, children: busy ? "正在生成大纲，请稍候…" : "立即 AI 生成大纲" }),
              ] })
            : n.jsxs(n.Fragment, { children: [
                n.jsxs("table", { className: "civil-outline-table", children: [
                  n.jsx("thead", { children: n.jsxs("tr", { children: [
                    n.jsx("th", { style: { width: 44 }, children: "章" }),
                    n.jsx("th", { style: { width: "22%" }, children: "章节标题" }),
                    n.jsx("th", { style: { width: "36%" }, children: "关键编制要点（每行一条）" }),
                    n.jsx("th", { style: { width: "20%" }, children: "所需工程数据 / 规范" }),
                    n.jsx("th", { style: { width: 92 }, children: "建议字数" }),
                    n.jsx("th", { style: { width: 96 }, children: "操作" }),
                  ] }) }),
                  n.jsx("tbody", { children: outlineRows.map((row, idx) => n.jsxs("tr", { children: [
                    n.jsx("td", { style: { paddingTop: 14, fontWeight: 700, color: "#475467" }, children: idx + 1 }),
                    n.jsx("td", { children: n.jsx("input", { className: "hub-var-input", style: { height: 32 }, value: row.title, onChange: (e) => setOutlineRows((prev) => prev.map((x, i) => i === idx ? { ...x, title: e.target.value } : x)) }) }),
                    n.jsx("td", { children: n.jsx("textarea", { className: "hub-var-textarea", style: { minHeight: 54, fontSize: 12 }, value: row.key_points, onChange: (e) => setOutlineRows((prev) => prev.map((x, i) => i === idx ? { ...x, key_points: e.target.value } : x)) }) }),
                    n.jsx("td", { children: n.jsx("textarea", { className: "hub-var-textarea", style: { minHeight: 54, fontSize: 12 }, value: row.data_needed, onChange: (e) => setOutlineRows((prev) => prev.map((x, i) => i === idx ? { ...x, data_needed: e.target.value } : x)) }) }),
                    n.jsx("td", { children: n.jsx("input", { className: "hub-var-input", type: "number", min: 300, max: 5000, style: { height: 32 }, value: row.suggested_words, onChange: (e) => setOutlineRows((prev) => prev.map((x, i) => i === idx ? { ...x, suggested_words: Number(e.target.value) || 0 } : x)) }) }),
                    n.jsx("td", { children: n.jsxs("div", { className: "row", style: { gap: 4, paddingTop: 4 }, children: [
                      n.jsx("button", { type: "button", className: "btn sm ghost", style: { padding: "0 5px", height: 24 }, disabled: idx === 0, onClick: () => setOutlineRows((prev) => { const nx = prev.slice(); const t = nx[idx - 1]; nx[idx - 1] = nx[idx]; nx[idx] = t; return nx; }), children: "↑" }),
                      n.jsx("button", { type: "button", className: "btn sm ghost", style: { padding: "0 5px", height: 24 }, disabled: idx === outlineRows.length - 1, onClick: () => setOutlineRows((prev) => { const nx = prev.slice(); const t = nx[idx + 1]; nx[idx + 1] = nx[idx]; nx[idx] = t; return nx; }), children: "↓" }),
                      n.jsx("button", { type: "button", className: "btn sm ghost danger", style: { padding: "0 5px", height: 24 }, onClick: () => setOutlineRows((prev) => prev.filter((_, i) => i !== idx)), children: "×" }),
                    ] }) }),
                  ] }, idx)) }),
                ] }),
                n.jsxs("div", { className: "row", style: { justifyContent: "space-between", paddingTop: 8, flexWrap: "wrap", gap: 10 }, children: [
                  n.jsx("button", { type: "button", className: "btn sm", onClick: () => setOutlineRows((prev) => prev.concat([{ chapter_id: prev.length + 1, title: "新增章节", key_points: "", data_needed: "", suggested_words: 1000 }])), children: "+ 加一章" }),
                  n.jsxs("div", { className: "row", style: { gap: 12 }, children: [
                    n.jsxs("span", { style: { fontSize: 13, fontWeight: 600, color: outlineWordSum > 18000 ? "#d92d20" : "#344054" }, children: [
                      "共 ", outlineRows.length, " 章 · 字数合计：", outlineWordSum.toLocaleString(), " / 18,000",
                      outlineWordSum > 18000 ? "（全文不能超过 2 万字，请调低字数）" : "",
                    ] }),
                    n.jsx("button", { type: "button", className: "btn sm", disabled: busy || outlineWordSum > 18000, onClick: () => doSaveOutline().then((r) => r && toast("大纲已保存")).catch((e) => setErr(e.message)), children: "保存大纲" }),
                  ] }),
                ] }),
              ] }),
        ] }) : null,

        /* ===== 视图 6：后台长任务写作进度 ===== */
        view === "writing" && activePlan ? (() => {
          const chs = activePlan.chapters || [];
          const total = chs.length || (activePlan.outline || []).length || 1;
          const doneCnt = chs.filter((c) => c.status === "passed" || c.status === "manual").length;
          const pct = Math.min(100, Math.round((doneCnt / total) * 100));
          const isPaused = activePlan.status === "paused" || activePlan.status === "failed";
          const failedCh = chs.find((c) => c.status === "failed");
          return n.jsxs("div", { className: "civil-card", style: { display: "flex", flexDirection: "column", gap: 16 }, children: [
            n.jsxs("div", { className: "row", style: { gap: 10, flexWrap: "wrap" }, children: [
              n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => { setView("list"); reloadPlans(); }, children: "← 方案列表" }),
              n.jsx("strong", { style: { fontSize: 16 }, children: activePlan.title }),
              n.jsx("span", { className: "tag " + (isPaused ? "red" : "orange"), children: isPaused ? "已暂停" : "后台写作中" }),
              n.jsx("span", { className: "grow" }),
              n.jsx("button", { type: "button", className: "btn sm", onClick: () => setShowLogs(true), children: "查看运行日志" }),
              doneCnt > 0 ? n.jsx("button", { type: "button", className: "btn sm", onClick: () => setView("review"), children: "预览已完成章节" }) : null,
              isPaused ? n.jsx("button", { type: "button", className: "btn sm primary", disabled: busy, onClick: doStartWriting, children: failedCh ? ("从第 " + failedCh.chapterId + " 章继续") : "重试继续写作" }) : null,
            ] }),
            n.jsxs("div", { children: [
              n.jsxs("div", { className: "row", style: { justifyContent: "space-between", marginBottom: 6, fontSize: 13 }, children: [
                n.jsx("strong", { children: activePlan.currentStep || "正在后台按章检索、撰写并审计…" }),
                n.jsx("span", { className: "faint", children: doneCnt + " / " + total + " 章（" + pct + "% · 刷新页面不中断）" }),
              ] }),
              n.jsx("div", { className: "civil-progress-bar", children: n.jsx("i", { style: { width: Math.max(4, pct) + "%" } }) }),
            ] }),
            activePlan.error ? n.jsx("div", { className: "hub-err", style: { marginTop: 0 }, children: activePlan.error }) : null,
            n.jsx("div", { className: "col", style: { gap: 8 }, children: chs.map((c) => {
              const st = CH_STATUS[c.status] || { label: c.status, tone: "" };
              return n.jsxs("div", { className: "hub-cred-row", children: [
                n.jsxs("div", { className: "grow", children: [
                  n.jsxs("div", { className: "row", style: { gap: 8 }, children: [
                    n.jsx("strong", { style: { fontSize: 13 }, children: "第 " + c.chapterId + " 章 · " + c.title }),
                    n.jsx("span", { className: "tag " + st.tone, children: st.label + (c.status === "rewriting" && c.rewriteCount ? "（第 " + c.rewriteCount + " 次）" : "") }),
                    c.truncated ? n.jsx("span", { className: "tag orange", children: "已截断" }) : null,
                  ] }),
                  c.error ? n.jsx("div", { style: { color: "#d92d20", fontSize: 12, marginTop: 4 }, children: c.error }) : null,
                ] }),
                n.jsx("span", { className: "faint", children: c.wordCount ? (c.wordCount + " / " + c.suggestedWords + " 字") : ("建议 " + c.suggestedWords + " 字") }),
              ] }, c.chapterId);
            }) }),
          ] });
        })() : null,

        /* ===== 视图 7：审阅、修改与 Word 导出 ===== */
        view === "review" && activePlan ? n.jsxs(n.Fragment, { children: [
          n.jsxs("div", { className: "civil-card row", style: { gap: 10, flexWrap: "wrap", padding: "12px 16px" }, children: [
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => { setView("list"); reloadPlans(); }, children: "← 方案列表" }),
            n.jsx("strong", { style: { fontSize: 15 }, children: activePlan.title }),
            n.jsx("span", { className: "tag", children: "全文 " + Number(activePlan.totalWords || 0).toLocaleString() + " 字" }),
            n.jsx("span", { className: "grow" }),
            n.jsx("button", { type: "button", className: "btn sm", onClick: () => setShowLogs(true), children: "运行日志" }),
            n.jsx("a", {
              className: "btn sm primary",
              style: { textDecoration: "none" },
              href: "/api/custom/civil/plans/" + encodeURIComponent(activePlan.id) + "/export.docx",
              download: activePlan.title + ".docx",
              children: "导出 Word (.docx)",
            }),
          ] }),

          /* 顶部汇总：待人工章节 + [待补充] 清单 + 冲突提示 */
          ((activePlan.manualChapters || []).length > 0 || (activePlan.allMissing || []).length > 0 || (activePlan.userNotices || []).length > 0) ? n.jsxs("div", { className: "civil-summary-strip", children: [
            (activePlan.manualChapters || []).length > 0 ? n.jsxs("div", { className: "row", style: { gap: 6, flexWrap: "wrap" }, children: [
              n.jsx("strong", { style: { color: "#b42318" }, children: "⚠ 待人工复核章节：" }),
              activePlan.manualChapters.map((mc) => n.jsx("button", {
                type: "button", className: "btn sm danger", style: { height: 22, fontSize: 11 },
                onClick: () => { setActiveChapterId(mc.chapterId); setEditMode(false); },
                children: "第 " + mc.chapterId + " 章 " + mc.title + " (" + mc.criticalCount + ")",
              }, mc.chapterId)),
            ] }) : null,
            (activePlan.allMissing || []).length > 0 ? n.jsxs("div", { children: [
              n.jsxs("div", { className: "row", style: { gap: 8 }, children: [
                n.jsx("strong", { style: { color: "#854d0e" }, children: "📝 全文共 " + activePlan.allMissing.length + " 处 [待补充] 数据：" }),
                n.jsx("button", { type: "button", className: "btn sm ghost", style: { height: 20, fontSize: 11, color: "#155eef" }, onClick: () => setShowAllMissing((v) => !v), children: showAllMissing ? "收起清单" : "展开全部" }),
              ] }),
              showAllMissing ? n.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }, children: activePlan.allMissing.map((m, i) => n.jsx("button", {
                type: "button", className: "btn sm", style: { height: 22, fontSize: 11, background: "#fef9c3", borderColor: "#fde047" },
                onClick: () => { setActiveChapterId(m.chapterId); setEditMode(false); },
                children: "第" + m.chapterId + "章：" + m.item,
              }, i)) }) : null,
            ] }) : null,
            (activePlan.userNotices || []).map((nt, i) => n.jsx("div", { style: { color: "#93370d" }, children: "ℹ " + nt }, i)),
          ] }) : null,

          /* 左右分栏：章节目录 + 正文编辑审阅 */
          n.jsxs("div", { className: "civil-review-split", children: [
            n.jsxs("aside", { className: "civil-toc", children: [
              n.jsx("div", { className: "hub-sec-title", style: { padding: "4px 6px 8px" }, children: "章节目录（" + (activePlan.chapters || []).length + " 章）" }),
              (activePlan.chapters || []).map((c) => {
                const st = CH_STATUS[c.status] || { label: c.status, tone: "" };
                return n.jsxs("button", {
                  type: "button",
                  className: "civil-toc-item" + (activeChapter && activeChapter.chapterId === c.chapterId ? " is-on" : ""),
                  onClick: () => { setActiveChapterId(c.chapterId); setEditMode(false); setShowRefs(false); },
                  children: [
                    n.jsx("strong", { style: { fontSize: 13, color: "#101828" }, children: c.chapterId + ". " + c.title }),
                    n.jsxs("div", { className: "row", style: { gap: 6, fontSize: 11 }, children: [
                      n.jsx("span", { className: "tag " + st.tone, style: { height: 18, fontSize: 10, padding: "0 5px" }, children: st.label }),
                      n.jsx("span", { className: "faint", children: c.wordCount + " 字" }),
                      c.missing && c.missing.length ? n.jsx("span", { style: { color: "#a16207" }, children: c.missing.length + " 待补" }) : null,
                    ] }),
                  ],
                }, c.chapterId);
              }),
            ] }),

            activeChapter ? n.jsxs("div", { className: "civil-card", style: { display: "flex", flexDirection: "column", gap: 14 }, children: [
              n.jsxs("div", { className: "row", style: { justifyContent: "space-between", borderBottom: "1px solid #eaecf0", paddingBottom: 10 }, children: [
                n.jsxs("div", { children: [
                  n.jsx("h2", { style: { fontSize: 18, margin: 0 }, children: "第 " + activeChapter.chapterId + " 章  " + activeChapter.title }),
                  n.jsxs("div", { className: "faint", style: { marginTop: 4 }, children: [
                    "字数：", activeChapter.wordCount, " / 建议 ", activeChapter.suggestedWords,
                    activeChapter.rewriteCount ? " · 自动重写 " + activeChapter.rewriteCount + " 次" : "",
                  ] }),
                ] }),
                !editMode
                  ? n.jsx("button", { type: "button", className: "btn sm", onClick: () => { setEditDraft(activeChapter.body || ""); setEditMode(true); }, children: "编辑本章" })
                  : n.jsxs("div", { className: "row", style: { gap: 6 }, children: [
                      n.jsx("button", { type: "button", className: "btn sm", onClick: () => setEditMode(false), children: "取消" }),
                      n.jsx("button", { type: "button", className: "btn sm primary", disabled: busy, onClick: doSaveChapter, children: busy ? "保存中…" : "保存本章" }),
                    ] }),
              ] }),

              /* 待人工 CRITICAL 旁注列表 */
              activeChapter.status === "manual" && (activeChapter.issues || []).some((x) => x.severity === "CRITICAL") ? n.jsxs("div", { className: "civil-critical-box", children: [
                n.jsx("strong", { style: { display: "block", marginBottom: 6 }, children: "⚠ 本章重写 2 次后仍有核对冲突（正文中已红底标出）：" }),
                (activeChapter.issues || []).filter((x) => x.severity === "CRITICAL").map((iss, i) => n.jsxs("div", { style: { marginBottom: 4 }, children: [
                  "• 原句「", iss.quote, "」 → 应为 ", n.jsx("strong", { children: iss.expected }), "（依据：", iss.basisFile, "）",
                ] }, i)),
              ] }) : null,

              /* 正文区 / 编辑框 */
              editMode
                ? n.jsx("textarea", { className: "hub-var-textarea", style: { minHeight: 420, fontSize: 14, lineHeight: 1.75 }, value: editDraft, onChange: (e) => setEditDraft(e.target.value) })
                : n.jsx("div", { className: "civil-body-view", children: renderHighlightedBody(activeChapter.body, activeChapter.issues) }),

              /* 截断提示 & WARNING 术语提示 */
              activeChapter.truncated ? n.jsx("div", { className: "hub-err", style: { background: "#fffaeb", borderColor: "#fedf89", color: "#93370d", marginTop: 0 }, children: "本章超长已按字数上限在句号处截断，请检查结尾是否完整。" }) : null,
              (activeChapter.issues || []).some((x) => x.severity === "WARNING") ? n.jsxs("div", { className: "hub-preview-box", style: { borderColor: "#fedf89", background: "#fffcf5" }, children: [
                n.jsx("strong", { style: { fontSize: 12, color: "#93370d" }, children: "术语一致性提示（WARNING）：" }),
                (activeChapter.issues || []).filter((x) => x.severity === "WARNING").map((w, i) => n.jsx("div", { style: { fontSize: 12, marginTop: 3 }, children: "• 「" + w.quote + "」建议统一为「" + w.expected + "」" }, i)),
              ] }) : null,

              /* 本章参考资料折叠区 */
              n.jsxs("div", { style: { borderTop: "1px solid #eaecf0", paddingTop: 10 }, children: [
                n.jsx("button", { type: "button", className: "btn sm ghost", style: { color: "#155eef", padding: "0 4px" }, onClick: () => setShowRefs((v) => !v), children: (showRefs ? "▾ 收起" : "▸ 展开") + "本章参考资料（" + (activeChapter.retrieved || []).length + " 段）" }),
                showRefs ? n.jsx("div", { className: "col", style: { gap: 8, marginTop: 8 }, children: (activeChapter.retrieved || []).length
                  ? activeChapter.retrieved.map((r, i) => n.jsxs("div", { className: "hub-preview-box", children: [
                      n.jsx("div", { style: { fontWeight: 600, fontSize: 12, color: "#155eef", marginBottom: 4 }, children: "【来源：" + (r.sourceLabel || r.filename) + "】" }),
                      n.jsx("div", { style: { fontSize: 12, whiteSpace: "pre-wrap" }, children: r.content }),
                    ] }, i))
                  : n.jsx("p", { className: "faint", children: "本章写作时资料库无命中段落。" }) }) : null,
              ] }),
            ] }) : n.jsx("div", { className: "civil-card faint", children: "请从左侧选择章节。" }),
          ] }),
        ] }) : null,
      ] }) }),

      showLogs && activePlan ? n.jsx(CivilLogsModal, { planId: activePlan.id, onClose: () => setShowLogs(false) }) : null,
    ] });
  }

  window.HubCivilPlanApp = HubCivilPlanApp;
})();
