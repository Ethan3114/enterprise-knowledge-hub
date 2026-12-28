/* 接在老师打包脚本后面：登录，并把列表换成 /api。画面仍是老师的组件。 */
const hubRoot = dv.createRoot(document.getElementById("root"));

function hubRenderNode(node) {
  hubRoot.render(n.jsx(k.StrictMode, { children: node }));
}

function hubRenderShell() {
  hubRoot.render(n.jsx(k.StrictMode, { children: n.jsx(I2, { children: n.jsx(Qj, { children: n.jsx(Gj, { children: n.jsx(CE, {}) }) }) }) }));
}

window.__hubRender = hubRenderShell;

function hubDetail(data) {
  if (!data || typeof data.detail !== "string" || !data.detail) return "请求失败";
  return data.detail;
}

function hubSafe(text) {
  return String(text || "")
    .replace(/sk-[A-Za-z0-9_-]{6,}/g, "sk-***")
    .replace(/zs-app-[A-Za-z0-9_-]+/g, "zs-app-***")
    .replace(/zs-share-[A-Za-z0-9_-]+/g, "zs-share-***")
    .replace(/Bearer\s+\S+/gi, "Bearer ***")
    .slice(0, 80);
}

async function hubApi(method, path, body) {
  if (window.__hubApiMock) return window.__hubApiMock(method, path, body);
  const opts = { method, credentials: "same-origin" };
  if (body !== undefined) {
    opts.headers = { "Content-Type": "application/json" };
    opts.body = JSON.stringify(body);
  }
  const res = await fetch("/api" + path, opts);
  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = null; }
  }
  if (!res.ok) {
    if (res.status === 401 && path !== "/auth/login") window.__hubNeedLogin = true;
    const err = new Error(hubDetail(data));
    err.status = res.status;
    throw err;
  }
  return data;
}

async function hubTry(path) {
  try {
    return { ok: true, data: await hubApi("GET", path) };
  } catch (err) {
    return { ok: false, status: err.status || 0, message: err.message };
  }
}

function hubFill(list, items) {
  list.splice(0, list.length, ...items);
}

function hubShort(iso) {
  if (!iso) return "还没有";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso).slice(0, 16);
  const zone = "Asia/Shanghai";
  const dayKey = (value) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
  const day = dayKey(date);
  const today = dayKey(new Date());
  if (day === today) {
    return new Intl.DateTimeFormat("zh-CN", { timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
  }
  if (day === dayKey(new Date(Date.now() - 86400000))) return "昨天";
  return new Intl.DateTimeFormat("zh-CN", { timeZone: zone, month: "numeric", day: "numeric" }).format(date);
}

function hubCount(value) {
  const number = Number(value) || 0;
  if (number >= 10000) {
    const wan = number / 10000;
    const text = wan >= 10 ? String(Math.round(wan)) : String(Math.round(wan * 10) / 10);
    return text.replace(/\.0$/, "") + " 万";
  }
  return number.toLocaleString("zh-CN");
}

function hubSize(bytes) {
  const number = Number(bytes) || 0;
  if (!number) return "—";
  if (number < 1024) return number + " B";
  if (number < 1048576) return Math.round(number / 1024) + " KB";
  return (Math.round(number / 104857.6) / 10) + " MB";
}

function hubExtendTypes() {
  Ki.policy = { name: "制度", desc: "制度文件" };
  Ki.product = { name: "产品", desc: "产品资料" };
  Ki.faq = { name: "问答", desc: Ki.qa.desc };
  Ki.contract = { name: "合同", desc: "合同条款" };
  S0.policy = S0.general;
  S0.product = S0.general;
  S0.faq = S0.qa;
  S0.contract = S0.general;
  cE.policy = "ready";
  cE.product = "ready";
  cE.faq = "partial";
  cE.contract = "ready";
}

const HUB_SCENE = { report: "report", service: "service", compliance: "review", marketing: "marketing", office: "office" };
const HUB_ICON = { article: "FileText", report: "NotebookPen", qa: "MessagesSquare", copy: "Megaphone", minutes: "CalendarCheck", robot: "Headset" };
const HUB_ROLE = { admin: "平台管理员", developer: "应用开发者", manager: "知识库管理员", user: "业务使用者" };
const HUB_HEALTH = { healthy: "ok", building: "building", failed: "failed", empty: "empty", pending: "pending" };
const HUB_DOC_STATUS = { ready: "ready", building: "indexing", failed: "failed", uploaded: "queued" };
const HUB_PALETTE = ["#3370ff", "#12b76a", "#f79009", "#7a5af8", "#0e9384", "#dd2590"];

function hubColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(value || "") ? value : "#3370ff";
}

function hubToApp(app) {
  const stats = app.stats || {};
  return {
    id: app.id,
    name: app.name || "未命名应用",
    desc: app.description || "",
    type: app.type === "chatflow" || app.type === "agent" || app.type === "simple" || app.type === "workflow" ? app.type : "simple",
    scene: HUB_SCENE[app.scene] || "office",
    status: app.status === "published" || app.status === "testing" || app.status === "draft" ? app.status : "draft",
    icon: HUB_ICON[app.icon] || "Sparkles",
    color: hubColor(app.color),
    rawIcon: app.icon || "robot",
    rawColor: app.color || "#6757e8",
    builtin: !!app.builtin,
    canEdit: app.canEdit !== false,
    canUse: app.canUse !== false,
    hasManualStart: app.hasManualStart !== false,
    version: app.liveVersion ? "v" + app.liveVersion : "",
    owner: [app.deptName, app.ownerName].filter(Boolean).join(" · ") || (app.builtin ? "系统" : "—"),
    updatedAt: hubShort(app.updatedAt),
    knowledge: [],
    model: "",
    stats: {
      runs7d: Number(stats.runs7d) || 0,
      users7d: Number(stats.users7d) || 0,
      satisfaction: typeof stats.satisfaction === "number" ? stats.satisfaction : null,
    },
  };
}

function hubToKb(kb) {
  const docs = Array.isArray(kb.documents) ? kb.documents : [];
  return {
    id: kb.id,
    name: kb.name || "未命名知识库",
    desc: kb.description || "",
    type: Ki[kb.type] ? kb.type : "general",
    color: hubColor(kb.color),
    collections: kb.documentCount != null ? kb.documentCount : docs.length,
    chunks: Number(kb.chunkCount) || 0,
    embedding: kb.embeddingModelName || "未设置",
    updatedAt: hubShort(kb.updatedAt),
    health: HUB_HEALTH[kb.health] || "empty",
    usedBy: (kb.usedByApps || []).map((item) => item.id).filter(Boolean),
  };
}

function hubToDoc(doc) {
  const status = HUB_DOC_STATUS[doc.status] || "queued";
  return {
    id: doc.id,
    name: doc.name || "未命名文件",
    source: "file",
    method: "auto",
    chunks: Number(doc.chunkCount) || 0,
    size: hubSize(doc.size),
    status,
    progress: status === "indexing" ? 40 : 0,
    updatedAt: hubShort(doc.selectedAt || doc.updatedAt),
    tags: [],
  };
}

