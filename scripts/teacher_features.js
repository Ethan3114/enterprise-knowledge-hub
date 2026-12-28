/* 老师页面上后补的入口：提问记录、去处理、铃铛、试这一步、运行记录、并行汇合提示、部门、密钥库、访客页。
   左侧不加菜单。直接问和清空数据不在这里。 */

const HUB_KIND = {
  start: "start", start_placeholder: "start", trigger_schedule: "start", trigger_webhook: "start", note: "note",
  end: "end", knowledge: "kb", llm: "llm", agent: "agent", form: "form", choice: "choice",
  loop: "loop", iteration: "iteration", text_join: "template", reply: "answer",
  doc_parse: "doc_parse", extract: "extract", classify: "classify", rewrite: "rewrite", branch: "ifelse",
  tool: "tool", subapp: "subapp", export: "export", handoff: "handoff",
  code: "code", http: "http", assigner: "var", aggregator: "aggregator", list_op: "list_op",
};
// 画布节点库里的 kind，对应流程里真正会保存的类型。没有对应的，只留在当次画布上。
const HUB_FLOW_KIND = {
  start: "start", answer: "reply", end: "end", llm: "llm", classify: "classify", extract: "extract", rewrite: "rewrite", agent: "agent",
  kb: "knowledge", doc_parse: "doc_parse", ifelse: "branch", iteration: "iteration", loop: "loop", var: "assigner",
  aggregator: "aggregator", list_op: "list_op", template: "text_join",
  code: "code", form: "form", choice: "choice", handoff: "handoff", http: "http", tool: "tool", subapp: "subapp", export: "export",
};
const HUB_DEBUG_INPUT_MAX = 4000;

function hubAdmin() {
  return !!(window.__hubUser && window.__hubUser.role === "admin");
}

function hubCloseMask() {
  const old = document.querySelector(".hub-mask");
  if (old) old.remove();
}

function hubMask(html) {
  hubCloseMask();
  const mask = document.createElement("div");
  mask.className = "hub-mask";
  mask.innerHTML = '<div class="card hub-panel" role="dialog">' + html + "</div>";
  mask.addEventListener("click", (event) => {
    if (event.target === mask) mask.remove();
  });
  document.body.appendChild(mask);
  const close = mask.querySelector("[data-act=close]");
  if (close) close.onclick = () => mask.remove();
  return mask;
}

function hubGo(link) {
  const text = String(link || "");
  if (text.indexOf("/handoffs") === 0) {
    location.hash = "#/insights";
    window.setTimeout(() => { if (window.__hubHandoff) window.__hubHandoff(); }, 200);
    return;
  }
  const app = text.match(/\/apps\/([^/?]+)/);
  if (app) location.hash = "#/apps/" + app[1];
}

function hubWriteWord(value) {
  return value === "confirm" ? "每次确认" : "不允许";
}

window.__hubShareMeta = (app) => {
  const info = window.__hubShareInfo && window.__hubShareInfo[app.id];
  if (!info) return "还没有链接。生成后默认 7 天有效，次数不限。";
  const exp = info.expiresAt ? ("有效期到 " + hubShort(info.expiresAt)) : "永久有效";
  const uses = info.maxUses ? ("最多 " + info.maxUses + " 次，已用 " + (info.uses || 0) + " 次") : "次数不限";
  return exp + " · " + uses;
};

window.__hubSetWrite = async (app, value, toast) => {
  const policy = value === "confirm" ? "confirm" : "off";
  window.__hubWriteTools = window.__hubWriteTools || {};
  window.__hubWriteTools[app.id] = policy;
  const linkId = window.__hubShareId && window.__hubShareId[app.id];
  if (!linkId) {
    if (window.__hubRender) window.__hubRender();
    return;
  }
  try {
    await hubApi("PATCH", "/apps/" + encodeURIComponent(app.id) + "/share-links/" + encodeURIComponent(linkId), { writeTools: policy });
    await hubLoadChannels(app.id);
    toast(policy === "confirm" ? "已改为每次都要访客自己点确认" : "已改为不允许访客改数据");
  } catch (err) {
    toast(err.message || "没有改成");
  }
  if (window.__hubRender) window.__hubRender();
};

window.__hubOpenShare = (app, toast) => {
  const url = window.__hubShare && window.__hubShare[app.id];
  if (!url) {
    toast("请先生成链接");
    return;
  }
  window.open(url, "_blank", "noopener");
};

window.__hubSetKeyWrite = async (app, row, value, toast) => {
  const policy = value === "confirm" ? "confirm" : "off";
  try {
    await hubApi("PATCH", "/apps/" + encodeURIComponent(app.id) + "/api-keys/" + encodeURIComponent(row.id), { writeTools: policy });
    await hubLoadChannels(app.id);
    toast("这把密钥已改为" + hubWriteWord(policy));
  } catch (err) {
    toast(err.message || "没有改成");
  }
  if (window.__hubRender) window.__hubRender();
};

window.__hubCreateKey = async (app, toast) => {
  const mask = hubMask(
    '<h2>新建密钥</h2>'
    + '<div class="faint">名称</div><input class="input" aria-label="密钥名称" name="name" style="width:100%;margin:6px 0 12px">'
    + '<div class="faint">能不能改数据</div><select class="select" aria-label="能不能改数据" name="write" style="width:100%;margin:6px 0 12px">'
    + '<option value="off" selected>不允许</option><option value="confirm">每次确认</option></select>'
    + '<p class="faint">默认不允许。对方传来的系统提示不会改这个应用自己的提示词。</p>'
    + '<p class="hub-invite-error"></p>'
    + '<div class="hub-form-actions"><button type="button" class="btn" data-act="close">取消</button>'
    + '<button type="button" class="btn primary" data-act="ok">创建</button></div>'
  );
  const error = mask.querySelector(".hub-invite-error");
  mask.querySelector("[data-act=ok]").onclick = async () => {
    const name = mask.querySelector("[name=name]").value.trim();
    const writeTools = mask.querySelector("[name=write]").value === "confirm" ? "confirm" : "off";
    error.textContent = "";
    if (!name) {
      error.textContent = "请填写名称";
      return;
    }
    try {
      const created = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/api-keys", { name, writeTools });
      hubKeyOnce = { id: created.key && created.key.id, secret: created.secret || "" };
      await hubLoadChannels(app.id);
      mask.remove();
      toast("密钥已创建，明文只在表格里显示这一次");
      if (window.__hubRender) window.__hubRender();
    } catch (err) {
      error.textContent = err.message || "没有创建";
    }
  };
};

window.__hubQueries = async () => {
  if (!hubAdmin()) return;
  const kbs = (typeof Oa !== "undefined" ? Oa : []).map((item) => (
    '<option value="' + hubEsc(item.id) + '">' + hubEsc(item.name) + "</option>"
  )).join("");
  const mask = hubMask(
    '<div class="row"><h2 class="grow">提问记录</h2><button type="button" class="btn" data-act="close">返回看板</button></div>'
    + '<p class="faint">全站提问明细，只给管理员看。不会把这些行发给模型。</p>'
    + '<div class="row" style="gap:8px;margin:8px 0 12px;flex-wrap:wrap">'
    + '<input class="input sm" type="date" aria-label="从哪天"><input class="input sm" type="date" aria-label="到哪天">'
    + '<select class="select sm" aria-label="知识库"><option value="">全部知识库</option>' + kbs + "</select>"
    + '<button type="button" class="btn sm" data-act="find">查看</button></div>'
    + '<div class="hub-scroll" data-act="body">正在读取…</div>'
  );
  const paint = (rows) => {
    const body = mask.querySelector("[data-act=body]");
    if (!rows.length) {
      body.innerHTML = '<p class="faint">这段时间没有提问记录</p>';
      return;
    }
    body.innerHTML = '<table class="table"><thead><tr><th>哪天</th><th>知识库</th><th>问了什么</th><th>用了多少字</th><th>花了多久</th></tr></thead><tbody>'
      + rows.map((row) => {
        const words = (Number(row.promptTokens) || 0) + (Number(row.completionTokens) || 0);
        return "<tr><td>" + hubEsc(hubShort(row.createdAt)) + "</td><td>" + hubEsc(row.knowledgeBaseNames || "—")
          + "</td><td>" + hubEsc(row.query || "—") + "</td><td>" + words + "</td><td>" + (row.durationMs || 0) + " ms</td></tr>";
      }).join("") + "</tbody></table>";
  };
  const load = async () => {
    const dates = mask.querySelectorAll('input[type="date"]');
    const kb = mask.querySelector("select").value;
    const params = [];
    if (dates[0].value) params.push("from=" + encodeURIComponent(dates[0].value));
    if (dates[1].value) params.push("to=" + encodeURIComponent(dates[1].value));
    if (kb) params.push("knowledgeBaseId=" + encodeURIComponent(kb));
    const res = await hubTry("/logs/queries" + (params.length ? "?" + params.join("&") : ""));
    if (!res.ok) {
      mask.querySelector("[data-act=body]").innerHTML = '<p class="hub-invite-error">' + hubEsc(hubDetail(res.data)) + "</p>";
      return;
    }
    paint(res.data || []);
  };
  mask.querySelector("[data-act=find]").onclick = load;
  load();
};

window.__hubHandoff = async () => {
  const views = [["pending", "待接单"], ["mine", "我在处理"], ["claimed", "处理中"], ["closed", "已结案"]];
  const mask = hubMask(
    '<div class="row"><h2 class="grow">去处理</h2><button type="button" class="btn" data-act="close">返回看板</button></div>'
    + '<div class="seg" data-act="tabs" style="margin:8px 0 12px"></div>'
    + '<div class="hub-split"><div data-act="list"></div><div data-act="detail" class="faint">选一条来接单、回复或结案。回复最多 2000 字。</div></div>'
  );
  let view = "pending";
  let current = null;
  const tabs = mask.querySelector("[data-act=tabs]");
  tabs.innerHTML = views.map(([key, label]) => (
    '<button type="button" data-view="' + key + '">' + label + "</button>"
  )).join("");
  const markTabs = () => {
    tabs.querySelectorAll("button").forEach((button) => {
      button.className = button.getAttribute("data-view") === view ? "active" : "";
    });
  };
  const showError = (err) => {
    mask.querySelector("[data-act=list]").innerHTML = '<p class="hub-invite-error">' + hubEsc(err.message || "没有打开") + "</p>";
  };
  const loadList = async () => {
    markTabs();
    try {
      const data = await hubApi("GET", "/handoffs?view=" + view);
      const items = data.items || [];
      const list = mask.querySelector("[data-act=list]");
      if (!items.length) {
        list.innerHTML = '<p class="faint">这里空的</p>';
        return;
      }
      list.innerHTML = items.map((item) => (
        '<button type="button" class="list-row hub-pick" data-id="' + hubEsc(item.id) + '"><div class="grow"><strong>'
        + hubEsc(item.userName || "访客") + "</strong> · " + hubEsc(item.appName || "")
        + '<div class="faint">' + hubEsc(item.reason || item.summary || "转人工") + "</div></div></button>"
      )).join("");
      list.querySelectorAll("[data-id]").forEach((button) => {
        button.onclick = () => openOne(button.getAttribute("data-id"));
      });
    } catch (err) {
      showError(err);
    }
  };
  const openOne = async (id) => {
    current = id;
    const box = mask.querySelector("[data-act=detail]");
    try {
      const data = await hubApi("GET", "/handoffs/" + encodeURIComponent(id));
      const messages = (data.messages || []).map((item) => (
        '<div class="msg ' + (item.role === "user" ? "user" : "") + '"><div class="bubble">' + hubEsc(item.content || "") + "</div></div>"
      )).join("");
      const actions = [];
      if (data.status === "pending") actions.push('<button type="button" class="btn sm primary" data-do="claim">接单</button>');
      if (data.canTakeover) actions.push('<button type="button" class="btn sm" data-do="take">接过来</button>');
      if (data.status === "claimed" && data.canHandle) {
        actions.push('<button type="button" class="btn sm" data-do="release">放回待接单</button>');
      }
      box.innerHTML = '<div class="hub-scroll">' + (messages || '<p class="faint">还没有对话</p>') + "</div>"
        + (data.canHandle ? '<textarea class="textarea" aria-label="回复" placeholder="回复，最多 2000 字" style="min-height:72px;margin-top:8px"></textarea>'
          + '<div class="row" style="margin-top:8px"><button type="button" class="btn sm primary" data-do="reply">回复</button>'
          + '<input class="input sm" aria-label="结案备注" placeholder="结案备注，可空"><button type="button" class="btn sm" data-do="close">结案</button></div>' : "")
        + '<div class="row" style="margin-top:8px">' + actions.join("") + "</div>"
        + '<p class="hub-invite-error" data-act="err"></p>';
      const fail = (err) => { box.querySelector("[data-act=err]").textContent = err.message || "没有完成"; };
      const claim = box.querySelector("[data-do=claim]");
      if (claim) claim.onclick = async () => {
        try { await hubApi("POST", "/handoffs/" + encodeURIComponent(id) + "/claim", {}); await loadList(); await openOne(id); } catch (err) { fail(err); }
      };
      const take = box.querySelector("[data-do=take]");
      if (take) take.onclick = async () => {
        try { await hubApi("POST", "/handoffs/" + encodeURIComponent(id) + "/claim", { takeover: true }); await loadList(); await openOne(id); } catch (err) { fail(err); }
      };
      const release = box.querySelector("[data-do=release]");
      if (release) release.onclick = async () => {
        try { await hubApi("POST", "/handoffs/" + encodeURIComponent(id) + "/release", {}); await loadList(); await openOne(id); } catch (err) { fail(err); }
      };
      const reply = box.querySelector("[data-do=reply]");
      if (reply) reply.onclick = async () => {
        const content = box.querySelector("textarea").value;
        if (content.trim().length > 2000) {
          fail({ message: "回复不要超过 2000 个字" });
          return;
        }
        try { await hubApi("POST", "/handoffs/" + encodeURIComponent(id) + "/reply", { content }); await openOne(id); } catch (err) { fail(err); }
      };
      const done = box.querySelector("[data-do=close]");
      if (done) done.onclick = async () => {
        const note = box.querySelector('[aria-label="结案备注"]').value;
        try { await hubApi("POST", "/handoffs/" + encodeURIComponent(id) + "/close", { note }); await loadList(); box.innerHTML = '<p class="faint">已结案</p>'; } catch (err) { fail(err); }
      };
    } catch (err) {
      box.innerHTML = '<p class="hub-invite-error">' + hubEsc(err.message || "没有打开") + "</p>";
    }
  };
  tabs.querySelectorAll("button").forEach((button) => {
    button.onclick = () => { view = button.getAttribute("data-view"); loadList(); };
  });
  loadList();
};

function HubBell() {
  const [open, setOpen] = k.useState(false);
  const [items, setItems] = k.useState([]);
  const [unread, setUnread] = k.useState(0);
  const load = async () => {
    const res = await hubTry("/notifications");
    if (!res.ok) return;
    setItems(res.data.items || []);
    setUnread(Number(res.data.unread) || 0);
  };
  k.useEffect(() => {
    load();
    const timer = window.setInterval(load, 20000);
    return () => window.clearInterval(timer);
  }, []);
  const readOne = async (item) => {
    try { await hubApi("POST", "/notifications/read", { id: item.id }); } catch { /* 标不了也先过去 */ }
    setOpen(false);
    hubGo(item.link);
    load();
  };
  const count = unread > 99 ? "99+" : String(unread);
  /* 图上铃铛是左下角头像正上方的小圆钮，不是侧栏里多出来的一项菜单。 */
  return n.jsxs("div", { className: "hub-bell-wrap", children: [
    n.jsxs("button", {
      type: "button",
      className: "hub-bell",
      title: "铃铛",
      "aria-label": unread ? ("铃铛，" + unread + " 条未读") : "铃铛",
      onClick: () => { setOpen((value) => !value); load(); },
      children: [
        n.jsxs("svg", {
          viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor",
          strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true",
          children: [
            n.jsx("path", { d: "M10.268 21a2 2 0 0 0 3.464 0" }),
            n.jsx("path", { d: "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" }),
          ],
        }),
        unread ? n.jsx("span", { className: "hub-bell-count", children: count }) : null,
      ],
    }),
    open ? n.jsxs("div", { className: "hub-bell-pop", role: "dialog", "aria-label": "通知", children: [
      n.jsxs("div", { className: "row", children: [
        n.jsx("strong", { className: "grow", children: "通知" }),
        n.jsx("button", { type: "button", className: "btn sm ghost", onClick: async () => { try { await hubApi("POST", "/notifications/read", {}); } catch { /* 忽略 */ } load(); }, children: "全部已读" }),
      ] }),
      items.length ? items.map((item) => n.jsxs("button", {
        type: "button",
        className: "hub-note" + (item.read ? "" : " unread"),
        onClick: () => readOne(item),
        children: [n.jsx("strong", { children: item.title }), n.jsx("div", { className: "faint", children: item.body || hubShort(item.createdAt) })],
      }, item.id)) : n.jsx("p", { className: "faint", children: "还没有通知" }),
    ] }) : null,
  ] });
}
window.HubBell = HubBell;

window.__hubNodeHint = (node) => {
  const kind = node && node.data && node.data.kind;
  if (kind === "code") {
    const code = (node.data && node.data.code) || "";
    return n.jsxs("div", { style: { padding: "8px 12px 0" }, children: [
      n.jsx("p", { className: "faint", style: { fontSize: 12, margin: "0 0 8px" }, children: "这段代码会原样执行。输入来自前面的节点，main 返回的字典交给后面的节点。" }),
      n.jsx("pre", { style: { margin: 0, maxHeight: 320, overflow: "auto", fontSize: 12, lineHeight: 1.55, whiteSpace: "pre-wrap", background: "var(--bg-soft)", borderRadius: 8, padding: 10 }, children: code || "还没写代码" }),
    ] });
  }
  return null;
};

// 画布上的出口和后台不一样：普通节点只有一个没名字的出口；判断、循环、分类才有 b0、b1。
// 后台用 out、else、body、done。直接照搬，线会找不到出口，画布上就是一排孤立的方块。
function hubOutletIds(node) {
  const config = node.config || {};
  if (node.type === "branch") return (config.conditions || []).map((item) => item.id).concat(["else"]);
  if (node.type === "loop") return ["body", "done"];
  if (node.type === "iteration") return ["body", "done"];
  if (node.type === "choice") return (config.options || []).map((item) => item.id);
  if (node.type === "classify") return (config.categories || []).map((item) => item.id);
  return null;
}

function hubOutletLabels(node) {
  const config = node.config || {};
  if (node.type === "branch") return (config.conditions || []).map((item) => item.label || "条件").concat(["否则"]);
  if (node.type === "loop") return ["循环体", "完成后"];
  if (node.type === "iteration") return ["迭代体", "完成后"];
  if (node.type === "choice") return (config.options || []).map((item) => item.label || "选项");
  if (node.type === "classify") return (config.categories || []).map((item) => item.label || "分类");
  return null;
}

function hubCanvasHandle(node, sourceHandle) {
  const ids = node ? hubOutletIds(node) : null;
  if (!ids) return "";
  const index = ids.indexOf(sourceHandle);
  return index >= 0 ? "b" + index : "";
}

function hubLlmLine(config) {
  config = config || {};
  if (config.modelSource === "variable") return config.modelVariable ? ("变量 · " + config.modelVariable) : "";
  const found = (window.__hubModels || []).find((item) => item.id === config.modelConfigId);
  return found ? found.displayName : "";
}

async function hubModels() {
  if (window.__hubModels && window.__hubModels.length) return window.__hubModels;
  if (typeof hubTry !== "function") return [];
  const res = await hubTry("/models");
  if (res.ok && Array.isArray(res.data)) window.__hubModels = res.data.filter((item) => item.capability === "llm");
  return window.__hubModels || [];
}

window.__hubLoadCanvas = async (appId) => {
  await hubModels();
  const res = await hubTry("/apps/" + encodeURIComponent(appId) + "/draft");
  const flow = res.ok && res.data && res.data.draft && res.data.draft.flow;
  if (!flow || !Array.isArray(flow.nodes) || !flow.nodes.length) return null;
  window.__hubDraftFlow = window.__hubDraftFlow || {};
  window.__hubDraftFlow[appId] = flow;
  const byId = {};
  flow.nodes.forEach((node) => { byId[node.id] = node; });
  const nodes = flow.nodes.map((node) => {
    const kind = HUB_KIND[node.type] || "llm";
    if (typeof hl === "undefined" || !hl[kind]) return null;
    const config = node.config || {};
    const lines = [];
    let entry = "";
    if (node.type === "start") {
      entry = "user";
      (config.fields || []).forEach((field) => lines.push((field.label || field.key) + (field.required ? " · 必填" : "")));
    } else if (node.type === "trigger_schedule") {
      entry = "schedule";
      lines.push(hubScheduleLine(config));
    } else if (node.type === "trigger_webhook") {
      entry = "webhook";
      const tk = String(config.token || "");
      lines.push(tk ? ((config.method || "POST") + " /api/hooks/" + (tk.length > 8 ? tk.slice(0, 4) + "…" + tk.slice(-4) : "***")) : "发布后生成地址");
    } else if (node.type === "start_placeholder") {
      entry = "placeholder";
      lines.push("请选择开始方式");
    } else if (node.type === "note") {
      lines.push(config.text || "便签");
    } else if (node.type === "code") {
      lines.push("代码");
      String(config.code || "").split("\n").slice(0, 6).forEach((line) => lines.push(line || " "));
    } else if (node.type === "llm") {
      lines.push(hubLlmLine(config));
    } else if (node.type === "agent") {
      lines.push(hubLlmLine(config) || "Agent");
      if ((config.toolIds || []).length) lines.push("工具 " + config.toolIds.length + " 个");
    } else if (node.type === "reply") {
      lines.push(String(config.content || "").trim().slice(0, 48) || "指定回复");
    } else if (node.type === "knowledge") {
      lines.push((config.knowledgeBaseIds || []).length ? ("已选 " + config.knowledgeBaseIds.length + " 个知识库") : "未选知识库");
    } else if (node.type === "http") {
      lines.push((config.method || "GET") + " " + (config.url || "未填地址"));
    } else if (node.type === "text_join") {
      lines.push(String(config.template || "").trim().slice(0, 48) || "文本拼接");
    } else if (node.type === "assigner") {
      lines.push((config.assignments || []).map((item) => item.key).filter(Boolean).join("、") || "变量赋值");
    } else if (node.type === "aggregator") {
      lines.push((config.groups || []).map((item) => item.name).filter(Boolean).join("、") || "变量聚合");
    } else if (node.type === "list_op") {
      lines.push(config.source || "列表操作");
    } else if (node.type === "extract") {
      lines.push((config.fields || []).map((item) => item.key).filter(Boolean).join("、") || "信息提取");
    } else if (node.type === "rewrite") {
      lines.push(hubLlmLine(config) || "问题优化");
      if (config.useHistory !== false) lines.push("结合历史对话");
    } else if (node.type === "subapp") {
      const sname = config.appId ? ((window.__hubAppNames && window.__hubAppNames[config.appId]) || (typeof an !== "undefined" && (an.find((a) => a.id === config.appId) || {}).name) || "已选子应用") : "";
      lines.push(sname || "未选已发布应用");
    } else if (node.type === "export") {
      lines.push(((config.format || "docx").toUpperCase()) + " · " + (config.filename || "导出文档"));
    } else if (node.type === "form") {
      lines.push((config.fields || []).map((item) => item.label || item.key).filter(Boolean).join("、") || "表单确认");
    } else if (node.type === "handoff") {
      lines.push(String(config.reason || "").trim().slice(0, 48) || "转接人工客服");
    } else if (node.type === "end") {
      const outs = (config.outputs || []).filter((o) => o && o.variable);
      lines.push(outs.length ? ("输出 " + outs.map((o) => o.variable).join("、")) : "结束流程");
    } else if (node.type === "iteration") {
      lines.push(config.source ? ("数组：" + config.source) : "独立迭代");
    } else if (node.type === "loop") {
      lines.push(config.mode === "condition" ? ("条件循环 · 最多 " + (config.maxIterations || 10) + " 次") : ("逐项循环 · " + (config.split || "lines")));
    } else if (node.desc) lines.push(node.desc);
    else lines.push((hl[kind] && hl[kind].name) || node.type);
    const labels = hubOutletLabels(node);
    const position = node.position || { x: 0, y: 0 };
    return {
      id: node.id,
      type: "flow",
      position: { x: position.x || 0, y: position.y || 0 },
      data: {
        kind, title: node.title, hubType: node.type, entry, desc: node.desc || "", config, onError: node.onError || "stop",
        lines: node.type === "llm" ? lines.filter(Boolean) : (node.type === "start" ? lines : (lines.length ? lines : [" "])),
        allowUpload: !!config.allowUpload,
        code: node.type === "code" ? String(config.code || "") : "",
        branches: labels && labels.length ? labels : undefined,
      },
    };
  }).filter(Boolean);
  if (!nodes.length) return null;
  const edges = (flow.edges || []).map((edge) => {
    const item = { id: edge.id, source: edge.source, target: edge.target };
    const handle = hubCanvasHandle(byId[edge.source], edge.sourceHandle);
    if (handle) item.sourceHandle = handle;
    return item;
  });
  return { nodes, edges };
};

window.__hubTryStep = async (canvasNode) => {
  const app = window.__hubFlowApp;
  if (!app) return;
  const mask = hubMask(
    '<div class="row"><h2 class="grow">试这一步</h2><button type="button" class="btn" data-act="close">关闭</button></div>'
    + '<p class="faint" data-act="title">只跑这一节点。手填的假数据单条不能超过 ' + HUB_DEBUG_INPUT_MAX + " 个字，超了会拒绝，不会送给模型。</p>"
    + '<div data-act="body">正在看这一步要哪些数据…</div>'
  );
  const body = mask.querySelector("[data-act=body]");
  let flow = null;
  let nodeId = "";
  try {
    const draft = await hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft");
    flow = draft.draft && draft.draft.flow;
    const nodes = (flow && flow.nodes) || [];
    const title = canvasNode && canvasNode.data && canvasNode.data.title;
    const found = nodes.find((item) => item.id === canvasNode.id) || nodes.find((item) => item.title === title);
    if (!found) throw new Error("画布上的「" + (title || "这一步") + "」还没写进已保存的流程");
    nodeId = found.id;
    mask.querySelector("[data-act=title]").textContent = "只跑「" + found.title + "」。假数据单条最多 " + HUB_DEBUG_INPUT_MAX + " 个字，超了拒绝，不会送给模型。";
    const needs = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/flow/debug-node", {
      flow, nodeId, needsOnly: true,
    });
    const fields = needs.needs || [];
    body.innerHTML = (fields.length ? fields.map((item) => (
      '<div class="faint">' + hubEsc(item.label || item.key) + (item.hidden ? " · 隐藏并预填" : "") + '</div><textarea class="textarea" data-key="' + hubEsc(item.key) + '" aria-label="' + hubEsc(item.label || item.key) + '" style="min-height:64px;margin:6px 0 10px"></textarea>'
    )).join("") : '<p class="faint">这一步不用填假数据。</p>')
      + '<button type="button" class="btn primary" data-act="run">跑这一步</button><pre class="hub-out" data-act="out"></pre>';
    body.querySelector("[data-act=run]").onclick = async () => {
      const inputs = {};
      body.querySelectorAll("textarea").forEach((box) => {
        inputs[box.getAttribute("data-key")] = box.value;
        if (box.value.length > HUB_DEBUG_INPUT_MAX) box.setAttribute("data-long", "1");
        else box.removeAttribute("data-long");
      });
      const tooLong = Object.keys(inputs).filter((key) => inputs[key].length > HUB_DEBUG_INPUT_MAX);
      const out = body.querySelector("[data-act=out]");
      if (tooLong.length) {
        out.textContent = "「" + tooLong[0] + "」超过 " + HUB_DEBUG_INPUT_MAX + " 个字，已拒绝，不会送给模型。";
        return;
      }
      out.textContent = "正在跑…";
      try {
        const result = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/flow/debug-node", { flow, nodeId, inputs });
        if (!result.ok) out.textContent = result.error || "这一步没有跑成";
        else out.textContent = result.output || result.reply || result.detail || "跑完了，没有文字输出";
      } catch (err) {
        out.textContent = err.message || "没有跑成";
      }
    };
  } catch (err) {
    body.innerHTML = '<p class="hub-invite-error">' + hubEsc(err.message || "不能单跑这一步") + "</p>";
  }
};

