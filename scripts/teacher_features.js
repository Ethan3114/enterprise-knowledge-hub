/* 老师页面上后补的入口：提问记录、去处理、铃铛、试这一步、运行记录、并行汇合提示、部门、密钥库、访客页。
   左侧不加菜单。直接问和清空数据不在这里。 */

const HUB_KIND = {
  start: "start", start_placeholder: "start", trigger_schedule: "start", trigger_webhook: "start", note: "note",
  end: "answer", knowledge: "kb", llm: "llm", form: "form", choice: "choice",
  loop: "loop", text_join: "template", reply: "answer",
  doc_parse: "doc_parse", extract: "extract", classify: "classify", branch: "ifelse",
  tool: "tool", handoff: "http",
  code: "code", http: "http", assigner: "var", aggregator: "template", list_op: "code",
};
// 画布节点库里的 kind，对应流程里真正会保存的类型。没有对应的，只留在当次画布上。
const HUB_FLOW_KIND = {
  start: "start", answer: "reply", llm: "llm", classify: "classify", extract: "extract", kb: "knowledge",
  doc_parse: "doc_parse", ifelse: "branch", loop: "loop", var: "assigner", template: "text_join",
  code: "code", form: "form", choice: "choice", http: "http", tool: "tool",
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
  if (node.type === "choice") return (config.options || []).map((item) => item.id);
  if (node.type === "classify") return (config.categories || []).map((item) => item.id);
  return null;
}

function hubOutletLabels(node) {
  const config = node.config || {};
  if (node.type === "branch") return (config.conditions || []).map((item) => item.label || "条件").concat(["否则"]);
  if (node.type === "loop") return ["循环体", "完成后"];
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
  if (window.__hubModels) return window.__hubModels;
  if (typeof hubTry !== "function") return [];
  const res = await hubTry("/models");
  window.__hubModels = res.ok && Array.isArray(res.data) ? res.data.filter((item) => item.capability === "llm") : [];
  return window.__hubModels;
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
      lines.push(config.token ? ("/api/hooks/" + config.token) : "发布后生成地址");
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
    } else if (node.desc) lines.push(node.desc);
    else lines.push((hl[kind] && hl[kind].name) || node.type);
    const labels = hubOutletLabels(node);
    const position = node.position || { x: 0, y: 0 };
    return {
      id: node.id,
      type: "flow",
      position: { x: position.x || 0, y: position.y || 0 },
      data: {
        kind, title: node.title, hubType: node.type, entry,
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
      '<div class="faint">' + hubEsc(item.key) + '</div><textarea class="textarea" data-key="' + hubEsc(item.key) + '" aria-label="' + hubEsc(item.key) + '" style="min-height:64px;margin:6px 0 10px"></textarea>'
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
  if (frequency === "monthly") return "每月 " + (((config && config.monthDays) || [1])[0]) + " 日 " + time;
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
  if (kind === "choice") return { options: [{ id: "a", label: "选项 1" }, { id: "b", label: "选项 2" }] };
  if (kind === "classify") return { categories: [{ id: "a", label: "分类 1" }, { id: "b", label: "分类 2" }] };
  if (kind === "branch") return { conditions: [{ id: "c1", label: "条件成立", rules: [{ left: "", op: "not_empty", right: "" }] }] };
  return {};
}

const HUB_ENTRY_KIND = { start: 1, trigger_schedule: 1, trigger_webhook: 1 };
const HUB_ENTRY_TITLE = { start: "用户输入", trigger_schedule: "定时触发", trigger_webhook: "Webhook", note: "便签" };

async function hubMutateFlow(change) {
  const app = window.__hubFlowApp;
  if (!app) throw new Error("还没打开流程");
  const loaded = await hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft");
  const draft = loaded.draft;
  if (!draft || !draft.flow) throw new Error("这份流程还读不出来");
  change(draft.flow);
  await hubApi("PUT", "/apps/" + encodeURIComponent(app.id) + "/draft", draft);
  if (window.__hubLoadCanvas && window.__hubSetCanvasNodes) {
    const view = await window.__hubLoadCanvas(app.id);
    if (view && view.nodes) {
      window.__hubSetCanvasNodes(view.nodes);
      window.__hubSetCanvasEdges(view.edges || []);
    }
  }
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
      placeholder.type = kind;
      placeholder.title = hubUniqueTitle(flow.nodes.filter((node) => node !== placeholder), wanted);
      placeholder.desc = String(extra.desc || "").slice(0, 100);
      placeholder.config = config;
      if (extra.position) placeholder.position = { x: extra.position.x || 0, y: extra.position.y || 0 };
      return;
    }
    const node = {
      id: hubId("n"), type: kind, title: hubUniqueTitle(flow.nodes, wanted),
      desc: String(extra.desc || "").slice(0, 100),
      position: extra.position ? { x: extra.position.x || 0, y: extra.position.y || 0 } : { x: 80, y: 80 + (flow.nodes.length % 8) * 28 },
      config, onError: "stop",
    };
    flow.nodes.push(node);
    if (extra.connectTo && kind !== "note") {
      flow.edges = flow.edges || [];
      flow.edges.push({ id: hubId("e"), source: node.id, sourceHandle: "out", target: extra.connectTo });
    }
  });
};

