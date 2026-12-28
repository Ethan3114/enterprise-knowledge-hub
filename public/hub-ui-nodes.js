"use strict";
/* 知枢界面模块：重构后的共用节点配置面板 HubNodePanel（覆盖 23 种节点 + 延迟保存保护 + 全部专用控件）。 */
(function () {
  const H = window.__hub;
  const C = window.__hubCore;
  const S = window.__hubStart;
  if (!H || !C || !S) return;
  const k = H.React;
  const n = H.jsx;

  const SCHEMA_TYPES = ["string", "number", "integer", "boolean", "object", "array"];

  function moveItem(arr, from, to) {
    const next = (arr || []).slice();
    if (to < 0 || to >= next.length || from === to) return next;
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    return next;
  }

  function parseHeadersText(text) {
    return String(text || "").split("\n").filter((l) => l.trim()).map((l) => {
      const i = l.indexOf(":");
      return i >= 0 ? { k: l.slice(0, i).trim(), v: l.slice(i + 1).trim() } : { k: l.trim(), v: "" };
    });
  }
  function formatHeadersText(rows) {
    return (rows || []).filter((r) => String(r.k || "").trim()).map((r) => String(r.k).trim() + ": " + String(r.v || "").trim()).join("\n");
  }
  function parseUrlParams(url) {
    const s = String(url || "");
    const q = s.indexOf("?");
    if (q < 0) return { base: s, rows: [] };
    const base = s.slice(0, q);
    const qs = s.slice(q + 1);
    const rows = qs ? qs.split("&").filter(Boolean).map((p) => {
      const i = p.indexOf("=");
      return i >= 0 ? { k: decodeURIComponent(p.slice(0, i)), v: decodeURIComponent(p.slice(i + 1)) } : { k: decodeURIComponent(p), v: "" };
    }) : [];
    return { base, rows };
  }
  function buildUrlWithParams(base, rows) {
    const clean = (rows || []).filter((r) => String(r.k || "").trim());
    if (!clean.length) return base;
    return base + "?" + clean.map((r) => encodeURIComponent(String(r.k).trim()) + "=" + encodeURIComponent(String(r.v || ""))).join("&");
  }

  function cleanNodeConfig(type, raw) {
    if (type === "assigner") {
      return { ...raw, assignments: (raw.assignments || []).filter((x) => x && String(x.key || "").trim()) };
    }
    if (type === "aggregator") {
      return {
        ...raw,
        groups: (raw.groups || []).filter((g) => g && String(g.name || "").trim()).map((g) => ({
          name: String(g.name).trim(),
          variables: (g.variables || []).filter((v) => String(v || "").trim()),
        })),
      };
    }
    if (type === "extract") {
      return { ...raw, fields: (raw.fields || []).filter((x) => x && String(x.key || "").trim()) };
    }
    if (type === "end") {
      return { ...raw, outputs: (raw.outputs || []).filter((x) => x && String(x.variable || "").trim()) };
    }
    if (type === "form") {
      return {
        ...raw,
        fields: (raw.fields || []).filter((x) => x && String(x.key || "").trim()).map((x) => ({
          key: String(x.key).trim(),
          label: String(x.label || x.key).trim().slice(0, 20),
          type: x.type || "text",
          required: !!x.required,
          placeholder: String(x.placeholder || "").slice(0, 60),
          options: x.type === "select" || x.type === "multiselect" ? (x.options || []).filter(Boolean) : [],
        })),
      };
    }
    if (type === "loop" && raw.mode === "condition") {
      return { ...raw, variables: (raw.variables || []).filter((x) => x && String(x.key || "").trim()) };
    }
    return raw;
  }

  /* 带行号的 Python 代码编辑器 */
  function CodeEditor({ value, onChange, onExpand }) {
    const str = String(value || "");
    const lines = Math.max(8, str.split("\n").length);
    const handleKey = (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const el = e.target;
        const start = el.selectionStart, end = el.selectionEnd;
        onChange(str.slice(0, start) + "    " + str.slice(end));
        requestAnimationFrame(() => { try { el.setSelectionRange(start + 4, start + 4); } catch {} });
      }
    };
    return n.jsxs("div", { className: "hub-code-wrap", children: [
      n.jsx("div", { className: "hub-code-gutter", "aria-hidden": "true", children: Array.from({ length: lines }, (_, i) => n.jsx("div", { children: i + 1 }, i)) }),
      n.jsx("textarea", {
        className: "hub-code-area", "aria-label": "Python 代码", spellCheck: false,
        value: str, onChange: (e) => onChange(e.target.value), onKeyDown: handleKey,
      }),
      onExpand ? n.jsx("button", { type: "button", className: "btn sm ghost", style: { alignSelf: "flex-start", margin: 4, padding: "0 6px", height: 22 }, title: "展开编辑", onClick: onExpand, children: "⤢" }) : null,
    ] });
  }

  /* 文本内容提取字段弹窗 */
  function ExtractFieldModal({ initial, onClose, onSave }) {
    const [key, setKey] = k.useState((initial && initial.key) || "");
    const [ftype, setFtype] = k.useState((initial && initial.type) || "string");
    const [hint, setHint] = k.useState((initial && initial.hint) || "");
    const [err, setErr] = k.useState("");
    k.useEffect(() => {
      const fn = (e) => { if (e.key === "Escape") onClose(); };
      document.addEventListener("keydown", fn, true);
      return () => document.removeEventListener("keydown", fn, true);
    }, [onClose]);
    const submit = () => {
      const clean = key.trim();
      if (!clean) { setErr("请输入参数名称"); return; }
      onSave({ key: clean, type: ftype, hint: hint.trim() });
      onClose();
    };
    return n.jsx("div", { className: "hub-var-mask", onMouseDown: (e) => { if (e.target === e.currentTarget) onClose(); }, children: n.jsxs("div", { className: "hub-var-modal", role: "dialog", "aria-modal": "true", "aria-label": initial ? "编辑提取参数" : "添加提取参数", children: [
      n.jsx("h2", { className: "hub-var-title", children: initial ? "编辑提取参数" : "添加提取参数" }),
      n.jsxs("div", { className: "hub-var-body", children: [
        n.jsxs("div", { className: "hub-var-group", children: [n.jsx("label", { className: "hub-var-label", children: "参数名称" }), n.jsx("input", { className: "hub-var-input", "aria-label": "参数名称", placeholder: "如 order_no", value: key, onChange: (e) => setKey(e.target.value) })] }),
        n.jsxs("div", { className: "hub-var-group", children: [n.jsx("label", { className: "hub-var-label", children: "类型" }), n.jsx("select", { className: "hub-var-select", "aria-label": "参数类型", value: ftype, onChange: (e) => setFtype(e.target.value), children: SCHEMA_TYPES.map((t) => n.jsx("option", { value: t, children: t }, t)) })] }),
        n.jsxs("div", { className: "hub-var-group", children: [n.jsx("label", { className: "hub-var-label", children: "提取说明" }), n.jsx("textarea", { className: "hub-var-textarea", "aria-label": "参数说明", placeholder: "描述该参数的含义和格式", value: hint, onChange: (e) => setHint(e.target.value) })] }),
        err ? n.jsx("div", { className: "hub-err", children: err }) : null,
      ] }),
      n.jsxs("div", { className: "hub-var-foot", children: [
        n.jsx("button", { type: "button", className: "hub-btn-cancel", onClick: onClose, children: "取消" }),
        n.jsx("button", { type: "button", className: "hub-btn-save", onClick: submit, children: "保存" }),
      ] }),
    ] }) });
  }

  function HubNodePanel({ node }) {
    const type = (node.data || {}).hubType;
    const app = window.__hubFlowApp;
    const appId = app && app.id;
    const nodeId = node.id;
    const [cfg, setCfg] = k.useState(null);
    const [title, setTitle] = k.useState((node.data && node.data.title) || "");
    const [desc, setDesc] = k.useState("");
    const [onError, setOnError] = k.useState("stop");
    const [tab, setTab] = k.useState("config");
    const [error, setError] = k.useState("");
    const [lists, setLists] = k.useState({ kbs: [], tools: [], models: [], apps: [] });
    const [subappFields, setSubappFields] = k.useState([]);
    const [newGlobalKey, setNewGlobalKey] = k.useState("");
    const [newGlobalVal, setNewGlobalVal] = k.useState("");
    const [extractModal, setExtractModal] = k.useState(null);
    const [formModal, setFormModal] = k.useState(null);
    const [codeExpanded, setCodeExpanded] = k.useState(false);
    const [httpTab, setHttpTab] = k.useState("params");
    const [kbSettingsOpen, setKbSettingsOpen] = k.useState(false);
    const [showGlobals, setShowGlobals] = k.useState(false);
    const [, setTick] = k.useState(0);
    const mountedRef = k.useRef(true);

    k.useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);

    const persistConfig = k.useCallback((targetAppId, targetNodeId, targetType, rawCfg) => {
      const cleaned = cleanNodeConfig(targetType, rawCfg);
      const handles = H.hubOutletsOf(targetType, cleaned).map((x) => x.id);
      return window.__hubUpdateNode(targetNodeId, (item, flow) => {
        item.config = cleaned;
        flow.edges = (flow.edges || []).filter((e) => e.source !== targetNodeId || handles.includes(e.sourceHandle || "out"));
      }, targetAppId).then(() => {
        if (mountedRef.current) setTick((v) => v + 1);
      }).catch((err) => {
        if (mountedRef.current) setError(err.message || "保存失败");
      });
    }, []);

    /* 切换节点或关闭面板时立即 flush 当前节点的待保存修改，防止丢数据 */
    k.useEffect(() => {
      return () => { C.flushNodeSave(appId, nodeId); };
    }, [appId, nodeId]);

    k.useEffect(() => {
      let alive = true;
      setCfg(null); setError(""); setTab("config");
      if (!appId) return undefined;
      H.hubApi("GET", "/apps/" + encodeURIComponent(appId) + "/draft").then((loaded) => {
        if (!alive) return;
        const flow = (loaded.draft || {}).flow || {};
        const found = (flow.nodes || []).find((x) => x.id === nodeId);
        if (!found) { setError("这一步还没写进已保存的流程"); return; }
        window.__hubDraftFlow = window.__hubDraftFlow || {};
        window.__hubDraftFlow[appId] = flow;
        setTitle(found.title || "");
        setDesc(found.desc || "");
        setOnError(found.onError === "retry" ? "retry" : "stop");
        setCfg(found.config || {});
      }).catch((err) => { if (alive) setError(err.message || "读不到这一步"); });
      Promise.all([H.hubTry("/knowledge-bases"), H.hubTry("/tools"), H.hubModels(), H.hubTry("/apps")]).then(([kbRes, toolRes, models, appRes]) => {
        if (!alive) return;
        const enabledTools = toolRes.ok && Array.isArray(toolRes.data) ? toolRes.data.filter((x) => x.enabled !== false) : [];
        window.__hubToolOutputsMap = window.__hubToolOutputsMap || {};
        enabledTools.forEach((t) => { if (t.outputs && t.outputs.length) window.__hubToolOutputsMap[t.id] = t.outputs; });
        setLists({
          kbs: kbRes.ok && Array.isArray(kbRes.data) ? kbRes.data : [],
          tools: enabledTools,
          models: models || [],
          apps: appRes.ok && Array.isArray(appRes.data) ? appRes.data.filter((x) => x.status === "published" && x.id !== appId) : [],
        });
      });
      return () => { alive = false; };
    }, [appId, nodeId]);

    const watchedSubapp = type === "subapp" && cfg ? (cfg.appId || "") : "";
    k.useEffect(() => {
      if (!watchedSubapp) { setSubappFields([]); return undefined; }
      let alive = true;
      H.hubTry("/apps/" + encodeURIComponent(watchedSubapp)).then((res) => {
        if (!alive) return;
        const flds = res.ok && res.data && ((res.data.liveFields) || (res.data.draft && res.data.draft.fields)) || [];
        setSubappFields(Array.isArray(flds) ? flds : []);
      });
      return () => { alive = false; };
    }, [watchedSubapp]);

    if (!cfg) return n.jsx("div", { className: "hub-panel", style: { padding: 16 }, children: n.jsx("p", { className: error ? "hub-err" : "faint", children: error || "正在读取…" }) });

    const updateCfg = (next) => {
      setCfg(next);
      setError("");
      C.scheduleNodeSave(appId, nodeId, () => persistConfig(appId, nodeId, type, next), 400);
    };
    const set = (key, val) => updateCfg({ ...cfg, [key]: val });
    const patchAt = (key, idx, patch) => {
      const nx = (cfg[key] || []).slice();
      nx[idx] = { ...nx[idx], ...patch };
      set(key, nx);
    };
    const removeAt = (key, idx) => set(key, (cfg[key] || []).filter((_, i) => i !== idx));
    const push = (key, item) => set(key, (cfg[key] || []).concat([item]));

    const commitTitle = () => {
      const val = title.trim() || H.HUB_OWN_PANEL[type] || "节点";
      window.__hubUpdateNode(nodeId, (item) => { item.title = val; }, appId).catch((e) => setError(e.message));
    };
    const commitDesc = () => {
      window.__hubUpdateNode(nodeId, (item) => { item.desc = desc.slice(0, 100); }, appId).catch((e) => setError(e.message));
    };
    const duplicateSelf = () => {
      window.__hubAddEntry && window.__hubAddEntry(type, { title: title + " 副本", desc, config: cleanNodeConfig(type, cfg) });
    };
    const deleteSelf = () => {
      C.cancelNodeSave(appId, nodeId);
      window.__hubDeleteNode && window.__hubDeleteNode(nodeId).catch((e) => setError(e.message));
    };

    const typedChoices = C.typedVarChoices(nodeId);
    const sec = (label, content, right) => n.jsxs("div", { children: [
      n.jsxs("div", { className: "hub-sec-head", children: [n.jsx("span", { className: "hub-sec-title", children: label }), right || null] }),
      content,
    ] });
    const modelSelect = () => sec("模型", n.jsxs("select", {
      className: "hub-var-select", "aria-label": "模型", value: cfg.modelConfigId || "",
      onChange: (e) => set("modelConfigId", e.target.value || null),
      children: [n.jsx("option", { value: "", children: "默认模型" })].concat(lists.models.map((m) => n.jsx("option", { value: m.id, children: m.displayName }, m.id))),
    }));

    const parts = [];

    /* --- reply --- */
    if (type === "reply") {
      parts.push(sec("回复内容", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 130, ariaLabel: "回复内容", placeholder: "输入回复正文，点击右侧 {x} 在光标处插入变量", value: cfg.content || "", onChange: (v) => set("content", v) })));
    }

    /* --- end --- */
    if (type === "end") {
      const isWf = H.hubWorkflowCanvas(app);
      if (!isWf) {
        parts.push(n.jsx("div", { className: "hub-empty-box", children: "Chatflow 流程在此结束。" }));
      } else {
        const outs = cfg.outputs || [];
        parts.push(sec("输出变量（Workflow 命名结果）", n.jsxs("div", { children: [
          outs.length === 0 ? n.jsx("div", { className: "hub-empty-box", children: "可添加命名输出，将上游变量作为运行页结果返回；留空则仅终止流程。" }) : outs.map((o, idx) => n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsx("input", { className: "hub-var-input", style: { width: 110, height: 32 }, "aria-label": "输出变量名 " + idx, placeholder: "变量名", value: o.variable || "", onChange: (e) => patchAt("outputs", idx, { variable: e.target.value }) }),
            n.jsx("div", { style: { flex: 1 }, children: n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "输出变量来源 " + idx, placeholder: "选择上游变量", value: o.valueSelector || "", onChange: (v) => patchAt("outputs", idx, { valueSelector: v }) }) }),
            n.jsx("button", { type: "button", className: "btn sm ghost", "aria-label": "删除输出 " + idx, onClick: () => removeAt("outputs", idx), children: "×" }),
          ] }, idx)),
          n.jsx("button", { type: "button", className: "btn sm", style: { marginTop: 6 }, onClick: () => push("outputs", { variable: "result" + (outs.length + 1), valueSelector: "" }), children: "+ 添加输出" }),
        ] })));
      }
    }

    /* --- branch --- */
    if (type === "branch") {
      const conds = cfg.conditions || [];
      parts.push(sec("条件分支", n.jsxs("div", { children: [
        conds.map((item, idx) => n.jsxs("div", { className: "hub-preview-box", style: { marginBottom: 10, padding: 10, background: "#fff" }, "data-condition": item.id, children: [
          n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsx("span", { className: "hub-badge-req", style: { color: "#155eef", borderColor: "#d1e0ff", background: "#eff4ff" }, children: idx === 0 ? "IF" : "ELIF" }),
            n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, "aria-label": "条件名称", value: item.label || "", onChange: (e) => patchAt("conditions", idx, { label: e.target.value }) }),
            n.jsx("button", { type: "button", className: "btn sm ghost", "aria-label": "上移分支 " + idx, disabled: idx === 0, onClick: () => set("conditions", moveItem(conds, idx, idx - 1)), children: "↑" }),
            n.jsx("button", { type: "button", className: "btn sm ghost", "aria-label": "下移分支 " + idx, disabled: idx === conds.length - 1, onClick: () => set("conditions", moveItem(conds, idx, idx + 1)), children: "↓" }),
            n.jsx("button", { type: "button", className: "btn sm ghost", "aria-label": "删除分支 " + idx, onClick: () => removeAt("conditions", idx), children: "×" }),
          ] }),
          n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsx("span", { className: "faint", style: { fontSize: 11 }, children: "组内逻辑" }),
            n.jsxs("select", { className: "hub-var-select", style: { width: 110, height: 28, fontSize: 12 }, "aria-label": "满足方式", value: item.match || "all", onChange: (e) => patchAt("conditions", idx, { match: e.target.value }), children: [
              n.jsx("option", { value: "all", children: "AND（全部）" }), n.jsx("option", { value: "any", children: "OR（任一）" }),
            ] }),
          ] }),
          (item.rules || []).map((rule, at) => {
            const writeRule = (patch) => patchAt("conditions", idx, { rules: item.rules.map((r, i) => (i === at ? { ...r, ...patch } : r)) });
            const matchedVar = typedChoices.find((c) => c.value === rule.left);
            const isNum = matchedVar && matchedVar.type === "Number";
            const ops = isNum ? H.HUB_OPS.filter((o) => ["eq", "ne", "gt", "gte", "lt", "lte", "empty", "not_empty"].includes(o[0])) : H.HUB_OPS;
            return n.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4, marginTop: 6, paddingTop: 6, borderTop: "1px solid #f2f4f7" }, children: [
              n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "判断的变量", placeholder: "{{开始.用户问题}}", value: rule.left || "", onChange: (v) => writeRule({ left: v }) }),
              n.jsxs("div", { className: "hub-kv-row", children: [
                n.jsx("select", { className: "hub-var-select", style: { width: 110, height: 30, fontSize: 12 }, "aria-label": "比较方式", value: rule.op || "eq", onChange: (e) => writeRule({ op: e.target.value }), children: ops.map(([v, l]) => n.jsx("option", { value: v, children: l }, v)) }),
                (rule.op === "empty" || rule.op === "not_empty") ? null : n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, "aria-label": "比较的值", placeholder: "值", value: rule.right || "", onChange: (e) => writeRule({ right: e.target.value }) }),
                n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => patchAt("conditions", idx, { rules: item.rules.filter((_, i) => i !== at) }), children: "×" }),
              ] }),
            ] }, at);
          }),
          n.jsx("button", { type: "button", className: "btn sm ghost", style: { marginTop: 6 }, onClick: () => patchAt("conditions", idx, { rules: (item.rules || []).concat([{ left: "", op: "contains", right: "" }]) }), children: "+ 添加条件" }),
        ] }, item.id)),
        n.jsx("button", { type: "button", className: "btn sm", onClick: () => push("conditions", { id: H.hubId("c"), label: "条件 " + (conds.length + 1), match: "all", rules: [{ left: "", op: "contains", right: "" }] }), children: "+ 添加 ELIF 分支" }),
        n.jsxs("div", { className: "hub-field-row", style: { marginTop: 10 }, children: [n.jsx("span", { className: "hub-badge-req", children: "ELSE" }), n.jsx("span", { className: "faint", children: "以上条件均不满足时走此出口" })] }),
      ] })));
    }

    /* --- code --- */
    if (type === "code") {
      const inputs = cfg.inputs || {};
      const outs = Array.isArray(cfg.outputs) && cfg.outputs.length ? cfg.outputs : ["结果"];
      parts.push(sec("输入变量", n.jsxs("div", { children: [
        Object.keys(inputs).map((name) => n.jsxs("div", { className: "hub-kv-row", children: [
          n.jsx("input", { className: "hub-var-input", style: { width: 96, height: 32 }, "aria-label": "输入参数名 " + name, defaultValue: name, onBlur: (e) => {
            const nn = e.target.value.trim();
            if (!nn || nn === name || nn in inputs) return;
            const nx = {}; Object.keys(inputs).forEach((kk) => { nx[kk === name ? nn : kk] = inputs[kk]; }); set("inputs", nx);
          } }),
          n.jsx("div", { style: { flex: 1 }, children: n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "来源变量 " + name, placeholder: "选择变量", value: inputs[name] || "", onChange: (v) => set("inputs", { ...inputs, [name]: v }) }) }),
          n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => { const nx = { ...inputs }; delete nx[name]; set("inputs", nx); }, children: "×" }),
        ] }, name)),
        n.jsx("button", { type: "button", className: "btn sm", onClick: () => { let i = Object.keys(inputs).length + 1; while ("arg" + i in inputs) i++; set("inputs", { ...inputs, ["arg" + i]: "" }); }, children: "+ 添加输入" }),
      ] })));
      parts.push(sec("PYTHON3", n.jsx(CodeEditor, { value: cfg.code || "", onChange: (v) => set("code", v), onExpand: () => setCodeExpanded(true) })));
      parts.push(sec("输出变量", n.jsxs("div", { children: [
        outs.map((o, idx) => n.jsxs("div", { className: "hub-kv-row", children: [
          n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, "aria-label": "输出字段 " + idx, value: o, onChange: (e) => { const nx = outs.slice(); nx[idx] = e.target.value; set("outputs", nx.filter(Boolean).length ? nx : ["结果"]); } }),
          n.jsx("span", { className: "hub-badge-type", children: "String" }),
          outs.length > 1 ? n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => set("outputs", outs.filter((_, i) => i !== idx)), children: "×" }) : null,
        ] }, idx)),
        n.jsx("button", { type: "button", className: "btn sm", onClick: () => set("outputs", outs.concat(["out" + (outs.length + 1)])), children: "+ 添加输出" }),
      ] })));
    }

    /* --- text_join --- */
    if (type === "text_join") {
      const refs = Array.from(new Set(String(cfg.template || "").match(/\{\{[^{}]+\}\}/g) || []));
      parts.push(sec("引用变量", refs.length ? n.jsx("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" }, children: refs.map((r) => n.jsx("span", { className: "hub-chip", children: r.slice(2, -2) }, r)) }) : n.jsx("div", { className: "faint", style: { fontSize: 12 }, children: "尚未在模板中引用变量" })));
      parts.push(sec("拼接模板", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 120, ariaLabel: "拼接模板", placeholder: "输入模板，支持 {{节点.字段}}", value: cfg.template || "", onChange: (v) => set("template", v) })));
    }

    /* --- list_op --- */
    if (type === "list_op") {
      parts.push(sec("列表变量", n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "列表变量", placeholder: "选择列表或 JSON 数组变量", value: cfg.source || "", onChange: (v) => set("source", v) })));
      parts.push(sec("筛选", n.jsx("input", { className: "hub-var-input", "aria-label": "只保留包含", placeholder: "留空表示不筛选", value: cfg.contains || "", onChange: (e) => set("contains", e.target.value) })));
      parts.push(sec("排序", n.jsxs("select", { className: "hub-var-select", "aria-label": "排序", value: cfg.sort || "none", onChange: (e) => set("sort", e.target.value), children: [["none", "不排序"], ["asc", "升序"], ["desc", "降序"]].map(([v, l]) => n.jsx("option", { value: v, children: l }, v)) })));
      parts.push(sec("取项", n.jsxs("select", { className: "hub-var-select", "aria-label": "取哪几项", value: cfg.pick || "all", onChange: (e) => set("pick", e.target.value), children: [["all", "全部"], ["first", "第一项"], ["last", "最后一项"]].map(([v, l]) => n.jsx("option", { value: v, children: l }, v)) })));
      parts.push(sec("数量限制", n.jsx("input", { type: "number", min: 0, max: 100, className: "hub-var-input", "aria-label": "只取前几条", value: cfg.take || 0, onChange: (e) => set("take", Number(e.target.value || 0)) })));
    }

    /* --- iteration --- */
    if (type === "iteration") {
      parts.push(sec("输入数组", n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "输入数组", placeholder: "选择数组变量", value: cfg.source || "", onChange: (v) => set("source", v) })));
      parts.push(sec("迭代内变量", n.jsxs("div", { children: [
        n.jsxs("div", { className: "hub-sys-row", children: [n.jsx("span", { children: title + ".当前项" }), n.jsx("span", { className: "hub-badge-type", children: "String" })] }),
        n.jsxs("div", { className: "hub-sys-row", children: [n.jsx("span", { children: title + ".索引" }), n.jsx("span", { className: "hub-badge-type", children: "Number" })] }),
      ] })));
      parts.push(sec("收集输出变量", n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "收集字段", placeholder: "{{体节点.文本}}", value: cfg.outputVar || "", onChange: (v) => set("outputVar", v) })));
      parts.push(sec("最大处理上限", n.jsx("input", { type: "number", min: 1, max: 30, className: "hub-var-input", "aria-label": "最多处理几项", value: cfg.maxItems || 30, onChange: (e) => set("maxItems", Number(e.target.value || 30)) })));
    }

    /* --- loop --- */
    if (type === "loop") {
      const mode = cfg.mode === "condition" ? "condition" : "items";
      parts.push(sec("循环方式", n.jsxs("select", { className: "hub-var-select", "aria-label": "循环方式", value: mode, onChange: (e) => set("mode", e.target.value), children: [
        n.jsx("option", { value: "condition", children: "按条件循环" }), n.jsx("option", { value: "items", children: "按列表逐项处理（旧版兼容）" }),
      ] })));
      if (mode === "condition") {
        parts.push(sec("循环变量", n.jsxs("div", { children: [
          (cfg.variables || []).map((v, idx) => n.jsxs("div", { className: "hub-preview-box", style: { marginBottom: 8 }, children: [
            n.jsxs("div", { className: "hub-kv-row", children: [
              n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, "aria-label": "变量名", placeholder: "count", value: v.key || "", onChange: (e) => patchAt("variables", idx, { key: e.target.value }) }),
              n.jsx("input", { className: "hub-var-input", style: { width: 80, height: 30 }, "aria-label": "初始值", placeholder: "0", value: v.initialValue ?? "", onChange: (e) => patchAt("variables", idx, { initialValue: e.target.value }) }),
              n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => removeAt("variables", idx), children: "×" }),
            ] }),
            n.jsxs("div", { className: "hub-kv-row", children: [
              n.jsxs("select", { className: "hub-var-select", style: { width: 100, height: 30, fontSize: 12 }, "aria-label": "更新方式", value: v.updateMode || "set", onChange: (e) => patchAt("variables", idx, { updateMode: e.target.value }), children: [
                n.jsx("option", { value: "inc", children: "每轮累加" }), n.jsx("option", { value: "set", children: "每轮设为" }),
              ] }),
              n.jsx("div", { style: { flex: 1 }, children: n.jsx(C.HubVarInput, { nodeId, ariaLabel: "更新值", placeholder: v.updateMode === "inc" ? "1" : "{{节点.字段}}", value: v.updateValue ?? "", onChange: (val) => patchAt("variables", idx, { updateValue: val }) }) }),
            ] }),
          ] }, idx)),
          n.jsx("button", { type: "button", className: "btn sm", onClick: () => push("variables", { key: "v" + ((cfg.variables || []).length + 1), initialValue: "0", updateMode: "inc", updateValue: "1" }), children: "+ 添加循环变量" }),
        ] })));
        parts.push(sec("终止条件", n.jsxs("div", { children: [
          n.jsxs("select", { className: "hub-var-select", style: { marginBottom: 6, height: 30 }, "aria-label": "终止满足方式", value: cfg.breakMatch || "all", onChange: (e) => set("breakMatch", e.target.value), children: [
            n.jsx("option", { value: "all", children: "AND（全部满足退出）" }), n.jsx("option", { value: "any", children: "OR（任一满足退出）" }),
          ] }),
          (cfg.breakConditions || []).map((r, idx) => n.jsxs("div", { className: "hub-preview-box", style: { marginBottom: 6 }, children: [
            n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "终止判断变量", placeholder: "{{" + title + ".count}}", value: r.left || "", onChange: (v) => patchAt("breakConditions", idx, { left: v }) }),
            n.jsxs("div", { className: "hub-kv-row", style: { marginTop: 4 }, children: [
              n.jsx("select", { className: "hub-var-select", style: { width: 100, height: 30, fontSize: 12 }, "aria-label": "终止比较方式", value: r.op || "gte", onChange: (e) => patchAt("breakConditions", idx, { op: e.target.value }), children: H.HUB_OPS.map(([v, l]) => n.jsx("option", { value: v, children: l }, v)) }),
              n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, "aria-label": "终止比较值", value: r.right || "", onChange: (e) => patchAt("breakConditions", idx, { right: e.target.value }) }),
              n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => removeAt("breakConditions", idx), children: "×" }),
            ] }),
          ] }, idx)),
          n.jsx("button", { type: "button", className: "btn sm", onClick: () => push("breakConditions", { left: "", op: "gte", right: "" }), children: "+ 添加终止条件" }),
        ] })));
        parts.push(sec("最大循环次数", n.jsx("input", { type: "number", min: 1, max: 30, className: "hub-var-input", "aria-label": "最大次数", value: cfg.maxIterations || 10, onChange: (e) => set("maxIterations", Number(e.target.value || 10)) })));
      } else {
        parts.push(sec("循环内容", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 70, ariaLabel: "循环内容", value: cfg.source || "", onChange: (v) => set("source", v) })));
        parts.push(sec("拆分方式", n.jsx("select", { className: "hub-var-select", "aria-label": "拆分方式", value: cfg.split || "lines", onChange: (e) => set("split", e.target.value), children: [["files", "按上传文件"], ["lines", "按行"], ["blocks", "按空行分段"], ["separator", "按分隔符"], ["json", "JSON 数组"]].map(([v, l]) => n.jsx("option", { value: v, children: l }, v)) })));
        if (cfg.split === "separator") parts.push(sec("分隔符", n.jsx("input", { className: "hub-var-input", value: cfg.separator || "", onChange: (e) => set("separator", e.target.value) })));
        parts.push(sec("最多处理几项", n.jsx("input", { type: "number", min: 1, max: 30, className: "hub-var-input", value: cfg.maxItems || 10, onChange: (e) => set("maxItems", Number(e.target.value || 10)) })));
        parts.push(sec("每项收集内容", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 70, ariaLabel: "每项收集的内容", value: cfg.collect || "", onChange: (v) => set("collect", v) })));
      }
    }

    /* --- knowledge --- */
    if (type === "knowledge") {
      const picked = cfg.knowledgeBaseIds || [];
      const avail = lists.kbs.filter((kb) => !picked.includes(kb.id));
      parts.push(sec("查询变量", n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "查询变量", placeholder: "{{开始.用户问题}}", value: cfg.query || "", onChange: (v) => set("query", v) })));
      parts.push(sec("知识库", n.jsxs("div", { children: [
        picked.map((id) => {
          const kb = lists.kbs.find((x) => x.id === id);
          return n.jsxs("div", { className: "hub-sel-card", children: [
            n.jsx("span", { children: (kb && kb.name) || id }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => set("knowledgeBaseIds", picked.filter((x) => x !== id)), children: "×" }),
          ] }, id);
        }),
        n.jsxs("select", { className: "hub-var-select", "aria-label": "添加知识库", value: "", onChange: (e) => { if (e.target.value) set("knowledgeBaseIds", picked.concat([e.target.value])); e.target.value = ""; }, children: [
          n.jsx("option", { value: "", children: "+ 添加知识库…" }),
          avail.map((kb) => n.jsx("option", { value: kb.id, children: kb.name }, kb.id)),
        ] }),
      ] }), n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => setKbSettingsOpen((v) => !v), children: "检索设置" })));
      if (kbSettingsOpen) {
        parts.push(n.jsxs("div", { className: "hub-preview-box", style: { padding: 10 }, children: [
          sec("检索方式", n.jsx("select", { className: "hub-var-select", "aria-label": "检索方式", value: cfg.mode || "hybrid", onChange: (e) => set("mode", e.target.value), children: [["hybrid", "混合检索"], ["semantic", "向量检索"], ["keyword", "关键词检索"]].map(([v, l]) => n.jsx("option", { value: v, children: l }, v)) })),
          n.jsxs("div", { className: "hub-kv-row", style: { marginTop: 8 }, children: [
            n.jsxs("div", { style: { flex: 1 }, children: [n.jsx("label", { className: "faint", style: { fontSize: 11 }, children: "返回条数 (Top K)" }), n.jsx("input", { type: "number", min: 1, max: 20, className: "hub-var-input", "aria-label": "返回条数", value: cfg.topK ?? 5, onChange: (e) => set("topK", Number(e.target.value || 5)) })] }),
            n.jsxs("div", { style: { flex: 1 }, children: [n.jsx("label", { className: "faint", style: { fontSize: 11 }, children: "Score 阈值" }), n.jsx("input", { type: "number", min: 0, max: 1, step: 0.05, className: "hub-var-input", "aria-label": "相关度下限", value: cfg.threshold ?? 0, onChange: (e) => set("threshold", Number(e.target.value || 0)) })] }),
          ] }),
        ] }));
      }
    }

    /* --- classify --- */
    if (type === "classify") {
      const cats = cfg.categories || [];
      parts.push(modelSelect());
      parts.push(sec("输入变量", n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "输入变量", placeholder: "{{开始.用户问题}}", value: cfg.input || "", onChange: (v) => set("input", v) })));
      parts.push(sec("分类", n.jsxs("div", { children: [
        cats.map((c, idx) => n.jsxs("div", { className: "hub-preview-box", style: { marginBottom: 8 }, "data-category": c.id, children: [
          n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsx("span", { className: "hub-badge-req", children: "分类 " + (idx + 1) }),
            n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, "aria-label": "分类名称", value: c.label || "", maxLength: 20, onChange: (e) => patchAt("categories", idx, { label: e.target.value }) }),
            n.jsx("button", { type: "button", className: "btn sm ghost", "aria-label": "上移分类 " + idx, disabled: idx === 0, onClick: () => set("categories", moveItem(cats, idx, idx - 1)), children: "↑" }),
            n.jsx("button", { type: "button", className: "btn sm ghost", "aria-label": "下移分类 " + idx, disabled: idx === cats.length - 1, onClick: () => set("categories", moveItem(cats, idx, idx + 1)), children: "↓" }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => removeAt("categories", idx), children: "×" }),
          ] }),
          n.jsx("input", { className: "hub-var-input", style: { height: 30 }, "aria-label": "分类说明", placeholder: "分类说明（可选）", value: c.hint || "", onChange: (e) => patchAt("categories", idx, { hint: e.target.value }) }),
        ] }, c.id)),
        n.jsx("button", { type: "button", className: "btn sm", onClick: () => push("categories", { id: H.hubId("c"), label: "分类 " + (cats.length + 1), hint: "" }), children: "+ 添加分类" }),
      ] })));
    }

    /* --- extract --- */
    if (type === "extract") {
      const flds = cfg.fields || [];
      parts.push(modelSelect());
      parts.push(sec("输入变量", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 70, ariaLabel: "输入文本", value: cfg.input || "", onChange: (v) => set("input", v) })));
      parts.push(sec("提取参数", n.jsxs("div", { children: [
        flds.length === 0 ? n.jsx("div", { className: "hub-empty-box", children: "点击右上角 + 添加提取参数" }) : flds.map((f, idx) => n.jsxs("div", { className: "hub-field-row", children: [
          n.jsxs("div", { children: [n.jsx("strong", { children: f.key }), f.hint ? n.jsx("span", { className: "faint", children: " · " + f.hint }) : null] }),
          n.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center" }, children: [
            n.jsx("span", { className: "hub-badge-type", children: f.type || "string" }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => setExtractModal({ index: idx, field: f }), children: "✎" }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => removeAt("fields", idx), children: "×" }),
          ] }),
        ] }, idx)),
      ] }), n.jsx("button", { type: "button", className: "hub-plus-btn", "aria-label": "添加提取参数", onClick: () => setExtractModal({ index: -1, field: null }), children: "+" })));
    }

    /* --- agent --- */
    if (type === "agent") {
      const picked = cfg.toolIds || [];
      const avail = lists.tools.filter((t) => !picked.includes(t.id));
      parts.push(sec("Agent 策略", n.jsx("div", { className: "hub-field-row", children: [n.jsx("span", { children: "FunctionCalling（中台默认）" }), n.jsx("span", { className: "hub-badge-type", children: "自动" })] })));
      parts.push(modelSelect());
      parts.push(sec("工具列表", n.jsxs("div", { children: [
        picked.map((id) => {
          const tl = lists.tools.find((x) => x.id === id);
          return n.jsxs("div", { className: "hub-sel-card", children: [
            n.jsx("span", { children: (tl && tl.name) || id }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => set("toolIds", picked.filter((x) => x !== id)), children: "×" }),
          ] }, id);
        }),
        n.jsxs("select", { className: "hub-var-select", "aria-label": "添加工具", value: "", onChange: (e) => { if (e.target.value) set("toolIds", picked.concat([e.target.value])); e.target.value = ""; }, children: [
          n.jsx("option", { value: "", children: "+ 添加工具…" }),
          avail.map((t) => n.jsx("option", { value: t.id, children: t.name }, t.id)),
        ] }),
      ] })));
      parts.push(sec("指令", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 80, ariaLabel: "系统指令", value: cfg.instruction || "", onChange: (v) => set("instruction", v) })));
      parts.push(sec("查询", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 64, ariaLabel: "查询内容", value: cfg.query || "", onChange: (v) => set("query", v) })));
      parts.push(sec("最大步数", n.jsx("input", { type: "number", min: 1, max: 20, className: "hub-var-input", "aria-label": "最大推理步数", value: cfg.maxSteps || 5, onChange: (e) => set("maxSteps", Number(e.target.value || 5)) })));
    }

    /* --- tool --- */
    if (type === "tool") {
      const tool = lists.tools.find((x) => x.id === cfg.toolId);
      const reloadToolsHere = () => {
        H.hubTry("/tools").then((toolRes) => {
          if (toolRes.ok && Array.isArray(toolRes.data)) {
            setLists((prev) => ({ ...prev, tools: toolRes.data.filter((x) => x.enabled !== false) }));
          }
        });
      };
      parts.push(sec("工具", n.jsxs("select", {
        className: "hub-var-select", "aria-label": "工具", value: cfg.toolId || "",
        onChange: (e) => updateCfg({ ...cfg, toolId: e.target.value || null, credentialId: null, args: {} }),
        children: [n.jsx("option", { value: "", children: "选择工具" })].concat(lists.tools.map((t) => n.jsx("option", { value: t.id, children: t.name }, t.id))),
      })));
      if (tool && (tool.requiresAuth || (tool.config && Array.isArray(tool.config.secrets) && tool.config.secrets.length > 0))) {
        const enabledCreds = (tool.credentials || []).filter((c) => c.enabled);
        const defCred = tool.defaultCredential || enabledCreds.find((c) => c.isDefault) || enabledCreds[0] || null;
        const legacyBound = !!(tool.config && tool.config.secretBindings && Object.keys(tool.config.secretBindings).length > 0);
        const defLabel = defCred
          ? ("跟随工具默认账号（" + defCred.name + "）")
          : (legacyBound ? "跟随工具默认（旧密钥绑定）" : "未配置账号（尝试服务端默认）");
        const openAddAccount = () => {
          if (!window.__hubOpenToolAccountModal) return;
          window.__hubOpenToolAccountModal(tool, null, {
            onSaved: (saved) => {
              reloadToolsHere();
              if (saved && saved.id) set("credentialId", saved.id);
            },
          });
        };
        parts.push(sec("调用账号", n.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [
          n.jsxs("div", { className: "hub-kv-row", style: { marginBottom: 0 }, children: [
            n.jsxs("select", {
              className: "hub-var-select",
              style: { flex: 1, minWidth: 0, height: 34, fontSize: 12 },
              "aria-label": "调用账号",
              value: cfg.credentialId || "",
              onChange: (e) => set("credentialId", e.target.value || null),
              children: [
                n.jsx("option", { value: "", children: defLabel }),
                enabledCreds.map((c) => n.jsx("option", { value: c.id, children: c.name + (c.isDefault ? "（默认）" : "") }, c.id)),
              ],
            }),
            n.jsx("button", { type: "button", className: "btn sm", style: { flex: "none", height: 34 }, onClick: openAddAccount, children: "+ 新增" }),
          ] }),
          (!defCred && !legacyBound && !cfg.credentialId) ? n.jsxs("div", { className: "hub-err", style: { marginTop: 0, background: "#fffaeb", borderColor: "#fedf89", color: "#93370d", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }, children: [
            n.jsx("span", { style: { fontSize: 11 }, children: "尚未配置外部服务账号，建议点击新增并测试连通性。" }),
            n.jsx("button", { type: "button", className: "btn sm", style: { flex: "none", height: 24, fontSize: 11 }, onClick: openAddAccount, children: "去配置" }),
          ] }) : null,
        ] })));
      }
      if (tool && tool.kind === "github" && tool.source) {
        parts.push(n.jsxs("div", { className: "hub-preview-box", style: { fontSize: 12 }, "data-github-source": tool.source.commitSha, children: [
          n.jsxs("div", { className: "row", style: { justifyContent: "space-between", alignItems: "center" }, children: [
            n.jsx("strong", { children: "GitHub 源码溯源 · v" + (tool.source.version || "1.0.0") }),
            n.jsx("a", { href: tool.source.permalink, target: "_blank", rel: "noopener noreferrer", style: { color: "#155eef", textDecoration: "none" }, children: "查看源码 ↗" }),
          ] }),
          n.jsx("div", { className: "faint", style: { marginTop: 4, fontSize: 11, wordBreak: "break-all" }, children: tool.source.repo + "/" + tool.source.path + "@" + String(tool.source.commitSha || "").slice(0, 10) }),
        ] }));
      }
      if (tool && tool.description) parts.push(n.jsx("p", { className: "faint", style: { margin: 0, fontSize: 12 }, children: tool.description }));
      ((tool && tool.parameters) || []).forEach((p) => {
        const args = cfg.args || {};
        const val = args[p.name] == null ? "" : args[p.name];
        const pt = p.type || "string";
        let ctrl;
        if (Array.isArray(p.enum) && p.enum.length) {
          ctrl = n.jsxs("select", { className: "hub-var-select", "aria-label": "参数 " + p.name, value: val, onChange: (e) => set("args", { ...args, [p.name]: e.target.value }), children: [n.jsx("option", { value: "", children: "请选择" })].concat(p.enum.map((ev) => n.jsx("option", { value: ev, children: ev }, ev))) });
        } else if (pt === "boolean") {
          ctrl = n.jsxs("select", { className: "hub-var-select", "aria-label": "参数 " + p.name, value: String(val), onChange: (e) => set("args", { ...args, [p.name]: e.target.value }), children: [n.jsx("option", { value: "", children: "未设" }), n.jsx("option", { value: "true", children: "true" }), n.jsx("option", { value: "false", children: "false" })] });
        } else if (pt === "file" || pt === "file-list") {
          ctrl = n.jsx(C.HubVarInput, { nodeId, singleReplace: true, filterTypes: ["File", "Array[File]"], ariaLabel: "参数 " + p.name, placeholder: p.description || "选择文件变量", value: val, onChange: (v) => set("args", { ...args, [p.name]: v }) });
        } else {
          ctrl = n.jsx(C.HubVarInput, { nodeId, ariaLabel: "参数 " + p.name, placeholder: p.description || "", value: val, onChange: (v) => set("args", { ...args, [p.name]: v }) });
        }
        parts.push(sec(p.name + (p.required ? " *" : "") + " (" + pt + ")", ctrl));
      });
      parts.push(n.jsxs("label", { className: "hub-var-check-row", children: [n.jsx("input", { type: "checkbox", checked: !!cfg.confirm, onChange: (e) => set("confirm", e.target.checked) }), "执行前需要用户确认"] }));
    }

    /* --- http --- */
    if (type === "http") {
      const hRows = parseHeadersText(cfg.headers);
      const { base: uBase, rows: pRows } = parseUrlParams(cfg.url);
      parts.push(sec("API", n.jsxs("div", { className: "hub-kv-row", children: [
        n.jsx("select", { className: "hub-var-select", style: { width: 92, height: 34 }, "aria-label": "请求方法", value: cfg.method || "GET", onChange: (e) => set("method", e.target.value), children: ["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => n.jsx("option", { value: m, children: m }, m)) }),
        n.jsx("div", { style: { flex: 1 }, children: n.jsx(C.HubVarInput, { nodeId, ariaLabel: "请求地址", placeholder: "https://", value: cfg.url || "", onChange: (v) => set("url", v) }) }),
      ] })));
      parts.push(n.jsxs("div", { children: [
        n.jsxs("div", { className: "seg", style: { display: "flex", marginBottom: 8 }, children: [
          ["params", "Params"], ["headers", "Headers"], ["body", "Body"], ["timeout", "超时"],
        ].map(([id, lb]) => n.jsx("button", { type: "button", className: httpTab === id ? "active" : "", style: { flex: 1 }, onClick: () => setHttpTab(id), children: lb }, id)) }),
        httpTab === "params" ? n.jsxs("div", { children: [
          pRows.map((r, idx) => n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, placeholder: "Key", value: r.k, onChange: (e) => { const nx = pRows.slice(); nx[idx] = { ...r, k: e.target.value }; set("url", buildUrlWithParams(uBase, nx)); } }),
            n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, placeholder: "Value", value: r.v, onChange: (e) => { const nx = pRows.slice(); nx[idx] = { ...r, v: e.target.value }; set("url", buildUrlWithParams(uBase, nx)); } }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => set("url", buildUrlWithParams(uBase, pRows.filter((_, i) => i !== idx))), children: "×" }),
          ] }, idx)),
          n.jsx("button", { type: "button", className: "btn sm", onClick: () => set("url", buildUrlWithParams(uBase, pRows.concat([{ k: "key", v: "" }]))), children: "+ 添加参数" }),
        ] }) : null,
        httpTab === "headers" ? n.jsxs("div", { children: [
          hRows.map((r, idx) => n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, placeholder: "Header 名", value: r.k, onChange: (e) => { const nx = hRows.slice(); nx[idx] = { ...r, k: e.target.value }; set("headers", formatHeadersText(nx)); } }),
            n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, placeholder: "Header 值", value: r.v, onChange: (e) => { const nx = hRows.slice(); nx[idx] = { ...r, v: e.target.value }; set("headers", formatHeadersText(nx)); } }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => set("headers", formatHeadersText(hRows.filter((_, i) => i !== idx))), children: "×" }),
          ] }, idx)),
          n.jsx("button", { type: "button", className: "btn sm", onClick: () => set("headers", formatHeadersText(hRows.concat([{ k: "X-Custom", v: "" }]))), children: "+ 添加请求头" }),
        ] }) : null,
        httpTab === "body" ? n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 90, ariaLabel: "请求正文", placeholder: "raw text / JSON", value: cfg.body || "", onChange: (v) => set("body", v) }) : null,
        httpTab === "timeout" ? n.jsxs("div", { className: "hub-var-group", children: [n.jsx("label", { className: "hub-var-label", children: "超时秒数（1–60）" }), n.jsx("input", { type: "number", min: 1, max: 60, className: "hub-var-input", "aria-label": "超时秒数", value: cfg.timeout || 30, onChange: (e) => set("timeout", Number(e.target.value || 30)) })] }) : null,
      ] }));
    }

    /* --- doc_parse --- */
    if (type === "doc_parse") {
      parts.push(sec("输入变量（File / Array[File]）", n.jsx(C.HubVarInput, {
        nodeId, singleReplace: true, filterTypes: ["File", "Array[File]"],
        ariaLabel: "文件变量", placeholder: "留空则解析本轮全部上传文件",
        value: cfg.variableSelector || "", onChange: (v) => set("variableSelector", v),
      })));
      parts.push(n.jsx("div", { className: "hub-preview-box", children: "支持格式：PDF、DOCX、TXT、MD、CSV、XLSX、HTML。选定单个文件变量后仅解析所选文件。" }));
    }

    /* --- assigner --- */
    if (type === "assigner") {
      const allGlobals = ((window.__hubDraftFlow && appId && (window.__hubDraftFlow[appId] || {}).settings) || {}).variables || [];
      const globals = allGlobals.filter((x) => x.valueType !== "llm");
      const addGlobal = () => {
        const key = newGlobalKey.trim();
        if (!key) return;
        H.hubMutateFlow((f) => {
          f.settings = f.settings || { variables: [] };
          f.settings.variables = f.settings.variables || [];
          if (f.settings.variables.some((v) => v.key === key)) throw new Error("已有同名全局变量");
          f.settings.variables.push({ key, label: key, valueType: "text", defaultValue: newGlobalVal });
        }, appId).then(() => { setNewGlobalKey(""); setNewGlobalVal(""); setTick((v) => v + 1); }).catch((e) => setError(e.message));
      };
      parts.push(sec("赋值列表", n.jsxs("div", { children: [
        (cfg.assignments || []).map((a, idx) => n.jsxs("div", { className: "hub-preview-box", style: { marginBottom: 6 }, children: [
          n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsxs("select", { className: "hub-var-select", style: { flex: 1, height: 30 }, "aria-label": "全局变量", value: a.key || "", onChange: (e) => patchAt("assignments", idx, { key: e.target.value }), children: [n.jsx("option", { value: "", children: "选择目标变量" })].concat(globals.map((g) => n.jsx("option", { value: g.key, children: g.label || g.key }, g.key))) }),
            n.jsx("span", { className: "hub-badge-type", children: "覆盖" }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => removeAt("assignments", idx), children: "×" }),
          ] }),
          n.jsx(C.HubVarInput, { nodeId, ariaLabel: "新值", placeholder: "输入新值或引用变量", value: a.value || "", onChange: (v) => patchAt("assignments", idx, { value: v }) }),
        ] }, idx)),
        globals.length ? n.jsx("button", { type: "button", className: "btn sm", onClick: () => push("assignments", { key: globals[0].key, value: "" }), children: "+ 添加赋值" }) : n.jsx("div", { className: "faint", style: { fontSize: 12 }, children: "请先在下方添加全局变量" }),
      ] }), n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => setShowGlobals((v) => !v), children: "管理全局变量 (" + globals.length + ")" })));
      if (showGlobals) {
        parts.push(n.jsxs("div", { className: "hub-preview-box", style: { padding: 10 }, children: [
          globals.map((g) => n.jsxs("div", { className: "hub-sys-row", children: [n.jsx("span", { children: g.key + (g.defaultValue ? " = " + g.defaultValue : "") }), n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => H.hubMutateFlow((f) => { f.settings.variables = f.settings.variables.filter((v) => v.key !== g.key); }, appId).then(() => setTick((v) => v + 1)), children: "×" })] }, g.key)),
          n.jsxs("div", { className: "hub-kv-row", style: { marginTop: 6 }, children: [
            n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, "aria-label": "新全局变量名", placeholder: "变量名", value: newGlobalKey, onChange: (e) => setNewGlobalKey(e.target.value) }),
            n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, "aria-label": "全局变量默认值", placeholder: "默认值", value: newGlobalVal, onChange: (e) => setNewGlobalVal(e.target.value) }),
            n.jsx("button", { type: "button", className: "btn sm primary", onClick: addGlobal, children: "添加" }),
          ] }),
        ] }));
      }
    }

    /* --- aggregator --- */
    if (type === "aggregator") {
      const groups = cfg.groups && cfg.groups.length ? cfg.groups : [{ name: "结果1", variables: [] }];
      const isMulti = groups.length > 1;
      parts.push(sec("聚合模式", n.jsxs("div", { className: "seg", style: { display: "flex" }, children: [
        n.jsx("button", { type: "button", className: !isMulti ? "active" : "", style: { flex: 1 }, onClick: () => set("groups", [groups[0]]), children: "单组" }),
        n.jsx("button", { type: "button", className: isMulti ? "active" : "", style: { flex: 1 }, onClick: () => { if (!isMulti) set("groups", groups.concat([{ name: "结果2", variables: [] }])); }, children: "多组" }),
      ] })));
      parts.push(sec("候选变量（按顺序取首个非空值）", n.jsxs("div", { children: [
        groups.map((g, gi) => n.jsxs("div", { className: "hub-preview-box", style: { marginBottom: 8 }, children: [
          n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, "aria-label": "输出字段名", value: g.name || "", onChange: (e) => { const nx = groups.slice(); nx[gi] = { ...g, name: e.target.value }; set("groups", nx); } }),
            groups.length > 1 ? n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => set("groups", groups.filter((_, i) => i !== gi)), children: "×" }) : null,
          ] }),
          (g.variables || []).map((v, vi) => n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsx("span", { className: "faint", style: { fontSize: 11, width: 18 }, children: (vi + 1) + "." }),
            n.jsx("div", { style: { flex: 1 }, children: n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "聚合的变量", value: v, onChange: (nv) => { const nx = groups.slice(); nx[gi] = { ...g, variables: g.variables.map((o, i) => (i === vi ? nv : o)) }; set("groups", nx); } }) }),
            n.jsx("button", { type: "button", className: "btn sm ghost", disabled: vi === 0, onClick: () => { const nx = groups.slice(); nx[gi] = { ...g, variables: moveItem(g.variables, vi, vi - 1) }; set("groups", nx); }, children: "↑" }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => { const nx = groups.slice(); nx[gi] = { ...g, variables: g.variables.filter((_, i) => i !== vi) }; set("groups", nx); }, children: "×" }),
          ] }, vi)),
          n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => { const nx = groups.slice(); nx[gi] = { ...g, variables: (g.variables || []).concat([""]) }; set("groups", nx); }, children: "+ 添加候选变量" }),
        ] }, gi)),
        n.jsx("button", { type: "button", className: "btn sm", onClick: () => set("groups", groups.concat([{ name: "结果" + (groups.length + 1), variables: [] }])), children: "+ 添加分组" }),
      ] })));
    }

    /* --- form --- */
    if (type === "form") {
      const flds = cfg.fields || [];
      parts.push(sec("提示语", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 64, ariaLabel: "提示语", value: cfg.prompt || "", onChange: (v) => set("prompt", v) })));
      parts.push(sec("表单字段", n.jsxs("div", { children: [
        flds.map((f, idx) => n.jsxs("div", { className: "hub-field-row", children: [
          n.jsxs("span", { children: [n.jsx("strong", { children: f.label || f.key }), f.required ? n.jsx("span", { className: "hub-badge-req", style: { marginLeft: 6 }, children: "必填" }) : null] }),
          n.jsxs("span", { style: { display: "flex", gap: 4 }, children: [
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => setFormModal({ index: idx, field: f }), children: "✎" }),
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => removeAt("fields", idx), children: "×" }),
          ] }),
        ] }, idx)),
      ] }), n.jsx("button", { type: "button", className: "hub-plus-btn", "aria-label": "添加表单字段", onClick: () => setFormModal({ index: -1, field: null }), children: "+" })));
      parts.push(sec("填写预览", n.jsxs("div", { className: "hub-preview-box", style: { padding: 10 }, children: [
        n.jsx("div", { style: { marginBottom: 6, fontWeight: 500 }, children: cfg.prompt || "请填写以下信息" }),
        flds.length ? flds.map((f, idx) => n.jsxs("div", { style: { marginBottom: 6 }, children: [n.jsx("div", { style: { fontSize: 11, color: "#667085" }, children: (f.label || f.key) + (f.required ? " *" : "") }), n.jsx("div", { className: "hub-var-input", style: { height: 26, lineHeight: "26px", fontSize: 11, color: "#98a2b3" }, children: f.placeholder || "请输入" })] }, idx)) : n.jsx("div", { className: "faint", style: { fontSize: 11 }, children: "暂无字段" }),
      ] })));
    }

    /* --- choice --- */
    if (type === "choice") {
      const opts = cfg.options || [];
      parts.push(sec("提示语", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 64, ariaLabel: "提示语", value: cfg.prompt || "", onChange: (v) => set("prompt", v) })));
      parts.push(sec("选项", n.jsxs("div", { children: [
        opts.map((o, idx) => n.jsxs("div", { className: "hub-kv-row", children: [
          n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, "aria-label": "选项名称", value: o.label || "", maxLength: 20, onChange: (e) => patchAt("options", idx, { label: e.target.value }) }),
          n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => removeAt("options", idx), children: "×" }),
        ] }, o.id)),
        n.jsx("button", { type: "button", className: "btn sm", onClick: () => push("options", { id: H.hubId("o"), label: "选项 " + (opts.length + 1) }), children: "+ 添加选项" }),
      ] })));
      parts.push(sec("选项预览", n.jsxs("div", { className: "hub-preview-box", children: [
        n.jsx("div", { style: { marginBottom: 6 }, children: cfg.prompt || "请选择：" }),
        n.jsx("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" }, children: opts.map((o) => n.jsx("span", { className: "btn sm", style: { pointerEvents: "none" }, children: o.label || "选项" }, o.id)) }),
      ] })));
      parts.push(n.jsxs("label", { className: "hub-var-check-row", children: [n.jsx("input", { type: "checkbox", checked: !!cfg.allowNote, onChange: (e) => set("allowNote", e.target.checked) }), "允许用户补充说明"] }));
      parts.push(sec("最多重来次数", n.jsx("input", { type: "number", min: 1, max: 10, className: "hub-var-input", "aria-label": "最多重来几次", value: cfg.maxRounds || 3, onChange: (e) => set("maxRounds", Number(e.target.value || 3)) })));
    }

    /* --- handoff --- */
    if (type === "handoff") {
      parts.push(sec("转接原因", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 90, ariaLabel: "转人工原因", value: cfg.reason || "", onChange: (v) => set("reason", v) })));
      parts.push(n.jsx("div", { className: "hub-empty-box", children: "此节点为终止节点，执行后转接人工客服并结束当前自动流程。" }));
    }

    /* --- rewrite --- */
    if (type === "rewrite") {
      parts.push(modelSelect());
      parts.push(sec("当前问题", n.jsx(C.HubVarInput, { nodeId, singleReplace: true, ariaLabel: "当前问题", value: cfg.query || "", onChange: (v) => set("query", v) })));
      parts.push(n.jsxs("label", { className: "hub-var-check-row", children: [n.jsx("input", { type: "checkbox", checked: cfg.useHistory !== false, onChange: (e) => set("useHistory", e.target.checked) }), "携带历史对话"] }));
      if (cfg.useHistory !== false) parts.push(sec("历史轮数", n.jsx("input", { type: "number", min: 1, max: 20, className: "hub-var-input", "aria-label": "历史轮数", value: cfg.historyTurns || 6, onChange: (e) => set("historyTurns", Number(e.target.value || 6)) })));
      parts.push(sec("改写提示词", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 90, ariaLabel: "改写提示词", value: cfg.prompt || "", onChange: (v) => set("prompt", v) })));
    }

    /* --- subapp --- */
    if (type === "subapp") {
      parts.push(sec("已发布子应用", n.jsxs("select", {
        className: "hub-var-select", "aria-label": "已发布子应用", value: cfg.appId || "",
        onChange: (e) => updateCfg({ ...cfg, appId: e.target.value || null, fields: {} }),
        children: [n.jsx("option", { value: "", children: "选择已发布应用" })].concat(lists.apps.map((a) => n.jsx("option", { value: a.id, children: a.name }, a.id))),
      })));
      parts.push(sec("输入问题", n.jsx(C.HubVarInput, { nodeId, ariaLabel: "输入问题", value: cfg.question || "", onChange: (v) => set("question", v) })));
      subappFields.forEach((f) => {
        const fmap = cfg.fields || {};
        parts.push(sec("字段映射：" + (f.label || f.key) + (f.required ? " *" : ""), n.jsx(C.HubVarInput, { nodeId, ariaLabel: "子应用字段 " + f.key, value: fmap[f.key] || "", onChange: (v) => set("fields", { ...fmap, [f.key]: v }) })));
      });
    }

    /* --- export --- */
    if (type === "export") {
      parts.push(sec("文件格式", n.jsx("select", { className: "hub-var-select", "aria-label": "文件格式", value: cfg.format || "docx", onChange: (e) => set("format", e.target.value), children: [["docx", "Word (.docx)"], ["pdf", "PDF (.pdf)"], ["xlsx", "Excel (.xlsx)"]].map(([v, l]) => n.jsx("option", { value: v, children: l }, v)) })));
      parts.push(sec("文档模板", n.jsx("select", { className: "hub-var-select", "aria-label": "文档模板", value: cfg.template || "report", onChange: (e) => set("template", e.target.value), children: [["report", "报告模板（标题+正文）"], ["table", "表格汇总模板"], ["plain", "简洁正文模板"]].map(([v, l]) => n.jsx("option", { value: v, children: l }, v)) })));
      parts.push(sec("文档标题", n.jsx(C.HubVarInput, { nodeId, ariaLabel: "文档标题", value: cfg.title || "", onChange: (v) => set("title", v) })));
      parts.push(sec("导出内容", n.jsx(C.HubVarInput, { nodeId, multiline: true, minHeight: 110, ariaLabel: "导出内容", value: cfg.content || "", onChange: (v) => set("content", v) })));
      parts.push(sec("文件名", n.jsx(C.HubVarInput, { nodeId, ariaLabel: "文件名", value: cfg.filename || "", onChange: (v) => set("filename", v) })));
    }

    /* 底部带类型输出变量 + 失败处理 + 下一步 */
    const nodeOuts = H.hubNodeOutputs({ id: nodeId, type, title, config: cfg }).filter(Boolean);
    if (type === "tool" && cfg.toolId) {
      const tObj = lists.tools.find((x) => x.id === cfg.toolId);
      ((tObj && tObj.outputs) || []).forEach((o) => { if (o.name && !nodeOuts.includes(o.name)) nodeOuts.push(o.name); });
    }
    const outlets = H.hubOutletsOf(type, cfg);
    const footer = n.jsxs(n.Fragment, { children: [
      nodeOuts.length ? n.jsxs("div", { className: "hub-next-box", children: [
        n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 6 }, children: "输出变量" }),
        nodeOuts.map((o) => {
          let ot = "String";
          if (type === "extract") {
            const ef = (cfg.fields || []).find((x) => x.key === o);
            if (ef && ef.type) ot = ef.type;
          } else if (type === "tool" && cfg.toolId) {
            const tObj = lists.tools.find((x) => x.id === cfg.toolId);
            const tf = ((tObj && tObj.outputs) || []).find((x) => x.name === o);
            if (tf && tf.type) ot = tf.type;
          } else if (type === "iteration" && o === "结果") ot = "Array";
          else if (type === "list_op" && o !== "数量") ot = "Array";
          return n.jsxs("div", { className: "hub-sys-row", children: [n.jsx("span", { children: o }), n.jsx("span", { className: "hub-badge-type", children: ot })] }, o);
        }),
      ] }) : null,
      type !== "end" && type !== "handoff" ? n.jsxs("div", { className: "hub-kv-row", style: { marginTop: 8, justifyContent: "space-between" }, children: [
        n.jsx("span", { className: "faint", style: { fontSize: 12 }, children: "失败时处理" }),
        n.jsxs("select", { className: "hub-var-select", style: { width: 140, height: 30, fontSize: 12 }, "aria-label": "失败时处理", value: onError, onChange: (e) => {
          const nv = e.target.value === "retry" ? "retry" : "stop";
          setOnError(nv);
          window.__hubUpdateNode(nodeId, (item) => { item.onError = nv; }, appId).catch((err) => setError(err.message));
        }, children: [n.jsx("option", { value: "stop", children: "终止流程" }), n.jsx("option", { value: "retry", children: "自动重试 2 次" })] }),
      ] }) : null,
      n.jsx(S.HubNextConnector, { nodeId, outlets, onError: setError, onChanged: () => setTick((v) => v + 1) }),
    ] });

    return n.jsxs(n.Fragment, { children: [
      n.jsxs(S.HubPanelShell, {
        node, type, title, onTitleChange: setTitle, onTitleBlur: commitTitle,
        desc, onDescChange: setDesc, onDescBlur: commitDesc,
        tab, onTabChange: setTab, canRun: !H.HUB_NO_TRY[type],
        canDelete: true, onDelete: deleteSelf, onDuplicate: duplicateSelf,
        footer,
        children: [
          parts,
          error ? n.jsx("div", { className: "hub-err", children: error }) : null,
        ],
      }),
      extractModal ? n.jsx(ExtractFieldModal, {
        initial: extractModal.field, onClose: () => setExtractModal(null),
        onSave: (fld) => {
          const nx = (cfg.fields || []).slice();
          if (extractModal.index >= 0) nx[extractModal.index] = fld; else nx.push(fld);
          set("fields", nx);
        },
      }) : null,
      formModal ? n.jsx(S.HubFieldModal, {
        initial: formModal.field, isEdit: formModal.index >= 0, formOnly: true,
        onClose: () => setFormModal(null),
        onSave: (draft) => {
          const nx = (cfg.fields || []).slice();
          const cleaned = {
            key: draft.key, label: draft.label || draft.key, type: draft.type,
            required: !!draft.required, placeholder: draft.placeholder || "",
            options: (draft.type === "select" || draft.type === "multiselect") ? String(draft.optionsText || "").split(/[、,，]+/).map((s) => s.trim()).filter(Boolean) : [],
          };
          if (formModal.index >= 0) nx[formModal.index] = cleaned; else nx.push(cleaned);
          set("fields", nx);
          return "";
        },
      }) : null,
      codeExpanded ? n.jsx("div", { className: "hub-var-mask", onMouseDown: (e) => { if (e.target === e.currentTarget) setCodeExpanded(false); }, children: n.jsxs("div", { className: "hub-var-modal is-wide", role: "dialog", "aria-label": "展开编辑 Python 代码", children: [
        n.jsxs("div", { className: "hub-var-title", children: [n.jsx("span", { children: "Python 代码编辑器" }), n.jsx("button", { type: "button", className: "btn sm", onClick: () => setCodeExpanded(false), children: "收起" })] }),
        n.jsx(CodeEditor, { value: cfg.code || "", onChange: (v) => set("code", v) }),
      ] }) }) : null,
    ] });
  }
  window.HubNodePanel = HubNodePanel;
})();