window.__hubRuns = async (app) => {
  const mask = hubMask(
    '<div class="row"><h2 class="grow">运行记录</h2><button type="button" class="btn" data-act="close">关闭</button></div>'
    + '<div class="hub-split"><div data-act="list">正在读取…</div><div data-act="detail" class="faint">点一条看那一次每一步的结果。正在跑的这一次仍在调试运行里看。</div></div>'
  );
  try {
    const rows = await hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/flow-runs?limit=30");
    const list = mask.querySelector("[data-act=list]");
    if (!rows.length) {
      list.innerHTML = '<p class="faint">还没有运行记录</p>';
      return;
    }
    list.innerHTML = rows.map((row) => (
      '<button type="button" class="list-row hub-pick" data-id="' + hubEsc(row.id) + '"><div class="grow"><strong>'
      + hubEsc(row.question || "（没有问题）") + "</strong><div class=\"faint\">" + hubEsc(row.status) + " · " + hubEsc(hubShort(row.createdAt)) + "</div></div></button>"
    )).join("");
    list.querySelectorAll("[data-id]").forEach((button) => {
      button.onclick = async () => {
        const detail = mask.querySelector("[data-act=detail]");
        detail.textContent = "正在读取…";
        try {
          const data = await hubApi("GET", "/flow-runs/" + encodeURIComponent(button.getAttribute("data-id")));
          const steps = (data.steps || []).map((step) => (
            "<li><strong>" + hubEsc(step.name || "步骤") + "</strong> " + hubEsc(step.detail || step.status || "") + "</li>"
          )).join("");
          detail.innerHTML = "<p>" + hubEsc(data.question || "") + "</p><ul>" + (steps || "<li>没有步骤</li>") + "</ul>"
            + (data.answer ? "<pre class=\"hub-out\">" + hubEsc(data.answer) + "</pre>" : "")
            + (data.error ? "<p class=\"hub-invite-error\">" + hubEsc(data.error) + "</p>" : "");
        } catch (err) {
          detail.innerHTML = '<p class="hub-invite-error">' + hubEsc(err.message || "没有打开") + "</p>";
        }
      };
    });
  } catch (err) {
    mask.querySelector("[data-act=list]").innerHTML = '<p class="hub-invite-error">' + hubEsc(err.message || "没有读取") + "</p>";
  }
};

window.__hubDeptCell = (row) => {
  if (!hubAdmin() || !row.id) return row.dept || "未分配";
  const depts = window.__hubDepts || [];
  return n.jsxs("select", {
    className: "select sm",
    "aria-label": (row.name || "成员") + "的部门",
    value: row.deptId || "",
    onChange: (event) => window.__hubSetMemberDept(row, event.target.value),
    children: [n.jsx("option", { value: "", children: "未分配" }, "none")].concat(
      depts.map((item) => n.jsx("option", { value: item.id, children: item.name }, item.id))
    ),
  });
};

window.__hubSetMemberDept = async (row, deptId) => {
  try {
    await hubApi("PATCH", "/users/" + encodeURIComponent(row.id), { deptId: deptId || null });
    await hubReloadMembers();
    if (window.__hubRender) window.__hubRender();
  } catch (err) {
    window.alert(err.message || "没有改成");
  }
};

function hubDeptOptions(selected) {
  const depts = window.__hubDepts || [];
  return '<option value="">无（作为一级部门）</option>' + depts.map((item) => (
    '<option value="' + hubEsc(item.id) + '"' + (item.id === selected ? " selected" : "") + ">" + hubEsc(item.name) + "</option>"
  )).join("");
}

window.__hubDepartments = async () => {
  if (!hubAdmin()) return;
  const mask = hubMask(
    '<div class="row"><h2 class="grow">管理部门</h2><button type="button" class="btn" data-act="close">关闭</button></div>'
    + '<p class="faint">可以有上下级。邀请成员和成员表都从这里选，新人不再全是未分配。</p>'
    + '<div class="row" style="gap:8px;margin:8px 0"><input class="input" aria-label="部门名称" placeholder="例如客服中心" style="flex:1">'
    + '<select class="select" aria-label="上级部门"></select><button type="button" class="btn primary" data-act="add">新建</button></div>'
    + '<p class="hub-invite-error" data-act="err"></p><div data-act="list"></div>'
  );
  const err = mask.querySelector("[data-act=err]");
  const parent = mask.querySelector("select");
  const reload = async () => {
    const res = await hubTry("/departments");
    window.__hubDepts = res.ok ? (res.data || []) : [];
    parent.innerHTML = hubDeptOptions("");
    const names = {};
    window.__hubDepts.forEach((item) => { names[item.id] = item.name; });
    const list = mask.querySelector("[data-act=list]");
    if (!window.__hubDepts.length) {
      list.innerHTML = '<p class="faint">还没有部门</p>';
      return;
    }
    list.innerHTML = '<table class="table"><thead><tr><th>部门</th><th>上级</th><th>人数</th><th></th></tr></thead><tbody>'
      + window.__hubDepts.map((item) => (
        "<tr data-id=\"" + hubEsc(item.id) + "\"><td>" + hubEsc(item.name) + "</td><td>" + hubEsc(names[item.parentId] || "—")
        + "</td><td>" + (item.memberCount || 0) + "</td><td>"
        + '<button type="button" class="btn sm" data-do="rename">改名</button> '
        + '<button type="button" class="btn sm danger" data-do="del">删除</button></td></tr>'
      )).join("") + "</tbody></table>";
    list.querySelectorAll("tr").forEach((row) => {
      const id = row.getAttribute("data-id");
      const item = window.__hubDepts.find((dept) => dept.id === id);
      const rename = row.querySelector("[data-do=rename]");
      if (rename) rename.onclick = async () => {
        const name = window.prompt("部门名称", item.name);
        if (!name || !name.trim()) return;
        try {
          await hubApi("PATCH", "/departments/" + encodeURIComponent(id), { name: name.trim() });
          await reload();
          await hubReloadMembers();
        } catch (error) { err.textContent = error.message || "没有改成"; }
      };
      const del = row.querySelector("[data-do=del]");
      if (del) del.onclick = async () => {
        if (!window.confirm("删除「" + item.name + "」？下面还有人或还有子部门时会拒绝。")) return;
        try {
          await hubApi("DELETE", "/departments/" + encodeURIComponent(id));
          await reload();
        } catch (error) { err.textContent = error.message || "没有删掉"; }
      };
    });
  };
  mask.querySelector("[data-act=add]").onclick = async () => {
    const name = mask.querySelector("input").value.trim();
    err.textContent = "";
    if (!name) {
      err.textContent = "请填写部门名称";
      return;
    }
    try {
      await hubApi("POST", "/departments", { name, parentId: parent.value || null });
      mask.querySelector("input").value = "";
      await reload();
    } catch (error) { err.textContent = error.message || "没有建成"; }
  };
  reload();
};

function hubSecretRows(items) {
  if (!items.length) return '<p class="faint">还没有密钥。名单里不会出现钥匙原文。</p>';
  return '<table class="table"><thead><tr><th>名字</th><th>用途</th><th>更新时间</th><th></th></tr></thead><tbody>'
    + items.map((item) => {
      const used = (item.usedBy || []).join("、");
      const purpose = item.purpose === "provider" ? "模型服务商" : (item.note || "工具");
      return "<tr data-id=\"" + hubEsc(item.id) + "\"><td>" + hubEsc(item.name) + "</td><td>" + hubEsc(used || purpose)
        + "</td><td class=\"faint\">" + hubEsc(hubShort(item.updatedAt)) + "</td><td>"
        + (hubAdmin() && item.purpose !== "provider"
          ? '<button type="button" class="btn sm" data-do="rotate">换一把</button> <button type="button" class="btn sm danger" data-do="del">删除</button>'
          : "") + "</td></tr>";
    }).join("") + "</tbody></table>";
}

window.__hubSecrets = async () => {
  const mask = hubMask(
    '<div class="row"><h2 class="grow">密钥库</h2><button type="button" class="btn" data-act="close">关闭</button></div>'
    + '<p class="faint">我们去调用别人的系统时用的钥匙。页面上永远看不到钥匙原文。和应用的 API 密钥不是一回事。</p>'
    + (hubAdmin()
      ? '<div class="row" style="gap:8px;margin:8px 0;flex-wrap:wrap"><input class="input" aria-label="密钥名字" placeholder="名字" style="width:140px">'
        + '<input class="input" aria-label="钥匙" type="password" placeholder="钥匙" autocomplete="new-password" style="width:180px">'
        + '<input class="input" aria-label="备注" placeholder="备注" style="width:140px">'
        + '<button type="button" class="btn primary" data-act="add">新增</button></div>'
      : '<p class="faint">你只能看名单，不能新增或删除。</p>')
    + '<p class="hub-invite-error" data-act="err"></p><div data-act="list">正在读取…</div>'
  );
  const err = mask.querySelector("[data-act=err]");
  const reload = async () => {
    const res = await hubTry("/secrets");
    const list = mask.querySelector("[data-act=list]");
    if (!res.ok) {
      list.innerHTML = '<p class="hub-invite-error">' + hubEsc(hubDetail(res.data)) + "</p>";
      return;
    }
    const items = (res.data || []).map((item) => {
      const copy = Object.assign({}, item);
      delete copy.value;
      return copy;
    });
    list.innerHTML = hubSecretRows(items);
    list.querySelectorAll("tr").forEach((row) => {
      const id = row.getAttribute("data-id");
      const item = items.find((secret) => secret.id === id);
      const rotate = row.querySelector("[data-do=rotate]");
      if (rotate) rotate.onclick = async () => {
        const value = window.prompt("换一把新的钥匙。原文不会留在页面上。");
        if (!value) return;
        try {
          await hubApi("PATCH", "/secrets/" + encodeURIComponent(id), { value });
          await reload();
        } catch (error) { err.textContent = error.message || "没有换"; }
      };
      const del = row.querySelector("[data-do=del]");
      if (del) del.onclick = async () => {
        if (!window.confirm("删除「" + item.name + "」？正在用它的工具会跟着失效。")) return;
        try {
          await hubApi("DELETE", "/secrets/" + encodeURIComponent(id));
          await reload();
        } catch (error) { err.textContent = error.message || "没有删掉"; }
      };
    });
  };
  const add = mask.querySelector("[data-act=add]");
  if (add) add.onclick = async () => {
    const name = mask.querySelector('[aria-label="密钥名字"]').value.trim();
    const value = mask.querySelector('[aria-label="钥匙"]').value;
    const note = mask.querySelector('[aria-label="备注"]').value.trim();
    err.textContent = "";
    try {
      await hubApi("POST", "/secrets", { name, value, note });
      mask.querySelector('[aria-label="钥匙"]').value = "";
      await reload();
    } catch (error) { err.textContent = error.message || "没有放进去"; }
  };
  reload();
};

function hubGuestPage({ token }) {
  const [meta, setMeta] = k.useState(null);
  const [error, setError] = k.useState("");
  const [messages, setMessages] = k.useState([]);
  const [draft, setDraft] = k.useState("");
  const [busy, setBusy] = k.useState(false);
  const [card, setCard] = k.useState(null);
  const [form, setForm] = k.useState({});
  const storeKey = "hub-guest:" + token;

  const remember = (next) => {
    setCard(next);
    if (next) sessionStorage.setItem(storeKey, JSON.stringify(next));
    else sessionStorage.removeItem(storeKey);
  };

  k.useEffect(() => {
    let on = true;
    fetch("/api/share/" + encodeURIComponent(token))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(hubDetail(data));
        if (!on) return;
        setMeta(data);
        const saved = sessionStorage.getItem(storeKey);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed && parsed.pending && parsed.resumeToken) setCard(parsed);
          } catch { /* 坏的存档丢掉 */ }
        }
        if (data.opening) setMessages([{ id: "open", role: "bot", content: data.opening }]);
      })
      .catch((err) => { if (on) setError(err.message || "这个链接打不开"); });
    return () => { on = false; };
  }, [token]);

  const historyOf = (list) => list.filter((item) => item.role === "user" || item.role === "bot").slice(-20).map((item) => ({
    role: item.role === "bot" ? "assistant" : "user",
    content: String(item.content || "").slice(0, 4000),
  }));

  const consume = async (res, list) => {
    if (!res.ok || !res.body) {
      let message = "没有发出去";
      try { message = hubDetail(await res.json()); } catch { /* 保持上面的说明 */ }
      throw new Error(message);
    }
    let content = "";
    let hold = null;
    let runId = "";
    let resumeToken = "";
    const id = "b" + Date.now();
    setMessages(list.concat([{ id, role: "bot", content: "" }]));
    await hubReadSse(res, (event) => {
      if (event.type === "token" && event.text) content += event.text;
      if (event.type === "input_required" || event.type === "confirm_required") {
        hold = event;
        if (event.runId) runId = event.runId;
      }
      if (event.type === "paused") {
        if (event.runId) runId = event.runId;
        if (event.resumeToken) resumeToken = event.resumeToken;
      }
      if (event.type === "error") content = content || event.message || "出错了";
      setMessages(list.concat([{ id, role: "bot", content }]));
    });
    if (hold && resumeToken) {
      remember({ pending: hold, runId: runId || hold.runId, resumeToken });
      setForm({});
    } else {
      remember(null);
    }
    if (/过期|自动取消|重新/.test(content) && !hold) remember(null);
    setMessages(list.concat([{ id, role: "bot", content: content || (hold ? "请先填下面这一步" : "（没有返回文字）") }]));
  };

  const ask = async () => {
    const question = draft.trim();
    if (!question || busy) return;
    if (question.length > 4000) {
      setError("问题不能超过 4000 个字");
      return;
    }
    setError("");
    setBusy(true);
    const next = messages.concat([{ id: "u" + Date.now(), role: "user", content: question }]);
    setMessages(next);
    setDraft("");
    try {
      const res = await fetch("/api/share/" + encodeURIComponent(token) + "/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history: historyOf(messages) }),
      });
      await consume(res, next);
    } catch (err) {
      setError(err.message || "没有发出去");
    } finally {
      setBusy(false);
    }
  };

  const resume = async (payload) => {
    if (!card || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/share/" + encodeURIComponent(token) + "/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runId: card.runId, resumeToken: card.resumeToken, ...payload }),
      });
      await consume(res, messages);
    } catch (err) {
      const message = err.message || "没有继续";
      setError(message);
      if (/过期|无效|取消/.test(message)) remember(null);
    } finally {
      setBusy(false);
    }
  };

  const pending = card && card.pending;
  return n.jsxs("div", { className: "guest-page", children: [
    n.jsxs("header", { className: "guest-bar", children: [
      n.jsx("span", { className: "nav-logo", children: "枢" }),
      n.jsxs("div", { children: [
        n.jsx("strong", { children: meta ? meta.name : "访客对话" }),
        n.jsx("div", { className: "faint", children: "只有对话，没有工作台菜单" }),
      ] }),
    ] }),
    error ? n.jsx("p", { className: "guest-error", children: error }) : null,
    n.jsx("div", { className: "guest-log", children: messages.map((item) => n.jsx("div", {
      className: "msg " + (item.role === "user" ? "user" : ""),
      children: n.jsx("div", { className: "bubble", children: item.content }),
    }, item.id)) }),
    pending && pending.kind === "form" ? n.jsxs("div", { className: "card guest-card", children: [
      n.jsx("strong", { children: pending.title || "请填写" }),
      n.jsx("p", { children: pending.prompt || "" }),
      (pending.fields || []).map((field) => n.jsxs("label", { className: "guest-field", children: [
        field.label || field.key,
        n.jsx("input", {
          className: "input",
          "aria-label": field.label || field.key,
          placeholder: field.placeholder || "",
          value: form[field.key] || "",
          onChange: (event) => setForm({ ...form, [field.key]: event.target.value }),
        }),
      ] }, field.key)),
      n.jsx("button", { type: "button", className: "btn primary", disabled: busy, onClick: () => resume({ answer: form }), children: "提交并继续" }),
    ] }) : null,
    pending && pending.kind === "choice" ? n.jsxs("div", { className: "card guest-card", children: [
      n.jsx("strong", { children: pending.title || "请选择" }),
      n.jsx("p", { children: pending.prompt || "" }),
      n.jsx("div", { className: "row", style: { gap: 8, flexWrap: "wrap" }, children: (pending.options || []).map((option) => n.jsx("button", {
        type: "button", className: "btn", disabled: busy, onClick: () => resume({ choice: option.id }), children: option.label,
      }, option.id)) }),
    ] }) : null,
    pending && pending.kind === "confirm" ? n.jsxs("div", { className: "card guest-card", children: [
      n.jsx("strong", { children: "这一步会改数据" }),
      n.jsx("p", { children: (pending.toolName || "工具") + (pending.description ? "：" + pending.description : "") }),
      n.jsxs("div", { className: "row", style: { gap: 8 }, children: [
        n.jsx("button", { type: "button", className: "btn primary", disabled: busy, onClick: () => resume({ approve: true }), children: "确认执行" }),
        n.jsx("button", { type: "button", className: "btn", disabled: busy, onClick: () => resume({ approve: false }), children: "取消" }),
      ] }),
    ] }) : null,
    n.jsxs("form", { className: "guest-ask", onSubmit: (event) => { event.preventDefault(); ask(); }, children: [
      n.jsx("input", {
        className: "input",
        "aria-label": "问题",
        placeholder: "输入你的问题",
        value: draft,
        onChange: (event) => setDraft(event.target.value),
      }),
      n.jsx("button", { className: "btn primary", type: "submit", disabled: busy, children: busy ? "正在回答…" : "发送" }),
    ] }),
  ] });
}
function hubScheduleLine(config) {
  const mode = (config && config.mode) || "visual";
  if (mode === "cron") return (config && config.cronExpression) || "Cron";
  const time = (config && config.time) || "09:00";
  const frequency = (config && config.frequency) || "daily";
  if (frequency === "hourly") return "每小时第 " + String((config && config.minute) || 0) + " 分";
  if (frequency === "weekly") {
    const names = ["日", "一", "二", "三", "四", "五", "六"];
    const days = ((config && config.weekdays) || []).map((day) => names[day] || "").join("");
    return "每周" + (days || "？") + " " + time;
  }
  if (frequency === "monthly") {
    const md = ((config && config.monthDays) || [1]).slice().sort((a, b) => a - b);
    return "每月 " + md.join("、") + " 日 " + time;
  }
  return "每天 " + time;
}

function hubId(prefix) {
  const bytes = new Uint8Array(8);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
  let hex = "";
  bytes.forEach((value) => { hex += value.toString(16).padStart(2, "0"); });
  return (prefix + hex).slice(0, 40);
}

function hubHex(bytes) {
  const list = new Uint8Array(bytes);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(list);
  let hex = "";
  list.forEach((value) => { hex += value.toString(16).padStart(2, "0"); });
  return hex;
}

function hubUniqueTitle(nodes, title) {
  const used = {};
  (nodes || []).forEach((node) => { used[node.title] = true; });
  let name = String(title || "节点").replace(/[{}.]/g, "").trim().slice(0, 30) || "节点";
  if (!used[name]) return name;
  let index = 2;
  while (used[(name + index).slice(0, 30)]) index += 1;
  return (name + index).slice(0, 30);
}

function hubDefaultConfig(kind) {
  if (kind === "start") return { fields: [], allowUpload: true };
  if (kind === "trigger_schedule") {
    return {
      mode: "visual", frequency: "daily", time: "09:00", minute: 0, weekdays: [], monthDays: [1],
      timezone: "Asia/Shanghai", cronExpression: "",
    };
  }
  if (kind === "trigger_webhook") {
    return {
      token: hubHex(16), method: "POST", contentType: "application/json",
      headers: [], params: [], body: [], statusCode: 200, responseBody: "ok",
    };
  }
  if (kind === "note") return { text: "" };
  if (kind === "choice") return { prompt: "", options: [{ id: "a", label: "选项 1" }, { id: "b", label: "选项 2" }], allowNote: false, maxRounds: 3 };
  if (kind === "form") return { prompt: "", fields: [{ key: "field1", label: "字段 1", type: "text", required: false }] };
  if (kind === "classify") return { modelConfigId: null, input: "{{开始.用户问题}}", categories: [{ id: "a", label: "分类 1", hint: "" }, { id: "b", label: "分类 2", hint: "" }] };
  if (kind === "extract") return { modelConfigId: null, input: "{{开始.用户问题}}", fields: [{ key: "字段1", type: "string", hint: "" }] };
  if (kind === "rewrite") {
    return {
      modelConfigId: null, query: "{{开始.用户问题}}", useHistory: true, historyTurns: 6,
      prompt: "结合历史对话补全当前问题中的省略和指代，输出一个语义完整的独立检索问题。只输出改写后的问题，不要解释。",
    };
  }
  if (kind === "subapp") return { appId: null, question: "{{开始.用户问题}}", fields: {} };
  if (kind === "export") return { format: "docx", template: "report", title: "", content: "", filename: "导出文档" };
  if (kind === "agent") return { modelConfigId: null, instruction: "", query: "{{开始.用户问题}}", toolIds: [], maxSteps: 5 };
  if (kind === "knowledge") return { knowledgeBaseIds: [], query: "{{开始.用户问题}}", mode: "hybrid", topK: 5, threshold: 0 };
  if (kind === "branch") return { conditions: [{ id: "c1", label: "条件成立", match: "all", rules: [{ left: "", op: "not_empty", right: "" }] }] };
  if (kind === "iteration") return { source: "", outputVar: "", maxItems: 30 };
  if (kind === "loop") {
    return {
      mode: "condition",
      variables: [{ key: "count", initialValue: "0", updateMode: "inc", updateValue: "1" }],
      breakMatch: "all", breakConditions: [], maxIterations: 10,
      source: "", split: "lines", separator: "", maxItems: 10, collect: "",
    };
  }
  if (kind === "code") return { code: "def main() -> dict:\n    return {\"结果\": \"\"}\n", inputs: {}, outputs: ["结果"] };
  if (kind === "list_op") return { source: "", contains: "", sort: "none", take: 0, pick: "all" };
  if (kind === "aggregator") return { groups: [{ name: "结果", variables: [] }] };
  if (kind === "assigner") return { assignments: [] };
  if (kind === "http") return { method: "GET", url: "", headers: "", body: "", timeout: 30 };
  if (kind === "text_join") return { template: "" };
  if (kind === "reply") return { content: "" };
  if (kind === "handoff") return { reason: "" };
  if (kind === "tool") return { toolId: null, args: {}, confirm: false };
  return {};
}

const HUB_ENTRY_KIND = { start: 1, trigger_schedule: 1, trigger_webhook: 1 };
const HUB_ENTRY_TITLE = { start: "用户输入", trigger_schedule: "定时触发", trigger_webhook: "Webhook", note: "便签" };

// 连续的修改（比如两个出口先后连线、边输入边自动保存）排成一队，每次都读最新草稿，不会互相覆盖。
let hubMutateQueue = Promise.resolve();
function hubMutateFlow(change, appId) {
  const targetAppId = appId || (window.__hubFlowApp && window.__hubFlowApp.id);
  const run = hubMutateQueue.then(() => hubMutateFlowNow(change, targetAppId));
  hubMutateQueue = run.catch(() => {});
  return run;
}

async function hubMutateFlowNow(change, appId) {
  const targetId = appId || (window.__hubFlowApp && window.__hubFlowApp.id);
  if (!targetId) throw new Error("还没打开流程");
  const loaded = await hubApi("GET", "/apps/" + encodeURIComponent(targetId) + "/draft");
  const draft = loaded.draft;
  if (!draft || !draft.flow) throw new Error("这份流程还读不出来");
  change(draft.flow);
  await hubApi("PUT", "/apps/" + encodeURIComponent(targetId) + "/draft", draft);
  if (window.__hubDraftFlow) window.__hubDraftFlow[targetId] = draft.flow;
  if (window.__hubFlowApp && window.__hubFlowApp.id === targetId && window.__hubLoadCanvas && window.__hubSetCanvasNodes) {
    const view = await window.__hubLoadCanvas(targetId);
    if (view && view.nodes) {
      window.__hubSetCanvasNodes(view.nodes);
      window.__hubSetCanvasEdges(view.edges || []);
    }
  }
}

function hubReplacePlaceholder(flow, kind, config, title, nodeId) {
  const placeholder = (flow.nodes || []).find((node) => node.type === "start_placeholder" && (!nodeId || node.id === nodeId));
  if (!placeholder) return null;
  const before = (flow.edges || []).map((edge) => [edge.id, edge.source, edge.sourceHandle, edge.target].join(":"));
  placeholder.type = kind;
  placeholder.config = config;
  if (!placeholder.title || placeholder.title === "选择开始方式") placeholder.title = title;
  const after = (flow.edges || []).map((edge) => [edge.id, edge.source, edge.sourceHandle, edge.target].join(":"));
  if (before.join("|") !== after.join("|")) throw new Error("更换开始方式不能改掉原来的连线");
  return placeholder.id;
}

// Workflow 画布不展示对话里的「用户问题」。上传文件仍显示，并标成旧版入口。
function hubWorkflowCanvas(app) {
  return !!(app && app.type === "workflow");
}

window.__hubAddEntry = async (kind, extra) => {
  extra = extra || {};
  await hubMutateFlow((flow) => {
    if ((flow.nodes || []).length >= 60) throw new Error("流程里最多 60 个节点");
    const wanted = extra.title || HUB_ENTRY_TITLE[kind] || "节点";
    const config = extra.config || hubDefaultConfig(kind);
    if (extra.text != null && kind === "note") config.text = String(extra.text).slice(0, 500);
    if (HUB_ENTRY_KIND[kind] && (flow.nodes || []).some((node) => node.type === "start") && kind === "start") {
      throw new Error("用户输入只能有一个");
    }
    const placeholder = (flow.nodes || []).find((node) => node.type === "start_placeholder");
    if (placeholder && HUB_ENTRY_KIND[kind]) {
      const title = hubUniqueTitle(flow.nodes.filter((node) => node !== placeholder), wanted);
      hubReplacePlaceholder(flow, kind, config, title, placeholder.id);
      placeholder.desc = String(extra.desc || "").slice(0, 100);
      if (extra.position) placeholder.position = { x: extra.position.x || 0, y: extra.position.y || 0 };
      return;
    }
    const node = {
      id: hubId("n"), type: kind, title: hubUniqueTitle(flow.nodes, wanted),
      desc: String(extra.desc || "").slice(0, 100),
      position: extra.position
        ? { x: extra.position.x || 0, y: extra.position.y || 0 }
        : (window.__hubPickPosition ? window.__hubPickPosition(flow, kind, extra) : { x: 80, y: 80 + (flow.nodes.length % 8) * 28 }),
      config, onError: "stop",
    };
    flow.nodes.push(node);
    if (extra.connectTo && kind !== "note") {
      flow.edges = flow.edges || [];
      flow.edges.push({ id: hubId("e"), source: node.id, sourceHandle: "out", target: extra.connectTo });
    }
  });
};

