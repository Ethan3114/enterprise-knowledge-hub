/* 老师页面上后补的入口：提问记录、去处理、铃铛、试这一步、运行记录、并行汇合提示、部门、密钥库、访客页。
   左侧不加菜单。直接问和清空数据不在这里。 */

const HUB_KIND = {
  start: "start", end: "answer", knowledge: "kb", llm: "llm", form: "form", choice: "choice",
  loop: "loop", parallel: "parallel", join: "join", text_join: "template", reply: "answer",
  doc_parse: "doc_parse", extract: "extract", classify: "classify", branch: "ifelse",
  tool: "tool", handoff: "http",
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
  if (kind === "parallel") {
    return n.jsx("p", { className: "faint", style: { padding: "8px 12px 0", fontSize: 12 }, children: "人为拆路：几件不同的事同时做，例如同时查两个知识库。最多 5 支，不能套循环，也不能停下来等人。" });
  }
  if (kind === "join") {
    return n.jsx("p", { className: "faint", style: { padding: "8px 12px 0", fontSize: 12 }, children: "等各支做完，把结果拼起来再交给下一段。拼完太长会截断，避免字数和费用失控。" });
  }
  return null;
};

window.__hubLoadCanvas = async (appId) => {
  const res = await hubTry("/apps/" + encodeURIComponent(appId) + "/draft");
  const flow = res.ok && res.data && res.data.draft && res.data.draft.flow;
  if (!flow || !Array.isArray(flow.nodes) || !flow.nodes.length) return null;
  window.__hubDraftFlow = window.__hubDraftFlow || {};
  window.__hubDraftFlow[appId] = flow;
  const nodes = flow.nodes.map((node) => {
    const kind = HUB_KIND[node.type] || "llm";
    if (typeof hl === "undefined" || !hl[kind]) return null;
    const lines = [];
    if (node.type === "parallel") {
      lines.push(((node.config && node.config.branches) || []).map((item) => item.label).join("、") || "同时做几件事");
    } else if (node.type === "join") {
      lines.push("拼完再往下，太长会截断");
    } else if (node.desc) lines.push(node.desc);
    else lines.push(hl[kind].name || node.type);
    const branches = node.type === "parallel"
      ? ((node.config && node.config.branches) || []).map((item) => item.label)
      : undefined;
    const position = node.position || { x: 0, y: 0 };
    return {
      id: node.id,
      type: "flow",
      position: { x: position.x || 0, y: position.y || 0 },
      data: { kind, title: node.title, lines: lines.length ? lines : [" "], branches },
    };
  }).filter(Boolean);
  if (!nodes.length) return null;
  const edges = (flow.edges || []).map((edge) => ({
    id: edge.id, source: edge.source, target: edge.target, sourceHandle: edge.sourceHandle,
  }));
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
window.hubGuestPage = hubGuestPage;