function hubToTool(tool, index) {
  return {
    id: tool.id,
    key: tool.key || "",
    name: tool.name || "未命名工具",
    kind: tool.kind === "system" ? "系统" : (tool.kind === "github" ? "GitHub" : "HTTP"),
    rawKind: tool.kind || "http",
    category: tool.category || "",
    source: tool.source || null,
    outputs: tool.outputs || [],
    desc: tool.description || "",
    icon: tool.kind === "system" ? "Sparkles" : (tool.kind === "github" ? "GitBranch" : "PackageSearch"),
    color: HUB_PALETTE[index % HUB_PALETTE.length],
    calls: Number(tool.stats && tool.stats.calls7d) || 0,
    used: Number(tool.stats && tool.stats.usedByApps) || 0,
    status: tool.enabled === false ? "off" : "ok",
  };
}

function hubCtx(value, dims) {
  if (value) {
    if (value >= 1024) {
      const k = value / 1024;
      return (k >= 10 ? Math.round(k) : Math.round(k * 10) / 10) + "K";
    }
    return String(value);
  }
  if (dims) return dims + " 维";
  return "—";
}

function hubToModel(model, providers) {
  const provider = providers[model.providerId] || {};
  const tags = Array.isArray(model.tags) ? model.tags.slice() : [];
  if (model.isDefault && !tags.includes("默认对话")) tags.unshift("默认对话");
  if (model.supportsTools && !tags.includes("工具调用")) tags.push("工具调用");
  if (model.supportsVision && !tags.includes("看图")) tags.push("看图");
  const cap = { llm: "对话", embedding: "向量", rerank: "重排" }[model.capability] || "模型";
  return {
    id: model.id,
    name: model.displayName || model.modelId || "未命名模型",
    provider: provider.name || "—",
    type: cap,
    ctx: hubCtx(model.contextWindow, model.dims),
    status: provider.connectionStatus === "connected" ? "ok" : "unknown",
    tags,
  };
}

function hubBlankMetrics() {
  return {
    runs: "—", users: "—", satisfaction: "—", hit: "—", handoff: "—",
    dRuns: "—", dUsers: "—", dSat: "—", dHit: "—", dHand: "—",
    downRuns: false, downUsers: false, downSat: false, downHit: false, downHand: false,
  };
}

function hubDelta(value, point) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const sign = value > 0 ? "+" : "";
  return sign + value + (point ? "pt" : "%");
}

function hubApplyMetrics(overview) {
  const metrics = (overview && overview.metrics) || {};
  const deltas = (overview && overview.deltas) || {};
  const pct = (value) => (value == null ? "—" : value + "%");
  window.__hubMetricSrc = {
    runs: metrics.runs == null ? "—" : Number(metrics.runs).toLocaleString("zh-CN"),
    users: metrics.users == null ? "—" : Number(metrics.users).toLocaleString("zh-CN"),
    satisfaction: pct(metrics.satisfaction),
    hit: pct(metrics.hitRate),
    handoff: pct(metrics.handoffRate),
    dRuns: hubDelta(deltas.runs, false),
    dUsers: hubDelta(deltas.users, false),
    dSat: hubDelta(deltas.satisfaction, true),
    dHit: hubDelta(deltas.hitRate, true),
    dHand: hubDelta(deltas.handoffRate, true),
    downRuns: (deltas.runs || 0) < 0,
    downUsers: (deltas.users || 0) < 0,
    downSat: (deltas.satisfaction || 0) < 0,
    downHit: (deltas.hitRate || 0) < 0,
    downHand: (deltas.handoffRate || 0) > 0,
  };
  const daily = (overview && overview.daily) || [];
  hubFill(N0, daily.length ? daily.map((row) => ({ d: String(row.date || "").slice(5), v: row.runs || 0 })) : [{ d: "—", v: 0 }]);
}

async function hubLoadInsights(range) {
  window.__hubCompare = range === "30d" ? "较上期 " : "较上周 ";
  window.__hubRangeLabel = range === "30d" ? "最近 30 天" : "最近 7 天";
  const [overview, gaps, issues] = await Promise.all([
    hubTry("/insights/overview?range=" + range),
    hubTry("/insights/knowledge-gaps?range=" + range),
    hubTry("/insights/recent-issues?range=" + range),
  ]);
  if (overview.ok) hubApplyMetrics(overview.data);
  else {
    window.__hubMetricSrc = hubBlankMetrics();
    hubFill(N0, [{ d: "—", v: 0 }]);
  }
  hubFill(tw, overview.ok || gaps.ok ? ((gaps.data && gaps.data.items) || []).map((item) => ({
    q: item.question,
    count: item.count,
    app: (item.apps && item.apps[0] && item.apps[0].name) || "—",
    kb: (item.suggestedKnowledgeBases && item.suggestedKnowledgeBases[0] && item.suggestedKnowledgeBases[0].name) || "—",
  })) : []);
  window.__hubIssues = (issues.ok ? issues.data.items : []).map((item) => ({
    id: item.logId,
    app: item.appId,
    question: item.question,
    time: hubShort(item.createdAt),
    feedback: item.kind === "down" ? "bad" : "",
    status: item.kind === "handoff" ? "handoff" : "ok",
  }));
}

async function hubLoadAll() {
  window.__hubNeedLogin = false;
  window.__hubPrompts = {};
  window.__hubSavedAt = {};
  window.__hubHits = [];
  window.__hubRetrieveHistory = [];
  window.__hubShare = {};
  window.__hubShareId = {};
  window.__hubShareInfo = {};
  window.__hubWriteTools = window.__hubWriteTools || {};
  window.__hubKeys = {};
  Object.keys(UC).forEach((key) => { delete UC[key]; });
  const [appsRes, boardRes, kbRes, toolsRes, modelsRes, providersRes, usersRes, auditRes] = await Promise.all([
    hubTry("/apps"),
    hubTry("/workbench"),
    hubTry("/knowledge-bases"),
    hubTry("/tools"),
    hubTry("/models"),
    hubTry("/providers"),
    hubTry("/users"),
    hubTry("/audit-logs?limit=50"),
  ]);
  const apps = appsRes.ok ? appsRes.data.map(hubToApp) : [];
  hubFill(an, apps);
  const names = {};
  if (appsRes.ok) appsRes.data.forEach((item) => { names[item.id] = item.name; });
  window.__hubAppNames = names;
  if (appsRes.ok) {
    await Promise.all(appsRes.data.map(async (app) => {
      const draft = await hubTry("/apps/" + encodeURIComponent(app.id) + "/draft");
      if (draft.ok && draft.data) {
        if (draft.data.savedAt) window.__hubSavedAt[app.id] = draft.data.savedAt;
        if (draft.data.draft) window.__hubPrompts[app.id] = draft.data.draft.prompt || "";
      }
      await hubLoadChannels(app.id);
    }));
  }
  const favIds = boardRes.ok ? (boardRes.data.favorites || []).map((item) => item.id).filter((id) => apps.some((item) => item.id === id)) : [];
  window.__hubFavIds = favIds;
  const recent = boardRes.ok ? (boardRes.data.recent || []).filter((item) => apps.some((app) => app.id === item.appId)).map((item) => ({
    app: item.appId,
    title: item.title || "未命名对话",
    time: hubShort(item.updatedAt),
  })) : [];
  hubFill(NE, recent);
  const month = boardRes.ok ? (boardRes.data.month || {}) : {};
  window.__hubMonth = boardRes.ok ? {
    runs: hubCount(month.runs),
    users: hubCount(month.users),
    chunks: hubCount(month.newChunks) + " 条",
    saved: "—",
  } : { runs: "—", users: "—", chunks: "—", saved: "—" };
  const docs = {};
  const docById = {};
  const kbs = kbRes.ok ? kbRes.data.map((kb) => {
    const row = hubToKb(kb);
    const files = (kb.documents || []).map(hubToDoc);
    docs[row.id] = files;
    files.forEach((file) => { docById[file.id] = file; });
    (kb.usedByApps || []).forEach((item) => { if (item.id && item.name) names[item.id] = item.name; });
    return row;
  }) : [];
  window.__hubDocs = docs;
  window.__hubDocById = docById;
  hubFill(Oa, kbs);
  hubFill(ya, toolsRes.ok ? toolsRes.data.map(hubToTool) : []);
  const providers = {};
  if (providersRes.ok) providersRes.data.forEach((item) => { providers[item.id] = item; });
  hubFill(Kr, modelsRes.ok ? modelsRes.data.map((item) => hubToModel(item, providers)) : []);
  const deptRes = await hubTry("/departments");
  window.__hubDepts = deptRes.ok ? (deptRes.data || []) : [];
  hubFill(vE, usersRes.ok ? usersRes.data.map((item) => ({
    id: item.id,
    name: item.name || "—",
    dept: item.deptName || "未分配",
    deptId: item.deptId || "",
    role: HUB_ROLE[item.role] || "—",
    last: item.lastActiveAt ? hubShort(item.lastActiveAt) : "还没有",
  })) : []);
  window.__hubAuditRows = auditRes.ok
    ? auditRes.data.map((item) => [hubShort(item.createdAt), item.userName || "—", item.action || "—", item.targetName || "—"])
    : [["—", "—", "只有平台管理员可以查看", "—"]];
  await hubLoadInsights("7d");
}