window.__hubUpdateNode = async (nodeId, change, appId) => {
  await hubMutateFlow((flow) => {
    const node = (flow.nodes || []).find((item) => item.id === nodeId);
    if (!node) throw new Error("这一步还没写进已保存的流程");
    change(node, flow);
  }, appId);
};

window.__hubDeleteNode = async (nodeId) => {
  await hubMutateFlow((flow) => {
    const node = (flow.nodes || []).find((item) => item.id === nodeId);
    if (!node) return;
    if (node.type === "start") throw new Error("对话里的用户输入不能删除");
    const entry = !!HUB_ENTRY_KIND[node.type];
    const others = (flow.nodes || []).filter((item) => item.id !== nodeId && HUB_ENTRY_KIND[item.type]);
    flow.edges = (flow.edges || []).filter((edge) => edge.source !== nodeId && edge.target !== nodeId);
    if (entry && !others.length) {
      node.type = "start_placeholder";
      node.title = "选择开始方式";
      node.desc = "";
      node.config = {};
      return;
    }
    flow.nodes = flow.nodes.filter((item) => item.id !== nodeId);
  });
  if (window.__hubClearSelection) window.__hubClearSelection();
};

// handle 缺省是普通出口 out（追加一条线）。给了 handle（条件、分类、选项、循环体等）就只保留这个出口的一条线，目标为空表示断开。
window.__hubConnectNode = async (sourceId, targetId, handle) => {
  if (!targetId && !handle) return;
  await hubMutateFlow((flow) => {
    flow.edges = flow.edges || [];
    if (handle) {
      flow.edges = flow.edges.filter((edge) => !(edge.source === sourceId && (edge.sourceHandle || "out") === handle));
      if (targetId) flow.edges.push({ id: hubId("e"), source: sourceId, sourceHandle: handle, target: targetId });
      return;
    }
    if (flow.edges.some((edge) => edge.source === sourceId && edge.target === targetId && (edge.sourceHandle || "out") === "out")) return;
    flow.edges.push({ id: hubId("e"), source: sourceId, sourceHandle: "out", target: targetId });
  });
};

// 画布上直接拖线或删线时同步保存到草稿，并把画布句柄 b0/b1 还原成真实的 sourceHandle。
window.__hubConnectCanvas = (conn) => {
  if (!conn || !conn.source || !conn.target) return false;
  const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  if (!flow) return false;
  const sourceNode = (flow.nodes || []).find((item) => item.id === conn.source);
  if (!sourceNode) return false;
  const ids = hubOutletIds(sourceNode);
  let handle = "out";
  if (ids && ids.length) {
    const match = /^b(\d+)$/.exec(String(conn.sourceHandle || ""));
    const index = match ? Number(match[1]) : 0;
    handle = ids[index] || ids[0];
  }
  window.__hubConnectNode(conn.source, conn.target, ids ? handle : undefined).catch(() => {});
  return true;
};

window.__hubDeleteCanvasEdges = (removed) => {
  const ids = (removed || []).map((edge) => edge && edge.id).filter(Boolean);
  if (!ids.length) return;
  hubMutateFlow((flow) => {
    flow.edges = (flow.edges || []).filter((edge) => ids.indexOf(edge.id) < 0);
  }).catch(() => {});
};

window.__hubOpenGlobals = async () => {
  const app = window.__hubFlowApp;
  if (!app) return;
  const loaded = await hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft");
  const flow = (loaded.draft || {}).flow || {};
  const list = (((flow.settings || {}).variables) || []).slice();
  const render = () => {
    const rows = list.filter((item) => item.valueType !== "llm").map((item) => (
      '<div class="row" style="gap:8px;margin:6px 0">'
      + '<span class="mono" style="min-width:110px">' + hubEsc(item.key) + "</span>"
      + '<span class="faint grow">' + hubEsc(item.defaultValue || "（空）") + "</span>"
      + '<button type="button" class="btn sm" data-drop="' + hubEsc(item.key) + '">删除</button></div>'
    )).join("") || '<p class="faint">还没有文本全局变量。</p>';
    const mask = hubMask(
      '<div class="row"><h2 class="grow">流程全局变量</h2><button type="button" class="btn" data-act="close">关闭</button></div>'
      + '<p class="faint">整个流程都能用 {{全局.变量名}} 读取，变量赋值节点可以更新它们。</p>'
      + '<div data-act="rows">' + rows + "</div>"
      + '<form data-act="add" class="row" style="gap:8px;margin-top:12px">'
      + '<input class="input sm" name="key" placeholder="变量名（如 状态）" aria-label="全局变量名" required />'
      + '<input class="input sm grow" name="val" placeholder="默认值" aria-label="全局变量默认值" />'
      + '<button type="submit" class="btn sm primary">添加</button></form>'
      + '<p data-act="err" style="color:#b42318;margin-top:8px"></p>'
    );
    mask.querySelector("[data-act=close]").addEventListener("click", hubCloseMask);
    mask.querySelectorAll("[data-drop]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.getAttribute("data-drop");
        try {
          await hubMutateFlow((f) => {
            f.settings = f.settings || { variables: [] };
            f.settings.variables = (f.settings.variables || []).filter((v) => v.key !== key);
          });
          const idx = list.findIndex((v) => v.key === key);
          if (idx >= 0) list.splice(idx, 1);
          render();
        } catch (err) { mask.querySelector("[data-act=err]").textContent = err.message || "没有删除"; }
      });
    });
    mask.querySelector("[data-act=add]").addEventListener("submit", async (event) => {
      event.preventDefault();
      const formEl = event.target;
      const key = formEl.key.value.trim();
      const defaultValue = formEl.val.value;
      if (!key) return;
      try {
        await hubMutateFlow((f) => {
          f.settings = f.settings || { variables: [] };
          f.settings.variables = f.settings.variables || [];
          if (f.settings.variables.some((v) => v.key === key)) throw new Error("已经有同名的全局变量");
          f.settings.variables.push({ key, label: key, valueType: "text", defaultValue });
        });
        list.push({ key, label: key, valueType: "text", defaultValue });
        render();
      } catch (err) { mask.querySelector("[data-act=err]").textContent = err.message || "没有添加"; }
    });
  };
  render();
};

window.__hubTakeAdd = (kind, position) => {
  const backend = HUB_ENTRY_KIND[kind] ? kind : HUB_FLOW_KIND[kind];
  if (!backend) return false;
  const item = typeof Id !== "undefined" ? Id.find((entry) => entry.kind === kind) : null;
  window.__hubAddEntry(backend, {
    position, title: item && item.name, desc: item && item.desc,
  }).catch((err) => { window.alert(err.message || "没有加进去"); });
  return true;
};

function hubIcon(parts) {
  return n.jsxs("svg", {
    width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: parts,
  });
}

function hubRailIcon(name) {
  if (name === "plus") return hubIcon([n.jsx("path", { key: "a", d: "M12 5v14M5 12h14" })]);
  if (name === "note") return hubIcon([n.jsx("path", { key: "a", d: "M7 4h8l4 4v12H7z" }), n.jsx("path", { key: "b", d: "M15 4v4h4M10 13h4M10 17h4" })]);
  if (name === "pointer") return hubIcon([n.jsx("path", { key: "a", d: "M5 3l6.5 17 2.2-6.3L20 11.5z" })]);
  if (name === "hand") return hubIcon([n.jsx("path", { key: "a", d: "M8 11V6.5a1.5 1.5 0 0 1 3 0V11M11 10V5.5a1.5 1.5 0 0 1 3 0V11M14 10.5V7.5a1.5 1.5 0 0 1 3 0V13c0 4-2 7-6 7H9.5C7 20 5 18 5 15.5V11a1.5 1.5 0 0 1 3 0" })]);
  if (name === "comment") return hubIcon([n.jsx("path", { key: "a", d: "M6 6h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H11l-4 3v-3H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" })]);
  if (name === "grid") return hubIcon([n.jsx("rect", { key: "a", x: "4", y: "4", width: "6", height: "6", rx: "1" }), n.jsx("rect", { key: "b", x: "14", y: "4", width: "6", height: "6", rx: "1" }), n.jsx("rect", { key: "c", x: "4", y: "14", width: "6", height: "6", rx: "1" }), n.jsx("rect", { key: "d", x: "14", y: "14", width: "6", height: "6", rx: "1" })]);
  return hubIcon([n.jsx("path", { key: "a", d: "M12 4v10M8 8l4-4 4 4" }), n.jsx("path", { key: "b", d: "M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" })]);
}

function hubExportPng(nodes) {
  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 900;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f5f7fb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const list = nodes || [];
  if (!list.length) return;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  list.forEach((node) => {
    const x = (node.position && node.position.x) || 0;
    const y = (node.position && node.position.y) || 0;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + 240);
    maxY = Math.max(maxY, y + 100);
  });
  const scale = Math.min(1280 / Math.max(maxX - minX, 1), 800 / Math.max(maxY - minY, 1), 1);
  list.forEach((node) => {
    const x = 40 + (((node.position && node.position.x) || 0) - minX) * scale;
    const y = 40 + (((node.position && node.position.y) || 0) - minY) * scale;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#d0d5dd";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, 220, 72, 12);
    else ctx.rect(x, y, 220, 72);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1d2939";
    ctx.font = "15px sans-serif";
    ctx.fillText(String((node.data && node.data.title) || "节点").slice(0, 14), x + 14, y + 42);
  });
  const link = document.createElement("a");
  link.download = "流程.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function HubCanvasRail({ hand, setHand, onAdd, nodes }) {
  const [open, setOpen] = k.useState(false);
  const [tab, setTab] = k.useState("nodes");
  const [query, setQuery] = k.useState("");
  const [composer, setComposer] = k.useState("");
  const [draft, setDraft] = k.useState("");
  const [msg, setMsg] = k.useState("");
  const [liveTools, setLiveTools] = k.useState(null);
  k.useEffect(() => {
    if (!open || tab !== "tools" || liveTools !== null) return;
    hubTry("/tools").then((res) => {
      if (res.ok && Array.isArray(res.data)) setLiveTools(res.data.filter((item) => item.enabled !== false));
      else setLiveTools([]);
    });
  }, [open, tab, liveTools]);
  const text = query.trim();
  const hasUser = (nodes || []).some((node) => (node.data || {}).hubType === "start" || (node.data || {}).entry === "user" || ((node.data || {}).kind === "start" && !(node.data || {}).hubType));
  const button = (label, icon, active, action) => n.jsx("button", {
    type: "button", title: label, "aria-label": label, onClick: action,
    style: {
      width: 36, height: 36, border: 0, borderRadius: 10, display: "grid", placeItems: "center", cursor: "pointer",
      background: active ? "#e8f1ff" : "transparent", color: active ? "#155eef" : "#667085",
    },
    children: hubRailIcon(icon),
  });
  const tell = (err) => setMsg((err && err.message) || "没有完成");
  const addKind = (kind, extra) => {
    setMsg("");
    window.__hubAddEntry(kind, extra).catch(tell);
  };
  const pickCatalog = (item) => {
    const backend = HUB_FLOW_KIND[item.kind];
    if (!backend) {
      if (onAdd) onAdd(item.kind);
      setMsg("「" + item.name + "」先放在画布上，刷新后还不会留下");
      return;
    }
    addKind(backend, { title: item.name, desc: item.desc });
  };
  const tabs = [["nodes", "节点"], ["tools", "工具"], ["start", "开始"], ["snippets", "Snippets"]];
  const catalog = typeof Id === "undefined" ? [] : Id.filter((item) => item.kind !== "sys" && item.kind !== "start" && item.kind !== "note");
  const cats = [];
  catalog.forEach((item) => { if (cats.indexOf(item.cat) < 0) cats.push(item.cat); });
  const tools = liveTools && liveTools.length ? liveTools : (typeof ya === "undefined" ? [] : ya);
  const starts = [
    { kind: "start", name: "用户输入", desc: "从对话里收下这一轮的话和上传的文件", badge: "最常用", color: "#3370ff", added: hasUser },
    { kind: "trigger_schedule", name: "定时触发", desc: "到点由平台另开一次运行，节点只交出触发时间", color: "#f79009" },
    { kind: "trigger_webhook", name: "Webhook", desc: "发布后给出地址。请求进来就另开一次运行", color: "#0e9384" },
  ];
  const row = (key, color, title, desc, action, extra) => n.jsxs("button", {
    type: "button", onClick: action,
    style: { display: "flex", gap: 10, alignItems: "flex-start", width: "100%", textAlign: "left", border: 0, background: "transparent", padding: "8px 14px", cursor: "pointer" },
    children: [
      n.jsx("span", { style: { width: 28, height: 28, borderRadius: 8, background: color || "#3370ff", color: "#fff", display: "grid", placeItems: "center", flex: "0 0 auto", fontSize: 12 }, children: String(title || "?").slice(0, 1) }),
      n.jsxs("span", { style: { flex: 1, minWidth: 0 }, children: [
        n.jsxs("span", { style: { display: "flex", gap: 6, alignItems: "center" }, children: [
          n.jsx("span", { style: { fontSize: 13, color: "#1d2939" }, children: title }),
          extra || null,
        ] }),
        desc ? n.jsx("span", { style: { display: "block", fontSize: 12, color: "#98a2b3", marginTop: 2 }, children: desc }) : null,
      ] }),
    ],
  }, key);
  let body = null;
  if (tab === "nodes") {
    body = cats.map((cat) => {
      const items = catalog.filter((item) => item.cat === cat && (!text || item.name.indexOf(text) >= 0 || (item.desc || "").indexOf(text) >= 0));
      if (!items.length) return null;
      return n.jsxs("div", { children: [
        n.jsx("div", { style: { fontSize: 12, color: "#98a2b3", padding: "8px 14px 2px" }, children: cat }),
        items.map((item) => row(item.kind, item.color, item.name, item.desc, () => pickCatalog(item))),
      ] }, cat);
    });
  } else if (tab === "tools") {
    const items = tools.filter((item) => !text || item.name.indexOf(text) >= 0 || (item.description || item.desc || "").indexOf(text) >= 0);
    body = items.length ? items.map((item) => row(item.id, item.color || "#3370ff", item.name, item.description || item.desc, () => addKind("tool", {
      title: item.name, desc: item.description || item.desc || "",
      config: liveTools && liveTools.length ? { toolId: item.id, args: {}, confirm: false } : undefined,
    }))) : n.jsx("p", { style: { color: "#98a2b3", padding: "12px 14px" }, children: "还没有工具" });
  } else if (tab === "start") {
    body = starts.filter((item) => !text || item.name.indexOf(text) >= 0).map((item) => row(item.kind, item.color, item.name, item.desc, () => {
      if (item.added) { setMsg("用户输入只能有一个"); return; }
      addKind(item.kind);
    }, item.kind === "start" ? n.jsx("span", { style: { fontSize: 11, color: item.added ? "#98a2b3" : "#155eef", background: "#eef4ff", borderRadius: 8, padding: "1px 6px" }, children: item.added ? "已添加" : item.badge }) : null));
  } else {
    body = n.jsx("p", { style: { color: "#98a2b3", padding: "18px 14px", lineHeight: 1.6 }, children: "还没有片段。节点、工具和开始方式在旁边的标签里。" });
  }
  return n.jsxs("div", {
    style: { position: "relative" },
    onMouseDown: (event) => event.stopPropagation(),
    children: [
      n.jsxs("div", {
        style: { width: 48, padding: 6, borderRadius: 16, background: "#fff", boxShadow: "0 8px 24px rgba(16,24,40,.08)", border: "1px solid #f2f4f7", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 },
        children: [
          button("添加", "plus", open, () => { setOpen(!open); setMsg(""); }),
          button("便签", "note", composer === "note", () => { setComposer(composer === "note" ? "" : "note"); setDraft(""); }),
          n.jsx("div", { style: { width: 16, height: 1, background: "#eaecf0", margin: "4px 0" } }),
          button("指针", "pointer", hand === false, () => setHand(false)),
          button("手型", "hand", hand !== false, () => setHand(true)),
          button("评论", "comment", composer === "comment", () => { setComposer(composer === "comment" ? "" : "comment"); setDraft(""); }),
          n.jsx("div", { style: { width: 16, height: 1, background: "#eaecf0", margin: "4px 0" } }),
          button("整理", "grid", false, () => {
            setMsg("");
            hubMutateFlow((flow) => {
              (flow.nodes || []).forEach((node, index) => {
                node.position = { x: 40 + (index % 4) * 300, y: 40 + Math.floor(index / 4) * 170 };
              });
            }).catch(tell);
          }),
          button("导出图片", "export", false, () => hubExportPng(nodes)),
        ],
      }),
      open ? n.jsxs("div", {
        style: { position: "absolute", left: 58, top: 0, width: 340, maxHeight: "min(680px, calc(100vh - 120px))", background: "#fff", borderRadius: 16, boxShadow: "0 12px 32px rgba(16,24,40,.12)", border: "1px solid #eaecf0", display: "flex", flexDirection: "column", overflow: "hidden", zIndex: 5 },
        children: [
          n.jsx("div", { style: { display: "flex", gap: 4, padding: "10px 12px 0" }, children: tabs.map((item) => n.jsx("button", {
            type: "button", onClick: () => setTab(item[0]),
            style: { border: 0, background: "transparent", padding: "8px 8px 10px", cursor: "pointer", fontSize: 14, color: tab === item[0] ? "#155eef" : "#667085", borderBottom: tab === item[0] ? "2px solid #155eef" : "2px solid transparent" },
            children: item[1],
          }, item[0])) }),
          n.jsx("input", {
            value: query, onChange: (event) => setQuery(event.target.value), placeholder: "搜索节点、工具、开始方式", "aria-label": "搜索",
            style: { margin: "10px 12px", border: "1px solid #d0d5dd", borderRadius: 10, padding: "8px 12px", fontSize: 13, outline: "none" },
          }),
          n.jsx("div", { style: { overflow: "auto", paddingBottom: 10 }, children: body }),
        ],
      }) : null,
      composer ? n.jsxs("form", {
        onSubmit: (event) => {
          event.preventDefault();
          const title = composer === "comment" ? "评论" : "便签";
          addKind("note", { title, text: draft.trim() });
          setComposer("");
          setDraft("");
        },
        style: { position: "absolute", left: 58, top: composer === "comment" ? 188 : 46, width: 240, background: "#fff", borderRadius: 12, boxShadow: "0 8px 24px rgba(16,24,40,.12)", border: "1px solid #eaecf0", padding: 10, zIndex: 6 },
        children: [
          n.jsx("div", { style: { fontSize: 13, marginBottom: 6 }, children: composer === "comment" ? "写一条评论" : "写一张便签" }),
          n.jsx("textarea", { value: draft, onChange: (event) => setDraft(event.target.value), "aria-label": composer === "comment" ? "评论" : "便签", style: { width: "100%", minHeight: 64, border: "1px solid #d0d5dd", borderRadius: 8, padding: 8, font: "inherit" } }),
          n.jsx("button", { className: "btn primary sm", type: "submit", style: { marginTop: 8 }, children: "放到画布上" }),
        ],
      }) : null,
      msg ? n.jsx("div", { style: { position: "absolute", left: 58, bottom: -8, width: 260, fontSize: 12, color: "#b42318", background: "#fff", borderRadius: 8, padding: "6px 8px", boxShadow: "0 4px 12px rgba(16,24,40,.08)" }, children: msg }) : null,
    ],
  });
}
window.HubCanvasRail = HubCanvasRail;

function hubFieldOptions(text) {
  return String(text || "").split(/[、,，\n]/).map((item) => item.trim()).filter(Boolean);
}

function hubEscapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hubDownstreamIds(flow, nodeId) {
  const outgoing = {};
  (flow.edges || []).forEach((edge) => {
    (outgoing[edge.source] || (outgoing[edge.source] = [])).push(edge.target);
  });
  const seen = {};
  const stack = (outgoing[nodeId] || []).slice();
  while (stack.length) {
    const current = stack.pop();
    if (!current || seen[current]) continue;
    seen[current] = true;
    (outgoing[current] || []).forEach((next) => stack.push(next));
  }
  return seen;
}

function hubFieldRefPattern(title, key) {
  return new RegExp("\\{\\{\\s*" + hubEscapeRegExp(title) + "\\s*\\.\\s*" + hubEscapeRegExp(key) + "\\s*\\}\\}");
}

function hubValueMentionsField(value, pattern) {
  if (typeof value === "string") return pattern.test(value);
  if (Array.isArray(value)) return value.some((item) => hubValueMentionsField(item, pattern));
  if (value && typeof value === "object") return Object.keys(value).some((name) => hubValueMentionsField(value[name], pattern));
  return false;
}

function hubStripField(value, pattern) {
  const globalPattern = new RegExp(pattern.source, "g");
  if (typeof value === "string") return value.replace(globalPattern, "");
  if (Array.isArray(value)) return value.map((item) => hubStripField(item, pattern));
  if (value && typeof value === "object") {
    const next = {};
    Object.keys(value).forEach((name) => { next[name] = hubStripField(value[name], pattern); });
    return next;
  }
  return value;
}

function hubStartFieldUsed(flow, nodeId, key) {
  const start = (flow.nodes || []).find((node) => node.id === nodeId);
  if (!start || !key) return false;
  const pattern = hubFieldRefPattern(start.title, key);
  const downstream = hubDownstreamIds(flow, nodeId);
  return (flow.nodes || []).some((node) => downstream[node.id] && hubValueMentionsField(node.config, pattern));
}

function hubClearStartFieldRefs(flow, nodeId, key) {
  const start = (flow.nodes || []).find((node) => node.id === nodeId);
  if (!start || !key) return 0;
  const pattern = hubFieldRefPattern(start.title, key);
  const downstream = hubDownstreamIds(flow, nodeId);
  let count = 0;
  (flow.nodes || []).forEach((node) => {
    if (!downstream[node.id] || !hubValueMentionsField(node.config, pattern)) return;
    node.config = hubStripField(node.config, pattern);
    count += 1;
  });
  return count;
}

function hubReplaceField(value, pattern, replacement) {
  const globalPattern = new RegExp(pattern.source, "g");
  if (typeof value === "string") return value.replace(globalPattern, replacement);
  if (Array.isArray(value)) return value.map((item) => hubReplaceField(item, pattern, replacement));
  if (value && typeof value === "object") {
    const next = {};
    Object.keys(value).forEach((name) => { next[name] = hubReplaceField(value[name], pattern, replacement); });
    return next;
  }
  return value;
}

function hubStartFieldRenames(fields, cleaned) {
  const kept = {};
  (cleaned || []).forEach((field) => { kept[field.key] = true; });
  const renames = [];
  const seen = {};
  (fields || []).forEach((field) => {
    const from = String(field.savedKey || "").trim();
    const to = String(field.key || "").trim();
    if (!from || !to || from === to || !kept[to] || seen[from]) return;
    seen[from] = true;
    renames.push({ from: from, to: to });
  });
  return renames;
}

function hubRenameStartFieldRefs(flow, nodeId, renames) {
  const start = (flow.nodes || []).find((node) => node.id === nodeId);
  const list = (renames || []).filter((item) => item && item.from && item.to && item.from !== item.to);
  if (!start || !list.length) return 0;
  const downstream = hubDownstreamIds(flow, nodeId);
  const steps = list.map((item, index) => ({
    pattern: hubFieldRefPattern(start.title, item.from),
    token: "\u0000HUBREF" + index + "\u0000",
    next: "{{" + start.title + "." + item.to + "}}",
  }));
  let count = 0;
  (flow.nodes || []).forEach((node) => {
    if (!downstream[node.id] || !steps.some((step) => hubValueMentionsField(node.config, step.pattern))) return;
    let config = node.config;
    steps.forEach((step) => { config = hubReplaceField(config, step.pattern, step.token); });
    steps.forEach((step) => { config = hubReplaceField(config, new RegExp(hubEscapeRegExp(step.token)), step.next); });
    node.config = config;
    count += 1;
  });
  return count;
}

function hubCleanStartFields(fields) {
  const cleaned = [];
  for (const field of fields) {
    const key = String(field.key || "").trim();
    const label = String(field.label || "").trim();
    if (!key && !label) continue;
    if (!/^[\w\u4e00-\u9fff]{1,30}$/.test(key) || key === "用户问题" || key === "上传文件" || key === "userinput.query" || key === "userinput.files") {
      return { error: "字段名只能用汉字、字母、数字和下划线，不能叫用户问题或上传文件", fields: [] };
    }
    if (/^\d/.test(key)) return { error: "字段名不能以数字开头", fields: [] };
    const options = hubFieldOptions(field.optionsText);
    if ((field.type === "select" || field.type === "multiselect") && !options.length) return { error: "「" + (label || key) + "」至少要一个选项", fields: [] };
    if ((field.type === "select" || field.type === "multiselect") && options.some((item, index) => options.indexOf(item) !== index)) return { error: "「" + (label || key) + "」的选项不能重复", fields: [] };
    let jsonSchema = null;
    if (field.type === "json_object" && String(field.schemaText || "").trim()) {
      try { jsonSchema = JSON.parse(field.schemaText); } catch (err) { return { error: "「" + (label || key) + "」的结构约束不是合法 JSON", fields: [] }; }
      if (!jsonSchema || Array.isArray(jsonSchema) || (jsonSchema.type && jsonSchema.type !== "object")) return { error: "「" + (label || key) + "」的结构约束必须是对象", fields: [] };
    }
    const maxCount = field.type === "file-list" ? Math.min(10, Math.max(1, Number(field.maxCount || 5) || 5)) : null;
    let maxLength = null;
    if (!field.type || field.type === "text" || field.type === "textarea") {
      const rawLimit = String(field.maxLength ?? "").trim();
      if (rawLimit) {
        const parsed = Number(rawLimit);
        const cap = field.type === "textarea" ? 10000 : 256;
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > cap) {
          return { error: "「" + (label || key) + "」" + (field.type === "textarea" ? "多行最多 10000 个字" : "单行最多 256 个字"), fields: [] };
        }
        maxLength = parsed;
      }
    }
    let fallback = null;
    if (!field.type || field.type === "text" || field.type === "textarea" || field.type === "number" || field.type === "select") {
      const rawDefault = String(field.default ?? "").trim();
      if (rawDefault) {
        if (field.type === "number") {
          if (!/^-?\d+(\.\d+)?$/.test(rawDefault)) return { error: "「" + (label || key) + "」的默认值要是数字", fields: [] };
          fallback = rawDefault.includes(".") ? Number(rawDefault) : Number(rawDefault);
        } else if (field.type === "select" && options.indexOf(rawDefault) < 0) {
          return { error: "「" + (label || key) + "」的默认值要在选项里", fields: [] };
        } else if (maxLength && rawDefault.length > maxLength) {
          return { error: "「" + (label || key) + "」的默认值不能超过 " + maxLength + " 个字", fields: [] };
        } else {
          fallback = rawDefault;
        }
      }
    }
    let defaultChecked = null;
    if (field.type === "checkbox") {
      if (field.defaultChecked === true) defaultChecked = true;
      else if (field.defaultChecked === false) defaultChecked = false;
    }
    const extensions = (field.type === "file" || field.type === "file-list")
      ? hubFieldOptions(field.extensionsText).map((item) => item.replace(/^\./, "").toLowerCase()).filter((item, index, list) => item && list.indexOf(item) === index)
      : [];
    const fileTypes = (field.type === "file" || field.type === "file-list")
      ? ["image", "document", "audio", "video", "custom"].filter((item) => (field.fileTypes || []).indexOf(item) >= 0)
      : [];
    const uploadMethods = (field.type === "file" || field.type === "file-list")
      ? ["local_file", "remote_url"].filter((item) => (field.uploadMethods || []).indexOf(item) >= 0)
      : [];
    const hint = String(field.placeholder || "").replace(/\u0000/g, "").trim().slice(0, 60);
    const hidden = field.type !== "file" && field.type !== "file-list" && !!field.hidden && !field.required;
    cleaned.push({ key, label: label || key, type: field.type || "text", required: !!field.required, placeholder: hint, options, jsonSchema, maxCount, extensions, fileTypes, uploadMethods, defaultChecked, maxLength, default: fallback, hidden });
  }
  if (cleaned.some((item, index) => cleaned.findIndex((other) => other.key === item.key) !== index)) return { error: "字段名不能重复", fields: [] };
  if (cleaned.some((item, index) => cleaned.findIndex((other) => other.label === item.label) !== index)) return { error: "显示名不能重复", fields: [] };
  return { error: "", fields: cleaned };
}

