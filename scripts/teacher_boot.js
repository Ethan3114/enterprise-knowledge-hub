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
  return String(text || "").replace(/sk-[A-Za-z0-9_-]{6,}/g, "sk-***").replace(/Bearer\s+\S+/gi, "Bearer ***").slice(0, 80);
}

async function hubApi(method, path, body) {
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
    type: app.type === "chatflow" || app.type === "agent" || app.type === "simple" ? app.type : "simple",
    scene: HUB_SCENE[app.scene] || "office",
    status: app.status === "published" || app.status === "testing" || app.status === "draft" ? app.status : "draft",
    icon: HUB_ICON[app.icon] || "Sparkles",
    color: hubColor(app.color),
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
    name: tool.name || "未命名工具",
    kind: tool.kind === "system" ? "系统" : "HTTP",
    desc: tool.description || "",
    icon: tool.kind === "system" ? "Sparkles" : "PackageSearch",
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
  hubFill(vE, usersRes.ok ? usersRes.data.map((item) => ({
    name: item.name || "—",
    dept: item.deptName || "未分配",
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

async function hubBoot() {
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