window.__hubCardsFn = function hubCards() {
  const src = window.__hubMetricSrc;
  if (!src) return null;
  return [
    { icon: n.jsx(Xj, { size: 15 }), label: "调用次数", value: src.runs, delta: src.dRuns, down: src.downRuns },
    { icon: n.jsx(xx, { size: 15 }), label: "活跃用户", value: src.users, delta: src.dUsers, down: src.downUsers },
    { icon: n.jsx(ef, { size: 15 }), label: "满意度", value: src.satisfaction, delta: src.dSat, down: src.downSat },
    { icon: n.jsx(bj, { size: 15 }), label: "知识命中率", value: src.hit, delta: src.dHit, down: src.downHit },
    { icon: n.jsx(vl, { size: 15 }), label: "转人工率", value: src.handoff, delta: src.dHand, down: src.downHand },
  ];
};

window.__hubSetRange = async (label) => {
  await hubLoadInsights(String(label).indexOf("30") >= 0 ? "30d" : "7d");
  if (window.__hubRender) window.__hubRender();
};

window.__hubToggleFav = async (app, current, setFav, toast) => {
  const on = current.includes(app.id);
  const next = on ? current.filter((id) => id !== app.id) : current.concat(app.id);
  window.__hubFavIds = next;
  setFav(next);
  toast(on ? "已取消收藏" : "已加入收藏");
  try {
    await hubApi(on ? "DELETE" : "POST", "/apps/" + encodeURIComponent(app.id) + "/favorite");
  } catch (err) {
    window.__hubFavIds = current.slice();
    setFav(current.slice());
    toast(err.message || "收藏没有保存");
  }
};

window.__hubCreateKb = async (type, name, close, toast, go) => {
  close();
  const map = { general: "general", qa: "faq" };
  const trimmed = String(name || "").trim();
  if (!map[type]) {
    toast("已创建「" + trimmed + "」，下一步导入数据");
    go("/knowledge/" + ((Oa[0] && Oa[0].id) || "kb-product") + "/import");
    return;
  }
  try {
    const created = await hubApi("POST", "/knowledge-bases", { name: trimmed, description: "", type: map[type] });
    const row = hubToKb(created);
    Oa.unshift(row);
    window.__hubDocs[row.id] = [];
    toast("已创建「" + trimmed + "」，下一步导入数据");
    go("/knowledge/" + created.id + "/import");
  } catch (err) {
    toast(err.message || "创建失败");
  }
};

window.__hubTestModel = async (model, toast) => {
  if (!model || !model.id) {
    toast("这个模型还不能测试");
    return;
  }
  toast("正在测试…");
  try {
    const result = await hubApi("POST", "/models/" + encodeURIComponent(model.id) + "/test");
    toast(model.name + "：" + hubSafe(result && result.message ? result.message : "连接正常"));
  } catch (err) {
    toast(hubSafe(err.message || "测试失败"));
  }
};

window.__hubLogout = async () => {
  if (!window.confirm("退出登录？")) return;
  try { await hubApi("POST", "/auth/logout"); } catch { /* 退出失败也回到登录页 */ }
  window.location.reload();
};

function hubLoginView({ onDone, initialError }) {
  const [account, setAccount] = k.useState("");
  const [password, setPassword] = k.useState("");
  const [error, setError] = k.useState(initialError || "");
  const [busy, setBusy] = k.useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await hubApi("POST", "/auth/login", { account: account.trim(), password });
      setPassword("");
      await onDone(data.user);
    } catch (err) {
      setError(err.message || "登录失败");
    } finally {
      setBusy(false);
    }
  };
  return n.jsx("div", { className: "login-wrap", children: n.jsxs("form", { className: "card login-card", onSubmit: submit, children: [
    n.jsx("div", { className: "nav-logo", children: "枢" }),
    n.jsx("h1", { style: { fontSize: 22, fontWeight: 600 }, children: "登录知枢" }),
    n.jsx("p", { className: "muted", style: { margin: "6px 0 18px" }, children: "使用账号进入工作台。" }),
    n.jsx("div", { className: "faint", style: { marginBottom: 6 }, children: "账号" }),
    n.jsx("input", { className: "input", "aria-label": "账号", autoComplete: "username", value: account, onChange: (event) => setAccount(event.target.value) }),
    n.jsx("div", { className: "faint", style: { margin: "12px 0 6px" }, children: "密码" }),
    n.jsx("input", { className: "input", type: "password", "aria-label": "密码", autoComplete: "current-password", value: password, onChange: (event) => setPassword(event.target.value) }),
    error ? n.jsx("p", { style: { color: "var(--red)", marginTop: 10, fontSize: 13 }, children: error }) : null,
    n.jsx("button", { className: "btn primary", type: "submit", disabled: busy || !account.trim() || !password, children: busy ? "正在登录…" : "登录" }),
  ] }) });
}