function HubStartPanel({ node }) {
  const [error, setError] = k.useState("");
  const [info, setInfo] = k.useState(null);
  const [fields, setFields] = k.useState([]);
  const [allow, setAllow] = k.useState(false);
  const [schedule, setSchedule] = k.useState(null);
  const [hook, setHook] = k.useState(null);
  const [tick, setTick] = k.useState(0);
  const [pendingKey, setPendingKey] = k.useState("");
  k.useEffect(() => {
    let alive = true;
    setError("");
    const app = window.__hubFlowApp;
    if (!app) return undefined;
    hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft").then((loaded) => {
      if (!alive) return;
      const found = (((loaded.draft || {}).flow || {}).nodes || []).find((item) => item.id === node.id);
      if (!found) { setError("这一步还没写进已保存的流程"); return; }
      setInfo(found);
      setFields((found.config.fields || []).map((field) => ({
        ...field,
        savedKey: field.key,
        optionsText: (field.options || []).join("、"),
        extensionsText: (field.extensions || []).join("、"),
        schemaText: field.jsonSchema ? JSON.stringify(field.jsonSchema) : "",
      })));
      setAllow(!!found.config.allowUpload);
      setSchedule({ ...(found.config || {}) });
      setHook({ ...(found.config || {}) });
    }).catch((err) => { if (alive) setError(err.message || "读不到这一步"); });
    return () => { alive = false; };
  }, [node.id, tick]);
  if (!info) return n.jsx("p", { style: error ? { color: "#b42318" } : undefined, className: error ? "" : "faint", children: error || "正在读取…" });
  const save = (change) => {
    setError("");
    window.__hubUpdateNode(node.id, change).catch((err) => setError(err.message || "没有保存"));
  };
  const connect = (allowDelete = true) => n.jsxs("div", { style: { marginTop: 16 }, children: [
    n.jsx("div", { className: "faint", style: { marginBottom: 6 }, children: "连到" }),
    n.jsxs("select", {
      className: "select", value: "", "aria-label": "连到",
      onChange: (event) => { window.__hubConnectNode(node.id, event.target.value).catch((err) => setError(err.message || "没有连上")); event.target.value = ""; },
      children: [n.jsx("option", { value: "", children: "选择下一步" }), flowTargets(node.id).map((item) => n.jsx("option", { value: item.id, children: item.title }, item.id))],
    }),
    allowDelete ? n.jsx("button", { type: "button", className: "btn sm", style: { marginTop: 12 }, onClick: () => window.__hubDeleteNode(node.id).catch((err) => setError(err.message || "没有删掉")), children: "删除这一步" }) : null,
  ] });
  if (info.type === "start_placeholder") {
    const choices = [["start", "用户输入"], ["trigger_schedule", "定时触发"], ["trigger_webhook", "Webhook"]];
    return n.jsxs("div", { children: [
      n.jsx("p", { className: "faint", children: "先选一种开始方式，流程才能发布。" }),
      n.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }, children: choices.map((item) => n.jsx("button", {
        type: "button", className: "btn", onClick: () => window.__hubUpdateNode(node.id, (current, flow) => {
          if (item[0] === "start" && (flow.nodes || []).some((other) => other.id !== current.id && other.type === "start")) throw new Error("用户输入只能有一个");
          hubReplacePlaceholder(flow, item[0], hubDefaultConfig(item[0]), HUB_ENTRY_TITLE[item[0]], current.id);
        }).then(() => setTick((value) => value + 1)).catch((err) => setError(err.message || "没有换成")),
        children: item[1],
      }, item[0])) }),
      error ? n.jsx("p", { style: { color: "#b42318" }, children: error }) : null,
    ] });
  }
  if (info.type === "trigger_schedule" && schedule) {
    const set = (key, value) => setSchedule({ ...schedule, [key]: value });
    return n.jsxs("div", { children: [
      n.jsx("p", { className: "faint", children: "到点由平台另开一次运行。这个节点只交出触发时间。" }),
      hubLine("方式", n.jsxs("select", { className: "select", value: schedule.mode || "visual", "aria-label": "方式", onChange: (event) => set("mode", event.target.value), children: [n.jsx("option", { value: "visual", children: "按天或按周" }), n.jsx("option", { value: "cron", children: "Cron" })] })),
      (schedule.mode || "visual") === "cron" ? hubLine("Cron", n.jsx("input", { className: "input", value: schedule.cronExpression || "", "aria-label": "Cron", onChange: (event) => set("cronExpression", event.target.value) })) : n.jsxs(n.Fragment, { children: [
        hubLine("频率", n.jsxs("select", { className: "select", value: schedule.frequency || "daily", "aria-label": "频率", onChange: (event) => set("frequency", event.target.value), children: [["hourly", "每小时"], ["daily", "每天"], ["weekly", "每周"], ["monthly", "每月"]].map((item) => n.jsx("option", { value: item[0], children: item[1] }, item[0])) })),
        (schedule.frequency === "hourly") ? hubLine("第几分", n.jsx("input", { className: "input", value: String(schedule.minute || 0), "aria-label": "分钟", onChange: (event) => set("minute", Number(event.target.value || 0)) })) : hubLine("时间", n.jsx("input", { className: "input", value: schedule.time || "09:00", "aria-label": "时间", onChange: (event) => set("time", event.target.value) })),
        schedule.frequency === "weekly" ? hubLine("星期", n.jsx("div", { children: ["日", "一", "二", "三", "四", "五", "六"].map((label, index) => n.jsxs("label", { style: { marginRight: 8 }, children: [n.jsx("input", { type: "checkbox", checked: (schedule.weekdays || []).indexOf(index) >= 0, onChange: (event) => {
          const days = (schedule.weekdays || []).filter((day) => day !== index);
          if (event.target.checked) days.push(index);
          set("weekdays", days.sort());
        } }), label] }, label)) })) : null,
        schedule.frequency === "monthly" ? hubLine("几号", n.jsx("input", { className: "input", value: String((schedule.monthDays || [1])[0]), "aria-label": "日期", onChange: (event) => set("monthDays", [Number(event.target.value || 1)]) })) : null,
      ] }),
      hubLine("时区", n.jsx("input", { className: "input", value: schedule.timezone || "Asia/Shanghai", "aria-label": "时区", onChange: (event) => set("timezone", event.target.value) })),
      n.jsx("button", { type: "button", className: "btn primary sm", style: { marginTop: 12 }, onClick: () => save((item) => { item.config = { ...schedule, minute: Number(schedule.minute || 0) }; }), children: "保存时间" }),
      connect(),
      error ? n.jsx("p", { style: { color: "#b42318", marginTop: 8 }, children: error }) : null,
    ] });
  }
  if (info.type === "trigger_webhook" && hook) {
    const set = (key, value) => setHook({ ...hook, [key]: value });
    const editor = (label, key) => n.jsxs("div", { style: { marginTop: 10 }, children: [
      n.jsx("div", { className: "faint", children: label }),
      (hook[key] || []).map((field, index) => n.jsxs("div", { className: "row", style: { gap: 6, marginTop: 6 }, children: [
        n.jsx("input", { className: "input sm grow", value: field.name || "", "aria-label": label + "名称", onChange: (event) => {
          const next = (hook[key] || []).slice(); next[index] = { ...field, name: event.target.value }; set(key, next);
        } }),
        n.jsxs("label", { style: { fontSize: 12 }, children: [n.jsx("input", { type: "checkbox", checked: !!field.required, onChange: (event) => {
          const next = (hook[key] || []).slice(); next[index] = { ...field, required: event.target.checked }; set(key, next);
        } }), "必填"] }),
      ] }, key + index)),
      n.jsx("button", { type: "button", className: "btn sm", style: { marginTop: 6 }, onClick: () => set(key, (hook[key] || []).concat([{ name: "", required: false }])), children: "加一个" }),
    ] });
    const url = (window.location.origin || "") + "/api/hooks/" + (hook.token || "");
    return n.jsxs("div", { children: [
      n.jsx("p", { className: "faint", children: hook.token ? "发布之后这个地址才会接收请求。" : "还没有钩子地址。" }),
      hook.token ? n.jsx("code", { style: { display: "block", fontSize: 12, wordBreak: "break-all", margin: "8px 0" }, children: url }) : null,
      hubLine("方法", n.jsxs("select", { className: "select", value: hook.method || "POST", "aria-label": "方法", onChange: (event) => set("method", event.target.value), children: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"].map((item) => n.jsx("option", { value: item, children: item }, item)) })),
      hubLine("内容类型", n.jsxs("select", { className: "select", value: hook.contentType || "application/json", "aria-label": "内容类型", onChange: (event) => set("contentType", event.target.value), children: [n.jsx("option", { value: "application/json", children: "JSON" }), n.jsx("option", { value: "text/plain", children: "纯文本" })] })),
      editor("请求头", "headers"), editor("地址参数", "params"), editor("正文", "body"),
      hubLine("状态码", n.jsx("input", { className: "input", value: String(hook.statusCode || 200), "aria-label": "状态码", onChange: (event) => set("statusCode", Number(event.target.value || 200)) })),
      hubLine("回应正文", n.jsx("input", { className: "input", value: hook.responseBody || "", "aria-label": "回应正文", onChange: (event) => set("responseBody", event.target.value) })),
      n.jsx("button", { type: "button", className: "btn primary sm", style: { marginTop: 12 }, onClick: () => save((item) => {
        item.config = {
          ...hook,
          statusCode: Number(hook.statusCode || 200),
          headers: (hook.headers || []).filter((field) => field.name),
          params: (hook.params || []).filter((field) => field.name),
          body: (hook.body || []).filter((field) => field.name),
        };
      }), children: "保存钩子" }),
      connect(),
      error ? n.jsx("p", { style: { color: "#b42318", marginTop: 8 }, children: error }) : null,
    ] });
  }
  const addField = () => setFields(fields.concat([{ key: "", label: "", type: "text", required: false, optionsText: "" }]));
  const workflow = hubWorkflowCanvas(typeof window === "undefined" ? null : window.__hubFlowApp);
  return n.jsxs("div", { children: [
    n.jsx("p", { className: "faint", children: workflow ? "工作流不收对话里的用户问题。上传文件是旧版入口。" : "这里只声明要向人收什么。这一轮的话和文件由运行时填入。" }),
    workflow ? null : n.jsx("div", { className: "faint", style: { marginTop: 8 }, children: "用户问题 · String · userinput.query" }),
    n.jsxs("div", { className: "row", style: { marginTop: 8 }, children: [
      n.jsxs("span", { className: "grow", children: ["上传文件 · Array[File] · userinput.files", workflow ? n.jsx("span", { className: "tag", style: { marginLeft: 6 }, children: "旧版" }) : null] }),
      n.jsxs("label", { children: [n.jsx("input", { type: "checkbox", checked: allow, onChange: (event) => setAllow(event.target.checked) }), " 允许上传"] }),
    ] }),
    fields.map((field, index) => n.jsxs("div", { style: { borderTop: "1px solid #eaecf0", marginTop: 10, paddingTop: 10 }, children: [
      n.jsx("input", { className: "input sm", placeholder: "字段名", "aria-label": "字段名", value: field.key, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, key: event.target.value }; setFields(next); } }),
      n.jsx("input", { className: "input sm", placeholder: "显示名", "aria-label": "显示名", value: field.label, style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, label: event.target.value }; setFields(next); } }),
      n.jsxs("select", { className: "select sm", value: field.type || "text", "aria-label": "类型", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, type: event.target.value, maxCount: event.target.value === "file-list" ? (field.maxCount || 5) : null }; setFields(next); }, children: [["text", "单行"], ["textarea", "多行"], ["select", "单选"], ["multiselect", "多选"], ["number", "数字"], ["checkbox", "勾选"], ["file", "单个文件"], ["file-list", "文件列表"], ["json_object", "对象"]].map((item) => n.jsx("option", { value: item[0], children: item[1] }, item[0])) }),
      (field.type === "select" || field.type === "multiselect") ? n.jsx("input", { className: "input sm", placeholder: "选项用顿号分开", "aria-label": "选项", value: field.optionsText || "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, optionsText: event.target.value }; setFields(next); } }) : null,
      field.type === "checkbox" ? n.jsxs("select", { className: "select sm", "aria-label": "默认勾选", value: field.defaultChecked === true ? "true" : field.defaultChecked === false ? "false" : "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); const value = event.target.value; next[index] = { ...field, defaultChecked: value === "true" ? true : value === "false" ? false : null }; setFields(next); }, children: [n.jsx("option", { value: "", children: "不预设" }), n.jsx("option", { value: "false", children: "默认不勾选" }), n.jsx("option", { value: "true", children: "默认勾选" })] }) : null,
      (field.type === "file" || field.type === "file-list") ? n.jsxs("div", { style: { marginTop: 6, fontSize: 12 }, children: [
        n.jsx("span", { className: "faint", children: "文件类型" }),
        [["image", "图片"], ["document", "文档"], ["audio", "音频"], ["video", "视频"], ["custom", "其他"]].map((item) => n.jsxs("label", { style: { marginLeft: 8 }, children: [
          n.jsx("input", { type: "checkbox", checked: (field.fileTypes || []).indexOf(item[0]) >= 0, onChange: (event) => {
            const next = fields.slice();
            const chosen = (field.fileTypes || []).filter((name) => name !== item[0]);
            if (event.target.checked) chosen.push(item[0]);
            next[index] = { ...field, fileTypes: chosen };
            setFields(next);
          } }),
          item[1],
        ] }, item[0])),
      ] }) : null,
      (field.type === "file" || field.type === "file-list") ? n.jsxs("div", { style: { marginTop: 6, fontSize: 12 }, children: [
        n.jsx("span", { className: "faint", children: "上传方式" }),
        [["local_file", "本地上传"], ["remote_url", "远程地址"]].map((item) => n.jsxs("label", { style: { marginLeft: 8 }, children: [
          n.jsx("input", { type: "checkbox", checked: (field.uploadMethods || []).indexOf(item[0]) >= 0, onChange: (event) => {
            const next = fields.slice();
            const chosen = (field.uploadMethods || []).filter((name) => name !== item[0]);
            if (event.target.checked) chosen.push(item[0]);
            next[index] = { ...field, uploadMethods: chosen };
            setFields(next);
          } }),
          item[1],
        ] }, item[0])),
      ] }) : null,
      (field.type === "file" || field.type === "file-list") ? n.jsx("input", { className: "input sm", placeholder: "扩展名用顿号分开，留空不限", "aria-label": "允许的扩展名", value: field.extensionsText || "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, extensionsText: event.target.value }; setFields(next); } }) : null,
      field.type === "file-list" ? n.jsx("input", { className: "input sm", type: "number", min: 1, max: 10, "aria-label": "最多几个文件", value: String(field.maxCount || 5), style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, maxCount: Number(event.target.value || 5) }; setFields(next); } }) : null,
      field.type === "json_object" ? n.jsx("textarea", { className: "textarea", "aria-label": "结构约束", placeholder: "可选的 JSON 结构", value: field.schemaText || "", style: { marginTop: 6, minHeight: 64 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, schemaText: event.target.value }; setFields(next); } }) : null,
      (!field.type || field.type === "text" || field.type === "textarea") ? n.jsx("input", { className: "input sm", type: "number", min: 1, max: field.type === "textarea" ? 10000 : 256, placeholder: "最多字数，留空不限", "aria-label": "最多字数", value: field.maxLength ?? "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); const text = event.target.value; next[index] = { ...field, maxLength: text === "" ? null : Number(text) }; setFields(next); } }) : null,
      (!field.type || field.type === "text" || field.type === "textarea" || field.type === "number" || field.type === "select") ? n.jsx("input", { className: "input sm", placeholder: "默认值，留空不设", "aria-label": "默认值", value: field.default ?? "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, default: event.target.value }; setFields(next); } }) : null,
      (!field.type || field.type === "text" || field.type === "textarea" || field.type === "number" || field.type === "select") ? n.jsx("input", { className: "input sm", placeholder: "输入提示，留空不显示", "aria-label": "输入提示", maxLength: 60, value: field.placeholder || "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, placeholder: event.target.value }; setFields(next); } }) : null,
      n.jsxs("label", { style: { display: "block", marginTop: 6, fontSize: 12 }, children: [n.jsx("input", { type: "checkbox", checked: !!field.required, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, required: event.target.checked, hidden: event.target.checked ? false : field.hidden }; setFields(next); } }), " 必填"] }),
      (field.type === "file" || field.type === "file-list") ? null : n.jsxs("label", { style: { display: "block", marginTop: 6, fontSize: 12 }, children: [n.jsx("input", { type: "checkbox", checked: !!field.hidden && !field.required, disabled: !!field.required, "aria-label": "隐藏并预填", onChange: (event) => { const next = fields.slice(); next[index] = { ...field, hidden: event.target.checked, required: false }; setFields(next); } }), " 隐藏并预填"] }),
      n.jsx("button", { type: "button", className: "btn sm", style: { marginTop: 6 }, onClick: () => {
        const key = String(field.savedKey || field.key || "").trim();
        const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
        if (key && flow && hubStartFieldUsed(flow, node.id, key)) { setPendingKey(key); return; }
        const remain = fields.filter((_, itemIndex) => itemIndex !== index);
        if (!key) { setFields(remain); setPendingKey(""); return; }
        const result = hubCleanStartFields(remain);
        if (result.error) { setError(result.error); return; }
        window.__hubUpdateNode(node.id, (item) => { item.config = { ...(item.config || {}), fields: result.fields, allowUpload: allow }; }).then(() => { setFields(remain); setPendingKey(""); }).catch((err) => setError(err.message || "没有删掉"));
      }, children: "删除这个字段" }),
    ] }, "field" + index)),
    n.jsxs("div", { className: "row", style: { gap: 8, marginTop: 12 }, children: [
      n.jsx("button", { type: "button", className: "btn sm", onClick: addField, children: "加一个字段" }),
      n.jsx("button", { type: "button", className: "btn primary sm", onClick: () => {
        const result = hubCleanStartFields(fields);
        if (result.error) { setError(result.error); return; }
        const renames = hubStartFieldRenames(fields, result.fields);
        window.__hubUpdateNode(node.id, (item, flow) => {
          hubRenameStartFieldRefs(flow, node.id, renames);
          item.config = { ...(item.config || {}), fields: result.fields, allowUpload: allow };
        }).then(() => setFields(fields.map((field) => ({ ...field, savedKey: String(field.key || "").trim() })))).catch((err) => setError(err.message || "没有保存"));
      }, children: "保存字段" }),
    ] }),
    pendingKey ? n.jsxs("div", { style: { marginTop: 12, padding: 10, borderRadius: 10, background: "#fffaeb", border: "1px solid #fedf89" }, children: [
      n.jsx("p", { style: { margin: 0 }, children: "「" + pendingKey + "」还在后面的步骤里用到。确认后会删掉这个字段，并清掉那些引用。" }),
      n.jsxs("div", { className: "row", style: { gap: 8, marginTop: 8 }, children: [
        n.jsx("button", { type: "button", className: "btn sm", onClick: () => setPendingKey(""), children: "取消" }),
        n.jsx("button", { type: "button", className: "btn primary sm", onClick: () => {
          const remain = fields.filter((field) => String(field.savedKey || field.key || "").trim() !== pendingKey);
          const result = hubCleanStartFields(remain);
          if (result.error) { setError(result.error); return; }
          const removed = pendingKey;
          window.__hubUpdateNode(node.id, (item, flow) => {
            hubClearStartFieldRefs(flow, node.id, removed);
            item.config = { ...(item.config || {}), fields: result.fields, allowUpload: allow };
          }).then(() => { setFields(remain); setPendingKey(""); }).catch((err) => setError(err.message || "没有删掉"));
        }, children: "确认删除" }),
      ] }),
    ] }) : null,
    connect(false),
    error ? n.jsx("p", { style: { color: "#b42318", marginTop: 8 }, children: error }) : null,
  ] });
}

function flowTargets(nodeId) {
  const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  return ((flow && flow.nodes) || []).filter((item) => item.id !== nodeId && item.type !== "note" && item.type !== "start_placeholder");
}

function hubLine(label, control) {
  return n.jsxs("label", { style: { display: "block", marginTop: 10 }, children: [
    n.jsx("div", { className: "faint", style: { marginBottom: 4 }, children: label }),
    control,
  ] });
}

function HubNotePanel({ node }) {
  const [text, setText] = k.useState(((node.data || {}).lines || []).join("\n"));
  const [error, setError] = k.useState("");
  return n.jsxs("div", { children: [
    n.jsx("textarea", { className: "textarea", value: text, "aria-label": "便签", onChange: (event) => setText(event.target.value), style: { minHeight: 100 } }),
    n.jsx("button", { type: "button", className: "btn primary sm", style: { marginTop: 8 }, onClick: () => {
      window.__hubUpdateNode(node.id, (item) => { item.config = { text: text.slice(0, 500) }; }).catch((err) => setError(err.message || "没有保存"));
    }, children: "保存便签" }),
    error ? n.jsx("p", { style: { color: "#b42318" }, children: error }) : null,
  ] });
}
function hubUpstream(nodeId) {
  const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  if (!flow) return [];
  const incoming = {};
  (flow.edges || []).forEach((edge) => {
    incoming[edge.target] = incoming[edge.target] || [];
    incoming[edge.target].push(edge.source);
  });
  const seen = {};
  const stack = [nodeId];
  const found = [];
  while (stack.length) {
    const current = stack.pop();
    (incoming[current] || []).forEach((source) => {
      if (seen[source]) return;
      seen[source] = true;
      stack.push(source);
      const node = (flow.nodes || []).find((item) => item.id === source);
      if (node && node.type !== "note" && node.type !== "start_placeholder") found.push(node);
    });
  }
  return found;
}

function hubNodeOutputs(node) {
  const config = node.config || {};
  if (node.type === "start") {
    const fields = (config.fields || []).map((field) => field.key);
    const workflow = hubWorkflowCanvas(typeof window === "undefined" ? null : window.__hubFlowApp);
    const query = workflow ? [] : ["用户问题", "userinput.query"];
    return query.concat(fields).concat(["上传文件", "userinput.files"]);
  }
  if (node.type === "form" || node.type === "extract") return (config.fields || []).map((field) => field.key);
  if (node.type === "trigger_webhook") {
    const names = ["headers", "params", "body"].flatMap((key) => (config[key] || []).map((field) => field.name));
    return names.concat(["原始请求"]);
  }
  if (node.type === "llm") {
    const extra = config.structuredOutputEnabled ? Object.keys((config.structuredSchema || {}).properties || {}) : [];
    return ["text", "reasoning_content", "usage"].concat(config.structuredOutputEnabled ? ["structured_output"] : []).concat(extra);
  }
  const known = {
    trigger_schedule: ["触发时间"], knowledge: ["引用内容", "引用数量"], doc_parse: ["文档内容", "文件名"],
    agent: ["text"], classify: ["分类"], rewrite: ["改写问题"], subapp: ["回答", "引用数量"],
    export: ["文件链接", "文件名", "文件格式", "文件编号"], choice: ["选择", "补充说明"], text_join: ["文本"], code: (config.outputs || ["结果"]),
    http: ["状态码", "响应正文"], list_op: ["结果", "条数", "第一项"],
    iteration: ["当前项", "索引", "结果", "总数", "已处理数"],
    loop: config.mode === "condition"
      ? ["执行次数", "轮次"].concat((config.variables || []).map((item) => item.key).filter(Boolean))
      : ["当前项", "当前项名称", "序号", "总数", "结果", "已处理数"],
    aggregator: (config.groups || []).map((group) => group.name), assigner: (config.assignments || []).map((item) => item.key),
    reply: [], branch: ["命中分支"], handoff: [], end: [],
  };
  return known[node.type] || ["结果"];
}

function hubSystemVarChoices(app) {
  const choices = [
    { value: "{{系统.当前日期}}", label: "系统 / 当前日期" },
    { value: "{{系统.当前时间}}", label: "系统 / 当前时间" },
    { value: "{{系统.用户名}}", label: "系统 / 用户名" },
    { value: "{{系统.用户编号}}", label: "系统 / 用户编号" },
    { value: "{{系统.应用编号}}", label: "系统 / 应用编号" },
    { value: "{{系统.流程编号}}", label: "系统 / 流程编号" },
    { value: "{{系统.运行编号}}", label: "系统 / 运行编号" },
    { value: "{{系统.时间戳}}", label: "系统 / 时间戳" },
  ];
  if (!app || app.type !== "workflow") {
    choices.push({ value: "{{系统.对话编号}}", label: "系统 / 对话编号" }, { value: "{{系统.对话轮次}}", label: "系统 / 对话轮次" });
  }
  return choices;
}

function hubStartOutputType(node, field) {
  if (field === "用户问题" || field === "userinput.query") return "String";
  if (field === "上传文件" || field === "userinput.files") return "Array[File]";
  const found = ((node.config || {}).fields || []).find((item) => item.key === field);
  const kind = found && found.type;
  if (kind === "number") return "Number";
  if (kind === "checkbox") return "Boolean";
  if (kind === "file") return "File";
  if (kind === "file-list") return "Array[File]";
  if (kind === "json_object") return "Object";
  return "String";
}

function hubVarChoices(nodeId) {
  const choices = [{ value: "{{上下文}}", label: "上下文" }];
  const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  const current = flow && (flow.nodes || []).find((item) => item.id === nodeId);
  if (current && current.type === "iteration") {
    ["当前项", "索引"].forEach((field) => {
      choices.push({ value: "{{" + current.title + "." + field + "}}", label: current.title + " / " + field });
    });
  }
  if (current && current.type === "loop") {
    const loopFields = current.config && current.config.mode === "condition"
      ? ["执行次数", "轮次"].concat(((current.config.variables) || []).map((v) => v.key).filter(Boolean))
      : ["当前项", "当前项名称", "序号"];
    loopFields.forEach((field) => {
      choices.push({ value: "{{" + current.title + "." + field + "}}", label: current.title + " / " + field });
    });
  }
  hubUpstream(nodeId).forEach((node) => {
    hubNodeOutputs(node).forEach((field) => {
      if (!field) return;
      const type = node.type === "start" ? " · " + hubStartOutputType(node, field) : "";
      choices.push({ value: "{{" + node.title + "." + field + "}}", label: node.title + " / " + field + type });
    });
  });
  (((flow && flow.settings && flow.settings.variables) || []).filter((item) => item.valueType !== "llm")).forEach((item) => {
    choices.push({ value: "{{全局." + item.key + "}}", label: "全局 / " + (item.label || item.key) });
  });
  return choices.concat(hubSystemVarChoices(typeof window === "undefined" ? null : window.__hubFlowApp));
}

// 参数项不写死。选中模型后向 /models/{id}/parameter-rules 要这份模型自己的规则。
const HUB_LLM_PRESETS = [
  { id: "creative", label: "创意", config: { temperature: 0.8, top_p: 0.9, presence_penalty: 0.1, frequency_penalty: 0.1 } },
  { id: "balanced", label: "平衡", config: { temperature: 0.5, top_p: 0.85, presence_penalty: 0.2, frequency_penalty: 0.3 } },
  { id: "precise", label: "精确", config: { temperature: 0.2, top_p: 0.75, presence_penalty: 0.5, frequency_penalty: 0.5 } },
];

const HUB_SCHEMA_TYPES = ["string", "number", "integer", "boolean", "object", "array"];

function hubBlankSchema() {
  return { type: "object", properties: {}, required: [], additionalProperties: false };
}

function hubSwitch(on, toggle, label) {
  return n.jsx("button", {
    type: "button", role: "switch", "aria-checked": !!on, "aria-label": label, onClick: () => toggle(!on),
    className: on ? "dfy-switch is-on" : "dfy-switch",
    children: n.jsx("span", { className: "dfy-switch-knob" }),
  });
}

function hubEqualizer() {
  return n.jsxs("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true, children: [
    n.jsx("path", { d: "M2.5 4h11M2.5 8h11M2.5 12h11", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round" }),
    n.jsx("circle", { cx: "5", cy: "4", r: "1.5", fill: "currentColor" }),
    n.jsx("circle", { cx: "11", cy: "8", r: "1.5", fill: "currentColor" }),
    n.jsx("circle", { cx: "7", cy: "12", r: "1.5", fill: "currentColor" }),
  ] });
}

function hubGlyph(path) {
  return n.jsx("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true, children: path });
}

function hubReadParams(source) {
  if (source.completionParams && typeof source.completionParams === "object") return Object.assign({}, source.completionParams);
  const params = { temperature: source.temperature == null ? 0.7 : source.temperature };
  if (source.topP != null) params.top_p = source.topP;
  if (source.maxTokens != null) params.max_tokens = source.maxTokens;
  if (source.presencePenalty != null) params.presence_penalty = source.presencePenalty;
  if (source.frequencyPenalty != null) params.frequency_penalty = source.frequencyPenalty;
  if (source.stop && source.stop.length) params.stop = source.stop.slice();
  return params;
}

function hubParamStep(rule) {
  if (rule.type === "int") return 1;
  const precision = Number(rule.precision);
  if (Number.isFinite(precision) && precision >= 0) {
    const step = Math.pow(10, -precision);
    return step || 1;
  }
  return 0.01;
}

function hubCheckParams(params, rules) {
  if (!rules || !rules.length) return "";
  const known = {};
  rules.forEach((rule) => { known[rule.name] = rule; });
  for (const name of Object.keys(params)) {
    const rule = known[name];
    if (!rule) return "这个模型没有「" + name + "」";
    const value = params[name];
    if (rule.type === "float" || rule.type === "int") {
      const number = Number(value);
      const low = rule.min == null ? "不限" : rule.min;
      const high = rule.max == null ? "不限" : rule.max;
      if (!Number.isFinite(number) || (rule.min != null && number < rule.min) || (rule.max != null && number > rule.max)) return rule.label + "要在 " + low + " 到 " + high + " 之间";
    }
    if ((rule.type === "string" || rule.type === "text") && rule.options && rule.options.length && rule.options.indexOf(value) < 0) return rule.label + "不在可选范围内";
    if (rule.type === "boolean" && typeof value !== "boolean") return rule.label + "只能打开或关闭";
    if (rule.type === "tag" && (!Array.isArray(value) || value.length > 4 || value.some((item) => String(item).length > 40))) return "停止序列最多 4 个，每个不超过 40 个字";
  }
  return "";
}

function hubFieldsFromSchema(schema) {
  const properties = (schema && schema.properties) || {};
  const required = (schema && schema.required) || [];
  return Object.keys(properties).map((name) => ({
    name, type: properties[name].type || "string", description: properties[name].description || "",
    required: required.indexOf(name) >= 0,
    enumText: Array.isArray(properties[name].enum) ? properties[name].enum.join("、") : "",
    raw: properties[name],
  }));
}

function hubSchemaFromFields(fields) {
  const properties = {};
  const required = [];
  fields.forEach((field) => {
    const name = String(field.name || "").trim();
    if (!name) return;
    const body = { type: field.type || "string" };
    if (field.description) body.description = field.description;
    const enums = String(field.enumText || "").split(/[、,，]/).map((item) => item.trim()).filter(Boolean);
    if (enums.length) body.enum = enums;
    if (body.type === "object") body.properties = (field.raw && field.raw.properties) || {};
    if (body.type === "array") body.items = (field.raw && field.raw.items) || { type: "string" };
    properties[name] = body;
    if (field.required) required.push(name);
  });
  return { type: "object", properties, required, additionalProperties: false };
}

function hubCheckSchema(schema) {
  if (!schema || schema.type !== "object" || !schema.properties || typeof schema.properties !== "object" || Array.isArray(schema.properties)) return "结构化输出必须是一个对象，并且列出字段";
  const names = Object.keys(schema.properties);
  if (names.length > 20) return "结构化输出最多 20 个字段";
  const reserved = { text: 1, reasoning_content: 1, usage: 1, structured_output: 1 };
  for (const name of names) {
    if (!/^[\w\u4e00-\u9fff]{1,30}$/.test(name)) return "结构化字段名只能用汉字、字母、数字和下划线";
    if (reserved[name]) return "结构化字段不能叫 " + name;
    const field = schema.properties[name];
    if (!field || HUB_SCHEMA_TYPES.indexOf(field.type) < 0) return "字段「" + name + "」的类型不对";
  }
  if (JSON.stringify(schema).length > 8000) return "结构化输出的结构太长";
  return "";
}

function hubInferSchema(value) {
  if (value && value.type === "object" && value.properties) return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("请粘贴一个 JSON 对象");
  const properties = {};
  const required = [];
  Object.keys(value).forEach((key) => {
    const item = value[key];
    let type = "string";
    if (typeof item === "number") type = Number.isInteger(item) ? "integer" : "number";
    else if (typeof item === "boolean") type = "boolean";
    else if (Array.isArray(item)) type = "array";
    else if (item && typeof item === "object") type = "object";
    properties[key] = { type: type };
    if (type === "object") properties[key].properties = {};
    if (type === "array") properties[key].items = { type: "string" };
    required.push(key);
  });
  return { type: "object", properties: properties, required: required, additionalProperties: false };
}

function HubStopInput({ items, onChange }) {
  const [text, setText] = k.useState("");
  const add = () => {
    const word = text.trim();
    if (!word || items.length >= 4) return;
    onChange(items.concat([word]));
    setText("");
  };
  return n.jsxs("div", { className: "dfy-tags", children: [
    items.map((item, index) => n.jsx("button", {
      type: "button", className: "dfy-tag", onClick: () => onChange(items.filter((_, at) => at !== index)), children: item + " ×",
    }, item + index)),
    n.jsx("input", {
      className: "dfy-tag-input", "aria-label": "停止序列", placeholder: "输入序列并按回车", value: text,
      onChange: (event) => setText(event.target.value),
      onKeyDown: (event) => { if (event.key === "Enter") { event.preventDefault(); add(); } },
    }),
  ] });
}

function hubBlankLlm() {
  return {
    modelSource: "direct", modelConfigId: "", modelVariable: "", params: { temperature: 0.7 },
    messages: [{ role: "system", edition: "basic", text: "", jinja2Text: "" }],
    jinjaVariables: [], contextOn: false, contextVar: "", memoryOn: false, windowOn: false, windowSize: "50",
    query: "{{开始.用户问题}}", visionOn: false, visionVar: "{{开始.上传文件}}", detail: "high",
    reasoningFormat: "tagged", structuredOn: false, schema: hubBlankSchema(),
  };
}

function hubReadLlm(config) {
  const form = hubBlankLlm();
  const source = config || {};
  form.modelSource = source.modelSource || "direct";
  form.modelConfigId = source.modelConfigId || "";
  form.modelVariable = source.modelVariable || "";
  form.params = hubReadParams(source);
  form.messages = (source.messages && source.messages.length ? source.messages : form.messages).map((item) => ({
    role: item.role || "user", edition: item.edition || "basic", text: item.text || "", jinja2Text: item.jinja2Text || "",
  }));
  form.jinjaVariables = (source.jinjaVariables || []).map((item) => ({ variable: item.variable || "", selector: item.selector || "" }));
  form.contextOn = !!(source.context && source.context.enabled);
  form.contextVar = (source.context && source.context.variable) || "";
  form.memoryOn = !!(source.memory && source.memory.enabled);
  form.windowOn = !!(source.memory && source.memory.windowEnabled);
  form.windowSize = String((source.memory && source.memory.windowSize) || 50);
  form.query = (source.memory && source.memory.query) || "{{开始.用户问题}}";
  form.visionOn = !!(source.vision && source.vision.enabled);
  form.visionVar = (source.vision && source.vision.variable) || "{{开始.上传文件}}";
  form.detail = (source.vision && source.vision.detail) || "high";
  form.reasoningFormat = source.reasoningFormat === "separated" ? "separated" : "tagged";
  form.structuredOn = !!source.structuredOutputEnabled;
  form.schema = source.structuredSchema && source.structuredSchema.type === "object" ? source.structuredSchema : hubBlankSchema();
  return form;
}

function HubLlmPanel({ node }) {
  const [error, setError] = k.useState("");
  const [models, setModels] = k.useState(window.__hubModels || []);
  const [globals, setGlobals] = k.useState([]);
  const [form, setForm] = k.useState(null);
  const [newVar, setNewVar] = k.useState("");
  const [settingsOpen, setSettingsOpen] = k.useState(false);
  const [popBox, setPopBox] = k.useState(null);
  const [modelOpen, setModelOpen] = k.useState(false);
  const [modelBox, setModelBox] = k.useState(null);
  const [contextOpen, setContextOpen] = k.useState(false);
  const [contextBox, setContextBox] = k.useState(null);
  const [outputOpen, setOutputOpen] = k.useState(false);
  const gearRef = k.useRef(null);
  const modelBtnRef = k.useRef(null);
  const contextBtnRef = k.useRef(null);
  const moreRef = k.useRef(null);
  const nextRef = k.useRef(null);
  const saveRef = k.useRef(null);
  const skipSave = k.useRef(true);
  const [tab, setTab] = k.useState("config");
  const [title, setTitle] = k.useState((node.data && node.data.title) || "LLM");
  const [desc, setDesc] = k.useState("");
  const [onError, setOnError] = k.useState("stop");
  const [moreOpen, setMoreOpen] = k.useState(false);
  const [moreBox, setMoreBox] = k.useState(null);
  const [nextOpen, setNextOpen] = k.useState(false);
  const [nextBox, setNextBox] = k.useState(null);
  const [varAt, setVarAt] = k.useState(-1);
  const [varBox, setVarBox] = k.useState(null);
  const [expanded, setExpanded] = k.useState({});
  const [draftParams, setDraftParams] = k.useState({});
  const [schemaOpen, setSchemaOpen] = k.useState(false);
  const [schemaView, setSchemaView] = k.useState("visualEditor");
  const [draftFields, setDraftFields] = k.useState([]);
  const [schemaText, setSchemaText] = k.useState("");
  const [importOn, setImportOn] = k.useState(false);
  const [importText, setImportText] = k.useState("");
  const [paramSpec, setParamSpec] = k.useState(null);
  k.useEffect(() => {
    let alive = true;
    const app = window.__hubFlowApp;
    if (!app) return undefined;
    Promise.all([hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft"), hubModels()]).then(([loaded, list]) => {
      if (!alive) return;
      const flow = (loaded.draft || {}).flow || {};
      const found = (flow.nodes || []).find((item) => item.id === node.id);
      if (!found) { setError("这一步还没写进已保存的流程"); return; }
      window.__hubDraftFlow = window.__hubDraftFlow || {};
      window.__hubDraftFlow[app.id] = flow;
      setModels(list);
      setGlobals(((flow.settings || {}).variables || []).filter((item) => item.valueType === "llm"));
      setTitle(found.title || (node.data && node.data.title) || "LLM");
      setDesc(found.desc || "");
      setOnError(found.onError === "retry" ? "retry" : "stop");
      setForm(hubReadLlm(found.config));
    }).catch((err) => { if (alive) setError(err.message || "读不到这一步"); });
    return () => { alive = false; };
  }, [node.id]);
  const watchedModel = form && form.modelSource !== "variable" ? form.modelConfigId : "";
  k.useEffect(() => {
    if (!watchedModel) { setParamSpec(null); return undefined; }
    let alive = true;
    setParamSpec(null);
    hubApi("GET", "/models/" + encodeURIComponent(watchedModel) + "/parameter-rules").then((data) => {
      if (!alive) return;
      const spec = data || { rules: [], preset: false };
      setParamSpec(spec);
      const names = {};
      (spec.rules || []).forEach((rule) => { names[rule.name] = true; });
      setForm((current) => {
        if (!current || current.modelConfigId !== watchedModel) return current;
        const next = {};
        Object.keys(current.params || {}).forEach((key) => { if (names[key]) next[key] = current.params[key]; });
        return JSON.stringify(next) === JSON.stringify(current.params) ? current : { ...current, params: next };
      });
    }).catch((err) => { if (alive) setParamSpec({ rules: [], preset: false, error: err.message || "读不到这个模型的参数" }); });
    return () => { alive = false; };
  }, [watchedModel]);
  k.useEffect(() => { skipSave.current = true; }, [node.id]);
  k.useEffect(() => {
    if (!form) return undefined;
    if (skipSave.current) { skipSave.current = false; return undefined; }
    const timer = setTimeout(() => { if (saveRef.current) saveRef.current(); }, 400);
    return () => clearTimeout(timer);
  }, [form]);
  if (!form) return n.jsx("p", { className: error ? "" : "faint", style: error ? { color: "#b42318" } : undefined, children: error || "正在读取…" });
  const set = (key, value) => setForm({ ...form, [key]: value });
  const choices = hubVarChoices(node.id).filter((item) => item.value !== "{{上下文}}");
  const insertChoices = hubVarChoices(node.id);
  const insert = (index, value) => {
    if (!value) return;
    const next = form.messages.slice();
    const message = next[index];
    const key = message.edition === "jinja2" ? "jinja2Text" : "text";
    next[index] = { ...message, [key]: (message[key] || "") + value };
    set("messages", next);
  };
  const selected = models.find((item) => item.id === form.modelConfigId);
  const mentionsContext = form.messages.some((item) => item.edition !== "jinja2" && String(item.text || "").indexOf("{{上下文}}") >= 0) || (form.memoryOn && String(form.query || "").indexOf("{{上下文}}") >= 0);
  const setParam = (name, value) => {
    const next = Object.assign({}, form.params);
    if (value === undefined) delete next[name];
    else next[name] = value;
    set("params", next);
  };
  const shownParam = (rule) => (rule.name in form.params ? form.params[rule.name] : (rule.name in draftParams ? draftParams[rule.name] : rule.default));
  const editParam = (rule, value) => {
    if (rule.required || rule.name in form.params || rule.name === "stop") setParam(rule.name, value);
    else setDraftParams(Object.assign({}, draftParams, { [rule.name]: value }));
  };
  const toggleParam = (rule, on) => {
    if (!on) {
      setDraftParams(Object.assign({}, draftParams, { [rule.name]: form.params[rule.name] }));
      setParam(rule.name, undefined);
      return;
    }
    setParam(rule.name, rule.name in draftParams ? draftParams[rule.name] : rule.default);
  };
  const save = () => {
    setError("");
    const paramError = hubCheckParams(form.params, paramSpec && paramSpec.rules);
    if (paramError) { setError(paramError); return; }
    const messages = form.messages.map((item) => ({
      role: item.role, edition: item.edition, text: item.text || "", jinja2Text: item.jinja2Text || "",
    })).filter((item) => (item.edition === "jinja2" ? item.jinja2Text : item.text).trim() || item.role === "system");
    if (!messages.length) messages.push({ role: "system", edition: "basic", text: "", jinja2Text: "" });
    const schema = form.schema && form.schema.type === "object" ? form.schema : hubBlankSchema();
    if (form.structuredOn) {
      const schemaError = hubCheckSchema(schema);
      if (schemaError && Object.keys(schema.properties || {}).length) { setError(schemaError); return; }
    }
    const params = Object.assign({}, form.params);
    if (!params.stop || !params.stop.length) delete params.stop;
    const config = {
      modelSource: form.modelSource, modelConfigId: form.modelConfigId || null, modelVariable: form.modelVariable || "",
      completionParams: params, messages, jinjaVariables: form.jinjaVariables.filter((item) => item.variable),
      context: { enabled: form.contextOn, variable: form.contextVar || "" },
      memory: { enabled: form.memoryOn, windowEnabled: form.windowOn, windowSize: Math.min(100, Math.max(1, Number(form.windowSize) || 50)), query: form.query || "{{开始.用户问题}}" },
      vision: { enabled: form.visionOn, variable: form.visionVar || "{{开始.上传文件}}", detail: form.detail || "high" },
      reasoningFormat: form.reasoningFormat === "separated" ? "separated" : "tagged",
      structuredOutputEnabled: form.structuredOn,
      structuredSchema: schema,
    };
    window.__hubUpdateNode(node.id, (item, flow) => {
      if (form.modelSource === "variable" && newVar.trim() && form.modelConfigId) {
        flow.settings = flow.settings || { variables: [] };
        flow.settings.variables = flow.settings.variables || [];
        if (flow.settings.variables.some((variable) => variable.key === newVar.trim())) throw new Error("已经有同名的全局变量");
        flow.settings.variables.push({ key: newVar.trim(), label: newVar.trim(), valueType: "llm", defaultValue: form.modelConfigId });
        config.modelVariable = newVar.trim();
        config.modelConfigId = null;
      }
      item.config = config;
    }).then(() => setNewVar("")).catch((err) => setError(err.message || "没有保存"));
  };
  saveRef.current = save;
  const varSelect = (index) => n.jsxs("select", {
    className: "dfy-select dfy-select-ghost", "aria-label": "插入变量", value: "",
    onChange: (event) => { insert(index, event.target.value); event.target.value = ""; },
    children: [n.jsx("option", { value: "", children: "插入变量" })].concat(insertChoices.map((item) => n.jsx("option", { value: item.value, children: item.label }, item.value + index))),
  });
  const openSchema = () => {
    const schema = form.schema && form.schema.type === "object" ? form.schema : hubBlankSchema();
    setDraftFields(hubFieldsFromSchema(schema));
    setSchemaText(JSON.stringify(schema, null, 2));
    setSchemaView("visualEditor");
    setImportOn(false);
    setImportText("");
    setError("");
    setSchemaOpen(true);
  };
  const switchSchemaView = (nextView) => {
    if (nextView === schemaView) return;
    if (schemaView === "visualEditor") {
      setSchemaText(JSON.stringify(hubSchemaFromFields(draftFields), null, 2));
      setSchemaView(nextView);
      setError("");
      return;
    }
    try {
      const parsed = JSON.parse(schemaText);
      const problem = hubCheckSchema(parsed);
      if (problem) { setError(problem); return; }
      setDraftFields(hubFieldsFromSchema(parsed));
      setSchemaView(nextView);
      setError("");
    } catch (err) {
      setError("JSON Schema 不是合法的 JSON");
    }
  };
  const applySchema = () => {
    let schema;
    if (schemaView === "jsonSchema") {
      try { schema = JSON.parse(schemaText); }
      catch (err) { setError("JSON Schema 不是合法的 JSON"); return; }
    } else schema = hubSchemaFromFields(draftFields);
    const problem = hubCheckSchema(schema);
    if (problem && Object.keys(schema.properties || {}).length) { setError(problem); return; }
    set("schema", schema);
    setSchemaOpen(false);
    setError("");
  };
  const applyImport = () => {
    try {
      const schema = hubInferSchema(JSON.parse(importText));
      const problem = hubCheckSchema(schema);
      if (problem) { setError(problem); return; }
      setDraftFields(hubFieldsFromSchema(schema));
      setSchemaText(JSON.stringify(schema, null, 2));
      setImportOn(false);
      setError("");
    } catch (err) {
      setError(err.message || "JSON 读不出来");
    }
  };
  const schemaNames = Object.keys((form.schema && form.schema.properties) || {});
  const gearDisabled = form.modelSource === "variable" || !form.modelConfigId;
  const rules = (paramSpec && paramSpec.rules) || [];
  const tip = (text) => (text ? n.jsx("span", { className: "dfy-tip", tabIndex: 0, "data-tip": text, "aria-label": text, children: "i" }) : null);
  const field = (title, body, ops, required, hint) => n.jsxs("section", { className: "dfy-field", children: [
    n.jsxs("div", { className: "dfy-field-head", children: [
      n.jsxs("div", { className: "dfy-title", children: [title, required ? n.jsx("span", { className: "dfy-req", children: "*" }) : null, hint || null] }),
      ops || null,
    ] }),
    body ? n.jsx("div", { className: "dfy-field-body", children: body }) : null,
  ] });
  const applyPreset = (id) => {
    const preset = HUB_LLM_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    const names = {};
    rules.forEach((rule) => { names[rule.name] = true; });
    const config = {};
    Object.keys(preset.config).forEach((key) => { if (names[key]) config[key] = preset.config[key]; });
    set("params", Object.assign({}, form.params, config));
  };
  const openGear = () => {
    if (gearDisabled) return;
    if (settingsOpen) { setSettingsOpen(false); return; }
    const gear = gearRef.current;
    const panel = gear && gear.closest ? gear.closest(".dfy") : null;
    const anchor = panel ? panel.getBoundingClientRect() : (gear ? gear.getBoundingClientRect() : { left: 420, top: 80 });
    const width = Math.max(280, Math.min(387, anchor.left - 16));
    setPopBox({
      left: Math.max(8, anchor.left - width - 8),
      top: Math.max(8, Math.min(anchor.top, window.innerHeight - 420)),
      width: width,
    });
    setSettingsOpen(true);
  };
  const paramControl = (rule, value) => {
    const shown = value == null ? "" : value;
    if (rule.type === "tag") return n.jsx(HubStopInput, { items: Array.isArray(value) ? value : [], onChange: (items) => setParam("stop", items) });
    if (rule.type === "boolean") return n.jsxs("div", { className: "dfy-bool", children: [["true", true, "True"], ["false", false, "False"]].map((item) => n.jsxs("label", { children: [
      n.jsx("input", { className: "dfy-radio", type: "radio", name: "param-" + rule.name, checked: value === item[1], onChange: () => editParam(rule, item[1]) }), item[2],
    ] }, item[0])) });
    if (rule.options && rule.options.length) return n.jsxs("select", { className: "dfy-select", "aria-label": rule.label, value: shown, onChange: (event) => editParam(rule, event.target.value), children: rule.options.map((option) => n.jsx("option", { value: option, children: option }, option)) });
    if (rule.type === "text") return n.jsx("textarea", { className: "dfy-text", "aria-label": rule.label, value: shown, onChange: (event) => editParam(rule, event.target.value) });
    if (rule.type === "string") return n.jsx("input", { className: "dfy-num", style: { width: 150, marginLeft: 0 }, "aria-label": rule.label, value: shown, onChange: (event) => editParam(rule, event.target.value) });
    const step = hubParamStep(rule);
    const numeric = value == null || value === "" ? (rule.default == null ? (rule.min == null ? 0 : rule.min) : rule.default) : value;
    const writeNumber = (raw) => {
      const number = Number(raw);
      if (!Number.isFinite(number)) return;
      editParam(rule, rule.type === "int" ? Math.round(number) : number);
    };
    if (rule.min == null || rule.max == null) return n.jsx("input", { className: "dfy-num", type: "number", "aria-label": rule.label, step: step, value: numeric, onChange: (event) => writeNumber(event.target.value) });
    const span = Number(rule.max) - Number(rule.min);
    const pct = span ? Math.max(0, Math.min(100, ((Number(numeric) - Number(rule.min)) / span) * 100)) : 0;
    return n.jsxs("div", { className: "dfy-slide", children: [
      n.jsx("input", { className: "dfy-range", type: "range", "aria-label": rule.label + "滑杆", min: rule.min, max: rule.max, step: step, value: numeric, style: { "--pct": pct + "%" }, onChange: (event) => writeNumber(event.target.value) }),
      n.jsx("input", { className: "dfy-num", type: "number", "aria-label": rule.label, min: rule.min, max: rule.max, step: step, value: numeric, onChange: (event) => writeNumber(event.target.value) }),
    ] });
  };
  const closeMenus = () => {
    setModelOpen(false);
    setContextOpen(false);
    setMoreOpen(false);
    setNextOpen(false);
    setVarAt(-1);
  };
  const place = (ref, width) => {
    const rect = ref && ref.current ? ref.current.getBoundingClientRect() : { left: 16, bottom: 80, width: 240 };
    const w = width || Math.max(220, rect.width);
    return {
      left: Math.max(8, Math.min(rect.left, window.innerWidth - w - 8)),
      top: Math.min(rect.bottom + 4, window.innerHeight - 280),
      width: w,
    };
  };
  const menu = (open, box, children) => (open ? n.jsxs(n.Fragment, { children: [
    n.jsx("button", { type: "button", className: "dfy-mask", "aria-label": "关闭菜单", onClick: closeMenus }),
    n.jsx("div", { className: "dfy-menu", role: "listbox", style: box || { left: 16, top: 80, width: 240 }, children }),
  ] }) : null);
  const commitTitle = () => {
    const value = title.trim() || "LLM";
    setTitle(value);
    if (window.__hubPatchCanvas) window.__hubPatchCanvas(node.id, { title: value });
    window.__hubUpdateNode(node.id, (item) => { item.title = value; }).catch((err) => setError(err.message || "没有保存"));
  };
  const commitDesc = () => {
    window.__hubUpdateNode(node.id, (item) => { item.desc = desc.slice(0, 100); }).catch((err) => setError(err.message || "没有保存"));
  };
  const setRetry = (on) => {
    const next = on ? "retry" : "stop";
    setOnError(next);
    window.__hubUpdateNode(node.id, (item) => { item.onError = next; }).catch((err) => setError(err.message || "没有保存"));
  };
  const draft = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  const nextNodes = ((draft && draft.edges) || []).filter((edge) => edge.source === node.id).map((edge) => (draft.nodes || []).find((item) => item.id === edge.target)).filter(Boolean);
  const promptText = (message) => (message.edition === "jinja2" ? message.jinja2Text : message.text) || "";
  const writeMessage = (index, patch) => {
    const next = form.messages.slice();
    next[index] = Object.assign({}, form.messages[index], patch);
    set("messages", next);
  };
  const modelName = selected ? selected.displayName : "";
  const modelBar = form.modelSource === "variable"
    ? n.jsxs("button", {
      ref: modelBtnRef, type: "button", className: "dfy-model-main" + (form.modelVariable ? "" : " is-empty"),
      "aria-label": "模型变量", "aria-expanded": modelOpen,
      onClick: () => {
        if (modelOpen) { setModelOpen(false); return; }
        closeMenus();
        setModelBox(place(modelBtnRef));
        setModelOpen(true);
      },
      children: [
        n.jsx("span", { className: "dfy-varx", children: "{x}" }),
        n.jsx("span", { className: "name", children: form.modelVariable || "设置变量值" }),
      ],
    })
    : n.jsxs("button", {
      ref: modelBtnRef, type: "button", className: "dfy-model-main" + (modelName ? "" : " is-empty"),
      "aria-label": modelName || "选择模型", "aria-expanded": modelOpen,
      onClick: () => {
        if (modelOpen) { setModelOpen(false); return; }
        closeMenus();
        setModelBox(place(modelBtnRef));
        setModelOpen(true);
        hubModels().then((list) => setModels(list || []));
      },
      children: [
        n.jsx("span", { className: "dfy-mark", children: (modelName || "模").slice(0, 1).toUpperCase() }),
        n.jsx("span", { className: "name", children: modelName || "选择模型" }),
        modelName ? n.jsx("span", { className: "dfy-badge", children: "CHAT" }) : null,
      ],
    });
  return n.jsxs("div", { className: "dfy", children: [
    n.jsxs("div", { className: "dfy-head", children: [
      n.jsx("span", { className: "dfy-llm-icon", children: hubGlyph(n.jsx("path", { d: "M8 2.2l1.1 3.2L12.4 6.5 9.1 7.6 8 10.8 6.9 7.6 3.6 6.5l3.3-1.1z", fill: "currentColor" })) }),
      n.jsx("input", { className: "dfy-title-input", "aria-label": "节点名称", value: title, onChange: (event) => setTitle(event.target.value), onBlur: commitTitle }),
      n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "运行", onClick: () => window.__hubTryStep && window.__hubTryStep(node), children: hubGlyph(n.jsx("path", { d: "M5.2 3.2v9.6L13 8z", fill: "currentColor" })) }),
      n.jsx("button", {
        ref: moreRef, type: "button", className: "dfy-head-btn", "aria-label": "更多", "aria-expanded": moreOpen,
        onClick: () => {
          if (moreOpen) { setMoreOpen(false); return; }
          closeMenus();
          setMoreBox(place(moreRef, 160));
          setMoreOpen(true);
        },
        children: hubGlyph(n.jsxs("g", { children: [
          n.jsx("circle", { cx: "4", cy: "8", r: "1.1", fill: "currentColor" }),
          n.jsx("circle", { cx: "8", cy: "8", r: "1.1", fill: "currentColor" }),
          n.jsx("circle", { cx: "12", cy: "8", r: "1.1", fill: "currentColor" }),
        ] })),
      }),
      n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "关闭", onClick: () => window.__hubClearSelection && window.__hubClearSelection(), children: hubGlyph(n.jsx("path", { d: "M4 4l8 8M12 4L4 12", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round" })) }),
    ] }),
    n.jsxs("label", { className: "dfy-desc", children: [
      n.jsx("span", { children: "描述" }),
      n.jsx("input", { "aria-label": "描述", placeholder: "添加描述…", value: desc, onChange: (event) => setDesc(event.target.value), onBlur: commitDesc }),
    ] }),
    n.jsxs("div", { className: "dfy-tabs-line", children: [
      n.jsx("button", { type: "button", className: tab === "config" ? "dfy-tab is-on" : "dfy-tab", onClick: () => setTab("config"), children: "设置" }),
      n.jsx("button", { type: "button", className: tab === "last" ? "dfy-tab is-on" : "dfy-tab", onClick: () => setTab("last"), children: "上次运行" }),
    ] }),
    tab === "last" ? (window.__hubLastRunView ? n.jsx(window.__hubLastRunView, { node }) : n.jsxs("div", { className: "dfy-last", children: [
      n.jsx("p", { children: "还没有运行过这一步。" }),
      n.jsx("button", { type: "button", className: "dfy-add", onClick: () => window.__hubTryStep && window.__hubTryStep(node), children: "试这一步" }),
    ] })) : n.jsxs("div", { className: "dfy-body", children: [
      field("模型", n.jsxs("div", { className: "dfy-model", children: [
        modelBar,
        n.jsx("button", {
          ref: gearRef, type: "button", className: "dfy-gear", "aria-label": "模型设置", "aria-expanded": settingsOpen && !gearDisabled, disabled: gearDisabled,
          title: "模型设置", onClick: openGear, children: hubEqualizer(),
        }),
      ] }), n.jsxs("div", { className: "dfy-modes", children: [
        n.jsx("button", {
          type: "button", className: "dfy-mode" + (form.modelSource === "variable" ? " is-on" : ""), "aria-label": "改用变量", "aria-pressed": form.modelSource === "variable",
          onClick: () => set("modelSource", "variable"), children: "{x}",
        }),
        n.jsx("button", {
          type: "button", className: "dfy-mode" + (form.modelSource === "variable" ? "" : " is-on"), "aria-label": "改回固定模型", "aria-pressed": form.modelSource !== "variable",
          onClick: () => set("modelSource", "direct"), children: hubGlyph(n.jsx("path", { d: "M9.2 2.8l3 3L5.8 12.2 2.8 13.2l1-3z", stroke: "currentColor", strokeWidth: "1.2", strokeLinejoin: "round" })),
        }),
      ] }), true),
      form.modelSource === "variable" ? n.jsx("input", { className: "dfy-input", placeholder: "新变量名", "aria-label": "新变量名", value: newVar, onChange: (event) => setNewVar(event.target.value) }) : null,
      field("上下文", n.jsxs("div", { children: [
        n.jsxs("button", {
          ref: contextBtnRef, type: "button", className: "dfy-varpick" + (form.contextOn && form.contextVar ? " has" : ""),
          "aria-label": "上下文", "aria-expanded": contextOpen,
          onClick: () => {
            if (contextOpen) { setContextOpen(false); return; }
            closeMenus();
            setContextBox(place(contextBtnRef));
            setContextOpen(true);
          },
          children: [
            n.jsx("span", { className: "dfy-varx", children: "{x}" }),
            n.jsx("span", { children: form.contextOn && form.contextVar ? form.contextVar : "设置变量值" }),
          ],
        }),
        form.contextOn && !mentionsContext ? n.jsx("p", { className: "dfy-warn", children: "要启用上下文功能，请在提示中填写 {{上下文}}。" }) : null,
      ] }), null, false, tip("把检索到的内容填进提示词里的上下文变量。")),
      n.jsxs("div", { children: [
        form.messages.map((message, index) => {
          const text = promptText(message);
          return n.jsxs("div", { className: "dfy-prompt" + (expanded[index] ? " is-open" : ""), children: [
            n.jsxs("div", { className: "dfy-prompt-bar", children: [
              n.jsxs("select", { className: "dfy-role", "aria-label": "角色", value: message.role, onChange: (event) => writeMessage(index, { role: event.target.value }), children: [["system", "SYSTEM"], ["user", "USER"], ["assistant", "ASSISTANT"]].map((item) => n.jsx("option", { value: item[0], children: item[1] }, item[0])) }),
              tip(message.role === "system" ? "系统提示词，用来规定模型的身份和边界。" : "这条消息发给模型的角色。"),
              n.jsx("span", { className: "dfy-prompt-gap" }),
              n.jsx("span", { className: "dfy-count", children: String(text.length) }),
              n.jsxs("span", { className: "dfy-jinja", children: [
                "Jinja",
                hubSwitch(message.edition === "jinja2", (on) => writeMessage(index, { edition: on ? "jinja2" : "basic" }), "Jinja"),
              ] }),
              n.jsx("button", {
                type: "button", className: "dfy-tool", "aria-label": "插入变量",
                onClick: (event) => {
                  if (varAt === index) { setVarAt(-1); return; }
                  closeMenus();
                  const rect = event.currentTarget.getBoundingClientRect();
                  setVarBox({ left: Math.max(8, rect.right - 220), top: Math.min(rect.bottom + 4, window.innerHeight - 280), width: 220 });
                  setVarAt(index);
                },
                children: "{x}",
              }),
              n.jsx("button", { type: "button", className: "dfy-tool", "aria-label": "复制", onClick: () => { if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {}); }, children: hubGlyph(n.jsxs("g", { children: [
                n.jsx("rect", { x: "5.5", y: "5.5", width: "8", height: "8", rx: "1.4", stroke: "currentColor", strokeWidth: "1.2" }),
                n.jsx("path", { d: "M4 10.5V3.8A1.3 1.3 0 0 1 5.3 2.5H10", stroke: "currentColor", strokeWidth: "1.2", strokeLinecap: "round" }),
              ] })) }),
              n.jsx("button", { type: "button", className: "dfy-tool", "aria-label": expanded[index] ? "收起" : "展开", onClick: () => setExpanded(Object.assign({}, expanded, { [index]: !expanded[index] })), children: hubGlyph(n.jsx("path", { d: "M6 2.5H2.5V6M10 2.5h3.5V6M6 13.5H2.5V10M10 13.5h3.5V10", stroke: "currentColor", strokeWidth: "1.2", strokeLinecap: "round", strokeLinejoin: "round" })) }),
            ] }),
            n.jsx("textarea", {
              "aria-label": "提示词内容", placeholder: "在这里写你的提示词，输入 '{' 插入变量、输入 '/' 插入提示内容块",
              value: text,
              onChange: (event) => writeMessage(index, message.edition === "jinja2" ? { jinja2Text: event.target.value } : { text: event.target.value }),
              onKeyDown: (event) => {
                if (event.key === "{" && message.edition !== "jinja2") {
                  event.preventDefault();
                  closeMenus();
                  const rect = event.currentTarget.getBoundingClientRect();
                  setVarBox({ left: rect.left + 8, top: Math.min(rect.top + 28, window.innerHeight - 280), width: 220 });
                  setVarAt(index);
                }
              },
            }),
            message.edition === "jinja2" ? n.jsx("p", { className: "dfy-note", children: "Jinja 里写 {{ 变量名 }}。" }) : null,
          ] }, "msg" + index);
        }),
        n.jsx("button", { type: "button", className: "dfy-add", onClick: () => set("messages", form.messages.concat([{ role: "user", edition: "basic", text: "", jinja2Text: "" }])), children: "+ 添加消息" }),
      ] }),
      form.messages.some((item) => item.edition === "jinja2") ? field("Jinja 变量", n.jsxs("div", { children: [
        form.jinjaVariables.map((item, index) => n.jsxs("div", { className: "dfy-schema-row", children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "变量名", placeholder: "变量名", value: item.variable, onChange: (event) => { const next = form.jinjaVariables.slice(); next[index] = { ...item, variable: event.target.value }; set("jinjaVariables", next); } }),
          n.jsx("input", { className: "dfy-input", style: { gridColumn: "2 / -1" }, "aria-label": "变量来源", placeholder: "{{节点名.字段}}", value: item.selector, onChange: (event) => { const next = form.jinjaVariables.slice(); next[index] = { ...item, selector: event.target.value }; set("jinjaVariables", next); } }),
        ] }, "jinja" + index)),
        n.jsx("button", { type: "button", className: "dfy-add", onClick: () => set("jinjaVariables", form.jinjaVariables.concat([{ variable: "", selector: "" }])), children: "+ 添加变量" }),
      ] })) : null,
      form.memoryOn ? field("记忆", n.jsxs("div", { children: [
        n.jsxs("div", { className: "dfy-line", children: [
          n.jsx("span", { className: "dfy-line-label", children: "记忆窗口" }),
          hubSwitch(form.windowOn, (on) => set("windowOn", on), "记忆窗口"),
        ] }),
        form.windowOn ? n.jsx("input", { className: "dfy-input", "aria-label": "记忆条数", value: form.windowSize, onChange: (event) => set("windowSize", event.target.value) }) : null,
        n.jsx("textarea", { className: "dfy-text", "aria-label": "用户消息", value: form.query, onChange: (event) => set("query", event.target.value) }),
      ] }), hubSwitch(form.memoryOn, (on) => set("memoryOn", on), "记忆")) : null,
      field("视觉", form.visionOn ? n.jsxs("div", { children: [
        n.jsx("input", { className: "dfy-input", style: { marginTop: 0 }, "aria-label": "图片变量", placeholder: "{{开始.上传文件}}", value: form.visionVar, onChange: (event) => set("visionVar", event.target.value) }),
        n.jsxs("select", { className: "dfy-select dfy-select-block", "aria-label": "分辨率", value: form.detail, onChange: (event) => set("detail", event.target.value), children: [n.jsx("option", { value: "high", children: "高" }), n.jsx("option", { value: "low", children: "低" })] }),
        selected && !selected.supportsVision ? n.jsx("p", { className: "dfy-warn", children: "当前这个模型不能看图。" }) : null,
      ] }) : null, hubSwitch(form.visionOn, (on) => set("visionOn", on), "视觉"), false, tip("打开后，把图片变量一并送给能看图的模型。")),
      field("启用推理标签分离", null, hubSwitch(form.reasoningFormat === "separated", (on) => set("reasoningFormat", on ? "separated" : "tagged"), "启用推理标签分离"), false, tip("从 think 标签中提取内容，并将其存储在 reasoning_content 字段中。")),
    ] }),
    menu(modelOpen, modelBox, form.modelSource === "variable"
      ? [n.jsx("button", { type: "button", className: "dfy-menu-item", onClick: () => { set("modelVariable", ""); set("modelConfigId", ""); setModelOpen(false); }, children: "不使用变量" })].concat(globals.map((item) => n.jsx("button", {
        type: "button", className: "dfy-menu-item" + (item.key === form.modelVariable ? " is-on" : ""),
        onClick: () => { setForm({ ...form, modelVariable: item.key, modelConfigId: "" }); setModelOpen(false); },
        children: item.key,
      }, item.key))).concat(globals.length ? [] : [n.jsx("div", { className: "dfy-menu-empty", children: "还没有模型变量。可以在下面填一个新名字。" })])
      : (models.length ? models.map((item) => n.jsx("button", {
        type: "button", className: "dfy-menu-item" + (item.id === form.modelConfigId ? " is-on" : ""),
        onClick: () => { set("modelConfigId", item.id); setModelOpen(false); },
        children: item.displayName + (item.supportsVision ? " · 可看图" : ""),
      }, item.id)) : [n.jsx("div", { className: "dfy-menu-empty", children: "还没有对话模型。请先在模型里添加一个。" })])),
    menu(contextOpen, contextBox, [n.jsx("button", { type: "button", className: "dfy-menu-item", onClick: () => { setForm({ ...form, contextOn: false, contextVar: "" }); setContextOpen(false); }, children: "不使用上下文" })].concat(choices.map((item) => n.jsx("button", {
      type: "button", className: "dfy-menu-item" + (form.contextVar === item.value ? " is-on" : ""),
      onClick: () => { setForm({ ...form, contextOn: true, contextVar: item.value }); setContextOpen(false); },
      children: item.label,
    }, item.value)))),
    menu(varAt >= 0, varBox, insertChoices.length ? insertChoices.map((item) => n.jsx("button", {
      type: "button", className: "dfy-menu-item",
      onClick: () => { insert(varAt, item.value); setVarAt(-1); },
      children: item.label,
    }, item.value)) : [n.jsx("div", { className: "dfy-menu-empty", children: "前面还没有可以插入的变量。" })]),
    menu(moreOpen, moreBox, n.jsx("button", { type: "button", className: "dfy-menu-item", onClick: () => window.__hubDeleteNode(node.id).catch((err) => setError(err.message || "没有删掉")), children: "删除节点" })),
    settingsOpen && !gearDisabled ? n.jsxs(n.Fragment, { children: [
      n.jsx("button", { type: "button", className: "dfy-mask", "aria-label": "关闭模型设置", onClick: () => setSettingsOpen(false) }),
      n.jsxs("div", { role: "dialog", "aria-label": "模型设置", className: "dfy-pop", style: popBox || { left: 16, top: 72, width: 387 }, children: [
        n.jsxs("div", { className: "dfy-pop-head", children: [
          n.jsx("h3", { className: "dfy-pop-title", children: "模型设置" }),
          n.jsx("button", { type: "button", className: "dfy-pop-close", "aria-label": "关闭", onClick: () => setSettingsOpen(false), children: "×" }),
        ] }),
        n.jsx("div", { className: "dfy-pop-body", children: !paramSpec ? n.jsx("p", { className: "dfy-note", children: "正在读取这个模型的参数" }) : paramSpec.error ? n.jsx("p", { className: "dfy-error", children: paramSpec.error }) : n.jsxs("div", { children: [
          n.jsxs("div", { className: "dfy-param-head", children: [
            n.jsx("div", { className: "dfy-title", children: "参数" }),
            paramSpec.preset ? n.jsxs("select", { className: "dfy-select dfy-preset", "aria-label": "加载预设", value: "", onChange: (event) => { applyPreset(event.target.value); event.target.value = ""; }, children: [
              n.jsx("option", { value: "", children: "加载预设" }),
            ].concat(HUB_LLM_PRESETS.map((item) => n.jsx("option", { value: item.id, children: item.label }, item.id))) }) : null,
          ] }),
          rules.map((rule) => {
            const locked = !!rule.required || rule.name === "stop";
            return n.jsxs("div", { className: "dfy-param", children: [
              n.jsxs("div", { className: "dfy-param-name", children: [
                locked ? null : hubSwitch(rule.name in form.params, (on) => toggleParam(rule, on), rule.label),
                n.jsx("span", { className: "dfy-param-label", children: rule.label }),
                tip(rule.help),
              ] }),
              n.jsx("div", { className: "dfy-param-ctl" + (locked || rule.name in form.params ? "" : " is-off"), children: paramControl(rule, shownParam(rule)) }),
            ] }, rule.name);
          }),
        ] }) }),
      ] }),
    ] }) : null,
    n.jsx("div", { className: "dfy-split" }),
    n.jsxs("div", { className: "dfy-output", children: [
      n.jsxs("div", { className: "dfy-output-head", children: [
        n.jsxs("button", { type: "button", className: "dfy-fold", "aria-expanded": outputOpen, onClick: () => setOutputOpen(!outputOpen), children: [
          n.jsx("svg", { className: outputOpen ? "dfy-chev is-open" : "dfy-chev", width: 14, height: 14, viewBox: "0 0 16 16", "aria-hidden": true, children: n.jsx("path", { d: "M6 4l4 4-4 4", fill: "none", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round", strokeLinejoin: "round" }) }),
          "输出变量",
        ] }),
        n.jsxs("div", { className: "dfy-struct", children: [
          "结构化输出",
          tip("结构化输出是一项功能，可确保模型始终生成符合您提供的 JSON 模式的响应"),
          hubSwitch(form.structuredOn, (on) => set("structuredOn", on), "结构化输出"),
        ] }),
      ] }),
      outputOpen ? n.jsxs("div", { children: [
        n.jsxs("div", { className: "dfy-var", children: [n.jsx("b", { children: "text" }), n.jsx("span", { children: "string" }), n.jsx("span", { children: "生成内容" })] }),
        n.jsxs("div", { className: "dfy-var", children: [n.jsx("b", { children: "reasoning_content" }), n.jsx("span", { children: "string" }), n.jsx("span", { children: "推理内容" })] }),
        n.jsxs("div", { className: "dfy-var", children: [n.jsx("b", { children: "usage" }), n.jsx("span", { children: "object" }), n.jsx("span", { children: "模型用量信息" })] }),
      ] }) : null,
      form.structuredOn ? n.jsxs("div", { children: [
        n.jsxs("div", { className: "dfy-schema-head", children: [
          n.jsxs("div", { className: "dfy-code", children: ["structured_output", n.jsx("span", { children: "object" })] }),
          n.jsx("button", { type: "button", className: "dfy-secondary", onClick: openSchema, children: "配置" }),
        ] }),
        outputOpen && schemaNames.length ? schemaNames.map((name) => n.jsxs("div", { className: "dfy-var", children: [
          n.jsx("b", { children: name }),
          n.jsx("span", { children: (form.schema.properties[name] && form.schema.properties[name].type) || "string" }),
          (form.schema.required || []).indexOf(name) >= 0 ? n.jsx("span", { children: "必填" }) : null,
        ] }, name)) : null,
        outputOpen && !schemaNames.length ? n.jsx("button", { type: "button", className: "dfy-empty", onClick: openSchema, children: "结构化输出尚未配置" }) : null,
      ] }) : null,
      error && !schemaOpen ? n.jsx("p", { className: "dfy-error", children: error }) : null,
    ] }),
    n.jsxs("div", { className: "dfy-line dfy-foot", children: [
      n.jsx("span", { className: "dfy-line-label", children: "失败时重试" }),
      hubSwitch(onError === "retry", setRetry, "失败时重试"),
    ] }),
    n.jsxs("div", { className: "dfy-line dfy-foot", children: [
      n.jsxs("span", { className: "dfy-line-label", children: ["异常处理", tip("出错后的实际处理方式：终止流程或自动重试 2 次。")] }),
      n.jsxs("select", { className: "dfy-mini", "aria-label": "异常处理", value: onError === "retry" ? "retry" : "stop", onChange: (ev) => setRetry(ev.target.value === "retry"), children: [
        n.jsx("option", { value: "stop", children: "终止流程" }),
        n.jsx("option", { value: "retry", children: "失败时重试" }),
      ] }),
    ] }),
    n.jsxs("div", { className: "dfy-next", children: [
      n.jsx("div", { className: "dfy-title", children: "下一步" }),
      nextNodes.map((item) => n.jsx("div", { className: "dfy-next-item", children: item.title || "节点" }, item.id)),
      n.jsx("button", {
        ref: nextRef, type: "button", className: "dfy-next-add", "aria-expanded": nextOpen,
        onClick: () => {
          if (nextOpen) { setNextOpen(false); return; }
          closeMenus();
          setNextBox(place(nextRef));
          setNextOpen(true);
        },
        children: "添加此工作流程中的下一个节点",
      }),
    ] }),
    menu(nextOpen, nextBox, (flowTargets(node.id).length ? flowTargets(node.id) : []).map((item) => n.jsx("button", {
      type: "button", className: "dfy-menu-item",
      onClick: () => { window.__hubConnectNode(node.id, item.id).then(() => { setNextOpen(false); }).catch((err) => setError(err.message || "没有连上")); },
      children: item.title || "节点",
    }, item.id)).concat(flowTargets(node.id).length ? [] : [n.jsx("div", { className: "dfy-menu-empty", children: "画布上还没有可以连接的节点。" })])),
        schemaOpen ? n.jsx("div", { className: "dfy-dialog-mask", children: n.jsxs("div", { className: "dfy-dialog", role: "dialog", "aria-label": "结构化输出 Schema", children: [
      n.jsxs("div", { className: "dfy-dialog-head", children: [
        n.jsx("div", { className: "dfy-dialog-title", children: "结构化输出 Schema" }),
        n.jsx("button", { type: "button", className: "dfy-ghost", onClick: () => { setSchemaOpen(false); setError(""); }, children: "关闭" }),
      ] }),
      n.jsxs("div", { className: "dfy-tabs", children: [
        n.jsx("button", { type: "button", className: schemaView === "visualEditor" ? "dfy-primary" : "dfy-secondary", onClick: () => switchSchemaView("visualEditor"), children: "Visual Editor" }),
        n.jsx("button", { type: "button", className: schemaView === "jsonSchema" ? "dfy-primary" : "dfy-secondary", onClick: () => switchSchemaView("jsonSchema"), children: "JSON Schema" }),
        n.jsx("button", { type: "button", className: "dfy-secondary", onClick: () => setImportOn(!importOn), children: "从 JSON 导入" }),
      ] }),
      importOn ? n.jsxs("div", { style: { marginTop: 12 }, children: [
        n.jsx("textarea", { className: "dfy-text", "aria-label": "导入 JSON", placeholder: "粘贴一个 JSON 对象，或一份 JSON Schema", value: importText, onChange: (event) => setImportText(event.target.value) }),
        n.jsx("button", { type: "button", className: "dfy-secondary", style: { marginTop: 8 }, onClick: applyImport, children: "应用" }),
      ] }) : null,
      schemaView === "visualEditor" ? n.jsxs("div", { style: { marginTop: 12 }, children: [
        draftFields.map((fieldItem, index) => n.jsxs("div", { className: "dfy-schema-row", children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "字段名", placeholder: "字段名", value: fieldItem.name, onChange: (event) => { const next = draftFields.slice(); next[index] = { ...fieldItem, name: event.target.value }; setDraftFields(next); } }),
          n.jsxs("select", { className: "dfy-select", "aria-label": "字段类型", value: fieldItem.type, onChange: (event) => { const next = draftFields.slice(); next[index] = { ...fieldItem, type: event.target.value }; setDraftFields(next); }, children: HUB_SCHEMA_TYPES.map((item) => n.jsx("option", { value: item, children: item }, item)) }),
          n.jsx("input", { className: "dfy-input", "aria-label": "添加描述", placeholder: "添加描述", value: fieldItem.description, onChange: (event) => { const next = draftFields.slice(); next[index] = { ...fieldItem, description: event.target.value }; setDraftFields(next); } }),
          n.jsxs("label", { className: "dfy-param-label", style: { display: "flex", alignItems: "center", gap: 4 }, children: [n.jsx("input", { type: "checkbox", checked: !!fieldItem.required, onChange: (event) => { const next = draftFields.slice(); next[index] = { ...fieldItem, required: event.target.checked }; setDraftFields(next); } }), "必填"] }),
          n.jsx("button", { type: "button", className: "dfy-ghost", onClick: () => setDraftFields(draftFields.filter((_, at) => at !== index)), children: "删除" }),
          n.jsx("input", { className: "dfy-input", "aria-label": "枚举", placeholder: "枚举，用顿号分开", value: fieldItem.enumText, style: { gridColumn: "1 / -1" }, onChange: (event) => { const next = draftFields.slice(); next[index] = { ...fieldItem, enumText: event.target.value }; setDraftFields(next); } }),
        ] }, "field" + index)),
        n.jsx("button", { type: "button", className: "dfy-ghost", onClick: () => setDraftFields(draftFields.concat([{ name: "", type: "string", description: "", required: false, enumText: "", raw: null }])), children: "添加字段" }),
      ] }) : n.jsx("textarea", { className: "dfy-text", "aria-label": "JSON Schema", style: { minHeight: 220, marginTop: 12, fontFamily: "ui-monospace, SFMono-Regular, monospace" }, value: schemaText, onChange: (event) => setSchemaText(event.target.value) }),
      error ? n.jsx("p", { className: "dfy-error", children: error }) : null,
      n.jsx("div", { className: "dfy-actions", children: n.jsx("button", { type: "button", className: "dfy-primary", onClick: applySchema, children: "保存" }) }),
    ] }) }) : null,
  ] });
}
window.HubStartPanel = HubStartPanel;
window.HubNotePanel = HubNotePanel;
// 常用节点（指定回复、条件分支、知识检索等）共用的配置面板。配置自动保存，出口连线按真实的 sourceHandle 写进流程。
const HUB_OWN_PANEL = {
  reply: "指定回复", branch: "条件分支", knowledge: "知识检索", classify: "问题分类", extract: "信息提取",
  rewrite: "问题优化", agent: "Agent", text_join: "文本拼接", assigner: "变量赋值", list_op: "列表操作",
  aggregator: "变量聚合", http: "HTTP 请求", code: "代码", tool: "调用工具", subapp: "子应用",
  export: "导出文件", iteration: "迭代", loop: "循环", form: "表单输入", choice: "用户选择",
  handoff: "转人工", doc_parse: "文档解析", end: "结束",
};
const HUB_NO_TRY = { end: 1, form: 1, choice: 1, loop: 1, iteration: 1 };
const HUB_FORM_TYPES = [
  ["text", "单行文本"], ["textarea", "多行文本"], ["select", "单选下拉"],
  ["multiselect", "多选"], ["number", "数字"], ["checkbox", "勾选框"],
];
const HUB_OPS = [
  ["eq", "等于"], ["ne", "不等于"], ["contains", "包含"], ["not_contains", "不包含"], ["starts_with", "开头是"],
  ["gt", "大于"], ["gte", "大于等于"], ["lt", "小于"], ["lte", "小于等于"], ["empty", "为空"], ["not_empty", "不为空"],
];
window.__hubOwnPanel = (node) => !!(node && node.data && HUB_OWN_PANEL[node.data.hubType]);

function hubOutletsOf(type, config) {
  config = config || {};
  if (type === "branch") return (config.conditions || []).map((item) => ({ id: item.id, label: item.label || "条件" })).concat([{ id: "else", label: "否则" }]);
  if (type === "loop") return [{ id: "body", label: "循环体" }, { id: "done", label: "完成后" }];
  if (type === "iteration") return [{ id: "body", label: "迭代体" }, { id: "done", label: "完成后" }];
  if (type === "choice") return (config.options || []).map((item) => ({ id: item.id, label: item.label || "选项" }));
  if (type === "classify") return (config.categories || []).map((item) => ({ id: item.id, label: item.label || "分类" }));
  if (type === "handoff" || type === "end") return [];
  return [{ id: "out", label: "下一步" }];
}

function HubNodePanel({ node }) {
  const type = (node.data || {}).hubType;
  const [cfg, setCfg] = k.useState(null);
  const [title, setTitle] = k.useState((node.data && node.data.title) || "");
  const [desc, setDesc] = k.useState("");
  const [onError, setOnError] = k.useState("stop");
  const [error, setError] = k.useState("");
  const [lists, setLists] = k.useState({ kbs: [], tools: [], models: [], apps: [] });
  const [subappFields, setSubappFields] = k.useState([]);
  const [newGlobalKey, setNewGlobalKey] = k.useState("");
  const [newGlobalVal, setNewGlobalVal] = k.useState("");
  const [codeOutputsText, setCodeOutputsText] = k.useState("");
  const [, setTick] = k.useState(0);
  const skipSave = k.useRef(true);
  const saveRef = k.useRef(null);
  k.useEffect(() => {
    let alive = true;
    const app = window.__hubFlowApp;
    if (!app) return undefined;
    skipSave.current = true;
    hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft").then((loaded) => {
      if (!alive) return;
      const flow = (loaded.draft || {}).flow || {};
      const found = (flow.nodes || []).find((item) => item.id === node.id);
      if (!found) { setError("这一步还没写进已保存的流程"); return; }
      window.__hubDraftFlow = window.__hubDraftFlow || {};
      window.__hubDraftFlow[app.id] = flow;
      setTitle(found.title || "");
      setDesc(found.desc || "");
      setOnError(found.onError === "retry" ? "retry" : "stop");
      setCfg(found.config || {});
      if (type === "code") setCodeOutputsText(((found.config || {}).outputs || ["结果"]).join("、"));
    }).catch((err) => { if (alive) setError(err.message || "读不到这一步"); });
    Promise.all([hubTry("/knowledge-bases"), hubTry("/tools"), hubModels(), hubTry("/apps")]).then(([kbRes, toolRes, models, appRes]) => {
      if (!alive) return;
      setLists({
        kbs: kbRes.ok && Array.isArray(kbRes.data) ? kbRes.data : [],
        tools: toolRes.ok && Array.isArray(toolRes.data) ? toolRes.data.filter((item) => item.enabled !== false) : [],
        models: models || [],
        apps: appRes.ok && Array.isArray(appRes.data) ? appRes.data.filter((item) => item.status === "published" && item.id !== app.id) : [],
      });
    });
    return () => { alive = false; };
  }, [node.id]);
  const watchedSubapp = type === "subapp" && cfg ? (cfg.appId || "") : "";
  k.useEffect(() => {
    if (!watchedSubapp) { setSubappFields([]); return undefined; }
    let alive = true;
    hubTry("/apps/" + encodeURIComponent(watchedSubapp)).then((res) => {
      if (!alive) return;
      const fields = res.ok && res.data && res.data.draft && Array.isArray(res.data.draft.fields) ? res.data.draft.fields : [];
      setSubappFields(fields);
    });
    return () => { alive = false; };
  }, [watchedSubapp]);
  k.useEffect(() => {
    if (!cfg) return undefined;
    if (skipSave.current) { skipSave.current = false; return undefined; }
    const timer = setTimeout(() => { if (saveRef.current) saveRef.current(); }, 400);
    return () => clearTimeout(timer);
  }, [cfg]);
  if (!cfg) return n.jsx("p", { className: error ? "" : "faint", style: error ? { color: "#b42318" } : undefined, children: error || "正在读取…" });
  const set = (key, value) => setCfg({ ...cfg, [key]: value });
  const patchAt = (key, index, patch) => {
    const next = (cfg[key] || []).slice();
    next[index] = { ...next[index], ...patch };
    set(key, next);
  };
  const removeAt = (key, index) => set(key, (cfg[key] || []).filter((_, at) => at !== index));
  const push = (key, item) => set(key, (cfg[key] || []).concat([item]));
  const cleanConfig = (raw) => {
    if (type === "assigner") {
      return { ...raw, assignments: (raw.assignments || []).filter((item) => item && String(item.key || "").trim()) };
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
      return { ...raw, fields: (raw.fields || []).filter((item) => item && String(item.key || "").trim()) };
    }
    if (type === "form") {
      return {
        ...raw,
        fields: (raw.fields || []).filter((item) => item && String(item.key || "").trim()).map((item) => ({
          key: String(item.key).trim(),
          label: String(item.label || item.key).trim().slice(0, 20),
          type: item.type || "text",
          required: !!item.required,
          placeholder: String(item.placeholder || "").slice(0, 60),
          options: item.type === "select" || item.type === "multiselect" ? (item.options || []).filter(Boolean) : [],
        })),
      };
    }
    if (type === "loop" && raw.mode === "condition") {
      return { ...raw, variables: (raw.variables || []).filter((item) => item && String(item.key || "").trim()) };
    }
    return raw;
  };
  saveRef.current = () => {
    setError("");
    const config = cleanConfig(cfg);
    const handles = hubOutletsOf(type, config).map((item) => item.id);
    window.__hubUpdateNode(node.id, (item, flow) => {
      item.config = config;
      flow.edges = (flow.edges || []).filter((edge) => edge.source !== node.id || handles.indexOf(edge.sourceHandle || "out") >= 0);
    }).then(() => setTick((value) => value + 1)).catch((err) => setError(err.message || "没有保存"));
  };
  const choices = hubVarChoices(node.id).filter((item) => item.value !== "{{上下文}}");
  const varPick = (onPick) => n.jsxs("select", {
    className: "dfy-select dfy-select-ghost", "aria-label": "插入变量", value: "",
    onChange: (event) => { if (event.target.value) onPick(event.target.value); event.target.value = ""; },
    children: [n.jsx("option", { value: "", children: "插入变量" })].concat(choices.map((item) => n.jsx("option", { value: item.value, children: item.label }, item.value))),
  });
  const field = (label, body, ops) => n.jsxs("section", { className: "dfy-field", children: [
    n.jsxs("div", { className: "dfy-field-head", children: [n.jsx("div", { className: "dfy-title", children: label }), ops || null] }),
    body ? n.jsx("div", { className: "dfy-field-body", children: body }) : null,
  ] });
  const area = (label, key, rows) => field(label, n.jsx("textarea", {
    className: "dfy-text", "aria-label": label, style: { minHeight: rows || 90 }, value: cfg[key] || "",
    onChange: (event) => set(key, event.target.value),
  }), varPick((value) => set(key, (cfg[key] || "") + value)));
  const line = (label, key, placeholder) => field(label, n.jsx("input", {
    className: "dfy-input", "aria-label": label, placeholder: placeholder || "", value: cfg[key] == null ? "" : cfg[key],
    onChange: (event) => set(key, event.target.value),
  }), varPick((value) => set(key, (cfg[key] || "") + value)));
  const pick = (label, key, options, fallback) => field(label, n.jsx("select", {
    className: "dfy-select", "aria-label": label, value: cfg[key] || fallback,
    onChange: (event) => set(key, event.target.value),
    children: options.map((item) => n.jsx("option", { value: item[0], children: item[1] }, item[0])),
  }));
  const num = (label, key, fallback, min, max, step) => field(label, n.jsx("input", {
    className: "dfy-input", type: "number", "aria-label": label, min: min, max: max, step: step || 1,
    value: cfg[key] == null ? fallback : cfg[key],
    onChange: (event) => { const value = Number(event.target.value); set(key, Number.isFinite(value) ? value : fallback); },
  }));
  const check = (label, key) => n.jsxs("label", { style: { display: "flex", gap: 8, alignItems: "center", margin: "8px 0" }, children: [
    n.jsx("input", { type: "checkbox", checked: !!cfg[key], onChange: (event) => set(key, event.target.checked) }), label,
  ] });
  const modelPick = () => field("模型", n.jsxs("select", {
    className: "dfy-select", "aria-label": "模型", value: cfg.modelConfigId || "",
    onChange: (event) => set("modelConfigId", event.target.value || null),
    children: [n.jsx("option", { value: "", children: "默认模型" })].concat(lists.models.map((item) => n.jsx("option", { value: item.id, children: item.displayName }, item.id))),
  }));
  const addButton = (label, onClick) => n.jsx("button", { type: "button", className: "dfy-add", onClick: onClick, children: label });
  const dropButton = (onClick) => n.jsx("button", { type: "button", className: "dfy-ghost", "aria-label": "删除", onClick: onClick, children: "删除" });
  const rowStyle = { display: "grid", gap: 6, padding: "8px 0", borderBottom: "1px solid var(--border)" };

  const conditionBlock = (item, index) => n.jsxs("div", { style: rowStyle, "data-condition": item.id, children: [
    n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
      n.jsx("input", { className: "dfy-input", "aria-label": "条件名称", value: item.label, onChange: (event) => patchAt("conditions", index, { label: event.target.value }) }),
      n.jsxs("select", { className: "dfy-select", "aria-label": "满足方式", value: item.match || "all", onChange: (event) => patchAt("conditions", index, { match: event.target.value }), children: [
        n.jsx("option", { value: "all", children: "全部满足" }), n.jsx("option", { value: "any", children: "任一满足" }),
      ] }),
      dropButton(() => removeAt("conditions", index)),
    ] }),
    (item.rules || []).map((rule, at) => {
      const writeRule = (patch) => patchAt("conditions", index, { rules: item.rules.map((one, i) => (i === at ? { ...one, ...patch } : one)) });
      return n.jsxs("div", { style: { display: "grid", gap: 4 }, children: [
        n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "判断的变量", placeholder: "{{开始.用户问题}}", value: rule.left || "", onChange: (event) => writeRule({ left: event.target.value }) }),
          varPick((value) => writeRule({ left: (rule.left || "") + value })),
        ] }),
        n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsx("select", { className: "dfy-select", "aria-label": "比较方式", value: rule.op || "eq", onChange: (event) => writeRule({ op: event.target.value }), children: HUB_OPS.map((op) => n.jsx("option", { value: op[0], children: op[1] }, op[0])) }),
          rule.op === "empty" || rule.op === "not_empty" ? null : n.jsx("input", { className: "dfy-input", "aria-label": "比较的值", placeholder: "值", value: rule.right || "", onChange: (event) => writeRule({ right: event.target.value }) }),
          dropButton(() => patchAt("conditions", index, { rules: item.rules.filter((_, i) => i !== at) })),
        ] }),
      ] }, at);
    }),
    addButton("添加条件", () => patchAt("conditions", index, { rules: (item.rules || []).concat([{ left: "", op: "contains", right: "" }]) })),
  ] }, item.id);

  const labelList = (key, label, noun, extra) => field(label, n.jsxs("div", { children: [
    (cfg[key] || []).map((item, index) => n.jsxs("div", { style: { display: "flex", gap: 6, marginBottom: 6 }, children: [
      n.jsx("input", { className: "dfy-input", "aria-label": noun + "名称", value: item.label || "", maxLength: 20, onChange: (event) => patchAt(key, index, { label: event.target.value }) }),
      extra ? extra(item, index) : null,
      dropButton(() => removeAt(key, index)),
    ] }, item.id)),
    addButton("添加" + noun, () => push(key, { id: hubId("c"), label: noun + " " + ((cfg[key] || []).length + 1) })),
  ] }));

  const body = [];
  if (type === "reply") body.push(area("回复内容", "content", 140));
  if (type === "branch") {
    body.push(field("条件", n.jsxs("div", { children: [
      (cfg.conditions || []).map(conditionBlock),
      addButton("添加分支", () => push("conditions", { id: hubId("c"), label: "条件 " + ((cfg.conditions || []).length + 1), match: "all", rules: [{ left: "", op: "contains", right: "" }] })),
    ] })));
  }
  if (type === "knowledge") {
    const picked = cfg.knowledgeBaseIds || [];
    body.push(field("知识库", lists.kbs.length ? lists.kbs.map((kb) => n.jsxs("label", { style: { display: "flex", gap: 8, alignItems: "center", margin: "4px 0" }, children: [
      n.jsx("input", { type: "checkbox", "aria-label": kb.name, checked: picked.indexOf(kb.id) >= 0, onChange: (event) => set("knowledgeBaseIds", event.target.checked ? picked.concat([kb.id]) : picked.filter((id) => id !== kb.id)) }), kb.name,
    ] }, kb.id)) : n.jsx("p", { className: "faint", children: "还没有可用的知识库" })));
    body.push(line("查询变量", "query", "{{开始.用户问题}}"));
    body.push(pick("检索方式", "mode", [["hybrid", "混合检索"], ["semantic", "向量检索"], ["keyword", "关键词检索"]], "hybrid"));
    body.push(num("返回条数", "topK", 5, 1, 20));
    body.push(num("相关度下限", "threshold", 0, 0, 1, 0.05));
  }
  if (type === "classify") {
    body.push(modelPick());
    body.push(line("输入变量", "input", "{{开始.用户问题}}"));
    body.push(labelList("categories", "分类", "分类", (item, index) => n.jsx("input", {
      className: "dfy-input", "aria-label": "分类说明", placeholder: "说明（可选）", value: item.hint || "",
      onChange: (event) => patchAt("categories", index, { hint: event.target.value }),
    })));
  }
  if (type === "extract") {
    body.push(modelPick());
    body.push(area("输入文本", "input", 80));
    body.push(field("提取字段", n.jsxs("div", { children: [
      (cfg.fields || []).map((item, index) => n.jsxs("div", { style: { display: "flex", gap: 6, marginBottom: 6 }, children: [
        n.jsx("input", { className: "dfy-input", "aria-label": "字段名", placeholder: "字段名", value: item.key || "", onChange: (event) => patchAt("fields", index, { key: event.target.value }) }),
        n.jsx("select", { className: "dfy-select", style: { width: 92, flex: "0 0 auto" }, "aria-label": "提取类型", value: item.type || "string", onChange: (event) => patchAt("fields", index, { type: event.target.value }), children: HUB_SCHEMA_TYPES.map((t) => n.jsx("option", { value: t, children: t }, t)) }),
        n.jsx("input", { className: "dfy-input", "aria-label": "提取说明", placeholder: "说明", value: item.hint || "", onChange: (event) => patchAt("fields", index, { hint: event.target.value }) }),
        dropButton(() => removeAt("fields", index)),
      ] }, index)),
      addButton("添加字段", () => {
        const used = (cfg.fields || []).map((item) => item.key);
        let at = used.length + 1;
        while (used.indexOf("字段" + at) >= 0) at += 1;
        push("fields", { key: "字段" + at, type: "string", hint: "" });
      }),
    ] })));
  }
  if (type === "rewrite") {
    body.push(modelPick());
    body.push(line("当前问题", "query", "{{开始.用户问题}}"));
    body.push(check("携带历史对话", "useHistory"));
    if (cfg.useHistory !== false) body.push(num("历史轮数", "historyTurns", 6, 1, 20));
    body.push(area("改写提示词", "prompt", 90));
  }
  if (type === "subapp") {
    body.push(field("已发布子应用", n.jsxs("select", {
      className: "dfy-select", "aria-label": "已发布子应用", value: cfg.appId || "",
      onChange: (event) => setCfg({ ...cfg, appId: event.target.value || null, fields: {} }),
      children: [n.jsx("option", { value: "", children: "选择已发布应用" })].concat(
        (lists.apps || []).map((item) => n.jsx("option", { value: item.id, children: item.name }, item.id))
      ),
    })));
    body.push(line("输入问题", "question", "{{开始.用户问题}}"));
    subappFields.forEach((f) => {
      const fMap = cfg.fields || {};
      body.push(field((f.label || f.key) + (f.required ? " *" : ""), n.jsx("input", {
        className: "dfy-input", "aria-label": "子应用字段 " + f.key, placeholder: f.placeholder || f.key, value: fMap[f.key] || "",
        onChange: (event) => set("fields", { ...fMap, [f.key]: event.target.value }),
      }), varPick((value) => set("fields", { ...fMap, [f.key]: (fMap[f.key] || "") + value }))));
    });
  }
  if (type === "export") {
    body.push(pick("文件格式", "format", [["docx", "Word (.docx)"], ["pdf", "PDF (.pdf)"], ["xlsx", "Excel (.xlsx)"]], "docx"));
    body.push(pick("文档模板", "template", [["report", "报告模板（标题+正文）"], ["table", "表格汇总模板"], ["plain", "简洁正文模板"]], "report"));
    body.push(line("文档标题", "title", "选填，可引用变量"));
    body.push(area("导出内容", "content", 120));
    body.push(line("文件名", "filename", "导出文档"));
  }
  if (type === "agent") {
    const pickedTools = cfg.toolIds || [];
    body.push(modelPick());
    body.push(area("系统指令", "instruction", 80));
    body.push(area("查询内容", "query", 70));
    body.push(field("可用工具", lists.tools.length ? lists.tools.map((tool) => n.jsxs("label", { style: { display: "flex", gap: 8, alignItems: "center", margin: "4px 0" }, children: [
      n.jsx("input", { type: "checkbox", "aria-label": "工具 " + tool.name, checked: pickedTools.indexOf(tool.id) >= 0, onChange: (event) => set("toolIds", event.target.checked ? pickedTools.concat([tool.id]) : pickedTools.filter((id) => id !== tool.id)) }),
      tool.name,
    ] }, tool.id)) : n.jsx("p", { className: "faint", children: "工具库里还没有启用的工具" })));
    body.push(num("最大推理步数", "maxSteps", 5, 1, 20));
  }
  if (type === "text_join") body.push(area("拼接模板", "template", 140));
  if (type === "assigner") {
    const allGlobals = ((window.__hubDraftFlow && window.__hubFlowApp && (window.__hubDraftFlow[window.__hubFlowApp.id] || {}).settings) || {}).variables || [];
    const globals = allGlobals.filter((item) => item.valueType !== "llm");
    const addGlobal = () => {
      const key = newGlobalKey.trim();
      if (!key) return;
      setError("");
      hubMutateFlow((f) => {
        f.settings = f.settings || { variables: [] };
        f.settings.variables = f.settings.variables || [];
        if (f.settings.variables.some((v) => v.key === key)) throw new Error("已经有同名的全局变量");
        f.settings.variables.push({ key, label: key, valueType: "text", defaultValue: newGlobalVal });
      }).then(() => { setNewGlobalKey(""); setNewGlobalVal(""); setTick((v) => v + 1); }).catch((err) => setError(err.message || "没有添加全局变量"));
    };
    const dropGlobal = (key) => {
      setError("");
      hubMutateFlow((f) => {
        f.settings = f.settings || { variables: [] };
        f.settings.variables = (f.settings.variables || []).filter((v) => v.key !== key);
      }).then(() => setTick((v) => v + 1)).catch((err) => setError(err.message || "没有删除全局变量"));
    };
    body.push(field("全局变量", n.jsxs("div", { children: [
      globals.map((one) => n.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center", marginBottom: 4 }, children: [
        n.jsx("span", { className: "dfy-badge", children: one.key }),
        n.jsx("span", { className: "faint", style: { flex: 1, fontSize: 12 }, children: one.defaultValue ? ("默认：" + one.defaultValue) : "默认为空" }),
        dropButton(() => dropGlobal(one.key)),
      ] }, one.key)),
      n.jsxs("div", { style: { display: "flex", gap: 6, marginTop: 6 }, children: [
        n.jsx("input", { className: "dfy-input", "aria-label": "新全局变量名", placeholder: "变量名", value: newGlobalKey, onChange: (event) => setNewGlobalKey(event.target.value) }),
        n.jsx("input", { className: "dfy-input", "aria-label": "全局变量默认值", placeholder: "默认值", value: newGlobalVal, onChange: (event) => setNewGlobalVal(event.target.value) }),
        n.jsx("button", { type: "button", className: "dfy-secondary", onClick: addGlobal, children: "添加变量" }),
      ] }),
    ] })));
    body.push(field("赋值", n.jsxs("div", { children: [
      (cfg.assignments || []).map((item, index) => n.jsxs("div", { style: rowStyle, children: [
        n.jsxs("select", { className: "dfy-select", "aria-label": "全局变量", value: item.key || "", onChange: (event) => patchAt("assignments", index, { key: event.target.value }), children: [n.jsx("option", { value: "", children: "选择全局变量" })].concat(globals.map((one) => n.jsx("option", { value: one.key, children: one.label || one.key }, one.key))) }),
        n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "新值", placeholder: "新值", value: item.value || "", onChange: (event) => patchAt("assignments", index, { value: event.target.value }) }),
          varPick((value) => patchAt("assignments", index, { value: (item.value || "") + value })),
          dropButton(() => removeAt("assignments", index)),
        ] }),
      ] }, index)),
      globals.length ? addButton("添加赋值", () => push("assignments", { key: globals[0].key, value: "" })) : n.jsx("p", { className: "faint", children: "先在上方添加一个全局变量" }),
    ] })));
  }
  if (type === "list_op") {
    body.push(line("列表变量", "source", "{{节点.结果}}"));
    body.push(line("只保留包含", "contains", "留空表示不筛选"));
    body.push(pick("排序", "sort", [["none", "不排序"], ["asc", "升序"], ["desc", "降序"]], "none"));
    body.push(num("只取前几条", "take", 0, 0, 100));
    body.push(pick("取哪几项", "pick", [["all", "全部"], ["first", "第一项"], ["last", "最后一项"]], "all"));
  }
  if (type === "aggregator") {
    body.push(field("分组", n.jsxs("div", { children: [
      (cfg.groups || []).map((group, index) => n.jsxs("div", { style: rowStyle, children: [
        n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "输出字段名", placeholder: "输出字段名", value: group.name || "", onChange: (event) => patchAt("groups", index, { name: event.target.value }) }),
          dropButton(() => removeAt("groups", index)),
        ] }),
        (group.variables || []).map((variable, at) => n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsxs("select", { className: "dfy-select", "aria-label": "聚合的变量", value: variable, onChange: (event) => patchAt("groups", index, { variables: group.variables.map((one, i) => (i === at ? event.target.value : one)) }), children: [n.jsx("option", { value: "", children: "选择变量" })].concat(choices.map((item) => n.jsx("option", { value: item.value, children: item.label }, item.value))) }),
          dropButton(() => patchAt("groups", index, { variables: group.variables.filter((_, i) => i !== at) })),
        ] }, at)),
        addButton("添加变量", () => patchAt("groups", index, { variables: (group.variables || []).concat([""]) })),
      ] }, index)),
      addButton("添加分组", () => {
        const used = (cfg.groups || []).map((g) => g.name);
        let at = used.length + 1;
        while (used.indexOf("结果" + at) >= 0) at += 1;
        push("groups", { name: "结果" + at, variables: [] });
      }),
    ] })));
  }
  if (type === "http") {
    body.push(pick("请求方法", "method", ["GET", "POST", "PUT", "PATCH", "DELETE"].map((item) => [item, item]), "GET"));
    body.push(line("请求地址", "url", "https://"));
    body.push(area("请求头", "headers", 60));
    body.push(area("请求正文", "body", 80));
    body.push(num("超时秒数", "timeout", 30, 1, 60));
  }
  if (type === "code") {
    const renameInput = (oldName, raw) => {
      const nextName = String(raw || "").trim();
      if (!nextName || nextName === oldName || (cfg.inputs && nextName in cfg.inputs)) return;
      const next = {};
      Object.keys(cfg.inputs || {}).forEach((kName) => { next[kName === oldName ? nextName : kName] = cfg.inputs[kName]; });
      set("inputs", next);
    };
    body.push(field("输入变量", n.jsxs("div", { children: [
      Object.keys(cfg.inputs || {}).map((name) => n.jsxs("div", { style: { display: "flex", gap: 6, marginBottom: 6 }, children: [
        n.jsx("input", { className: "dfy-input", style: { width: 92, flex: "0 0 auto" }, "aria-label": "输入参数名 " + name, defaultValue: name, onBlur: (event) => renameInput(name, event.target.value) }),
        n.jsxs("select", { className: "dfy-select", "aria-label": "来源变量 " + name, value: cfg.inputs[name], onChange: (event) => set("inputs", { ...cfg.inputs, [name]: event.target.value }), children: [n.jsx("option", { value: "", children: "选择变量" })].concat(choices.map((item) => n.jsx("option", { value: item.value, children: item.label }, item.value))) }),
        dropButton(() => { const next = { ...cfg.inputs }; delete next[name]; set("inputs", next); }),
      ] }, name)),
      addButton("添加输入", () => {
        const names = Object.keys(cfg.inputs || {});
        let at = names.length + 1;
        while (names.indexOf("arg" + at) >= 0) at += 1;
        set("inputs", { ...(cfg.inputs || {}), ["arg" + at]: "" });
      }),
    ] })));
    body.push(field("代码", n.jsx("textarea", { className: "dfy-text", "aria-label": "代码", style: { minHeight: 180, fontFamily: "ui-monospace, SFMono-Regular, monospace" }, value: cfg.code || "", onChange: (event) => set("code", event.target.value) })));
    body.push(field("输出字段", n.jsx("input", {
      className: "dfy-input", "aria-label": "输出字段", placeholder: "用顿号分开", value: codeOutputsText,
      onChange: (event) => {
        const raw = event.target.value;
        setCodeOutputsText(raw);
        const list = raw.split(/[、,，\s]+/).filter(Boolean);
        if (list.length) set("outputs", list);
      },
    })));
  }
  if (type === "tool") {
    const tool = lists.tools.find((item) => item.id === cfg.toolId);
    body.push(field("工具", n.jsxs("select", {
      className: "dfy-select", "aria-label": "工具", value: cfg.toolId || "",
      onChange: (event) => setCfg({ ...cfg, toolId: event.target.value || null, args: {} }),
      children: [n.jsx("option", { value: "", children: "选择工具" })].concat(lists.tools.map((item) => n.jsx("option", { value: item.id, children: item.name }, item.id))),
    })));
    ((tool && tool.parameters) || []).forEach((param) => {
      const args = cfg.args || {};
      body.push(field(param.name + (param.required ? " *" : ""), n.jsx("input", {
        className: "dfy-input", "aria-label": "参数 " + param.name, placeholder: param.description || "", value: args[param.name] || "",
        onChange: (event) => set("args", { ...args, [param.name]: event.target.value }),
      }), varPick((value) => set("args", { ...args, [param.name]: (args[param.name] || "") + value }))));
    });
    body.push(check("执行前需要用户确认", "confirm"));
  }
  if (type === "iteration") {
    body.push(line("输入数组", "source", "{{节点.items}}"));
    body.push(line("收集字段", "outputVar", "{{体节点.文本}}"));
    body.push(num("最多处理几项", "maxItems", 30, 1, 30));
  }
  if (type === "loop") {
    const mode = cfg.mode === "condition" ? "condition" : "items";
    body.push(pick("循环方式", "mode", [["condition", "按条件循环"], ["items", "按列表逐项处理（旧版兼容）"]], mode));
    if (mode === "condition") {
      body.push(field("循环变量", n.jsxs("div", { children: [
        (cfg.variables || []).map((item, index) => n.jsxs("div", { style: rowStyle, children: [
          n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
            n.jsx("input", { className: "dfy-input", "aria-label": "变量名", placeholder: "变量名（如 count）", value: item.key || "", onChange: (event) => patchAt("variables", index, { key: event.target.value }) }),
            n.jsx("input", { className: "dfy-input", "aria-label": "初始值", placeholder: "初始值", value: item.initialValue == null ? "" : item.initialValue, onChange: (event) => patchAt("variables", index, { initialValue: event.target.value }) }),
            dropButton(() => removeAt("variables", index)),
          ] }),
          n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
            n.jsxs("select", { className: "dfy-select", "aria-label": "更新方式", value: item.updateMode || "set", onChange: (event) => patchAt("variables", index, { updateMode: event.target.value }), children: [
              n.jsx("option", { value: "inc", children: "每轮累加" }), n.jsx("option", { value: "set", children: "每轮设为" }),
            ] }),
            n.jsx("input", { className: "dfy-input", "aria-label": "更新值", placeholder: item.updateMode === "inc" ? "1" : "{{节点.字段}}", value: item.updateValue == null ? "" : item.updateValue, onChange: (event) => patchAt("variables", index, { updateValue: event.target.value }) }),
            varPick((value) => patchAt("variables", index, { updateValue: (item.updateValue || "") + value })),
          ] }),
        ] }, index)),
        addButton("添加循环变量", () => {
          const used = (cfg.variables || []).map((v) => v.key);
          let at = used.length + 1;
          while (used.indexOf("v" + at) >= 0) at += 1;
          push("variables", { key: "v" + at, initialValue: "0", updateMode: "inc", updateValue: "1" });
        }),
      ] })));
      body.push(field("终止条件", n.jsxs("div", { children: [
        n.jsxs("select", { className: "dfy-select", style: { marginBottom: 6 }, "aria-label": "终止满足方式", value: cfg.breakMatch || "all", onChange: (event) => set("breakMatch", event.target.value), children: [
          n.jsx("option", { value: "all", children: "全部满足时退出" }), n.jsx("option", { value: "any", children: "任一满足时退出" }),
        ] }),
        (cfg.breakConditions || []).map((rule, at) => n.jsxs("div", { style: rowStyle, children: [
          n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
            n.jsx("input", { className: "dfy-input", "aria-label": "终止判断变量", placeholder: "{{循环.count}}", value: rule.left || "", onChange: (event) => patchAt("breakConditions", at, { left: event.target.value }) }),
            varPick((value) => patchAt("breakConditions", at, { left: (rule.left || "") + value })),
          ] }),
          n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
            n.jsx("select", { className: "dfy-select", "aria-label": "终止比较方式", value: rule.op || "gte", onChange: (event) => patchAt("breakConditions", at, { op: event.target.value }), children: HUB_OPS.map((op) => n.jsx("option", { value: op[0], children: op[1] }, op[0])) }),
            rule.op === "empty" || rule.op === "not_empty" ? null : n.jsx("input", { className: "dfy-input", "aria-label": "终止比较值", placeholder: "3", value: rule.right || "", onChange: (event) => patchAt("breakConditions", at, { right: event.target.value }) }),
            dropButton(() => removeAt("breakConditions", at)),
          ] }),
        ] }, at)),
        addButton("添加终止条件", () => push("breakConditions", { left: "", op: "gte", right: "" })),
      ] })));
      body.push(num("最大次数", "maxIterations", 10, 1, 30));
    } else {
      body.push(area("循环内容", "source", 70));
      body.push(pick("拆分方式", "split", [["files", "按上传文件"], ["lines", "按行"], ["blocks", "按空行分段"], ["separator", "按分隔符"], ["json", "JSON 数组"]], "lines"));
      if (cfg.split === "separator") body.push(line("分隔符", "separator", ""));
      body.push(num("最多处理几项", "maxItems", 10, 1, 30));
      body.push(area("每项收集的内容", "collect", 70));
    }
  }
  if (type === "form") {
    body.push(area("提示语", "prompt", 70));
    body.push(field("表单字段", n.jsxs("div", { children: [
      (cfg.fields || []).map((item, index) => n.jsxs("div", { style: rowStyle, children: [
        n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "字段名", placeholder: "字段名（如 reason）", value: item.key || "", onChange: (event) => patchAt("fields", index, { key: event.target.value }) }),
          n.jsx("input", { className: "dfy-input", "aria-label": "显示名", placeholder: "显示名", value: item.label || "", maxLength: 20, onChange: (event) => patchAt("fields", index, { label: event.target.value }) }),
          dropButton(() => removeAt("fields", index)),
        ] }),
        n.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center" }, children: [
          n.jsx("select", { className: "dfy-select", "aria-label": "字段类型", value: item.type || "text", onChange: (event) => patchAt("fields", index, { type: event.target.value }), children: HUB_FORM_TYPES.map((t) => n.jsx("option", { value: t[0], children: t[1] }, t[0])) }),
          n.jsxs("label", { style: { display: "flex", gap: 4, alignItems: "center", fontSize: 12, whiteSpace: "nowrap" }, children: [
            n.jsx("input", { type: "checkbox", "aria-label": "必填", checked: !!item.required, onChange: (event) => patchAt("fields", index, { required: event.target.checked }) }), "必填",
          ] }),
        ] }),
        item.type === "select" || item.type === "multiselect" ? n.jsx("input", {
          className: "dfy-input", "aria-label": "选项列表", placeholder: "选项，用顿号分开",
          value: (item.options || []).join("、"),
          onChange: (event) => patchAt("fields", index, { options: event.target.value.split(/[、,，]+/).map((s) => s.trim()).filter(Boolean) }),
        }) : null,
      ] }, index)),
      addButton("添加字段", () => {
        const used = (cfg.fields || []).map((item) => item.key);
        let at = used.length + 1;
        while (used.indexOf("field" + at) >= 0) at += 1;
        push("fields", { key: "field" + at, label: "字段 " + at, type: "text", required: false, options: [] });
      }),
    ] })));
  }
  if (type === "choice") {
    body.push(area("提示语", "prompt", 70));
    body.push(labelList("options", "选项", "选项"));
    body.push(check("允许用户补充说明", "allowNote"));
    body.push(num("最多重来几次", "maxRounds", 3, 1, 10));
  }
  if (type === "handoff") body.push(area("转人工原因", "reason", 90));
  if (type === "doc_parse") body.push(n.jsx("p", { className: "faint", children: "读取用户上传的文件，把文字交给后面的节点。没有可填的设置。" }));
  if (type === "end") body.push(n.jsx("p", { className: "faint", children: "流程在这里结束。" }));

  const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  const outlets = hubOutletsOf(type, cfg);
  const targets = flowTargets(node.id);
  const connected = (handle) => {
    const edge = ((flow && flow.edges) || []).find((item) => item.source === node.id && (item.sourceHandle || "out") === handle);
    return edge ? edge.target : "";
  };
  const outletRows = outlets.map((outlet) => n.jsxs("div", { style: { display: "flex", gap: 8, alignItems: "center", margin: "6px 0" }, "data-outlet": outlet.id, children: [
    n.jsx("span", { style: { minWidth: 72, fontSize: 13 }, children: outlet.label }),
    n.jsxs("select", {
      className: "dfy-select", "aria-label": outlet.label + "连到", value: connected(outlet.id),
      onChange: (event) => window.__hubConnectNode(node.id, event.target.value, outlet.id).then(() => setTick((value) => value + 1)).catch((err) => setError(err.message || "没有连上")),
      children: [n.jsx("option", { value: "", children: "未连接" })].concat(targets.map((item) => n.jsx("option", { value: item.id, children: item.title || "节点" }, item.id))),
    }),
  ] }, outlet.id));
  const outputs = hubNodeOutputs({ type: type, title: title, config: cfg }).filter(Boolean);
  const commitTitle = () => {
    const value = title.trim() || HUB_OWN_PANEL[type];
    setTitle(value);
    if (window.__hubPatchCanvas) window.__hubPatchCanvas(node.id, { title: value });
    window.__hubUpdateNode(node.id, (item) => { item.title = value; }).catch((err) => setError(err.message || "没有保存"));
  };
  return n.jsxs("div", { className: "dfy", "data-node-panel": type, children: [
    n.jsxs("div", { className: "dfy-head", children: [
      n.jsx("input", { className: "dfy-title-input", "aria-label": "节点名称", value: title, onChange: (event) => setTitle(event.target.value), onBlur: commitTitle }),
      n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "关闭", onClick: () => window.__hubClearSelection && window.__hubClearSelection(), children: "×" }),
    ] }),
    n.jsxs("label", { className: "dfy-desc", children: [
      n.jsx("span", { children: "描述" }),
      n.jsx("input", { "aria-label": "描述", placeholder: "添加描述…", value: desc, onChange: (event) => setDesc(event.target.value), onBlur: () => window.__hubUpdateNode(node.id, (item) => { item.desc = desc.slice(0, 100); }).catch((err) => setError(err.message || "没有保存")) }),
    ] }),
    n.jsxs("div", { className: "dfy-body", children: [
      body,
      outputs.length ? field("输出变量", n.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 4 }, children: outputs.map((name) => n.jsx("span", { className: "dfy-badge", children: name }, name)) })) : null,
      type !== "end" && type !== "handoff" ? field("失败时", n.jsxs("select", {
        className: "dfy-select", "aria-label": "失败时", value: onError,
        onChange: (event) => {
          const next = event.target.value === "retry" ? "retry" : "stop";
          setOnError(next);
          window.__hubUpdateNode(node.id, (item) => { item.onError = next; }).catch((err) => setError(err.message || "没有保存"));
        },
        children: [n.jsx("option", { value: "stop", children: "终止流程并提示" }), n.jsx("option", { value: "retry", children: "自动重试 2 次" })],
      })) : null,
      outlets.length ? field("下一步", n.jsx("div", { children: outletRows })) : null,
      error ? n.jsx("p", { className: "dfy-error", role: "alert", children: error }) : null,
      n.jsxs("div", { className: "dfy-actions", style: { display: "flex", gap: 8 }, children: [
        HUB_NO_TRY[type] ? null : n.jsx("button", { type: "button", className: "dfy-secondary", onClick: () => window.__hubTryStep && window.__hubTryStep(node), children: "试这一步" }),
        n.jsx("button", { type: "button", className: "dfy-secondary", onClick: () => window.__hubDeleteNode(node.id).catch((err) => setError(err.message || "没有删除")), children: "删除节点" }),
      ] }),
    ] }),
  ] });
}
window.HubNodePanel = HubNodePanel;
window.HubLlmPanel = HubLlmPanel;