window.__hubUpdateNode = async (nodeId, change) => {
  await hubMutateFlow((flow) => {
    const node = (flow.nodes || []).find((item) => item.id === nodeId);
    if (!node) throw new Error("这一步还没写进已保存的流程");
    change(node, flow);
  });
};

window.__hubDeleteNode = async (nodeId) => {
  await hubMutateFlow((flow) => {
    const node = (flow.nodes || []).find((item) => item.id === nodeId);
    if (!node) return;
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

window.__hubConnectNode = async (sourceId, targetId) => {
  if (!targetId) return;
  await hubMutateFlow((flow) => {
    flow.edges = flow.edges || [];
    if (flow.edges.some((edge) => edge.source === sourceId && edge.target === targetId && (edge.sourceHandle || "out") === "out")) return;
    flow.edges.push({ id: hubId("e"), source: sourceId, sourceHandle: "out", target: targetId });
  });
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
  const tools = typeof ya === "undefined" ? [] : ya;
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
    const items = tools.filter((item) => !text || item.name.indexOf(text) >= 0 || (item.desc || "").indexOf(text) >= 0);
    body = items.length ? items.map((item) => row(item.id, item.color, item.name, item.desc, () => addKind("tool", { title: item.name, desc: item.desc }))) : n.jsx("p", { style: { color: "#98a2b3", padding: "12px 14px" }, children: "还没有工具" });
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

function HubStartPanel({ node }) {
  const [error, setError] = k.useState("");
  const [info, setInfo] = k.useState(null);
  const [fields, setFields] = k.useState([]);
  const [allow, setAllow] = k.useState(false);
  const [schedule, setSchedule] = k.useState(null);
  const [hook, setHook] = k.useState(null);
  const [tick, setTick] = k.useState(0);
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
      setFields((found.config.fields || []).map((field) => ({ ...field, optionsText: (field.options || []).join("、") })));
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
  const connect = n.jsxs("div", { style: { marginTop: 16 }, children: [
    n.jsx("div", { className: "faint", style: { marginBottom: 6 }, children: "连到" }),
    n.jsxs("select", {
      className: "select", value: "", "aria-label": "连到",
      onChange: (event) => { window.__hubConnectNode(node.id, event.target.value).catch((err) => setError(err.message || "没有连上")); event.target.value = ""; },
      children: [n.jsx("option", { value: "", children: "选择下一步" }), flowTargets(node.id).map((item) => n.jsx("option", { value: item.id, children: item.title }, item.id))],
    }),
    n.jsx("button", { type: "button", className: "btn sm", style: { marginTop: 12 }, onClick: () => window.__hubDeleteNode(node.id).catch((err) => setError(err.message || "没有删掉")), children: "删除这一步" }),
  ] });
  if (info.type === "start_placeholder") {
    const choices = [["start", "用户输入"], ["trigger_schedule", "定时触发"], ["trigger_webhook", "Webhook"]];
    return n.jsxs("div", { children: [
      n.jsx("p", { className: "faint", children: "先选一种开始方式，流程才能发布。" }),
      n.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }, children: choices.map((item) => n.jsx("button", {
        type: "button", className: "btn", onClick: () => window.__hubUpdateNode(node.id, (current, flow) => {
          if (item[0] === "start" && (flow.nodes || []).some((other) => other.type === "start")) throw new Error("用户输入只能有一个");
          current.type = item[0];
          current.config = hubDefaultConfig(item[0]);
          if (!current.title || current.title === "选择开始方式") current.title = HUB_ENTRY_TITLE[item[0]];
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
      connect,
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
      connect,
      error ? n.jsx("p", { style: { color: "#b42318", marginTop: 8 }, children: error }) : null,
    ] });
  }
  const addField = () => setFields(fields.concat([{ key: "", label: "", type: "text", required: false, optionsText: "" }]));
  return n.jsxs("div", { children: [
    n.jsx("p", { className: "faint", children: "这里只声明要向人收什么。这一轮的话和文件由运行时填入。" }),
    n.jsx("div", { className: "faint", style: { marginTop: 8 }, children: "用户问题 · String" }),
    n.jsxs("div", { className: "row", style: { marginTop: 8 }, children: [
      n.jsx("span", { className: "grow", children: "上传文件 · Array[File]" }),
      n.jsxs("label", { children: [n.jsx("input", { type: "checkbox", checked: allow, onChange: (event) => setAllow(event.target.checked) }), " 允许上传"] }),
    ] }),
    fields.map((field, index) => n.jsxs("div", { style: { borderTop: "1px solid #eaecf0", marginTop: 10, paddingTop: 10 }, children: [
      n.jsx("input", { className: "input sm", placeholder: "字段名", "aria-label": "字段名", value: field.key, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, key: event.target.value }; setFields(next); } }),
      n.jsx("input", { className: "input sm", placeholder: "显示名", "aria-label": "显示名", value: field.label, style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, label: event.target.value }; setFields(next); } }),
      n.jsxs("select", { className: "select sm", value: field.type || "text", "aria-label": "类型", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, type: event.target.value }; setFields(next); }, children: [["text", "单行"], ["textarea", "多行"], ["select", "单选"], ["multiselect", "多选"]].map((item) => n.jsx("option", { value: item[0], children: item[1] }, item[0])) }),
      (field.type === "select" || field.type === "multiselect") ? n.jsx("input", { className: "input sm", placeholder: "选项用顿号分开", "aria-label": "选项", value: field.optionsText || "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, optionsText: event.target.value }; setFields(next); } }) : null,
      n.jsxs("label", { style: { display: "block", marginTop: 6, fontSize: 12 }, children: [n.jsx("input", { type: "checkbox", checked: !!field.required, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, required: event.target.checked }; setFields(next); } }), " 必填"] }),
    ] }, "field" + index)),
    n.jsxs("div", { className: "row", style: { gap: 8, marginTop: 12 }, children: [
      n.jsx("button", { type: "button", className: "btn sm", onClick: addField, children: "加一个字段" }),
      n.jsx("button", { type: "button", className: "btn primary sm", onClick: () => {
        const cleaned = [];
        for (const field of fields) {
          const key = String(field.key || "").trim();
          const label = String(field.label || "").trim();
          if (!key && !label) continue;
          if (!/^[\w\u4e00-\u9fff]{1,30}$/.test(key) || key === "用户问题" || key === "上传文件") { setError("字段名只能用汉字、字母、数字和下划线，不能叫用户问题或上传文件"); return; }
          const options = hubFieldOptions(field.optionsText);
          if ((field.type === "select" || field.type === "multiselect") && !options.length) { setError("「" + (label || key) + "」至少要一个选项"); return; }
          cleaned.push({ key, label: label || key, type: field.type || "text", required: !!field.required, placeholder: "", options });
        }
        save((item) => { item.config = { ...(item.config || {}), fields: cleaned, allowUpload: allow }; });
      }, children: "保存字段" }),
    ] }),
    connect,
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
  if (node.type === "start") return ["用户问题"].concat((config.fields || []).map((field) => field.key)).concat(["上传文件"]);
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
    classify: ["分类"], choice: ["选择", "补充说明"], text_join: ["文本"], code: (config.outputs || ["结果"]),
    http: ["状态码", "响应正文"], list_op: ["结果", "条数", "第一项"], loop: ["当前项", "当前项名称", "序号", "结果"],
    aggregator: (config.groups || []).map((group) => group.name), assigner: (config.assignments || []).map((item) => item.key),
  };
  return known[node.type] || ["结果"];
}

function hubVarChoices(nodeId) {
  const choices = [{ value: "{{上下文}}", label: "上下文" }];
  hubUpstream(nodeId).forEach((node) => {
    hubNodeOutputs(node).forEach((field) => {
      if (!field) return;
      choices.push({ value: "{{" + node.title + "." + field + "}}", label: node.title + " / " + field });
    });
  });
  choices.push({ value: "{{系统.当前日期}}", label: "系统 / 当前日期" }, { value: "{{系统.当前时间}}", label: "系统 / 当前时间" }, { value: "{{系统.用户名}}", label: "系统 / 用户名" });
  return choices;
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
    n.jsx("path", { d: "M2.5 4h11M2.5 8h11M2.5 12h11", stroke: "#667085", strokeWidth: "1.4", strokeLinecap: "round" }),
    n.jsx("circle", { cx: "5", cy: "4", r: "1.5", fill: "#667085" }),
    n.jsx("circle", { cx: "11", cy: "8", r: "1.5", fill: "#667085" }),
    n.jsx("circle", { cx: "7", cy: "12", r: "1.5", fill: "#667085" }),
  ] });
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
  const gearRef = k.useRef(null);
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
  const field = (title, body, ops, required) => n.jsxs("section", { className: "dfy-field", children: [
    n.jsxs("div", { className: "dfy-field-head", children: [
      n.jsxs("div", { className: "dfy-title", children: [title, required ? n.jsx("span", { className: "dfy-req", children: "*" }) : null] }),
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
    const rect = gearRef.current ? gearRef.current.getBoundingClientRect() : { left: 420, top: 140, height: 32 };
    const width = 387;
    setPopBox({
      left: Math.max(8, rect.left - width - 8),
      top: Math.max(8, Math.min(rect.top - 8, window.innerHeight - 480)),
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
  const modelSelect = form.modelSource === "variable"
    ? n.jsx("select", { className: "dfy-model-select", "aria-label": "对话模型", disabled: true, value: "", children: n.jsx("option", { value: "", children: "使用变量中的模型" }) })
    : n.jsxs("select", { className: "dfy-model-select", "aria-label": "对话模型", value: form.modelConfigId, onChange: (event) => set("modelConfigId", event.target.value), children: [
      n.jsx("option", { value: "", children: "选择模型" }),
    ].concat(models.map((item) => n.jsx("option", { value: item.id, children: item.displayName + (item.supportsVision ? " · 可看图" : "") }, item.id))) });
  return n.jsxs("div", { className: "dfy", children: [
    n.jsxs("div", { className: "dfy-body", children: [
      field("模型", n.jsxs("div", { children: [
        form.modelSource === "variable" ? n.jsxs("select", { className: "dfy-select", "aria-label": "模型变量", value: form.modelVariable, onChange: (event) => set("modelVariable", event.target.value), children: [
          n.jsx("option", { value: "", children: "选择模型变量" }),
        ].concat(globals.map((item) => n.jsx("option", { value: item.key, children: item.key }, item.key))) }) : null,
        form.modelSource === "variable" ? n.jsx("input", { className: "dfy-input", placeholder: "新变量名", "aria-label": "新变量名", value: newVar, onChange: (event) => setNewVar(event.target.value) }) : null,
        n.jsxs("div", { className: "dfy-model", style: form.modelSource === "variable" ? { marginTop: 8 } : undefined, children: [
          modelSelect,
          n.jsx("button", {
            ref: gearRef, type: "button", className: "dfy-gear", "aria-label": "模型设置", "aria-expanded": settingsOpen && !gearDisabled, disabled: gearDisabled,
            title: "模型设置", onClick: openGear, children: hubEqualizer(),
          }),
        ] }),
      ] }), n.jsx("button", {
        type: "button", className: "dfy-icon-btn", "aria-label": form.modelSource === "variable" ? "改回固定模型" : "改用变量",
        onClick: () => set("modelSource", form.modelSource === "variable" ? "direct" : "variable"), children: "{x}",
      }), true),
      field("上下文", n.jsxs("div", { children: [
        n.jsxs("select", { className: "dfy-select", "aria-label": "上下文", value: form.contextOn ? form.contextVar : "", onChange: (event) => setForm({ ...form, contextOn: !!event.target.value, contextVar: event.target.value }), children: [
          n.jsx("option", { value: "", children: "设置变量值" }),
        ].concat(choices.map((item) => n.jsx("option", { value: item.value, children: item.label }, item.value))) }),
        form.contextOn && !mentionsContext ? n.jsx("p", { className: "dfy-warn", children: "要启用上下文功能，请在提示中填写 {{上下文}}。" }) : null,
      ] }), tip("把检索到的内容填进提示词里的上下文变量。")),
      (form.modelSource === "variable" || form.modelConfigId) ? n.jsxs("div", { children: [
        form.messages.map((message, index) => n.jsxs("div", { className: "dfy-prompt", children: [
          n.jsxs("div", { className: "dfy-prompt-bar", children: [
            n.jsxs("select", { className: "dfy-select", "aria-label": "角色", value: message.role, onChange: (event) => { const next = form.messages.slice(); next[index] = { ...message, role: event.target.value }; set("messages", next); }, children: [["system", "SYSTEM"], ["user", "USER"], ["assistant", "ASSISTANT"]].map((item) => n.jsx("option", { value: item[0], children: item[1] }, item[0])) }),
            n.jsxs("select", { className: "dfy-select", "aria-label": "写法", value: message.edition, onChange: (event) => { const next = form.messages.slice(); next[index] = { ...message, edition: event.target.value }; set("messages", next); }, children: [n.jsx("option", { value: "basic", children: "变量" }), n.jsx("option", { value: "jinja2", children: "Jinja" })] }),
          ] }),
          n.jsx("textarea", { "aria-label": "提示词内容", value: message.edition === "jinja2" ? message.jinja2Text : message.text, onChange: (event) => {
            const next = form.messages.slice();
            next[index] = message.edition === "jinja2" ? { ...message, jinja2Text: event.target.value } : { ...message, text: event.target.value };
            set("messages", next);
          } }),
          message.edition === "basic" ? n.jsx("div", { className: "dfy-prompt-foot", children: varSelect(index) }) : n.jsx("p", { className: "dfy-note", style: { padding: "0 12px 8px" }, children: "Jinja2 里写 {{变量名}}、{% if 变量名 %}、{% for 名字 in 列表 %}。" }),
        ] }, "msg" + index)),
        n.jsx("button", { type: "button", className: "dfy-ghost", style: { marginTop: 4 }, onClick: () => set("messages", form.messages.concat([{ role: "user", edition: "basic", text: "", jinja2Text: "" }])), children: "添加消息" }),
      ] }) : null,
      (form.modelSource === "variable" || form.modelConfigId) && form.messages.some((item) => item.edition === "jinja2") ? field("输入变量", n.jsxs("div", { children: [
        form.jinjaVariables.map((item, index) => n.jsxs("div", { className: "dfy-schema-row", children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "变量名", placeholder: "变量名", value: item.variable, onChange: (event) => { const next = form.jinjaVariables.slice(); next[index] = { ...item, variable: event.target.value }; set("jinjaVariables", next); } }),
          n.jsx("input", { className: "dfy-input", style: { gridColumn: "2 / -1" }, "aria-label": "变量来源", placeholder: "{{节点名.字段}}", value: item.selector, onChange: (event) => { const next = form.jinjaVariables.slice(); next[index] = { ...item, selector: event.target.value }; set("jinjaVariables", next); } }),
        ] }, "jinja" + index)),
        n.jsx("button", { type: "button", className: "dfy-ghost", onClick: () => set("jinjaVariables", form.jinjaVariables.concat([{ variable: "", selector: "" }])), children: "添加变量" }),
      ] })) : null,
      field("记忆", form.memoryOn ? n.jsxs("div", { children: [
        n.jsxs("div", { className: "dfy-field-head", children: [
          n.jsx("div", { className: "dfy-param-label", children: "记忆窗口" }),
          hubSwitch(form.windowOn, (on) => set("windowOn", on), "记忆窗口"),
        ] }),
        form.windowOn ? n.jsx("input", { className: "dfy-input", "aria-label": "记忆条数", value: form.windowSize, onChange: (event) => set("windowSize", event.target.value) }) : n.jsx("p", { className: "dfy-note", children: "不限制时最多带 50 条。" }),
        n.jsx("textarea", { className: "dfy-text", style: { marginTop: 8 }, "aria-label": "用户消息", value: form.query, onChange: (event) => set("query", event.target.value) }),
        n.jsx("p", { className: "dfy-note", children: "这里要能取到这一轮的问题，请保留 {{开始.用户问题}}。" }),
      ] }) : null, hubSwitch(form.memoryOn, (on) => set("memoryOn", on), "记忆")),
      field("视觉", form.visionOn ? n.jsxs("div", { children: [
        n.jsx("input", { className: "dfy-input", style: { marginTop: 0 }, "aria-label": "图片变量", value: form.visionVar, onChange: (event) => set("visionVar", event.target.value) }),
        n.jsxs("select", { className: "dfy-select dfy-select-block", "aria-label": "分辨率", value: form.detail, onChange: (event) => set("detail", event.target.value), children: [n.jsx("option", { value: "high", children: "高" }), n.jsx("option", { value: "low", children: "低" })] }),
        selected && !selected.supportsVision ? n.jsx("p", { className: "dfy-warn", children: "当前这个模型不能看图。" }) : null,
      ] }) : null, hubSwitch(form.visionOn, (on) => set("visionOn", on), "视觉")),
      field("启用推理标签分离", null, hubSwitch(form.reasoningFormat === "separated", (on) => set("reasoningFormat", on ? "separated" : "tagged"), "启用推理标签分离")),
    ] }),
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
              n.jsx("div", { className: "dfy-param-ctl", children: paramControl(rule, shownParam(rule)) }),
            ] }, rule.name);
          }),
        ] }) }),
      ] }),
    ] }) : null,
    n.jsx("div", { className: "dfy-split" }),
    n.jsxs("div", { className: "dfy-output", children: [
      n.jsxs("div", { className: "dfy-output-head", children: [
        n.jsx("div", { className: "dfy-title", children: "输出变量" }),
        n.jsxs("div", { className: "dfy-struct", children: [
          "结构化输出",
          tip("结构化输出是一项功能，可确保模型始终生成符合您提供的 JSON 模式的响应"),
          hubSwitch(form.structuredOn, (on) => set("structuredOn", on), "结构化输出"),
        ] }),
      ] }),
      n.jsxs("div", { className: "dfy-var", children: [n.jsx("b", { children: "text" }), n.jsx("span", { children: "string" }), n.jsx("span", { children: "生成内容" })] }),
      n.jsxs("div", { className: "dfy-var", children: [n.jsx("b", { children: "reasoning_content" }), n.jsx("span", { children: "string" }), n.jsx("span", { children: "推理内容" })] }),
      n.jsxs("div", { className: "dfy-var", children: [n.jsx("b", { children: "usage" }), n.jsx("span", { children: "object" }), n.jsx("span", { children: "模型用量信息" })] }),
      form.structuredOn ? n.jsxs("div", { children: [
        n.jsx("div", { className: "dfy-split", style: { marginTop: 12 } }),
        n.jsxs("div", { className: "dfy-schema-head", children: [
          n.jsxs("div", { className: "dfy-code", children: ["structured_output", n.jsx("span", { children: "object" })] }),
          n.jsx("button", { type: "button", className: "dfy-secondary", onClick: openSchema, children: "配置" }),
        ] }),
        schemaNames.length ? schemaNames.map((name) => n.jsxs("div", { className: "dfy-var", children: [
          n.jsx("b", { children: name }),
          n.jsx("span", { children: (form.schema.properties[name] && form.schema.properties[name].type) || "string" }),
          (form.schema.required || []).indexOf(name) >= 0 ? n.jsx("span", { children: "必填" }) : null,
        ] }, name)) : n.jsx("button", { type: "button", className: "dfy-empty", onClick: openSchema, children: "结构化输出尚未配置" }),
      ] }) : null,
      n.jsx("div", { className: "dfy-actions", children: n.jsx("button", { type: "button", className: "dfy-primary", onClick: save, children: "保存" }) }),
      error && !schemaOpen ? n.jsx("p", { className: "dfy-error", children: error }) : null,
    ] }),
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
window.HubLlmPanel = HubLlmPanel;

window.hubGuestPage = hubGuestPage;