function hubPasswordView({ user, onDone }) {
  const [oldPassword, setOld] = k.useState("");
  const [nextPassword, setNext] = k.useState("");
  const [again, setAgain] = k.useState("");
  const [error, setError] = k.useState("");
  const [busy, setBusy] = k.useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (nextPassword.length < 8) { setError("密码至少 8 位"); return; }
    if (nextPassword !== again) { setError("两次输入的新密码不一致"); return; }
    if (nextPassword === oldPassword) { setError("新密码不能和原密码一样"); return; }
    setBusy(true);
    setError("");
    try {
      await hubApi("POST", "/me/password", { oldPassword, newPassword: nextPassword });
      setOld("");
      setNext("");
      setAgain("");
      await onDone({ ...user, mustChangePassword: false });
    } catch (err) {
      setError(err.message || "没有改成");
    } finally {
      setBusy(false);
    }
  };
  return n.jsx("div", { className: "login-wrap", children: n.jsxs("form", { className: "card login-card", onSubmit: submit, children: [
    n.jsx("div", { className: "nav-logo", children: "枢" }),
    n.jsx("h1", { style: { fontSize: 22, fontWeight: 600 }, children: "先改密码" }),
    n.jsx("p", { className: "muted", style: { margin: "6px 0 18px" }, children: (user && user.name ? user.name + "，" : "") + "还在用初始密码，改完才能进入工作台。" }),
    n.jsx("div", { className: "faint", style: { marginBottom: 6 }, children: "原密码" }),
    n.jsx("input", { className: "input", type: "password", "aria-label": "原密码", autoComplete: "current-password", value: oldPassword, onChange: (event) => setOld(event.target.value) }),
    n.jsx("div", { className: "faint", style: { margin: "12px 0 6px" }, children: "新密码" }),
    n.jsx("input", { className: "input", type: "password", "aria-label": "新密码", autoComplete: "new-password", value: nextPassword, onChange: (event) => setNext(event.target.value) }),
    n.jsx("div", { className: "faint", style: { margin: "12px 0 6px" }, children: "再输入一次" }),
    n.jsx("input", { className: "input", type: "password", "aria-label": "再输入一次新密码", autoComplete: "new-password", value: again, onChange: (event) => setAgain(event.target.value) }),
    error ? n.jsx("p", { style: { color: "var(--red)", marginTop: 10, fontSize: 13 }, children: error }) : null,
    n.jsx("button", { className: "btn primary", type: "submit", disabled: busy || !oldPassword || !nextPassword || !again, children: busy ? "正在保存…" : "保存并进入" }),
  ] }) });
}

async function hubEnter(user) {
  window.__hubUser = user;
  if (user && user.mustChangePassword) {
    hubRenderNode(n.jsx(hubPasswordView, { user, onDone: hubEnter }));
    return;
  }
  hubRenderNode(n.jsx("div", { className: "login-wrap", children: "正在读取工作台…" }));
  try {
    await hubLoadAll();
  } catch (err) {
    hubRenderNode(n.jsx(hubLoginView, { onDone: hubEnter, initialError: err.message || "读取失败" }));
    return;
  }
  if (window.__hubNeedLogin) {
    window.__hubNeedLogin = false;
    hubRenderNode(n.jsx(hubLoginView, { onDone: hubEnter }));
    return;
  }
  window.__hubLive = true;
  hubRenderShell();
}

function hubApplyApp(raw) {
  if (!raw || !raw.id) return;
  const row = hubToApp(raw);
  const index = an.findIndex((item) => item.id === row.id);
  if (index >= 0) an.splice(index, 1, row);
  else an.unshift(row);
  window.__hubAppNames[row.id] = row.name;
}

const HUB_TEMPLATE = {
  "研究报告撰写": "flow-report",
  "经营分析周报": "weekly-report",
  "智能客服": "service-agent",
  "合同风险审校": "flow-contract",
  "制度问答": "policy-qa",
  "多渠道文案": "marketing-copy",
  "会议纪要": "meeting-minutes",
};

const HUB_SCENE_BACK = { report: "report", service: "service", review: "compliance", marketing: "marketing", office: "office" };

window.__hubSavedLabel = (id) => {
  const at = window.__hubSavedAt && window.__hubSavedAt[id];
  return at ? "草稿已保存 " + hubShort(at) : "草稿尚未保存";
};

async function hubRememberPrompt(appId) {
  const draft = await hubTry("/apps/" + encodeURIComponent(appId) + "/draft");
  if (draft.ok && draft.data) {
    if (draft.data.savedAt) window.__hubSavedAt[appId] = draft.data.savedAt;
    if (draft.data.draft) window.__hubPrompts[appId] = draft.data.draft.prompt || "";
  }
}

window.__hubCreateFromTemplate = async (card, toast, go) => {
  const key = HUB_TEMPLATE[card.name];
  try {
    let created;
    if (key) {
      created = await hubApi("POST", "/apps/from-template/" + encodeURIComponent(key), { name: card.name });
    } else {
      created = await hubApi("POST", "/apps", {
        name: card.name,
        description: card.desc || "",
        type: card.type || "simple",
        scene: HUB_SCENE_BACK[card.scene] || "office",
      });
    }
    hubApplyApp(created);
    await hubRememberPrompt(created.id);
    toast(key ? "已从模板创建「" + card.name + "」" : "已创建「" + card.name + "」");
    go("/apps/" + created.id);
  } catch (err) {
    toast(err.message || "创建失败");
  }
};

window.__hubCreateBlank = async (type, toast, go) => {
  const name = String(window.__hubNewAppName || "").trim();
  if (!name) {
    toast("请填写应用名称");
    return;
  }
  try {
    const created = await hubApi("POST", "/apps", {
      name,
      description: "",
      type: type || "simple",
      scene: HUB_SCENE_BACK[window.__hubNewAppScene] || "office",
    });
    hubApplyApp(created);
    await hubRememberPrompt(created.id);
    window.__hubNewAppName = "";
    toast("已创建「" + name + "」");
    go("/apps/" + created.id);
  } catch (err) {
    toast(err.message || "创建失败");
  }
};

window.__hubPublish = async (app, toast, close) => {
  const note = String(window.__hubPublishNote || "").trim();
  if (!note) {
    toast("请写一句版本说明");
    return;
  }
  const path = "/apps/" + encodeURIComponent(app.id) + "/publish";
  try {
    let data;
    try {
      data = await hubApi("POST", path, { note });
    } catch (err) {
      const admin = window.__hubUser && window.__hubUser.role === "admin";
      if (err.status === 409 && admin && window.confirm(err.message + "\n仍然发布？")) {
        data = await hubApi("POST", path, { note, force: true });
      } else {
        throw err;
      }
    }
    if (data && data.app) hubApplyApp(data.app);
    window.__hubPublishNote = "";
    close();
    toast("已发布 v" + ((data && data.version && data.version.versionNo) || ""));
  } catch (err) {
    toast(hubSafe(err.message || "发布失败"));
  }
};

async function hubReadSse(response, onEvent) {
  const reader = response.body && response.body.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const step = await reader.read();
    if (step.done) break;
    buffer += decoder.decode(step.value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() || "";
    parts.forEach((part) => {
      const line = part.split("\n").find((item) => item.startsWith("data:"));
      if (!line) return;
      const raw = line.slice(5).trim();
      if (!raw || raw === "[DONE]") return;
      try { onEvent(JSON.parse(raw)); } catch { /* 忽略半截事件 */ }
    });
  }
}

window.__hubLoadChats = async (appId) => {
  const res = await hubTry("/apps/" + encodeURIComponent(appId) + "/conversations");
  if (!res.ok) return [];
  return (res.data || []).map((item) => item.title || "未命名对话");
};