window.hubGuestPage = hubGuestPage;

function hubStartAnswerControl(field, value, write) {
  const label = field.label || field.key;
  if (field.type === "file" || field.type === "file-list" || field.type === "json_object") {
    return n.jsx("p", { className: "faint", children: label + " 请到编排里调试" });
  }
  if (field.type === "checkbox") {
    return n.jsxs("label", { children: [
      n.jsx("input", { type: "checkbox", checked: value === "true", "aria-label": label, onChange: (event) => write(field.key, event.target.checked ? "true" : "false") }),
      " " + label + (field.required ? "（必填）" : ""),
    ] });
  }
  if (field.type === "select") {
    return n.jsxs("label", { className: "faint", children: [
      label + (field.required ? "（必填）" : ""),
      n.jsxs("select", { className: "select sm", "aria-label": label, value: value || "", onChange: (event) => write(field.key, event.target.value), children: [
        n.jsx("option", { value: "", children: field.placeholder || "请选择" }),
      ].concat((field.options || []).map((option) => n.jsx("option", { value: option, children: option }, option))) }),
    ] });
  }
  if (field.type === "textarea") {
    return n.jsxs("label", { className: "faint", children: [
      label + (field.required ? "（必填）" : ""),
      n.jsx("textarea", { className: "textarea", "aria-label": label, placeholder: field.placeholder || "", value: value || "", style: { minHeight: 64 }, onChange: (event) => write(field.key, event.target.value) }),
    ] });
  }
  return n.jsxs("label", { className: "faint", children: [
    label + (field.required ? "（必填）" : ""),
    n.jsx("input", { className: "input sm", "aria-label": label, placeholder: field.placeholder || "", value: value || "", onChange: (event) => write(field.key, event.target.value) }),
  ] });
}

