"use strict";
/* 知枢界面模块：共用面板外壳、变量编辑居中弹窗、用户输入/开始占位/定时/Webhook 面板、自定义节点卡片与便签。 */
(function () {
  const H = window.__hub;
  const C = window.__hubCore;
  if (!H || !C) return;
  const k = H.React;
  const n = H.jsx;

  const FIELD_TYPES = [
    { id: "text", label: "文本", tag: "string", icon: "Aa" },
    { id: "textarea", label: "段落", tag: "string", icon: "¶" },
    { id: "select", label: "下拉选项", tag: "select", icon: "▾" },
    { id: "multiselect", label: "多选", tag: "array[string]", icon: "☑" },
    { id: "number", label: "数字", tag: "number", icon: "#" },
    { id: "checkbox", label: "勾选框", tag: "boolean", icon: "✓" },
    { id: "file", label: "单文件", tag: "file", icon: "📄" },
    { id: "file-list", label: "文件列表", tag: "array[file]", icon: "📚" },
    { id: "json_object", label: "JSON 对象", tag: "object", icon: "{}" },
  ];
  const FORM_FIELD_TYPES = FIELD_TYPES.filter((t) => ["text", "textarea", "select", "multiselect", "number", "checkbox"].includes(t.id));
  function fieldTypeMeta(id) { return FIELD_TYPES.find((t) => t.id === id) || FIELD_TYPES[0]; }

  const NODE_META = {
    start: { color: "#155eef", icon: "▶", help: "声明流程开始前需要用户输入的参数与文件。" },
    start_placeholder: { color: "#667085", icon: "+", help: "选择一种开始方式（用户输入、定时触发或 Webhook）。" },
    trigger_schedule: { color: "#155eef", icon: "⏰", help: "按计划时间自动启动流程。" },
    trigger_webhook: { color: "#0e9384", icon: "⚡", help: "通过 HTTP 请求触发流程。" },
    reply: { color: "#12b76a", icon: "💬", help: "向用户输出固定文本或拼接上游变量。" },
    end: { color: "#f79009", icon: "■", help: "结束流程；Workflow 可在此声明命名输出结果。" },
    note: { color: "#f79009", icon: "✎", help: "画布说明便签，不参与执行。" },
    iteration: { color: "#0ba5ec", icon: "↻", help: "对数组中的每一项依次执行迭代体并有序收集结果。" },
    loop: { color: "#0ba5ec", icon: "∞", help: "按条件或逐项重复执行循环体，支持次数上限。" },
    branch: { color: "#06aed4", icon: "⑂", help: "按 IF / ELIF / ELSE 条件决定后续分支。" },
    code: { color: "#2e90fa", icon: "</>", help: "运行 Python 代码处理输入变量并返回输出字段。" },
    text_join: { color: "#2e90fa", icon: "T", help: "按模板将多个上游变量拼接为一段文本。" },
    list_op: { color: "#2e90fa", icon: "☰", help: "对列表变量进行筛选、排序、取项和数量限制。" },
    knowledge: { color: "#12b76a", icon: "📖", help: "从已选知识库检索相关分段。" },
    classify: { color: "#7a5af8", icon: "🏷", help: "使用大模型将输入分类到指定分支。" },
    extract: { color: "#7a5af8", icon: "{}", help: "使用大模型从文本中抽取结构化字段。" },
    agent: { color: "#0e9384", icon: "✦", help: "让模型按策略自主选择并调用工具。" },
    tool: { color: "#0e9384", icon: "🔧", help: "调用已注册的中台工具并传入参数。" },
    http: { color: "#6172f3", icon: "🌐", help: "发送 HTTP 请求并返回状态码与响应正文。" },
    doc_parse: { color: "#12b76a", icon: "📑", help: "解析选定的文件变量或本轮上传文件为纯文本。" },
    llm: { color: "#7a5af8", icon: "★", help: "调用大模型生成回复。" },
    assigner: { color: "#2e90fa", icon: "≔", help: "更新全局变量的值。" },
    aggregator: { color: "#2e90fa", icon: "⊕", help: "按顺序聚合多个同类型候选变量，取首个非空值。" },
    form: { color: "#dd2590", icon: "📋", help: "暂停流程并向用户展示表单，提交后继续。" },
    choice: { color: "#dd2590", icon: "◉", help: "暂停流程让用户从多个选项中选择，按选项分支继续。" },
    handoff: { color: "#f04438", icon: "👤", help: "结束当前流程并转接人工客服。" },
    rewrite: { color: "#7a5af8", icon: "✎", help: "结合历史对话改写补全当前问题。" },
    subapp: { color: "#6757e8", icon: "⧉", help: "调用当前用户有权使用的已发布子应用。" },
    export: { color: "#0e9384", icon: "⬇", help: "将内容导出为 Word、PDF 或 Excel 文件。" },
  };

  /* ---------- 1. 共用右侧面板外壳 ---------- */
  function HubPanelShell({
    node, type, title, onTitleChange, onTitleBlur, desc, onDescChange, onDescBlur,
    tab, onTabChange, showTabs = true, canRun = false, canDelete = true, onDelete, onDuplicate,
    children, footer,
  }) {
    const meta = NODE_META[type] || { color: "#3370ff", icon: "◆", help: "" };
    const [showHelp, setShowHelp] = k.useState(false);
    const [moreOpen, setMoreOpen] = k.useState(false);
    const moreRef = k.useRef(null);

    k.useEffect(() => {
      if (!moreOpen) return undefined;
      const fn = (e) => { if (moreRef.current && !moreRef.current.contains(e.target)) setMoreOpen(false); };
      document.addEventListener("mousedown", fn, true);
      return () => document.removeEventListener("mousedown", fn, true);
    }, [moreOpen]);

    const doClose = () => {
      if (window.__hubFlushSaves) window.__hubFlushSaves();
      if (window.__hubClearSelection) window.__hubClearSelection();
    };
    const doRun = () => {
      if (window.__hubFlushSaves) window.__hubFlushSaves();
      if (window.__hubTryStep) window.__hubTryStep(node);
    };

    return n.jsxs("div", { className: "hub-panel", "data-panel-type": type, "data-panel-node": node && node.id, children: [
      n.jsxs("div", { className: "hub-panel-head", children: [
        n.jsx("span", { className: "hub-panel-icon", style: { background: meta.color }, children: meta.icon }),
        n.jsx("input", {
          className: "hub-panel-title-in", "aria-label": "节点名称", value: title,
          onChange: (e) => onTitleChange(e.target.value), onBlur: onTitleBlur,
        }),
        canRun ? n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "运行", title: "试这一步", onClick: doRun, children: "▶" }) : null,
        meta.help ? n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "说明", title: meta.help, onClick: () => setShowHelp((v) => !v), children: "?" }) : null,
        n.jsxs("span", { ref: moreRef, style: { position: "relative" }, children: [
          n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "更多", onClick: () => setMoreOpen((v) => !v), children: "⋯" }),
          moreOpen ? n.jsxs("div", { className: "hub-app-menu", style: { position: "absolute", right: 0, top: 30, width: 150 }, children: [
            onDuplicate ? n.jsx("button", { type: "button", className: "hub-app-menu-item", onClick: () => { setMoreOpen(false); onDuplicate(); }, children: "复制节点" }) : null,
            n.jsx("button", {
              type: "button", className: "hub-app-menu-item is-danger",
              disabled: !canDelete,
              title: canDelete ? "删除节点" : "用户输入节点不能删除",
              onClick: () => { setMoreOpen(false); if (canDelete && onDelete) onDelete(); },
              children: canDelete ? "删除" : "不可删除",
            }),
          ] }) : null,
        ] }),
        n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "关闭", onClick: doClose, children: "×" }),
      ] }),
      showHelp && meta.help ? n.jsx("div", { className: "hub-preview-box", style: { margin: "0 14px 6px" }, children: meta.help }) : null,
      n.jsx("input", {
        className: "hub-panel-desc-in", "aria-label": "描述", placeholder: "添加描述…",
        value: desc, onChange: (e) => onDescChange(e.target.value), onBlur: onDescBlur,
      }),
      showTabs ? n.jsxs("div", { className: "hub-panel-tabs", role: "tablist", children: [
        n.jsx("button", { type: "button", role: "tab", "aria-selected": tab === "config", className: "hub-panel-tab" + (tab === "config" ? " is-on" : ""), onClick: () => onTabChange("config"), children: "设置" }),
        n.jsx("button", { type: "button", role: "tab", "aria-selected": tab === "last", className: "hub-panel-tab" + (tab === "last" ? " is-on" : ""), onClick: () => onTabChange("last"), children: "上次运行" }),
      ] }) : null,
      n.jsxs("div", { className: "hub-panel-body", children: [
        tab === "last" && showTabs ? n.jsx(C.HubLastRunView, { node }) : children,
        tab === "config" && footer ? footer : null,
      ] }),
    ] });
  }

  /* 下一步连接器（可连已有节点，也可直接添加并连接新节点） */
  function HubNextConnector({ nodeId, outlets, onError, onChanged }) {
    const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
    const edges = (flow && flow.edges) || [];
    const nodes = (flow && flow.nodes) || [];
    const targets = H.flowTargets(nodeId);
    const list = outlets || [{ id: "out", label: "下一步" }];
    if (!list.length) return null;

    const addAndConnect = async (handle, kind) => {
      if (!kind) return;
      const app = window.__hubFlowApp;
      if (!app) return;
      try {
        await H.hubMutateFlow((fl) => {
          const src = (fl.nodes || []).find((x) => x.id === nodeId);
          const sp = (src && src.position) || { x: 100, y: 100 };
          const pos = window.__hubPickPosition ? window.__hubPickPosition(fl, kind) : { x: sp.x + 300, y: sp.y };
          const title = (H.HUB_OWN_PANEL && H.HUB_OWN_PANEL[kind]) || kind;
          const nid = H.hubId("n");
          fl.nodes.push({ id: nid, type: kind, title: H.hubUniqueTitle(fl.nodes, title), desc: "", position: pos, config: H.hubDefaultConfig(kind), onError: "stop" });
          fl.edges = fl.edges || [];
          fl.edges.push({ id: H.hubId("e"), source: nodeId, sourceHandle: handle || "out", target: nid });
        }, app.id);
        if (onChanged) onChanged();
      } catch (err) { if (onError) onError(err.message || "添加并连接失败"); }
    };

    const unlink = async (edgeId) => {
      const app = window.__hubFlowApp;
      if (!app) return;
      try {
        await H.hubMutateFlow((fl) => {
          fl.edges = (fl.edges || []).filter((e) => e.id !== edgeId);
        }, app.id);
        if (onChanged) onChanged();
      } catch (err) { if (onError) onError(err.message || "断开失败"); }
    };

    return n.jsxs("div", { className: "hub-next-box", children: [
      n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 8 }, children: "下一步" }),
      list.map((outlet) => {
        const linked = edges.filter((e) => e.source === nodeId && (e.sourceHandle || "out") === outlet.id);
        return n.jsxs("div", { style: { marginBottom: 10 }, children: [
          list.length > 1 ? n.jsx("div", { className: "faint", style: { fontSize: 11, marginBottom: 4 }, children: outlet.label }) : null,
          linked.map((e) => {
            const tn = nodes.find((x) => x.id === e.target);
            return n.jsxs("div", { className: "hub-next-item", children: [
              n.jsx("span", { children: "→ " + ((tn && tn.title) || e.target) }),
              n.jsx("button", { type: "button", className: "btn sm ghost", style: { padding: "0 6px", height: 22 }, onClick: () => unlink(e.id), children: "断开" }),
            ] }, e.id);
          }),
          n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsxs("select", {
              className: "hub-var-select", style: { flex: 1, minWidth: 0, height: 32, fontSize: 12 }, value: "",
              "aria-label": "连接 " + outlet.label,
              onChange: (ev) => {
                const tid = ev.target.value; ev.target.value = "";
                if (!tid) return;
                window.__hubConnectNode(nodeId, tid, outlet.id).then(() => onChanged && onChanged()).catch((err) => onError && onError(err.message || "连接失败"));
              },
              children: [n.jsx("option", { value: "", children: "选择已有节点…" })].concat(targets.map((t) => n.jsx("option", { value: t.id, children: t.title || t.id }, t.id))),
            }),
            n.jsxs("select", {
              className: "hub-var-select", style: { flex: "none", width: 108, height: 32, fontSize: 12 }, value: "",
              "aria-label": "新建并连接 " + outlet.label,
              onChange: (ev) => { const kd = ev.target.value; ev.target.value = ""; addAndConnect(outlet.id, kd); },
              children: [
                n.jsx("option", { value: "", children: "+ 新建节点" }),
                ["llm", "reply", "knowledge", "branch", "code", "text_join", "end"].map((kd) => n.jsx("option", { value: kd, children: (H.HUB_OWN_PANEL && H.HUB_OWN_PANEL[kd]) || (kd === "llm" ? "AI 对话" : kd) }, kd)),
              ],
            }),
          ] }),
        ] }, outlet.id);
      }),
    ] });
  }

  /* ---------- 2. 居中「添加变量 / 编辑变量」弹窗 ---------- */
  function HubFieldModal({ initial, isEdit, onClose, onSave, formOnly }) {
    const types = formOnly ? FORM_FIELD_TYPES : FIELD_TYPES;
    const init = initial || {
      key: "", label: "", type: "text", required: true, hidden: false,
      maxLength: "", default: "", placeholder: "",
      optionsText: "", defaultChecked: null,
      fileTypes: [], uploadMethods: [], extensionsText: "", maxCount: 5, schemaText: "",
    };
    const [f, setF] = k.useState({
      ...init,
      type: init.type || "text",
      required: isEdit ? !!init.required : (init.required !== false),
      hidden: !!init.hidden,
      maxLength: init.maxLength ?? "",
      default: init.default ?? "",
      placeholder: init.placeholder || "",
      optionsText: init.optionsText != null ? init.optionsText : (Array.isArray(init.options) ? init.options.join("、") : ""),
      extensionsText: init.extensionsText != null ? init.extensionsText : (Array.isArray(init.extensions) ? init.extensions.join("、") : ""),
      schemaText: init.schemaText != null ? init.schemaText : (init.jsonSchema ? JSON.stringify(init.jsonSchema, null, 2) : ""),
      fileTypes: Array.isArray(init.fileTypes) ? init.fileTypes.slice() : [],
      uploadMethods: Array.isArray(init.uploadMethods) ? init.uploadMethods.slice() : [],
      maxCount: init.maxCount || 5,
    });
    const [typeOpen, setTypeOpen] = k.useState(false);
    const [err, setErr] = k.useState("");
    const [busy, setBusy] = k.useState(false);

    k.useEffect(() => {
      const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } };
      document.addEventListener("keydown", onKey, true);
      return () => document.removeEventListener("keydown", onKey, true);
    }, [onClose]);

    const set = (key, val) => setF((prev) => ({ ...prev, [key]: val }));
    const meta = fieldTypeMeta(f.type);
    const isFile = f.type === "file" || f.type === "file-list";

    const submit = async () => {
      setErr("");
      const key = String(f.key || "").trim();
      const label = String(f.label || "").trim() || key;
      if (!key) { setErr("请输入变量名称"); return; }
      const draft = {
        ...f,
        key, label,
        maxLength: (f.type === "text" || f.type === "textarea") && f.maxLength !== "" && f.maxLength != null ? Number(f.maxLength) : null,
        maxCount: f.type === "file-list" ? Number(f.maxCount || 5) : null,
        hidden: isFile || f.required ? false : !!f.hidden,
      };
      setBusy(true);
      try {
        const maybeErr = await onSave(draft);
        if (maybeErr) { setErr(String(maybeErr)); setBusy(false); return; }
        onClose();
      } catch (e) {
        setErr(e.message || "保存失败");
        setBusy(false);
      }
    };

    const toggleArr = (key, val) => {
      const cur = Array.isArray(f[key]) ? f[key].slice() : [];
      const i = cur.indexOf(val);
      if (i >= 0) cur.splice(i, 1); else cur.push(val);
      set(key, cur);
    };

    return n.jsx("div", {
      className: "hub-var-mask", "data-hub-modal": "field",
      onMouseDown: (e) => { if (e.target === e.currentTarget) onClose(); },
      children: n.jsxs("div", {
        className: "hub-var-modal", role: "dialog", "aria-modal": "true",
        "aria-label": isEdit ? "编辑变量" : "添加变量",
        children: [
          n.jsx("h2", { className: "hub-var-title", children: isEdit ? "编辑变量" : "添加变量" }),
          n.jsxs("div", { className: "hub-var-body", children: [
            /* 1. 字段类型 */
            n.jsxs("div", { className: "hub-var-group", style: { position: "relative" }, children: [
              n.jsx("label", { className: "hub-var-label", children: "字段类型" }),
              n.jsxs("button", {
                type: "button", className: "hub-var-type-btn", "aria-label": "字段类型", "aria-expanded": typeOpen,
                onClick: () => setTypeOpen((v) => !v),
                children: [
                  n.jsxs("span", { className: "hub-var-type-left", children: [n.jsx("span", { children: meta.icon }), n.jsx("span", { children: meta.label })] }),
                  n.jsxs("span", { className: "hub-var-type-right", children: [n.jsx("span", { children: meta.tag }), n.jsx("span", { children: "▾" })] }),
                ],
              }),
              typeOpen ? n.jsx("div", { className: "hub-var-type-menu", role: "listbox", "aria-label": "选择字段类型", children: types.map((t) => n.jsxs("button", {
                type: "button", role: "option", className: "hub-var-type-opt" + (t.id === f.type ? " is-on" : ""),
                onClick: () => { setF((prev) => ({ ...prev, type: t.id, hidden: (t.id === "file" || t.id === "file-list") ? false : prev.hidden })); setTypeOpen(false); },
                children: [
                  n.jsxs("span", { className: "hub-var-type-left", children: [n.jsx("span", { children: t.icon }), n.jsx("span", { children: t.label })] }),
                  n.jsx("span", { className: "hub-badge-type", children: t.tag }),
                ],
              }, t.id)) }) : null,
            ] }),
            /* 2. 变量名称 */
            n.jsxs("div", { className: "hub-var-group", children: [
              n.jsx("label", { className: "hub-var-label", htmlFor: "hub-vf-key", children: "变量名称" }),
              n.jsx("input", { id: "hub-vf-key", className: "hub-var-input", "aria-label": "变量名称", placeholder: "请输入", value: f.key, onChange: (e) => set("key", e.target.value) }),
            ] }),
            /* 3. 显示名称 */
            n.jsxs("div", { className: "hub-var-group", children: [
              n.jsx("label", { className: "hub-var-label", htmlFor: "hub-vf-label", children: "显示名称" }),
              n.jsx("input", { id: "hub-vf-label", className: "hub-var-input", "aria-label": "显示名称", placeholder: "请输入", value: f.label, onChange: (e) => set("label", e.target.value) }),
            ] }),
            /* 4. 最大长度（文本/段落）或类型专属配置 */
            (f.type === "text" || f.type === "textarea") ? n.jsxs("div", { className: "hub-var-group", children: [
              n.jsx("label", { className: "hub-var-label", htmlFor: "hub-vf-maxlen", children: "最大长度" }),
              n.jsx("input", { id: "hub-vf-maxlen", type: "number", min: 1, max: f.type === "textarea" ? 10000 : 256, className: "hub-var-input", "aria-label": "最大长度", placeholder: "留空不限", value: f.maxLength, onChange: (e) => set("maxLength", e.target.value) }),
            ] }) : null,
            (f.type === "select" || f.type === "multiselect") ? n.jsxs("div", { className: "hub-var-group", children: [
              n.jsx("label", { className: "hub-var-label", htmlFor: "hub-vf-opts", children: "选项" }),
              n.jsx("input", { id: "hub-vf-opts", className: "hub-var-input", "aria-label": "选项", placeholder: "多个选项用顿号「、」分隔", value: f.optionsText, onChange: (e) => set("optionsText", e.target.value) }),
            ] }) : null,
            f.type === "checkbox" ? n.jsxs("div", { className: "hub-var-group", children: [
              n.jsx("label", { className: "hub-var-label", children: "默认状态" }),
              n.jsxs("select", { className: "hub-var-select", "aria-label": "默认状态", value: f.defaultChecked === true ? "true" : f.defaultChecked === false ? "false" : "", onChange: (e) => set("defaultChecked", e.target.value === "true" ? true : e.target.value === "false" ? false : null), children: [
                n.jsx("option", { value: "", children: "不预设" }),
                n.jsx("option", { value: "false", children: "默认不勾选" }),
                n.jsx("option", { value: "true", children: "默认勾选" }),
              ] }),
            ] }) : null,
            isFile ? n.jsxs(n.Fragment, { children: [
              n.jsxs("div", { className: "hub-var-group", children: [
                n.jsx("label", { className: "hub-var-label", children: "支持的文件类型" }),
                n.jsx("div", { style: { display: "flex", gap: 10, flexWrap: "wrap" }, children: [["document", "文档"], ["image", "图片"], ["audio", "音频"], ["video", "视频"], ["custom", "其他"]].map(([id, lb]) => n.jsxs("label", { className: "hub-var-check-row", children: [n.jsx("input", { type: "checkbox", checked: f.fileTypes.includes(id), onChange: () => toggleArr("fileTypes", id) }), lb] }, id)) }),
              ] }),
              n.jsxs("div", { className: "hub-var-group", children: [
                n.jsx("label", { className: "hub-var-label", children: "上传方式" }),
                n.jsx("div", { style: { display: "flex", gap: 12 }, children: [["local_file", "本地上传"], ["remote_url", "URL"]].map(([id, lb]) => n.jsxs("label", { className: "hub-var-check-row", children: [n.jsx("input", { type: "checkbox", checked: f.uploadMethods.includes(id), onChange: () => toggleArr("uploadMethods", id) }), lb] }, id)) }),
              ] }),
              n.jsxs("div", { className: "hub-var-group", children: [
                n.jsx("label", { className: "hub-var-label", children: "允许的扩展名" }),
                n.jsx("input", { className: "hub-var-input", "aria-label": "允许的扩展名", placeholder: "用顿号分隔，留空不限", value: f.extensionsText, onChange: (e) => set("extensionsText", e.target.value) }),
              ] }),
              f.type === "file-list" ? n.jsxs("div", { className: "hub-var-group", children: [
                n.jsx("label", { className: "hub-var-label", children: "最大上传数量" }),
                n.jsx("input", { type: "number", min: 1, max: 10, className: "hub-var-input", "aria-label": "最大上传数量", value: f.maxCount, onChange: (e) => set("maxCount", e.target.value) }),
              ] }) : null,
            ] }) : null,
            f.type === "json_object" ? n.jsxs("div", { className: "hub-var-group", children: [
              n.jsx("label", { className: "hub-var-label", children: "JSON Schema" }),
              n.jsx("textarea", { className: "hub-var-textarea", "aria-label": "JSON Schema", placeholder: "可选的 JSON 对象结构约束", value: f.schemaText, onChange: (e) => set("schemaText", e.target.value) }),
            ] }) : null,
            /* 5. 默认值 */
            (f.type === "text" || f.type === "textarea" || f.type === "number" || f.type === "select") ? n.jsxs("div", { className: "hub-var-group", children: [
              n.jsx("label", { className: "hub-var-label", htmlFor: "hub-vf-def", children: "默认值" }),
              n.jsx("input", { id: "hub-vf-def", type: f.type === "number" ? "number" : "text", className: "hub-var-input", "aria-label": "默认值", placeholder: "请输入", value: f.default, onChange: (e) => set("default", e.target.value) }),
            ] }) : null,
            /* 6. 必填 + 隐藏并预填 */
            n.jsxs("div", { className: "hub-var-group", style: { gap: 10 }, children: [
              n.jsxs("label", { className: "hub-var-check-row", children: [
                n.jsx("input", { type: "checkbox", "aria-label": "必填", checked: !!f.required, onChange: (e) => setF((prev) => ({ ...prev, required: e.target.checked, hidden: e.target.checked ? false : prev.hidden })) }),
                n.jsx("span", { children: "必填" }),
              ] }),
              (!isFile && !formOnly) ? n.jsxs("label", { className: "hub-var-check-row" + (f.required ? " is-disabled" : ""), children: [
                n.jsx("input", { type: "checkbox", "aria-label": "隐藏并预填", checked: !!f.hidden && !f.required, disabled: !!f.required, onChange: (e) => setF((prev) => ({ ...prev, hidden: e.target.checked, required: false })) }),
                n.jsx("span", { children: "隐藏并预填" }),
                n.jsx("span", { className: "hub-var-tip", title: "对终端用户隐藏该字段并自动使用默认值；必填字段不可隐藏。", children: "?" }),
              ] }) : null,
            ] }),
            err ? n.jsx("div", { className: "hub-err", children: err }) : null,
          ] }),
          /* 7. 底部按钮 */
          n.jsxs("div", { className: "hub-var-foot", children: [
            n.jsx("button", { type: "button", className: "hub-btn-cancel", onClick: onClose, children: "取消" }),
            n.jsx("button", { type: "button", className: "hub-btn-save", disabled: busy, onClick: submit, children: busy ? "保存中…" : "保存" }),
          ] }),
        ],
      }),
    });
  }

  /* 后续触发时间预览（用于定时触发） */
  function nextScheduleRuns(cfg) {
    if (!cfg || (cfg.mode || "visual") === "cron") return [];
    const freq = cfg.frequency || "daily";
    const [hh, mm] = String(cfg.time || "09:00").split(":").map((x) => Number(x) || 0);
    const results = [];
    const cur = new Date();
    cur.setSeconds(0, 0);
    cur.setMinutes(cur.getMinutes() + 1);
    for (let i = 0; i < 60 * 24 * 45 && results.length < 3; i++) {
      const m = cur.getMinutes(), h = cur.getHours(), d = cur.getDate(), w = cur.getDay();
      let hit = false;
      if (freq === "hourly") hit = m === (Number(cfg.minute) || 0);
      else if (freq === "daily") hit = h === hh && m === mm;
      else if (freq === "weekly") hit = h === hh && m === mm && (cfg.weekdays || []).includes(w);
      else if (freq === "monthly") hit = h === hh && m === mm && (cfg.monthDays || [1]).includes(d);
      if (hit) results.push(cur.getFullYear() + "-" + String(cur.getMonth() + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0") + " " + String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0"));
      cur.setMinutes(cur.getMinutes() + (freq === "hourly" ? 1 : (h === hh && m === mm ? 60 * 24 : 15)));
      if (freq !== "hourly" && results.length === 0 && i === 0) {
        cur.setTime(Date.now());
        cur.setHours(hh, mm, 0, 0);
        if (cur.getTime() <= Date.now()) cur.setDate(cur.getDate() + 1);
      }
    }
    return results;
  }

  /* ---------- 3. HubStartPanel（start / start_placeholder / trigger_schedule / trigger_webhook） ---------- */
  function HubStartPanel({ node }) {
    const [error, setError] = k.useState("");
    const [info, setInfo] = k.useState(null);
    const [title, setTitle] = k.useState((node.data && node.data.title) || "");
    const [desc, setDesc] = k.useState("");
    const [tab, setTab] = k.useState("config");
    const [fields, setFields] = k.useState([]);
    const [allow, setAllow] = k.useState(false);
    const [schedule, setSchedule] = k.useState(null);
    const [hook, setHook] = k.useState(null);
    const [phQuery, setPhQuery] = k.useState("");
    const [modal, setModal] = k.useState(null); // { index, field } | null
    const [pendingDelKey, setPendingDelKey] = k.useState("");
    const [copied, setCopied] = k.useState(false);
    const [showHookOut, setShowHookOut] = k.useState(false);
    const [tick, setTick] = k.useState(0);

    k.useEffect(() => {
      let alive = true;
      setError(""); setTab("config"); setModal(null); setPendingDelKey("");
      const app = window.__hubFlowApp;
      if (!app) return undefined;
      H.hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft").then((loaded) => {
        if (!alive) return;
        const flow = (loaded.draft || {}).flow || {};
        const found = (flow.nodes || []).find((item) => item.id === node.id);
        if (!found) { setError("这一步还没写进已保存的流程"); return; }
        window.__hubDraftFlow = window.__hubDraftFlow || {};
        window.__hubDraftFlow[app.id] = flow;
        setInfo(found);
        setTitle(found.title || "");
        setDesc(found.desc || "");
        setFields(((found.config && found.config.fields) || []).map((f) => ({
          ...f, savedKey: f.key,
          optionsText: (f.options || []).join("、"),
          extensionsText: (f.extensions || []).join("、"),
          schemaText: f.jsonSchema ? JSON.stringify(f.jsonSchema) : "",
        })));
        setAllow(!!(found.config && found.config.allowUpload));
        setSchedule({ ...(found.config || {}) });
        setHook({ ...(found.config || {}) });
      }).catch((err) => { if (alive) setError(err.message || "读不到这一步"); });
      return () => { alive = false; };
    }, [node.id, tick]);

    if (!info) return n.jsx("div", { className: "hub-panel", style: { padding: 16 }, children: n.jsx("p", { className: error ? "hub-err" : "faint", children: error || "正在读取…" }) });

    const commitTitle = () => {
      const val = title.trim() || info.title || "用户输入";
      if (val === info.title) return;
      window.__hubUpdateNode(node.id, (item) => { item.title = val; }).then(() => setTick((v) => v + 1)).catch((e) => setError(e.message));
    };
    const commitDesc = () => {
      if (desc === (info.desc || "")) return;
      window.__hubUpdateNode(node.id, (item) => { item.desc = desc.slice(0, 100); }).catch((e) => setError(e.message));
    };
    const doDelete = () => window.__hubDeleteNode(node.id).catch((e) => setError(e.message || "删除失败"));

    /* start_placeholder */
    if (info.type === "start_placeholder") {
      const entries = [
        { id: "start", title: "用户输入", group: "手动入口", icon: "▶", color: "#155eef", desc: "由用户填写表单字段、提问或上传文件后启动流程。" },
        { id: "trigger_schedule", title: "定时触发", group: "自动触发", icon: "⏰", color: "#155eef", desc: "按可视化频率或 Cron 表达式定时自动运行流程。" },
        { id: "trigger_webhook", title: "Webhook", group: "自动触发", icon: "⚡", color: "#0e9384", desc: "生成专属 HTTP 接收地址，收到请求后自动运行流程。" },
      ].filter((e) => !phQuery.trim() || e.title.includes(phQuery) || e.desc.includes(phQuery));
      const groups = Array.from(new Set(entries.map((e) => e.group)));
      const choose = (kind) => {
        setError("");
        window.__hubUpdateNode(node.id, (current, flow) => {
          if (kind === "start" && (flow.nodes || []).some((o) => o.id !== current.id && o.type === "start")) throw new Error("用户输入只能有一个");
          H.hubReplacePlaceholder(flow, kind, H.hubDefaultConfig(kind), H.HUB_ENTRY_TITLE[kind], current.id);
        }).then(() => setTick((v) => v + 1)).catch((e) => setError(e.message || "切换失败"));
      };
      return n.jsxs(HubPanelShell, {
        node, type: "start_placeholder", title, onTitleChange: setTitle, onTitleBlur: commitTitle,
        desc, onDescChange: setDesc, onDescBlur: commitDesc, showTabs: false, canDelete: true, onDelete: doDelete,
        children: [
          n.jsx("input", { className: "hub-var-input", "aria-label": "搜索开始方式", placeholder: "搜索开始方式…", value: phQuery, onChange: (e) => setPhQuery(e.target.value) }),
          groups.map((g) => n.jsxs("div", { children: [
            n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 6 }, children: g }),
            entries.filter((e) => e.group === g).map((e) => n.jsxs("button", { type: "button", className: "hub-ph-card", onClick: () => choose(e.id), children: [
              n.jsx("span", { className: "hub-panel-icon", style: { background: e.color }, children: e.icon }),
              n.jsxs("div", { children: [
                n.jsx("div", { style: { fontWeight: 600, marginBottom: 2 }, children: e.title }),
                n.jsx("div", { className: "faint", style: { fontSize: 12 }, children: e.desc }),
              ] }),
            ] }, e.id)),
          ] }, g)),
          error ? n.jsx("div", { className: "hub-err", children: error }) : null,
        ],
      });
    }

    /* trigger_schedule */
    if (info.type === "trigger_schedule" && schedule) {
      const setS = (k1, v) => setSchedule((prev) => ({ ...prev, [k1]: v }));
      const mdays = Array.isArray(schedule.monthDays) && schedule.monthDays.length ? schedule.monthDays.slice().sort((a, b) => a - b) : [1];
      const toggleMday = (d) => {
        const next = mdays.includes(d) ? mdays.filter((x) => x !== d) : mdays.concat([d]).sort((a, b) => a - b);
        setS("monthDays", next.length ? next : [d]);
      };
      const nextRuns = nextScheduleRuns(schedule);
      const saveSched = () => {
        setError("");
        window.__hubUpdateNode(node.id, (item) => {
          item.config = { ...schedule, minute: Number(schedule.minute || 0), monthDays: mdays };
        }).then(() => setTick((v) => v + 1)).catch((e) => setError(e.message || "保存失败"));
      };
      return n.jsxs(HubPanelShell, {
        node, type: "trigger_schedule", title, onTitleChange: setTitle, onTitleBlur: commitTitle,
        desc, onDescChange: setDesc, onDescBlur: commitDesc, tab, onTabChange: setTab, canDelete: true, onDelete: doDelete,
        footer: n.jsx(HubNextConnector, { nodeId: node.id, onError: setError, onChanged: () => setTick((v) => v + 1) }),
        children: [
          n.jsxs("div", { className: "seg", style: { display: "flex", width: "100%" }, children: [
            n.jsx("button", { type: "button", className: (schedule.mode || "visual") === "visual" ? "active" : "", style: { flex: 1 }, onClick: () => setS("mode", "visual"), children: "可视化" }),
            n.jsx("button", { type: "button", className: schedule.mode === "cron" ? "active" : "", style: { flex: 1 }, onClick: () => setS("mode", "cron"), children: "Cron" }),
          ] }),
          schedule.mode === "cron" ? n.jsxs("div", { className: "hub-var-group", children: [
            n.jsx("label", { className: "hub-var-label", children: "Cron 表达式" }),
            n.jsx("input", { className: "hub-var-input", "aria-label": "Cron", placeholder: "0 9 * * *", value: schedule.cronExpression || "", onChange: (e) => setS("cronExpression", e.target.value) }),
          ] }) : n.jsxs(n.Fragment, { children: [
            n.jsxs("div", { className: "hub-var-group", children: [
              n.jsx("label", { className: "hub-var-label", children: "频率" }),
              n.jsxs("select", { className: "hub-var-select", "aria-label": "频率", value: schedule.frequency || "daily", onChange: (e) => setS("frequency", e.target.value), children: [["hourly", "每小时"], ["daily", "每天"], ["weekly", "每周"], ["monthly", "每月"]].map(([v, l]) => n.jsx("option", { value: v, children: l }, v)) }),
            ] }),
            schedule.frequency === "hourly"
              ? n.jsxs("div", { className: "hub-var-group", children: [n.jsx("label", { className: "hub-var-label", children: "第几分" }), n.jsx("input", { type: "number", min: 0, max: 59, className: "hub-var-input", "aria-label": "分钟", value: schedule.minute || 0, onChange: (e) => setS("minute", Number(e.target.value || 0)) })] })
              : n.jsxs("div", { className: "hub-var-group", children: [n.jsx("label", { className: "hub-var-label", children: "触发时间" }), n.jsx("input", { type: "time", className: "hub-var-input", "aria-label": "时间", value: schedule.time || "09:00", onChange: (e) => setS("time", e.target.value) })] }),
            schedule.frequency === "weekly" ? n.jsxs("div", { className: "hub-var-group", children: [
              n.jsx("label", { className: "hub-var-label", children: "星期" }),
              n.jsx("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" }, children: ["日", "一", "二", "三", "四", "五", "六"].map((lb, idx) => n.jsx("button", {
                type: "button", className: "hub-mday-btn" + ((schedule.weekdays || []).includes(idx) ? " is-on" : ""), style: { width: 34 },
                onClick: () => {
                  const cur = (schedule.weekdays || []).filter((d) => d !== idx);
                  if (!(schedule.weekdays || []).includes(idx)) cur.push(idx);
                  setS("weekdays", cur.sort((a, b) => a - b));
                }, children: lb,
              }, idx)) }),
            ] }) : null,
            schedule.frequency === "monthly" ? n.jsxs("div", { className: "hub-var-group", children: [
              n.jsxs("label", { className: "hub-var-label", children: ["每月日期（已选：", mdays.join("、"), " 日）"] }),
              n.jsx("div", { className: "hub-mday-grid", "data-month-days": mdays.join(","), children: Array.from({ length: 31 }, (_, i) => i + 1).map((d) => n.jsx("button", {
                type: "button", className: "hub-mday-btn" + (mdays.includes(d) ? " is-on" : ""),
                "data-mday": d, "aria-pressed": mdays.includes(d),
                onClick: () => toggleMday(d), children: d,
              }, d)) }),
            ] }) : null,
          ] }),
          n.jsxs("div", { className: "hub-var-group", children: [
            n.jsx("label", { className: "hub-var-label", children: "时区" }),
            n.jsx("input", { className: "hub-var-input", "aria-label": "时区", value: schedule.timezone || "Asia/Shanghai", onChange: (e) => setS("timezone", e.target.value) }),
          ] }),
          nextRuns.length ? n.jsxs("div", { className: "hub-preview-box", children: [
            n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 4 }, children: "后续触发时间预览" }),
            nextRuns.map((r) => n.jsx("div", { style: { fontSize: 12 }, children: r }, r)),
          ] }) : null,
          n.jsx("button", { type: "button", className: "hub-btn-save", onClick: saveSched, children: "保存时间" }),
          error ? n.jsx("div", { className: "hub-err", children: error }) : null,
        ],
      });
    }

    /* trigger_webhook */
    if (info.type === "trigger_webhook" && hook) {
      const setH = (k1, v) => setHook((prev) => ({ ...prev, [k1]: v }));
      const url = hook.token ? (window.location.origin + "/api/hooks/" + hook.token) : "";
      const copyUrl = async () => {
        if (!url) return;
        try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* 忽略 */ }
      };
      const kvSec = (label, key) => n.jsxs("div", { children: [
        n.jsxs("div", { className: "hub-sec-head", children: [
          n.jsx("span", { className: "hub-sec-title", children: label }),
          n.jsx("button", { type: "button", className: "hub-plus-btn", "aria-label": "添加" + label, onClick: () => setH(key, (hook[key] || []).concat([{ name: "", required: false }])), children: "+" }),
        ] }),
        (hook[key] || []).map((row, idx) => n.jsxs("div", { className: "hub-kv-row", children: [
          n.jsx("input", { className: "hub-var-input", style: { flex: 1, height: 30 }, placeholder: "字段名", "aria-label": label + "名称", value: row.name || "", onChange: (e) => { const nx = (hook[key] || []).slice(); nx[idx] = { ...row, name: e.target.value }; setH(key, nx); } }),
          n.jsxs("label", { className: "hub-var-check-row", style: { fontSize: 12 }, children: [n.jsx("input", { type: "checkbox", checked: !!row.required, onChange: (e) => { const nx = (hook[key] || []).slice(); nx[idx] = { ...row, required: e.target.checked }; setH(key, nx); } }), "必填"] }),
          n.jsx("button", { type: "button", className: "btn sm ghost", "aria-label": "删除" + label + "行", onClick: () => setH(key, (hook[key] || []).filter((_, i) => i !== idx)), children: "×" }),
        ] }, key + idx)),
      ] });
      const saveHook = () => {
        setError("");
        window.__hubUpdateNode(node.id, (item) => {
          item.config = {
            ...hook,
            statusCode: Number(hook.statusCode || 200),
            headers: (hook.headers || []).filter((r) => r.name),
            params: (hook.params || []).filter((r) => r.name),
            body: (hook.body || []).filter((r) => r.name),
          };
        }).then(() => setTick((v) => v + 1)).catch((e) => setError(e.message || "保存失败"));
      };
      return n.jsxs(HubPanelShell, {
        node, type: "trigger_webhook", title, onTitleChange: setTitle, onTitleBlur: commitTitle,
        desc, onDescChange: setDesc, onDescBlur: commitDesc, tab, onTabChange: setTab, canDelete: true, onDelete: doDelete,
        footer: n.jsx(HubNextConnector, { nodeId: node.id, onError: setError, onChanged: () => setTick((v) => v + 1) }),
        children: [
          n.jsxs("div", { className: "hub-var-group", children: [
            n.jsx("label", { className: "hub-var-label", children: "Webhook 地址" }),
            url ? n.jsxs("div", { className: "hub-kv-row", children: [
              n.jsx("input", { className: "hub-var-input", readOnly: true, value: url, style: { flex: 1, fontSize: 11 } }),
              n.jsx("button", { type: "button", className: "btn sm", onClick: copyUrl, children: copied ? "已复制" : "复制" }),
            ] }) : n.jsx("div", { className: "hub-empty-box", children: "发布后自动生成接收地址" }),
          ] }),
          n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsxs("div", { className: "hub-var-group", style: { flex: 1 }, children: [
              n.jsx("label", { className: "hub-var-label", children: "请求方法" }),
              n.jsxs("select", { className: "hub-var-select", "aria-label": "请求方法", value: hook.method || "POST", onChange: (e) => setH("method", e.target.value), children: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"].map((m) => n.jsx("option", { value: m, children: m }, m)) }),
            ] }),
            n.jsxs("div", { className: "hub-var-group", style: { flex: 1 }, children: [
              n.jsx("label", { className: "hub-var-label", children: "内容类型" }),
              n.jsxs("select", { className: "hub-var-select", "aria-label": "内容类型", value: hook.contentType || "application/json", onChange: (e) => setH("contentType", e.target.value), children: [n.jsx("option", { value: "application/json", children: "application/json" }), n.jsx("option", { value: "text/plain", children: "text/plain" })] }),
            ] }),
          ] }),
          kvSec("Headers", "headers"),
          kvSec("Params", "params"),
          kvSec("Body", "body"),
          n.jsxs("div", { className: "hub-kv-row", children: [
            n.jsxs("div", { className: "hub-var-group", style: { width: 100 }, children: [
              n.jsx("label", { className: "hub-var-label", children: "响应状态码" }),
              n.jsx("input", { type: "number", className: "hub-var-input", "aria-label": "响应状态码", value: hook.statusCode || 200, onChange: (e) => setH("statusCode", Number(e.target.value || 200)) }),
            ] }),
            n.jsxs("div", { className: "hub-var-group", style: { flex: 1 }, children: [
              n.jsx("label", { className: "hub-var-label", children: "响应正文" }),
              n.jsx("input", { className: "hub-var-input", "aria-label": "响应正文", value: hook.responseBody || "", onChange: (e) => setH("responseBody", e.target.value) }),
            ] }),
          ] }),
          n.jsxs("div", { children: [
            n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => setShowHookOut((v) => !v), children: (showHookOut ? "▾ " : "▸ ") + "输出变量" }),
            showHookOut ? n.jsx("div", { className: "hub-preview-box", children: H.hubNodeOutputs(info).map((o) => n.jsxs("div", { className: "hub-sys-row", children: [n.jsx("span", { children: o }), n.jsx("span", { className: "hub-badge-type", children: "String" })] }, o)) }) : null,
          ] }),
          n.jsx("button", { type: "button", className: "hub-btn-save", onClick: saveHook, children: "保存钩子" }),
          error ? n.jsx("div", { className: "hub-err", children: error }) : null,
        ],
      });
    }

    /* 真实用户输入节点 (start) */
    const isWorkflow = H.hubWorkflowCanvas(window.__hubFlowApp);
    const saveFieldsList = async (nextFields, nextAllow, prevFields) => {
      const result = H.hubCleanStartFields(nextFields);
      if (result.error) return result.error;
      const renames = H.hubStartFieldRenames(nextFields, result.fields);
      await window.__hubUpdateNode(node.id, (item, flow) => {
        if (renames.length) H.hubRenameStartFieldRefs(flow, node.id, renames);
        item.config = { ...(item.config || {}), fields: result.fields, allowUpload: nextAllow != null ? nextAllow : allow };
      });
      setTick((v) => v + 1);
      return "";
    };
    const handleSaveModal = async (draftField) => {
      const next = fields.slice();
      if (modal.index >= 0) next[modal.index] = { ...draftField, savedKey: fields[modal.index].savedKey || fields[modal.index].key };
      else next.push({ ...draftField, savedKey: "" });
      return saveFieldsList(next, allow, fields);
    };
    const requestDeleteField = async (idx) => {
      setError("");
      const f = fields[idx];
      const key = String(f.savedKey || f.key || "").trim();
      const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
      if (key && flow && H.hubStartFieldUsed(flow, node.id, key)) {
        setPendingDelKey(key);
        return;
      }
      const remain = fields.filter((_, i) => i !== idx);
      const err = await saveFieldsList(remain, allow, fields).catch((e) => e.message || "删除失败");
      if (err) setError(err);
    };
    const confirmDeleteField = async () => {
      const removed = pendingDelKey;
      const remain = fields.filter((f) => String(f.savedKey || f.key || "").trim() !== removed);
      const result = H.hubCleanStartFields(remain);
      if (result.error) { setError(result.error); return; }
      try {
        await window.__hubUpdateNode(node.id, (item, flow) => {
          H.hubClearStartFieldRefs(flow, node.id, removed);
          item.config = { ...(item.config || {}), fields: result.fields, allowUpload: allow };
        });
        setPendingDelKey("");
        setTick((v) => v + 1);
      } catch (e) { setError(e.message || "删除失败"); }
    };
    const toggleAllow = async (nextVal) => {
      setAllow(nextVal);
      try {
        await window.__hubUpdateNode(node.id, (item) => { item.config = { ...(item.config || {}), allowUpload: nextVal }; });
        setTick((v) => v + 1);
      } catch (e) { setAllow(!nextVal); setError(e.message || "保存失败"); }
    };

    return n.jsxs(n.Fragment, { children: [
      n.jsxs(HubPanelShell, {
        node, type: "start", title, onTitleChange: setTitle, onTitleBlur: commitTitle,
        desc, onDescChange: setDesc, onDescBlur: commitDesc, tab, onTabChange: setTab,
        canRun: false, canDelete: false,
        footer: n.jsx(HubNextConnector, { nodeId: node.id, onError: setError, onChanged: () => setTick((v) => v + 1) }),
        children: [
          n.jsxs("div", { children: [
            n.jsxs("div", { className: "hub-sec-head", children: [
              n.jsx("span", { className: "hub-sec-title", children: "输入字段" }),
              n.jsx("button", { type: "button", className: "hub-plus-btn", "aria-label": "添加输入字段", "data-act": "add-field", onClick: () => setModal({ index: -1, field: null }), children: "+" }),
            ] }),
            fields.length === 0
              ? n.jsx("div", { className: "hub-empty-box", children: "设置的输入可以在工作流中使用" })
              : fields.map((f, idx) => {
                  const fm = fieldTypeMeta(f.type);
                  return n.jsxs("div", { className: "hub-field-row", "data-field-key": f.key, children: [
                    n.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, flex: 1, minWidth: 0, overflow: "hidden" }, children: [
                      n.jsx("span", { className: "hub-badge-type", style: { fontWeight: 700, color: "#155eef", flex: "none" }, children: fm.icon }),
                      n.jsx("strong", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flexShrink: 0, maxWidth: "48%" }, title: f.key, children: f.key }),
                      f.label && f.label !== f.key ? n.jsx("span", { className: "faint", style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }, title: f.label, children: "· " + f.label }) : null,
                    ] }),
                    n.jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, flex: "none" }, children: [
                      f.required ? n.jsx("span", { className: "hub-badge-req", children: "必填" }) : null,
                      n.jsx("span", { className: "hub-badge-type", children: fm.tag }),
                      n.jsx("button", { type: "button", className: "btn sm ghost", style: { padding: "0 5px", height: 22 }, "aria-label": "编辑 " + f.key, onClick: () => setModal({ index: idx, field: f }), children: "✎" }),
                      n.jsx("button", { type: "button", className: "btn sm ghost", style: { padding: "0 5px", height: 22, color: "#d92d20" }, "aria-label": "删除 " + f.key, onClick: () => requestDeleteField(idx), children: "×" }),
                    ] }),
                  ] }, f.savedKey || f.key || idx);
                }),
          ] }),
          pendingDelKey ? n.jsxs("div", { className: "hub-err", style: { background: "#fffaeb", borderColor: "#fedf89", color: "#93370d" }, children: [
            n.jsx("div", { style: { marginBottom: 8 }, children: "「" + pendingDelKey + "」正在被下游节点引用，确认删除后将同时清除相关引用。" }),
            n.jsxs("div", { style: { display: "flex", gap: 8 }, children: [
              n.jsx("button", { type: "button", className: "btn sm", onClick: () => setPendingDelKey(""), children: "取消" }),
              n.jsx("button", { type: "button", className: "btn sm primary", onClick: confirmDeleteField, children: "确认删除" }),
            ] }),
          ] }) : null,
          n.jsx("div", { className: "hub-div" }),
          /* 只读系统变量 */
          n.jsxs("div", { "data-sys-vars": isWorkflow ? "workflow" : "chatflow", children: [
            !isWorkflow ? n.jsxs("div", { className: "hub-sys-row", children: [
              n.jsxs("span", { children: [n.jsx("span", { style: { color: "#155eef", marginRight: 6 }, children: "{x}" }), "userinput.query"] }),
              n.jsx("span", { className: "hub-badge-type", children: "String" }),
            ] }) : null,
            n.jsxs("div", { className: "hub-sys-row", children: [
              n.jsxs("span", { children: [
                n.jsx("span", { style: { color: "#155eef", marginRight: 6 }, children: "{x}" }),
                "userinput.files",
                isWorkflow ? n.jsx("span", { className: "hub-badge-legacy", children: "LEGACY" }) : null,
              ] }),
              n.jsx("span", { className: "hub-badge-type", children: "Array[File]" }),
            ] }),
            n.jsxs("label", { className: "hub-var-check-row", style: { marginTop: 6, paddingLeft: 8, fontSize: 12 }, children: [
              n.jsx("input", { type: "checkbox", checked: allow, onChange: (e) => toggleAllow(e.target.checked) }),
              "允许上传文件",
            ] }),
          ] }),
          error ? n.jsx("div", { className: "hub-err", children: error }) : null,
        ],
      }),
      modal ? n.jsx(HubFieldModal, { initial: modal.field, isEdit: modal.index >= 0, onClose: () => setModal(null), onSave: handleSaveModal }) : null,
    ] });
  }
  window.HubStartPanel = HubStartPanel;

  /* ---------- 4. 便签画布内编辑组件 ---------- */
  const NOTE_COLORS = ["#fffbe6", "#eff4ff", "#ecfdf3", "#fdf2f8", "#f3f4f6"];
  function HubNoteCard({ id, data, selected }) {
    const cfg = data.config || {};
    const [text, setText] = k.useState(cfg.text != null ? cfg.text : (data.lines || []).join("\n"));
    const [color, setColor] = k.useState(cfg.color || "#fffbe6");
    const [size, setSize] = k.useState({ w: cfg.width || 220, h: cfg.height || 120 });
    const [active, setActive] = k.useState(false);
    const wrapRef = k.useRef(null);
    const taRef = k.useRef(null);
    k.useEffect(() => {
      setText(cfg.text != null ? cfg.text : (data.lines || []).join("\n"));
      setColor(cfg.color || "#fffbe6");
      setSize({ w: cfg.width || 220, h: cfg.height || 120 });
    }, [id, cfg.text, cfg.color, cfg.width, cfg.height]);
    k.useEffect(() => {
      if (!active) return undefined;
      const fn = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setActive(false); };
      document.addEventListener("mousedown", fn, true);
      return () => document.removeEventListener("mousedown", fn, true);
    }, [active]);

    const persist = (nextText, nextColor, nextSize) => {
      const app = window.__hubFlowApp;
      if (!app) return;
      window.__hubUpdateNode(id, (item) => {
        item.config = {
          text: String(nextText || "").slice(0, 500),
          color: nextColor || "#fffbe6",
          width: Math.max(120, Math.min(800, Math.round((nextSize && nextSize.w) || 220))),
          height: Math.max(80, Math.min(600, Math.round((nextSize && nextSize.h) || 120))),
        };
      }, app.id).catch(() => {});
    };
    const onResizeEnd = () => {
      if (!taRef.current) return;
      const w = Math.max(120, Math.round(taRef.current.offsetWidth + 24));
      const h = Math.max(80, Math.round(taRef.current.offsetHeight + 24));
      if (Math.abs(w - size.w) > 4 || Math.abs(h - size.h) > 4) {
        const ns = { w, h };
        setSize(ns);
        persist(text, color, ns);
      }
    };
    const duplicate = () => {
      window.__hubAddEntry && window.__hubAddEntry("note", { config: { text, color, width: size.w, height: size.h } });
    };
    const showBar = selected || active;
    return n.jsxs("div", {
      ref: wrapRef,
      className: "hub-note-card", "data-hub-node-type": "note", "data-note-color": color,
      style: { background: color, width: size.w, minHeight: size.h, borderColor: showBar ? "#155eef" : "rgba(16,24,40,0.14)" },
      onMouseDown: () => setActive(true),
      children: [
        showBar ? n.jsxs("div", { className: "hub-note-toolbar nodrag", onMouseDown: (e) => e.stopPropagation(), children: [
          NOTE_COLORS.map((c) => n.jsx("button", {
            type: "button", className: "hub-note-swatch" + (c === color ? " is-on" : ""),
            style: { background: c }, "aria-label": "便签颜色 " + c,
            onClick: (e) => { e.stopPropagation(); setColor(c); persist(text, c, size); },
          }, c)),
          n.jsx("button", { type: "button", className: "btn sm ghost", style: { padding: "0 6px", height: 22 }, onClick: (e) => { e.stopPropagation(); duplicate(); }, children: "复制" }),
          n.jsx("button", { type: "button", className: "btn sm ghost", style: { padding: "0 6px", height: 22, color: "#d92d20" }, onClick: (e) => { e.stopPropagation(); window.__hubDeleteNode && window.__hubDeleteNode(id); }, children: "删除" }),
        ] }) : null,
        n.jsx("textarea", {
          ref: taRef, className: "hub-note-textarea nodrag nowheel", "aria-label": "便签内容",
          placeholder: "在此输入说明…", value: text,
          style: { width: Math.max(96, size.w - 24), height: Math.max(56, size.h - 24) },
          onChange: (e) => setText(e.target.value),
          onBlur: () => persist(text, color, size),
          onMouseUp: onResizeEnd,
        }),
      ],
    });
  }

  /* ---------- 5. 自定义画布节点卡片渲染器 ---------- */
  window.__hubRenderCard = ({ id, data, selected, Handle, Position, statusColors, StatusIcon }) => {
    const t = data.hubType;
    if (!t) return undefined;
    if (t === "note") return n.jsx(HubNoteCard, { id, data, selected });

    const meta = NODE_META[t] || { color: "#3370ff", icon: "◆" };
    const st = data.status || "idle";
    const borderColor = selected ? "#155eef" : ((statusColors && statusColors[st]) || "#eaecf0");
    const isEntry = t === "start" || t === "start_placeholder" || t === "trigger_schedule" || t === "trigger_webhook";
    const isEnd = t === "end" || t === "handoff";
    const cfg = data.config || {};

    /* iteration / loop 容器卡片 */
    if (t === "iteration" || t === "loop") {
      const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
      const childIds = flow ? Array.from(C.collectBodyChildren(flow, id)) : [];
      const childNodes = childIds.map((cid) => (flow.nodes || []).find((x) => x.id === cid)).filter(Boolean);
      const quickAddChild = async (e) => {
        e.stopPropagation();
        const app = window.__hubFlowApp;
        if (!app) return;
        await H.hubMutateFlow((fl) => {
          const self = (fl.nodes || []).find((x) => x.id === id);
          const sp = (self && self.position) || { x: 0, y: 0 };
          const nid = H.hubId("n");
          fl.nodes.push({ id: nid, type: "text_join", title: H.hubUniqueTitle(fl.nodes, "文本拼接"), desc: "", position: { x: sp.x + 360, y: sp.y + 80 + childNodes.length * 140 }, config: H.hubDefaultConfig("text_join"), onError: "stop" });
          fl.edges = fl.edges || [];
          fl.edges.push({ id: H.hubId("e"), source: id, sourceHandle: "body", target: nid });
        }, app.id).catch(() => {});
      };
      return n.jsxs("div", {
        className: "hub-card-container", "data-hub-node-type": t,
        style: { border: "1.5px solid " + borderColor, boxShadow: selected ? "0 0 0 3px rgba(21,94,239,0.12)" : undefined },
        children: [
          n.jsx(Handle, { type: "target", position: Position.Left, style: { top: 22 } }),
          n.jsxs("div", { className: "row", style: { gap: 8 }, children: [
            n.jsx("span", { className: "hub-panel-icon", style: { background: meta.color }, children: meta.icon }),
            n.jsx("strong", { style: { fontSize: 13 }, className: "grow ellipsis", children: data.title }),
            n.jsx("span", { className: "hub-badge-type", children: t === "iteration" ? "迭代" : (cfg.mode === "condition" ? "条件循环" : "逐项循环") }),
          ] }),
          n.jsxs("div", { className: "hub-container-body", children: [
            n.jsxs("div", { className: "hub-card-row", style: { background: "#eff4ff", color: "#155eef" }, children: [
              n.jsx("span", { children: "● 内部起点" }),
              n.jsx("button", { type: "button", className: "btn sm ghost nodrag", style: { padding: "0 6px", height: 20, fontSize: 11 }, onClick: quickAddChild, children: "+ 添加子节点" }),
            ] }),
            childNodes.length ? childNodes.map((cn) => n.jsxs("div", { className: "hub-card-row", children: [n.jsx("span", { children: cn.title || cn.id }), n.jsx("span", { className: "hub-badge-type", children: cn.type })] }, cn.id))
              : n.jsx("div", { className: "faint", style: { fontSize: 11, textAlign: "center", padding: "6px 0" }, children: "从下方「" + (t === "iteration" ? "迭代体" : "循环体") + "」连入子节点" }),
          ] }),
          n.jsxs("div", { style: { marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }, children: [
            n.jsxs("div", { style: { position: "relative", fontSize: 11, padding: "4px 8px", border: "1px solid #eaecf0", borderRadius: 6, marginRight: -12, borderRight: 0 }, children: [
              n.jsx("span", { style: { color: meta.color, fontWeight: 600, marginRight: 6 }, children: "BODY" }),
              t === "iteration" ? "迭代体" : "循环体",
              n.jsx(Handle, { type: "source", id: "b0", position: Position.Right, style: { right: -5 } }),
            ] }),
            n.jsxs("div", { style: { position: "relative", fontSize: 11, padding: "4px 8px", border: "1px solid #eaecf0", borderRadius: 6, marginRight: -12, borderRight: 0 }, children: [
              n.jsx("span", { style: { color: "#12b76a", fontWeight: 600, marginRight: 6 }, children: "DONE" }),
              "完成后",
              n.jsx(Handle, { type: "source", id: "b1", position: Position.Right, style: { right: -5 } }),
            ] }),
          ] }),
        ],
      });
    }

    /* 通用卡片主体 */
    let body = null;
    if (t === "start") {
      const flds = cfg.fields || [];
      body = flds.length ? n.jsx("div", { style: { marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }, children: flds.map((f) => {
        const fm = fieldTypeMeta(f.type);
        return n.jsxs("div", { className: "hub-card-row", "data-card-field": f.key, children: [
          n.jsxs("span", { style: { display: "flex", alignItems: "center", gap: 5, minWidth: 0 }, children: [
            n.jsx("span", { style: { color: "#155eef", fontWeight: 700 }, children: fm.icon }),
            n.jsx("span", { className: "ellipsis", children: f.key }),
          ] }),
          n.jsxs("span", { style: { display: "flex", alignItems: "center", gap: 4, flex: "none" }, children: [
            f.required ? n.jsx("span", { className: "hub-badge-req", children: "必填" }) : null,
            n.jsx("span", { className: "hub-badge-type", children: fm.tag }),
          ] }),
        ] }, f.key);
      }) }) : null;
    } else if (t === "reply" || t === "text_join") {
      const txt = t === "reply" ? cfg.content : cfg.template;
      body = txt ? n.jsx("div", { className: "hub-preview-box", style: { marginTop: 8, fontSize: 11, maxHeight: 72, overflow: "hidden" }, children: C.renderVarChips(txt) }) : null;
    } else if (t === "code") {
      const outs = (cfg.outputs || []).filter(Boolean);
      body = n.jsxs("div", { style: { marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }, children: [
        n.jsxs("div", { className: "hub-card-row", children: [n.jsx("span", { children: "语言" }), n.jsx("span", { className: "hub-badge-type", children: "Python" })] }),
        outs.length ? n.jsxs("div", { className: "hub-card-row", children: [n.jsx("span", { children: "输出" }), n.jsx("span", { className: "ellipsis", children: outs.join("、") })] }) : null,
      ] });
    } else if (t === "classify") {
      const mn = H.hubLlmLine(cfg);
      body = mn ? n.jsx("div", { className: "hub-card-row", style: { marginTop: 8 }, children: mn }) : null;
    } else if (data.lines && data.lines.length && data.lines[0] !== " ") {
      body = n.jsx("div", { style: { marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }, children: data.lines.slice(0, 4).map((ln, idx) => n.jsx("div", { className: "hub-card-row ellipsis", children: ln }, idx)) });
    }

    const branchSummary = (idx, label) => {
      if (t === "branch") {
        const conds = cfg.conditions || [];
        if (idx >= conds.length) return "否则";
        const c = conds[idx] || {};
        if (c.left || c.right) return (c.label ? c.label + "：" : "") + (c.left || "") + " " + (c.op || "") + " " + (c.right || "");
        return c.label || label;
      }
      return label;
    };

    return n.jsxs("div", {
      className: "hub-card", "data-hub-node-type": t,
      style: { border: "1.5px solid " + borderColor, boxShadow: selected ? "0 0 0 3px rgba(21,94,239,0.12)" : undefined, opacity: st === "skipped" ? 0.45 : 1 },
      children: [
        isEntry ? null : n.jsx(Handle, { type: "target", position: Position.Left, style: { top: 22 } }),
        n.jsxs("div", { className: "row", style: { gap: 8 }, children: [
          n.jsx("span", { className: "hub-panel-icon", style: { background: meta.color }, children: meta.icon }),
          n.jsx("strong", { style: { fontSize: 13 }, className: "grow ellipsis", children: data.title }),
          data.ms && st === "success" ? n.jsxs("span", { className: "faint", style: { fontSize: 11 }, children: [data.ms, "ms"] }) : null,
          StatusIcon ? n.jsx(StatusIcon, { s: st }) : null,
        ] }),
        body,
        data.branches && data.branches.length ? n.jsx("div", { style: { marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }, children: data.branches.map((br, idx) => n.jsxs("div", {
          style: { position: "relative", fontSize: 11, padding: "4px 8px", border: "1px solid #eaecf0", borderRadius: 6, marginRight: -12, borderRight: 0, borderTopRightRadius: 0, borderBottomRightRadius: 0 },
          children: [
            n.jsx("span", { style: { color: meta.color, fontWeight: 700, marginRight: 6 }, children: t === "branch" ? (idx === data.branches.length - 1 ? "ELSE" : idx === 0 ? "IF" : "ELIF") : "#" + (idx + 1) }),
            n.jsx("span", { className: "ellipsis", children: branchSummary(idx, br) }),
            n.jsx(Handle, { type: "source", id: "b" + idx, position: Position.Right, style: { right: -5 } }),
          ],
        }, idx + "-" + br)) }) : (isEnd ? null : n.jsx(Handle, { type: "source", position: Position.Right, style: { top: 22 } })),
      ],
    });
  };

  window.__hubStart = { HubPanelShell, HubNextConnector, HubFieldModal, FIELD_TYPES, FORM_FIELD_TYPES, NODE_META };
})();