window.__hubAsk = async (app, text, ui) => {
  const question = String(text || "").trim();
  if (!question) return;
  const localId = Date.now();
  ui.setMessages((list) => list.concat([
    { id: localId - 1, role: "user", content: question },
    { id: localId, role: "bot", content: "", steps: [], citations: [], done: false },
  ]));
  ui.setDraft("");
  ui.setBusy(true);
  window.__hubConv = window.__hubConv || {};
  window.__hubConvGen = window.__hubConvGen || {};
  const gen = window.__hubChatGen && window.__hubChatGen[app.id];
  const paint = (patch) => {
    ui.setMessages((list) => list.map((msg) => (msg.id === localId ? { ...msg, ...patch } : msg)));
  };
  try {
    if (window.__hubConvGen[app.id] !== gen || !window.__hubConv[app.id]) {
      const created = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/conversations");
      window.__hubConv[app.id] = created.id;
      window.__hubConvGen[app.id] = gen;
    }
    const res = await fetch("/api/conversations/" + encodeURIComponent(window.__hubConv[app.id]) + "/messages", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: question, fields: (window.__hubStartAnswers && window.__hubStartAnswers[app.id]) || {} }),
    });
    if (!res.ok) {
      let message = "发送失败";
      try { message = hubDetail(await res.json()); } catch { /* 保持上面的说明 */ }
      throw new Error(message);
    }
    let content = "";
    const steps = [];
    let citations = [];
    let serverId = "";
    await hubReadSse(res, (event) => {
      if (event.type === "token" && event.text) content += event.text;
      if (event.type === "step") steps.push({ name: event.name || "处理", ms: event.durationMs || 0 });
      if (event.type === "citations" && Array.isArray(event.items)) {
        citations = event.items.map((item) => ({
          file: item.documentName || "资料",
          title: item.location || item.documentName || "引用",
          content: item.content || "",
          score: item.rerankScore != null ? item.rerankScore : (item.semanticScore != null ? item.semanticScore : ""),
        }));
      }
      if (event.type === "error") content = content || hubSafe(event.message);
      if (event.messageId) serverId = event.messageId;
      const paused = event.type === "input_required" || event.type === "paused" || event.type === "confirm_required";
      if (paused && !content) content = "这一步要停下来填表或确认，当前对话页还填不了，请到编排里调试。";
      paint({ content, steps, citations, serverId, done: event.type === "done" || event.type === "error" || paused });
    });
    paint({ content: content || "（没有返回文字）", steps, citations, serverId, done: true });
  } catch (err) {
    paint({ content: hubSafe(err.message) || "发送失败", done: true });
  } finally {
    ui.setBusy(false);
  }
};

window.__hubFeedback = async (message, value, toast) => {
  if (!message || !message.serverId) {
    toast("这句还不能评价");
    return;
  }
  try {
    await hubApi("POST", "/messages/" + encodeURIComponent(message.serverId) + "/feedback", { value });
    toast(value === "down" ? "已记下这条不满意的回答" : "已记下");
  } catch (err) {
    toast(err.message || "没有记下");
  }
};

window.__hubRetrieve = async (kbId, query, opts, done) => {
  const text = String(query || "").trim();
  if (!kbId || !text) {
    window.__hubHits = [{ chunk: "err", title: "", content: kbId ? "请输入问题" : "没有找到这个知识库", file: "检索没有完成", scores: {} }];
    done();
    return;
  }
  try {
    const data = await hubApi("POST", "/knowledge-bases/" + encodeURIComponent(kbId) + "/retrieve", {
      query: text,
      retrievalMode: opts.mode === "fulltext" ? "keyword" : opts.mode,
      retrievalCount: Math.max(1, Math.min(20, Math.round((Number(opts.topK) || 3000) / 500))),
      scoreThreshold: opts.score,
      rerankEnabled: !!opts.rerank,
    });
    window.__hubRetrieveMs = data.durationMs;
    window.__hubHits = (data.items || []).map((hit) => ({
      chunk: hit.chunkId,
      title: hit.location || "",
      content: hit.content || "",
      file: hit.documentName || "—",
      scores: Object.fromEntries([
        hit.semanticScore != null ? ["语义", hit.semanticScore] : null,
        hit.rrfScore != null ? ["RRF", hit.rrfScore] : null,
        hit.rerankScore != null ? ["Rerank", hit.rerankScore] : null,
      ].filter(Boolean)),
    }));
    const history = window.__hubRetrieveHistory || [];
    if (history.indexOf(text) < 0) history.unshift(text);
    window.__hubRetrieveHistory = history.slice(0, 8);
  } catch (err) {
    window.__hubHits = [{ chunk: "err", title: "", content: hubSafe(err.message), file: "检索没有完成", scores: {} }];
    window.__hubRetrieveMs = 0;
  }
  done();
};

function hubKeyRow(item) {
  const quota = item.dailyTokenQuota ? hubCount(item.dailyTokenQuota) + "/天" : "不限";
  return {
    id: item.id,
    name: item.name || "未命名",
    masked: item.masked || "—",
    quota,
    used: item.lastUsedAt ? hubShort(item.lastUsedAt) : "还没有",
    writeTools: item.writeTools === "confirm" ? "confirm" : "off",
  };
}

async function hubLoadChannels(appId) {
  const [links, keys] = await Promise.all([
    hubTry("/apps/" + encodeURIComponent(appId) + "/share-links"),
    hubTry("/apps/" + encodeURIComponent(appId) + "/api-keys"),
  ]);
  const active = links.ok && (links.data.items || []).find((item) => item.status === "active" && item.token);
  window.__hubShare = window.__hubShare || {};
  window.__hubShareId = window.__hubShareId || {};
  window.__hubShareInfo = window.__hubShareInfo || {};
  window.__hubWriteTools = window.__hubWriteTools || {};
  window.__hubShare[appId] = active ? (location.origin + "/s/" + active.token) : "";
  window.__hubShareId[appId] = active ? active.id : "";
  window.__hubShareInfo[appId] = active || null;
  if (active) window.__hubWriteTools[appId] = active.writeTools === "confirm" ? "confirm" : "off";
  else if (!window.__hubWriteTools[appId]) window.__hubWriteTools[appId] = "off";
  window.__hubKeys[appId] = keys.ok ? (keys.data.items || []).map(hubKeyRow) : [];
}

window.__hubCopyShare = async (app, toast) => {
  try {
    let url = window.__hubShare && window.__hubShare[app.id];
    if (!url) {
      const created = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/share-links", {
        name: "分享",
        expiresInDays: 7,
        writeTools: (window.__hubWriteTools && window.__hubWriteTools[app.id]) || "off",
      });
      url = location.origin + "/s/" + created.token;
      window.__hubShare[app.id] = url;
      toast("已生成链接");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
      toast("已复制链接");
    } else {
      toast("链接已放在输入框里");
    }
    await hubLoadChannels(app.id);
  } catch (err) {
    toast(err.message || "没有生成链接");
  }
  if (window.__hubRender) window.__hubRender();
};

let hubKeyOnce = null;

window.__hubCreateKey = async (app, toast) => {
  const name = window.prompt("密钥名称", "调用方");
  if (!name || !name.trim()) return;
  try {
    const created = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/api-keys", {
      name: name.trim(),
      writeTools: "off",
    });
    hubKeyOnce = { id: created.key && created.key.id, secret: created.secret || "" };
    await hubLoadChannels(app.id);
    toast("密钥已创建，明文只在表格里显示这一次");
    if (window.__hubRender) window.__hubRender();
  } catch (err) {
    toast(err.message || "没有创建");
  }
};

window.__hubKeyCell = (row) => (hubKeyOnce && hubKeyOnce.id === row.id && hubKeyOnce.secret ? hubKeyOnce.secret : row.masked);