function HubStartAnswers({ app }) {
  const [fields, setFields] = k.useState([]);
  const [values, setValues] = k.useState({});
  k.useEffect(() => {
    let alive = true;
    if (!app || app.type !== "chatflow") {
      setFields([]);
      return undefined;
    }
    hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft").then((loaded) => {
      if (!alive) return;
      const nodes = (((loaded.draft || {}).flow || {}).nodes) || [];
      const start = nodes.find((node) => node.type === "start");
      const list = ((start && start.config && start.config.fields) || []).filter((field) => !field.hidden);
      const initial = {};
      list.forEach((field) => {
        if (field.type === "file" || field.type === "file-list" || field.type === "json_object") return;
        if (field.type === "checkbox") {
          if (field.defaultChecked === true) initial[field.key] = "true";
          else if (field.defaultChecked === false) initial[field.key] = "false";
        } else if (field.default != null && field.default !== "") initial[field.key] = String(field.default);
      });
      setFields(list);
      setValues(initial);
      window.__hubStartAnswers = window.__hubStartAnswers || {};
      window.__hubStartAnswers[app.id] = initial;
    }).catch(() => { if (alive) setFields([]); });
    return () => { alive = false; };
  }, [app && app.id, app && app.type]);
  if (!fields.length) return null;
  const write = (key, value) => {
    const next = { ...values, [key]: value };
    setValues(next);
    window.__hubStartAnswers = window.__hubStartAnswers || {};
    window.__hubStartAnswers[app.id] = next;
  };
  return n.jsxs("div", { style: { padding: "8px 16px 0", display: "flex", flexDirection: "column", gap: 8 }, children: [
    n.jsx("div", { className: "faint", children: "开始前填写" }),
  ].concat(fields.map((field) => hubStartAnswerControl(field, values[field.key] || "", write))) });
}

window.__hubStartForm = HubStartAnswers;

// ---------- 原生应用 DSL 导入（应用列表）与导出（应用编辑页） ----------

function hubDslCollectBindings(mask) {
  const bindings = {};
  mask.querySelectorAll("select[data-bind-kind]").forEach((sel) => {
    const kind = sel.getAttribute("data-bind-kind");
    const alias = sel.getAttribute("data-bind-alias");
    const val = (sel.value || "").trim();
    if (kind && alias && val) {
      bindings[kind] = bindings[kind] || {};
      bindings[kind][alias] = val;
    }
  });
  return bindings;
}

async function hubDslPost(path, { file, yaml, targetAppId, expectedFingerprint, bindings }) {
  let res;
  if (file) {
    const fd = new FormData();
    fd.append("file", file);
    if (targetAppId) fd.append("targetAppId", targetAppId);
    if (expectedFingerprint) fd.append("expectedFingerprint", expectedFingerprint);
    if (bindings && Object.keys(bindings).length) fd.append("bindings", JSON.stringify(bindings));
    fd.append("autoLayout", "true");
    res = await fetch("/api" + path, { method: "POST", credentials: "same-origin", body: fd });
  } else {
    const body = { yaml: yaml || "", autoLayout: true };
    if (targetAppId) body.targetAppId = targetAppId;
    if (expectedFingerprint) body.expectedFingerprint = expectedFingerprint;
    if (bindings && Object.keys(bindings).length) body.bindings = bindings;
    res = await fetch("/api" + path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

window.__hubImportApp = (go) => {
  const editableApps = (typeof an !== "undefined" ? an : []).filter((item) => item.type === "chatflow" || item.type === "workflow");
  const appOpts = editableApps.map((item) => '<option value="' + hubEsc(item.id) + '">' + hubEsc(item.name + "（" + item.type + "）") + "</option>").join("");
  const mask = hubMask(
    '<div class="row" style="margin-bottom:12px"><h2 class="grow">导入原生应用（YAML / 应用包）</h2><button type="button" class="btn sm ghost" data-act="close">关闭</button></div>' +
    '<p class="faint" style="margin:0 0 12px">仅支持知枢原生格式（<code>zhishu.app/v1</code>）的 Chatflow 与 Workflow。导入默认新建未发布草稿，不自动执行或发布。</p>' +
    '<div class="col" style="gap:10px">' +
      '<label><span>选择文件（.yaml / .yml / .zip）</span><input type="file" class="input" accept=".yaml,.yml,.zip" data-dsl-file /></label>' +
      '<label><span>或直接粘贴 app.yaml 内容</span><textarea class="textarea mono" rows="7" data-dsl-yaml placeholder="formatVersion: zhishu.app/v1&#10;app:&#10;  name: ..."></textarea></label>' +
      '<div class="row" style="gap:12px;align-items:center">' +
        '<label class="row" style="gap:6px"><input type="radio" name="dslMode" value="create" checked /> 新建未发布草稿</label>' +
        '<label class="row" style="gap:6px"><input type="radio" name="dslMode" value="update" /> 更新已有应用</label>' +
        '<select class="select" data-dsl-target style="display:none;max-width:260px">' + (appOpts || '<option value="">（暂无可更新的画布应用）</option>') + "</select>" +
      "</div>" +
      '<div data-dsl-preview style="margin-top:4px"></div>' +
      '<div class="hub-form-actions">' +
        '<button type="button" class="btn" data-act="preview">预检与预览</button>' +
        '<button type="button" class="btn primary" data-act="commit" disabled>确认导入</button>' +
      "</div>" +
    "</div>"
  );

  const fileInput = mask.querySelector("[data-dsl-file]");
  const yamlInput = mask.querySelector("[data-dsl-yaml]");
  const targetSel = mask.querySelector("[data-dsl-target]");
  const previewBox = mask.querySelector("[data-dsl-preview]");
  const previewBtn = mask.querySelector("[data-act=preview]");
  const commitBtn = mask.querySelector("[data-act=commit]");
  let lastPreview = null;

  const currentMode = () => {
    const checked = mask.querySelector('input[name="dslMode"]:checked');
    return checked ? checked.value : "create";
  };

  mask.querySelectorAll('input[name="dslMode"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      targetSel.style.display = currentMode() === "update" ? "" : "none";
      commitBtn.disabled = true;
    });
  });

  const renderPreview = (data) => {
    lastPreview = data;
    const diags = data.diagnostics || [];
    const bindings = data.bindings || [];
    const diff = data.diff || [];
    const accessible = data.accessibleResources || {};
    const app = data.app;
    const parts = [];
    if (app) {
      parts.push(
        '<div class="card pad" style="margin-bottom:8px">' +
          '<div class="row" style="gap:8px;flex-wrap:wrap">' +
            "<strong>" + hubEsc(app.name) + "</strong>" +
            '<span class="faint">' + hubEsc(app.type) + " · " + (app.nodeCount || 0) + " 个节点 · " + (app.edgeCount || 0) + " 条连线</span>" +
            (data.layout && data.layout.applied ? '<span style="color:#0e9384">已自动排版 ' + (data.layout.laidOutNodeIds || []).length + " 个节点</span>" : "") +
          "</div>" +
        "</div>"
      );
    }
    if (bindings.length) {
      const kindLabels = { models: "模型", knowledgeBases: "知识库", tools: "工具", subapps: "子应用" };
      const rows = bindings.map((b) => {
        const opts = (accessible[b.kind] || []).map((item) => {
          const sel = item.id === b.resolvedId ? " selected" : "";
          return '<option value="' + hubEsc(item.id) + '"' + sel + ">" + hubEsc(item.name + "（" + item.id.slice(0, 8) + "）") + "</option>";
        }).join("");
        const statusColor = b.status === "bound" ? "#12b76a" : "#f04438";
        return (
          '<div class="row" style="gap:8px;align-items:center;margin:6px 0">' +
            '<span style="min-width:130px">' + hubEsc((kindLabels[b.kind] || b.kind) + "：" + b.ref) + "</span>" +
            '<span style="color:' + statusColor + ';min-width:64px">' + hubEsc(b.status === "bound" ? "已匹配" : "需绑定") + "</span>" +
            '<select class="select sm" data-bind-kind="' + hubEsc(b.kind) + '" data-bind-alias="' + hubEsc(b.alias) + '">' +
              '<option value="">-- 请选择目标资源 --</option>' + opts +
            "</select>" +
          "</div>"
        );
      }).join("");
      parts.push('<div class="card pad" style="margin-bottom:8px"><strong>资源绑定</strong>' + rows + "</div>");
    }
    if (diff.length) {
      const rows = diff.slice(0, 20).map((d) =>
        '<div style="font-size:12px;margin:4px 0"><strong>' + hubEsc(d.label) + "</strong>：" + hubEsc(d.before) + " → " + hubEsc(d.after) + "</div>"
      ).join("");
      parts.push('<div class="card pad" style="margin-bottom:8px"><strong>变更差异（' + diff.length + " 项）</strong>" + rows + "</div>");
    }
    if (diags.length) {
      const rows = diags.map((d) => {
        const color = d.level === "error" ? "#f04438" : "#f79009";
        const where = [d.nodeId ? "节点:" + d.nodeId : "", d.path || ""].filter(Boolean).join(" · ");
        return (
          '<div style="font-size:12px;margin:4px 0;color:' + color + '">' +
            "[" + hubEsc(d.level) + "] " + (where ? "(" + hubEsc(where) + ") " : "") + hubEsc(d.message) +
            (d.hint ? '<div class="faint">' + hubEsc("提示：" + d.hint) + "</div>" : "") +
          "</div>"
        );
      }).join("");
      parts.push('<div class="card pad" style="margin-bottom:8px"><strong>检查诊断</strong>' + rows + "</div>");
    } else if (data.ok) {
      parts.push('<div style="color:#12b76a;font-size:13px;margin:6px 0">预检通过，可以导入为草稿。</div>');
    }
    previewBox.innerHTML = parts.join("");
    commitBtn.disabled = !data.ok;
  };

  const runPreview = async () => {
    const file = fileInput.files && fileInput.files[0];
    const yaml = yamlInput.value;
    if (!file && !yaml.trim()) {
      previewBox.innerHTML = '<div style="color:#f04438">请先选择 YAML/ZIP 文件或粘贴 app.yaml 内容</div>';
      commitBtn.disabled = true;
      return;
    }
    previewBtn.disabled = true;
    previewBox.innerHTML = '<div class="faint">正在预检与解析资源…</div>';
    try {
      const targetAppId = currentMode() === "update" ? (targetSel.value || "") : "";
      const bindings = hubDslCollectBindings(mask);
      const { status, data } = await hubDslPost("/dsl/preview", { file, yaml, targetAppId, bindings });
      if (status >= 400 && !data.diagnostics) {
        previewBox.innerHTML = '<div style="color:#f04438">' + hubEsc(data.detail || "预检失败") + "</div>";
        commitBtn.disabled = true;
      } else {
        renderPreview(data);
      }
    } catch (err) {
      previewBox.innerHTML = '<div style="color:#f04438">' + hubEsc(err.message || "预检失败") + "</div>";
      commitBtn.disabled = true;
    } finally {
      previewBtn.disabled = false;
    }
  };

  previewBtn.onclick = runPreview;
  commitBtn.onclick = async () => {
    const file = fileInput.files && fileInput.files[0];
    const yaml = yamlInput.value;
    const targetAppId = currentMode() === "update" ? (targetSel.value || "") : "";
    const expectedFingerprint = targetAppId && lastPreview && lastPreview.target ? lastPreview.target.draftFingerprint : "";
    const bindings = hubDslCollectBindings(mask);
    commitBtn.disabled = true;
    try {
      const { status, data } = await hubDslPost("/dsl/import", { file, yaml, targetAppId, expectedFingerprint, bindings });
      if (status >= 400 || !data.ok) {
        renderPreview(data.diagnostics ? data : { ok: false, diagnostics: [{ level: "error", message: data.detail || "导入失败" }] });
        return;
      }
      if (data.app) {
        hubApplyApp(data.app);
        await hubRememberPrompt(data.app.id);
        hubCloseMask();
        if (typeof go === "function") go("/apps/" + data.app.id);
        else location.hash = "#/apps/" + data.app.id;
      }
    } catch (err) {
      previewBox.innerHTML = '<div style="color:#f04438">' + hubEsc(err.message || "导入失败") + "</div>";
      commitBtn.disabled = false;
    }
  };
};