function hubReloadMembers() {
  return hubTry("/users").then((res) => {
    if (!res.ok) return;
    hubFill(vE, res.data.map((item) => ({
      id: item.id,
      name: item.name || "—",
      dept: item.deptName || "未分配",
      deptId: item.deptId || "",
      role: HUB_ROLE[item.role] || "—",
      last: item.lastActiveAt ? hubShort(item.lastActiveAt) : "还没有",
    })));
  });
}

function hubEsc(text) {
  return String(text == null ? "" : text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

window.__hubInvite = async (toast) => {
  const old = document.querySelector(".hub-mask");
  if (old) old.remove();
  let depts = window.__hubDepts || [];
  const loaded = await hubTry("/departments");
  if (loaded.ok) {
    depts = loaded.data || [];
    window.__hubDepts = depts;
  }
  const deptOptions = '<option value="">未分配</option>' + depts.map((item) => (
    '<option value="' + hubEsc(item.id) + '">' + hubEsc(item.name) + "</option>"
  )).join("");
  const mask = document.createElement("div");
  mask.className = "hub-mask";
  mask.innerHTML = '<form class="card login-card">'
    + '<h2 style="font-size:18px;margin:0 0 12px">邀请成员</h2>'
    + '<div class="faint">姓名</div><input class="input" aria-label="姓名" name="name" style="width:100%;margin:6px 0 12px">'
    + '<div class="faint">账号</div><input class="input" aria-label="登录账号" name="account" autocomplete="off" style="width:100%;margin:6px 0 12px">'
    + '<div class="faint">初始密码</div><input class="input" aria-label="初始密码" name="password" type="password" autocomplete="new-password" style="width:100%;margin:6px 0 12px">'
    + '<div class="faint">部门</div><select class="select" aria-label="部门" name="dept" style="width:100%;margin:6px 0 12px">' + deptOptions + "</select>"
    + '<div class="faint">角色</div><select class="select" aria-label="角色" name="role" style="width:100%;margin:6px 0 12px">'
    + '<option value="user">业务使用者</option><option value="developer">应用开发者</option>'
    + '<option value="manager">知识库管理员</option><option value="admin">平台管理员</option></select>'
    + '<label class="row" style="gap:8px;margin-bottom:8px"><input type="checkbox" name="handoff" aria-label="可以接人工单">可以接人工单</label>'
    + '<label class="row" style="gap:8px"><input type="checkbox" name="must" checked aria-label="首次登录需改密码">首次登录需改密码</label>'
    + '<p class="hub-invite-error" style="color:var(--red);min-height:18px;font-size:13px"></p>'
    + '<div class="hub-form-actions"><button type="button" class="btn" data-act="cancel">取消</button>'
    + '<button class="btn primary" type="submit">邀请</button></div></form>';
  document.body.appendChild(mask);
  const form = mask.querySelector("form");
  const error = mask.querySelector(".hub-invite-error");
  mask.querySelector("[data-act=cancel]").onclick = () => mask.remove();
  form.onsubmit = async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const password = String(data.get("password") || "");
    error.textContent = "";
    try {
      const deptId = String(data.get("dept") || "").trim();
      await hubApi("POST", "/users", {
        account: String(data.get("account") || "").trim(),
        name: String(data.get("name") || "").trim(),
        password,
        role: String(data.get("role") || "user"),
        deptId: deptId || null,
        handoffStaff: !!form.handoff.checked,
        mustChangePassword: !!form.must.checked,
      });
      form.password.value = "";
      await hubReloadMembers();
      mask.remove();
      toast("已邀请「" + String(data.get("name") || "").trim() + "」");
      if (window.__hubRender) window.__hubRender();
    } catch (err) {
      error.textContent = err.message || "没有邀请成功";
    }
  };
};

window.__hubExportAudit = async (toast) => {
  try {
    const res = await fetch("/api/audit-logs/export", { credentials: "same-origin" });
    if (!res.ok) throw new Error("导出失败");
    const url = URL.createObjectURL(await res.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = "audit-logs.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    const audit = await hubTry("/audit-logs?limit=50");
    if (audit.ok) {
      window.__hubAuditRows = audit.data.map((item) => [hubShort(item.createdAt), item.userName || "—", item.action || "—", item.targetName || "—"]);
    }
    window.__hubSettingsTab = "audit";
    toast("已导出表格");
    if (window.__hubRender) window.__hubRender();
  } catch (err) {
    toast(err.message || "导出失败");
  }
};

window.__hubDefaultModel = async (model, toast) => {
  if (!model || model.type !== "对话") {
    toast("只有对话模型可以设为默认");
    return;
  }
  try {
    await hubApi("POST", "/models/" + encodeURIComponent(model.id) + "/default");
    const [modelsRes, providersRes] = await Promise.all([hubTry("/models"), hubTry("/providers")]);
    const providers = {};
    if (providersRes.ok) providersRes.data.forEach((item) => { providers[item.id] = item; });
    if (modelsRes.ok) hubFill(Kr, modelsRes.data.map((item) => hubToModel(item, providers)));
    window.__hubToolsTab = "models";
    toast("已把「" + model.name + "」设为默认对话模型");
    if (window.__hubRender) window.__hubRender();
  } catch (err) {
    toast(err.message || "没有设成");
  }
};

function hubEvalView({ app }) {
  const toast = Je();
  const [cases, setCases] = k.useState([]);
  const [latest, setLatest] = k.useState(null);
  const [passed, setPassed] = k.useState({});
  const [gate, setGate] = k.useState({ enabled: false, minPassRate: 80 });
  const [open, setOpen] = k.useState(false);
  const [name, setName] = k.useState("");
  const [input, setInput] = k.useState("");
  const [expected, setExpected] = k.useState("");
  const [busy, setBusy] = k.useState(false);
  const load = async () => {
    const [caseRes, runRes, gateRes] = await Promise.all([
      hubTry("/apps/" + encodeURIComponent(app.id) + "/eval-cases"),
      hubTry("/apps/" + encodeURIComponent(app.id) + "/eval-runs"),
      hubTry("/apps/" + encodeURIComponent(app.id) + "/eval-settings"),
    ]);
    if (caseRes.ok) setCases(caseRes.data.items || []);
    if (runRes.ok) setLatest((runRes.data.items || [])[0] || null);
    if (gateRes.ok) setGate(gateRes.data);
  };
  k.useEffect(() => { load(); }, [app.id]);
  const saveGate = async (next) => {
    setGate(next);
    try {
      const saved = await hubApi("PUT", "/apps/" + encodeURIComponent(app.id) + "/eval-settings", next);
      setGate(saved);
    } catch (err) {
      toast(err.message || "没有保存达标线");
    }
  };
  const addCase = async () => {
    if (!input.trim()) {
      toast("请填写问题");
      return;
    }
    try {
      await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/eval-cases", {
        name: name.trim(),
        input: input.trim(),
        expected: expected.trim(),
      });
      setOpen(false);
      setName("");
      setInput("");
      setExpected("");
      await load();
      toast("已添加用例");
    } catch (err) {
      toast(err.message || "没有添加");
    }
  };
  const importCsv = async (file) => {
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xls") || lower.endsWith(".xlsx")) {
      toast("请先在表格软件里另存为 CSV，再上传");
      return;
    }
    try {
      const csv = await file.text();
      const result = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/eval-cases/import", { csv });
      await load();
      toast("已导入 " + (result.created || 0) + " 题" + (result.errors && result.errors.length ? "，有几行没放进去" : ""));
    } catch (err) {
      toast(err.message || "导入失败");
    }
  };
  const run = async () => {
    setBusy(true);
    toast("评测已开始");
    try {
      const started = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/eval-runs", { versionNo: 0, judge: "off" });
      let report = null;
      for (let i = 0; i < 20; i += 1) {
        const res = await hubTry("/eval-runs/" + encodeURIComponent(started.id));
        if (res.ok && res.data.run && (res.data.run.status === "done" || res.data.run.status === "failed")) {
          report = res.data;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      if (report) {
        setLatest(report.run);
        const map = {};
        (report.results || []).forEach((item) => { map[item.caseId] = item.passed; });
        setPassed(map);
        toast(report.run.status === "failed" ? (report.run.error || "评测没有跑完") : "通过 " + report.run.passed + "/" + report.run.total);
      } else {
        toast("评测还在跑，过一会再看");
      }
    } catch (err) {
      toast(err.message || "没有跑起来");
    } finally {
      setBusy(false);
    }
  };
  const rate = latest && latest.passRate != null ? latest.passRate + "%" : "—";
  const avg = latest && latest.avgMs ? (latest.avgMs / 1000).toFixed(1) + "s" : "—";
  return n.jsxs("div", { className: "page", children: [
    n.jsxs("div", { className: "page-head", children: [
      n.jsxs("div", { className: "grow", children: [
        n.jsx("h1", { style: { fontSize: 18 }, children: "评测" }),
        n.jsx("p", { children: "发布前可以跑一遍。题目来自这里，也可以上传表格。" }),
        n.jsxs("div", { className: "row", style: { marginTop: 8, gap: 8 }, children: [
          n.jsx(Pe, { on: !!gate.enabled, onChange: (on) => saveGate({ ...gate, enabled: on }), label: "没达标就不能发布" }),
          n.jsx("span", { children: "没达标就不能发布" }),
          n.jsx("input", {
            className: "input sm",
            style: { width: 72 },
            "aria-label": "达标线",
            value: gate.minPassRate,
            disabled: !gate.enabled,
            onChange: (event) => setGate({ ...gate, minPassRate: Number(event.target.value) || 80 }),
            onBlur: () => saveGate(gate),
          }),
          n.jsx("span", { className: "faint", children: "%" }),
        ] }),
      ] }),
      n.jsxs("div", { className: "row", children: [
        n.jsxs("label", { className: "btn", children: [
          "上传表格",
          n.jsx("input", { type: "file", accept: ".csv,.txt,.tsv", hidden: true, onChange: (event) => { const file = event.target.files && event.target.files[0]; if (file) importCsv(file); event.target.value = ""; } }),
        ] }),
        n.jsxs("button", { className: "btn", onClick: () => setOpen(true), children: [n.jsx(ot, { size: 15 }), "新增用例"] }),
        n.jsxs("button", { className: "btn primary", disabled: busy || !cases.length, onClick: run, children: [n.jsx(Zd, { size: 15 }), busy ? "正在评测…" : "运行评测"] }),
      ] }),
    ] }),
    open ? n.jsxs("div", { className: "card pad", style: { marginBottom: 16 }, children: [
      n.jsx(ae, { label: "名称", children: n.jsx("input", { className: "input", "aria-label": "用例名称", value: name, onChange: (event) => setName(event.target.value) }) }),
      n.jsx(ae, { label: "问题", required: true, children: n.jsx("textarea", { className: "textarea", "aria-label": "评测问题", value: input, onChange: (event) => setInput(event.target.value) }) }),
      n.jsx(ae, { label: "期望", children: n.jsx("input", { className: "input", "aria-label": "期望要点", value: expected, onChange: (event) => setExpected(event.target.value) }) }),
      n.jsxs("div", { className: "row", style: { justifyContent: "flex-end" }, children: [
        n.jsx("button", { className: "btn", onClick: () => setOpen(false), children: "取消" }),
        n.jsx("button", { className: "btn primary", onClick: addCase, children: "添加" }),
      ] }),
    ] }) : null,
    n.jsxs("div", { className: "grid c4", style: { marginBottom: 16 }, children: [
      n.jsxs("div", { className: "card stat", children: [n.jsx("div", { className: "label", children: "用例数" }), n.jsx("div", { className: "value", children: String(cases.length) })] }),
      n.jsxs("div", { className: "card stat", children: [n.jsx("div", { className: "label", children: "通过率" }), n.jsx("div", { className: "value", children: rate })] }),
      n.jsxs("div", { className: "card stat", children: [n.jsx("div", { className: "label", children: "平均耗时" }), n.jsx("div", { className: "value", children: avg })] }),
      n.jsxs("div", { className: "card stat", children: [n.jsx("div", { className: "label", children: "最近一次" }), n.jsx("div", { className: "value", children: latest ? (latest.passed + "/" + latest.total) : "—" })] }),
    ] }),
    n.jsxs("table", { className: "table", children: [
      n.jsx("thead", { children: n.jsxs("tr", { children: [n.jsx("th", { children: "用例" }), n.jsx("th", { children: "输入" }), n.jsx("th", { children: "期望" }), n.jsx("th", { children: "结果" })] }) }),
      n.jsx("tbody", { children: cases.length ? cases.map((item) => n.jsxs("tr", { children: [
        n.jsx("td", { children: item.name }),
        n.jsx("td", { className: "muted", children: item.input }),
        n.jsx("td", { className: "faint", children: item.expected || "—" }),
        n.jsx("td", { children: passed[item.id] == null ? "—" : passed[item.id] ? n.jsxs(le, { tone: "green", children: [n.jsx(fn, { size: 12 }), "通过"] }) : n.jsxs(le, { tone: "red", children: [n.jsx(rj, { size: 12 }), "未通过"] }) }),
      ] }, item.id)) : n.jsx("tr", { children: n.jsx("td", { colSpan: 4, className: "faint", children: "还没有评测题" }) }) }),
    ] }),
  ] });
}

function hubVersionView({ app }) {
  const toast = Je();
  const [items, setItems] = k.useState([]);
  const load = async () => {
    const res = await hubTry("/apps/" + encodeURIComponent(app.id) + "/versions");
    setItems(res.ok ? res.data || [] : []);
  };
  k.useEffect(() => { load(); }, [app.id, app.version, app.status]);
  const rollback = async (item) => {
    if (!window.confirm("回滚到 v" + item.versionNo + "？线上会换成这一版。")) return;
    try {
      const data = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/versions/" + item.versionNo + "/rollback");
      if (data.app) hubApplyApp(data.app);
      toast("已回滚到 v" + item.versionNo);
      await load();
      if (window.__hubRender) window.__hubRender();
    } catch (err) {
      toast(err.message || "没有回滚");
    }
  };
  const unpublish = async () => {
    if (!window.confirm("从工作台撤下？版本都还在。想再给大家用，需要重新发布。")) return;
    try {
      const updated = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/unpublish");
      hubApplyApp(updated);
      toast("已从工作台撤下");
      await load();
      if (window.__hubRender) window.__hubRender();
    } catch (err) {
      toast(err.message || "没有撤下");
    }
  };
  const compare = async (item) => {
    try {
      const diff = await hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/versions/" + item.versionNo + "/diff");
      const changes = diff.changes || [];
      toast(changes.length ? ("和上一版有 " + changes.length + " 处不同：" + (changes[0].label || "")) : "和上一版没有差异");
    } catch (err) {
      toast(err.message || "对比失败");
    }
  };
  return n.jsxs("div", { className: "page", style: { maxWidth: 900 }, children: [
    n.jsx("div", { className: "page-head", children: n.jsxs("div", { className: "grow", children: [
      n.jsx("h1", { style: { fontSize: 18 }, children: "版本" }),
      n.jsx("p", { children: "每次发布生成一个版本。线上这一版可以撤下，旧版本可以对比或回滚。" }),
    ] }) }),
    items.length ? null : n.jsx("div", { className: "empty", children: "尚未发布任何版本" }),
    n.jsx("div", { className: "col", children: items.map((item) => n.jsxs("div", { className: "list-row", children: [
      n.jsxs(le, { tone: item.isLive ? "green" : "", children: ["v", item.versionNo] }),
      n.jsxs("div", { className: "grow", children: [
        n.jsx("div", { children: item.note || "（没有说明）" }),
        n.jsxs("div", { className: "faint", children: [item.publishedBy || "—", " · ", hubShort(item.createdAt)] }),
      ] }),
      item.isLive && app.status === "published"
        ? n.jsx("button", { className: "btn sm", onClick: unpublish, children: "从工作台撤下" })
        : n.jsxs(n.Fragment, { children: [
          n.jsx("button", { className: "btn sm ghost", onClick: () => compare(item), children: "对比" }),
          app.status === "published" ? n.jsxs("button", { className: "btn sm", onClick: () => rollback(item), children: [n.jsx(ux, { size: 13 }), "回滚"] }) : null,
        ] }),
    ] }, item.versionNo)) }),
  ] });
}

function hubLogsView({ app }) {
  const toast = Je();
  const [rows, setRows] = k.useState([]);
  const [filter, setFilter] = k.useState("");
  const [open, setOpen] = k.useState(null);
  const load = async (next) => {
    const res = await hubTry("/apps/" + encodeURIComponent(app.id) + "/logs?range=30d" + (next ? "&filter=" + next : ""));
    const items = res.ok ? (res.data.items || []) : [];
    setRows(items.map((item) => ({
      id: item.id,
      question: item.question || "—",
      user: item.userName || "—",
      channel: item.channelLabel || "—",
      turns: item.turns || 0,
      tokens: item.tokens || 0,
      status: item.outcome === "handoff" ? "handoff" : item.outcome === "ok" ? "ok" : "miss",
      feedback: item.feedback === "up" ? "good" : item.feedback === "down" ? "bad" : "",
      time: hubShort(item.createdAt),
    })));
  };
  k.useEffect(() => { load(filter); }, [app.id, filter]);
  const addEval = async () => {
    if (!open) return;
    try {
      await hubApi("POST", "/logs/" + encodeURIComponent(open.id) + "/add-to-eval", { expected: "" });
      toast("已加入评测集");
    } catch (err) {
      toast(err.message || "没有加入");
    }
  };
  const filters = [["", "全部"], ["bad", "点踩"], ["handoff", "转人工"], ["nohit", "未命中知识"]];
  return n.jsxs("div", { className: "page", children: [
    n.jsx("div", { className: "page-head", children: n.jsxs("div", { className: "grow", children: [
      n.jsx("h1", { style: { fontSize: 18 }, children: "对话日志" }),
      n.jsx("p", { children: "这里是这个应用的真实对话。差评可以加入评测集。" }),
    ] }) }),
    n.jsx("div", { className: "row", style: { marginBottom: 12 }, children: n.jsx("div", { className: "seg", children: filters.map(([key, label]) => n.jsx("button", {
      className: filter === key ? "active" : "",
      onClick: () => setFilter(key),
      children: label,
    }, key)) }) }),
    n.jsxs("table", { className: "table", children: [
      n.jsx("thead", { children: n.jsxs("tr", { children: ["首个问题", "用户", "渠道", "轮次", "Tokens", "结果", "反馈", "时间"].map((title) => n.jsx("th", { children: title }, title)) }) }),
      n.jsx("tbody", { children: rows.length ? rows.map((row) => n.jsxs("tr", { className: "clickable", onClick: () => setOpen(row), children: [
        n.jsx("td", { className: "ellipsis", style: { maxWidth: 320 }, children: row.question }),
        n.jsx("td", { children: row.user }),
        n.jsx("td", { children: n.jsx(le, { children: row.channel }) }),
        n.jsx("td", { children: row.turns }),
        n.jsx("td", { className: "faint", children: Number(row.tokens).toLocaleString("zh-CN") }),
        n.jsx("td", { children: row.status === "ok" ? n.jsx(le, { tone: "green", children: "已解决" }) : row.status === "handoff" ? n.jsx(le, { tone: "orange", children: "转人工" }) : n.jsx(le, { tone: "red", children: "未命中" }) }),
        n.jsx("td", { children: row.feedback === "good" ? n.jsx(ef, { size: 15, color: "#12b76a" }) : row.feedback === "bad" ? n.jsx(px, { size: 15, color: "#f04438" }) : "—" }),
        n.jsx("td", { className: "faint", children: row.time }),
      ] }, row.id)) : n.jsx("tr", { children: n.jsx("td", { colSpan: 8, className: "faint", children: "还没有对话日志" }) }) }),
    ] }),
    n.jsx(tf, {
      open: !!open,
      title: "对话详情",
      onClose: () => setOpen(null),
      footer: n.jsx("button", { className: "btn", onClick: addEval, children: "加入评测集" }),
      children: open ? n.jsxs("div", { className: "col", style: { gap: 12 }, children: [
        n.jsxs("div", { className: "kv", children: [
          n.jsx("dt", { children: "用户" }), n.jsx("dd", { children: open.user }),
          n.jsx("dt", { children: "渠道" }), n.jsx("dd", { children: open.channel }),
        ] }),
        n.jsx("div", { className: "msg user", children: n.jsx("div", { className: "bubble", children: open.question }) }),
      ] }) : null,
    }),
  ] });
}

async function hubBoot() {
  if (window.__hubPreviewOnly && window.HubLlmPanel) {
    const box = document.getElementById("llm-preview");
    if (box) dv.createRoot(box).render(n.jsx(window.HubLlmPanel, { node: { id: "preview-llm", data: { title: "LLM", kind: "llm" } } }));
    return;
  }
  const guestMatch = (window.location.pathname || "").match(/^\/s\/([^/]+)\/?$/);
  if (guestMatch && window.hubGuestPage) {
    hubRenderNode(n.jsx(window.hubGuestPage, { token: decodeURIComponent(guestMatch[1]) }));
    return;
  }
  hubExtendTypes();
  hubRenderNode(n.jsx("div", { className: "login-wrap", children: "正在进入…" }));
  try {
    const session = await hubApi("GET", "/auth/session");
    if (session && session.user) await hubEnter(session.user);
    else hubRenderNode(n.jsx(hubLoginView, { onDone: hubEnter }));
  } catch {
    hubRenderNode(n.jsx(hubLoginView, { onDone: hubEnter, initialError: "暂时连不上服务" }));
  }
}

hubBoot();