window.__hubExportApp = (app, toast) => {
  const mask = hubMask(
    '<div class="row" style="margin-bottom:12px"><h2 class="grow">导出原生应用</h2><button type="button" class="btn sm ghost" data-act="close">关闭</button></div>' +
    '<p class="faint" style="margin:0 0 14px">将当前「' + hubEsc(app.name || app.id) + "」草稿导出为知枢原生格式（自动转为资源别名，不含密钥、运行记录与知识库原文）。</p>" +
    '<div class="row" style="gap:10px">' +
      '<button type="button" class="btn primary" data-act="export-yaml">导出单文件 YAML（app.yaml）</button>' +
      '<button type="button" class="btn" data-act="export-zip">导出应用包 ZIP（.zip）</button>' +
    "</div>" +
    '<div data-exp-msg style="margin-top:10px;font-size:13px"></div>'
  );
  const msg = mask.querySelector("[data-exp-msg]");
  const download = async (fmt) => {
    msg.textContent = "正在生成导出文件…";
    try {
      const res = await fetch("/api/apps/" + encodeURIComponent(app.id) + "/export?format=" + encodeURIComponent(fmt), {
        credentials: "same-origin",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        msg.style.color = "#f04438";
        msg.textContent = err.detail || "导出失败";
        return;
      }
      const blob = await res.blob();
      const rawName = res.headers.get("X-Export-Filename");
      const filename = rawName ? decodeURIComponent(rawName) : (app.name || app.id) + (fmt === "zip" ? ".zhishu-app.zip" : ".app.yaml");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      hubCloseMask();
      if (toast) toast("已导出 " + filename);
    } catch (err) {
      msg.style.color = "#f04438";
      msg.textContent = err.message || "导出失败";
    }
  };
  mask.querySelector("[data-act=export-yaml]").onclick = () => download("yaml");
  mask.querySelector("[data-act=export-zip]").onclick = () => download("zip");
};

window.__hub = {
  React: k, jsx: n,
  hubApi, hubTry, hubShort, hubId, hubMutateFlow, hubModels, hubApplyApp, hubToApp,
  hubCleanStartFields, hubStartFieldRenames, hubRenameStartFieldRefs, hubClearStartFieldRefs, hubStartFieldUsed,
  hubUpstream, hubNodeOutputs, hubStartOutputType, hubSystemVarChoices, hubVarChoices,
  hubReplacePlaceholder, hubDefaultConfig, hubUniqueTitle, hubScheduleLine,
  hubOutletsOf, hubOutletIds, hubOutletLabels, hubCanvasHandle, hubWorkflowCanvas,
  hubMask, hubCloseMask, hubLlmLine, hubGlyph, hubSwitch, flowTargets,
  HUB_ENTRY_KIND, HUB_ENTRY_TITLE, HUB_OWN_PANEL, HUB_NO_TRY, HUB_OPS, HUB_FLOW_KIND, HUB_KIND,
  getApps: () => (typeof an !== "undefined" ? an : []),
  getTools: () => (typeof ya !== "undefined" ? ya : []),
  hubToTool,
  getId: () => (typeof Id !== "undefined" ? Id : []),
  getHl: () => (typeof hl !== "undefined" ? hl : {}),
  useParams: () => xl(),
  useNavigate: () => Zt(),
  useToast: () => Je(),
  renderShell: () => hubRenderShell(),
};
