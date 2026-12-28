"use strict";
/* 知枢界面核心模块：延迟保存保护、不重叠坐标、应用卡片菜单、Workflow 运行页、上次运行、变量选择器。 */
(function () {
  const H = window.__hub;
  if (!H) return;
  const k = H.React;
  const n = H.jsx;

  /* ---------- 1. 延迟保存保护（按 appId + nodeId 隔离，关闭/切换/运行立即落盘） ---------- */
  const pendingSaves = new Map();
  function saveKey(appId, nodeId) { return String(appId || "") + "::" + String(nodeId || ""); }
  function scheduleNodeSave(appId, nodeId, fn, delay) {
    const key = saveKey(appId, nodeId);
    const prev = pendingSaves.get(key);
    if (prev && prev.timer) clearTimeout(prev.timer);
    const timer = setTimeout(() => {
      pendingSaves.delete(key);
      fn();
    }, delay == null ? 400 : delay);
    pendingSaves.set(key, { timer, fn });
  }
  function flushNodeSave(appId, nodeId) {
    const key = saveKey(appId, nodeId);
    const entry = pendingSaves.get(key);
    if (!entry) return;
    if (entry.timer) clearTimeout(entry.timer);
    pendingSaves.delete(key);
    entry.fn();
  }
  function cancelNodeSave(appId, nodeId) {
    const key = saveKey(appId, nodeId);
    const entry = pendingSaves.get(key);
    if (!entry) return;
    if (entry.timer) clearTimeout(entry.timer);
    pendingSaves.delete(key);
  }
  window.__hubFlushSaves = () => {
    const list = Array.from(pendingSaves.entries());
    pendingSaves.clear();
    list.forEach(([, entry]) => {
      if (entry.timer) clearTimeout(entry.timer);
      try { entry.fn(); } catch { /* 忽略 */ }
    });
  };
  window.addEventListener("beforeunload", () => window.__hubFlushSaves && window.__hubFlushSaves());

  /* ---------- 2. 节点自动选位（不覆盖已有节点，不移动手工布局） ---------- */
  function nodeBox(node) {
    const pos = (node && node.position) || { x: 0, y: 0 };
    const cfg = (node && node.config) || {};
    const t = node && node.type;
    let w = 264, h = 136;
    if (t === "iteration" || t === "loop") { w = 336; h = 190; }
    else if (t === "note") { w = Number(cfg.width) || 220; h = Number(cfg.height) || 120; }
    else if (t === "branch" || t === "classify" || t === "choice") {
      const cnt = (cfg.conditions || cfg.categories || cfg.options || []).length + (t === "branch" ? 1 : 0);
      h = Math.max(136, 92 + cnt * 34);
    } else if (t === "start") {
      h = Math.max(120, 76 + (cfg.fields || []).length * 30);
    }
    return { x: Number(pos.x) || 0, y: Number(pos.y) || 0, w, h };
  }
  function overlaps(a, b, gap) {
    return !(a.x + a.w + gap <= b.x || b.x + b.w + gap <= a.x || a.y + a.h + gap <= b.y || b.y + b.h + gap <= a.y);
  }
  function snap20(v) { return Math.round(v / 20) * 20; }
  window.__hubPickPosition = (flow, kind) => {
    const existing = ((flow && flow.nodes) || []).map(nodeBox);
    const probe = nodeBox({ type: kind, config: {}, position: { x: 0, y: 0 } });
    const ctx = window.__hubCanvasCtx;
    let ax = 160, ay = 120;
    if (ctx && ctx.getRect && ctx.screenToFlow) {
      const r = ctx.getRect();
      if (r && r.width > 100 && r.height > 100) {
        const c = ctx.screenToFlow({ x: r.left + r.width / 2 - probe.w / 2, y: r.top + r.height / 2 - probe.h / 2 });
        if (c && Number.isFinite(c.x) && Number.isFinite(c.y)) { ax = c.x; ay = c.y; }
      }
    }
    ax = snap20(ax); ay = snap20(ay);
    const stepX = 300, stepY = 180, gap = 24;
    const isFree = (x, y) => {
      const cand = { x, y, w: probe.w, h: probe.h };
      return existing.every((b) => !overlaps(cand, b, gap));
    };
    if (isFree(ax, ay)) return { x: ax, y: ay };
    for (let ring = 1; ring <= 14; ring++) {
      for (let dy = -ring; dy <= ring; dy++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.abs(dx) !== ring && Math.abs(dy) !== ring) continue;
          const cx = snap20(ax + dx * stepX);
          const cy = snap20(ay + dy * stepY);
          if (isFree(cx, cy)) return { x: cx, y: cy };
        }
      }
    }
    const maxX = existing.reduce((m, b) => Math.max(m, b.x + b.w), 100);
    return { x: snap20(maxX + 40), y: ay };
  };

  /* 拖动节点保存坐标；拖动 iteration/loop 容器时同步平移其 body 子节点 */
  function collectBodyChildren(flow, containerId) {
    const out = new Set();
    const edges = (flow && flow.edges) || [];
    const queue = edges.filter((e) => e.source === containerId && (e.sourceHandle === "body")).map((e) => e.target);
    const doneTargets = new Set(edges.filter((e) => e.source === containerId && e.sourceHandle === "done").map((e) => e.target));
    while (queue.length) {
      const cur = queue.shift();
      if (!cur || cur === containerId || out.has(cur) || doneTargets.has(cur)) continue;
      out.add(cur);
      edges.filter((e) => e.source === cur && e.target !== containerId).forEach((e) => {
        if (!doneTargets.has(e.target) && !out.has(e.target)) queue.push(e.target);
      });
    }
    return out;
  }
  window.__hubOnNodeDragStop = (nd) => {
    if (!nd || !nd.id || !nd.position) return;
    const app = window.__hubFlowApp;
    if (!app) return;
    const nx = Math.round(nd.position.x);
    const ny = Math.round(nd.position.y);
    H.hubMutateFlow((flow) => {
      const target = (flow.nodes || []).find((item) => item.id === nd.id);
      if (!target) return;
      const ox = (target.position && target.position.x) || 0;
      const oy = (target.position && target.position.y) || 0;
      const dx = nx - ox, dy = ny - oy;
      if (dx === 0 && dy === 0) return;
      target.position = { x: nx, y: ny };
      if (target.type === "iteration" || target.type === "loop") {
        const children = collectBodyChildren(flow, target.id);
        children.forEach((cid) => {
          const child = (flow.nodes || []).find((item) => item.id === cid);
          if (child) {
            child.position = {
              x: Math.round(((child.position && child.position.x) || 0) + dx),
              y: Math.round(((child.position && child.position.y) || 0) + dy),
            };
          }
        });
      }
    }, app.id).catch(() => {});
  };

  /* ---------- 3. 应用卡片右上角「更多」浮层菜单、编辑/复制/删除 ---------- */
  const APP_ICONS = [
    ["article", "文章"], ["report", "报告"], ["qa", "问答"],
    ["copy", "文案"], ["minutes", "纪要"], ["robot", "助手"],
  ];
  const APP_COLORS = ["#3370ff", "#6757e8", "#7a5af8", "#0e9384", "#12b76a", "#f79009", "#ef6820", "#ee46bc"];
  function escHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  let activeMenu = null;
  function closeAppMenu() {
    if (!activeMenu) return;
    const { el, anchor, onDocClick, onKey, onScroll } = activeMenu;
    if (el && el.parentNode) el.parentNode.removeChild(el);
    if (anchor) {
      anchor.classList.remove("hub-more-active");
      anchor.setAttribute("aria-expanded", "false");
    }
    document.removeEventListener("mousedown", onDocClick, true);
    document.removeEventListener("keydown", onKey, true);
    window.removeEventListener("scroll", onScroll, true);
    window.removeEventListener("resize", onScroll);
    activeMenu = null;
  }

  window.__hubDuplicateApp = async (app, toast) => {
    if (!app || !app.id) return;
    try {
      const created = await H.hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/duplicate");
      H.hubApplyApp(created);
      if (window.__hubRefreshApps) window.__hubRefreshApps();
      if (toast) toast("已复制为新草稿「" + (created.name || "") + "」");
    } catch (err) {
      if (toast) toast(err.message || "复制失败");
    }
  };

  function openEditAppModal(app, toast) {
    const mask = document.createElement("div");
    mask.className = "hub-var-mask";
    mask.setAttribute("data-hub-modal", "edit-app");
    let chosenIcon = app.rawIcon || "robot";
    let chosenColor = app.rawColor || app.color || "#3370ff";
    mask.innerHTML =
      '<div class="hub-var-modal" role="dialog" aria-modal="true" aria-label="编辑信息">' +
        '<h2 class="hub-var-title">编辑信息</h2>' +
        '<div class="hub-var-body">' +
          '<div class="hub-var-group"><label class="hub-var-label">应用名称</label>' +
            '<input class="hub-var-input" data-f="name" maxlength="40" value="' + escHtml(app.name) + '" placeholder="请输入应用名称" /></div>' +
          '<div class="hub-var-group"><label class="hub-var-label">应用描述</label>' +
            '<textarea class="hub-var-textarea" data-f="desc" maxlength="200" placeholder="简述应用用途">' + escHtml(app.desc || "") + '</textarea></div>' +
          '<div class="hub-var-group"><label class="hub-var-label">图标</label>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap" data-f="icons">' +
              APP_ICONS.map(([id, label]) =>
                '<button type="button" class="btn sm ' + (id === chosenIcon ? "primary" : "") + '" data-icon="' + id + '">' + label + '</button>'
              ).join("") +
            '</div></div>' +
          '<div class="hub-var-group"><label class="hub-var-label">主题颜色</label>' +
            '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap" data-f="colors">' +
              APP_COLORS.map((c) =>
                '<button type="button" data-color="' + c + '" aria-label="颜色 ' + c + '" style="width:24px;height:24px;border-radius:50%;border:2px solid ' + (c.toLowerCase() === chosenColor.toLowerCase() ? "#101828" : "transparent") + ';background:' + c + ';cursor:pointer;padding:0"></button>'
              ).join("") +
            '</div></div>' +
          '<div class="hub-err" data-f="err" style="display:none"></div>' +
        '</div>' +
        '<div class="hub-var-foot">' +
          '<button type="button" class="hub-btn-cancel" data-act="cancel">取消</button>' +
          '<button type="button" class="hub-btn-save" data-act="save">保存</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mask);
    const close = () => { document.removeEventListener("keydown", onKey, true); mask.remove(); };
    const onKey = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); close(); } };
    document.addEventListener("keydown", onKey, true);
    mask.addEventListener("mousedown", (ev) => { if (ev.target === mask) close(); });
    mask.querySelector("[data-act=cancel]").onclick = close;
    mask.querySelectorAll("[data-icon]").forEach((btn) => {
      btn.onclick = () => {
        chosenIcon = btn.getAttribute("data-icon");
        mask.querySelectorAll("[data-icon]").forEach((b) => b.classList.toggle("primary", b === btn));
      };
    });
    mask.querySelectorAll("[data-color]").forEach((btn) => {
      btn.onclick = () => {
        chosenColor = btn.getAttribute("data-color");
        mask.querySelectorAll("[data-color]").forEach((b) => {
          b.style.borderColor = b === btn ? "#101828" : "transparent";
        });
      };
    });
    mask.querySelector("[data-act=save]").onclick = async () => {
      const name = mask.querySelector("[data-f=name]").value.trim();
      const desc = mask.querySelector("[data-f=desc]").value.trim();
      const errEl = mask.querySelector("[data-f=err]");
      errEl.style.display = "none";
      if (!name) { errEl.textContent = "应用名称不能为空"; errEl.style.display = "block"; return; }
      const patch = {};
      if (name !== (app.name || "")) patch.name = name;
      if (desc !== (app.desc || "")) patch.description = desc;
      if (chosenIcon !== (app.rawIcon || "robot")) patch.icon = chosenIcon;
      if (chosenColor.toLowerCase() !== (app.rawColor || app.color || "").toLowerCase()) patch.color = chosenColor;
      if (!Object.keys(patch).length) { close(); return; }
      try {
        const updated = await H.hubApi("PATCH", "/apps/" + encodeURIComponent(app.id), patch);
        H.hubApplyApp(updated);
        if (window.__hubRefreshApps) window.__hubRefreshApps();
        if (toast) toast("已保存应用信息");
        close();
      } catch (err) {
        errEl.textContent = err.message || "保存失败";
        errEl.style.display = "block";
      }
    };
  }

  function openDeleteAppModal(app, toast) {
    const mask = document.createElement("div");
    mask.className = "hub-var-mask";
    mask.setAttribute("data-hub-modal", "delete-app");
    mask.innerHTML =
      '<div class="hub-var-modal" role="dialog" aria-modal="true" aria-label="删除应用">' +
        '<h2 class="hub-var-title">删除应用</h2>' +
        '<div class="hub-var-body">' +
          '<p style="margin:0;color:#344054;line-height:1.6">确定要删除「<strong>' + escHtml(app.name) + '</strong>」吗？删除后草稿与配置将无法恢复。</p>' +
          '<div class="hub-err" data-f="err" style="display:none"></div>' +
        '</div>' +
        '<div class="hub-var-foot">' +
          '<button type="button" class="hub-btn-cancel" data-act="cancel">取消</button>' +
          '<button type="button" class="hub-btn-danger" data-act="confirm">确认删除</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mask);
    const close = () => { document.removeEventListener("keydown", onKey, true); mask.remove(); };
    const onKey = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); close(); } };
    document.addEventListener("keydown", onKey, true);
    mask.addEventListener("mousedown", (ev) => { if (ev.target === mask) close(); });
    mask.querySelector("[data-act=cancel]").onclick = close;
    mask.querySelector("[data-act=confirm]").onclick = async () => {
      const errEl = mask.querySelector("[data-f=err]");
      errEl.style.display = "none";
      try {
        await H.hubApi("DELETE", "/apps/" + encodeURIComponent(app.id));
        const apps = H.getApps();
        const idx = apps.findIndex((item) => item.id === app.id);
        if (idx >= 0) apps.splice(idx, 1);
        if (window.__hubRefreshApps) window.__hubRefreshApps();
        if (toast) toast("已删除「" + app.name + "」");
        close();
      } catch (err) {
        errEl.textContent = err.message || "删除失败";
        errEl.style.display = "block";
      }
    };
  }

  window.__hubOpenAppMenu = (anchor, app, navigate, toast) => {
    if (!anchor || !app) return;
    if (activeMenu && activeMenu.anchor === anchor) { closeAppMenu(); return; }
    closeAppMenu();
    const canEdit = app.canEdit !== false;
    const canUse = app.canUse !== false;
    const isPublished = app.status === "published";
    const isCanvas = app.type === "chatflow" || app.type === "workflow";
    const canCopy = canEdit || !!app.builtin;
    const canExport = canEdit && isCanvas;
    const canDelete = canEdit && !app.builtin;
    let openDisabled = false, openReason = "";
    if (!canUse) { openDisabled = true; openReason = "无权使用"; }
    else if (!isPublished) { openDisabled = true; openReason = "未发布"; }
    else if (app.type === "workflow" && app.hasManualStart === false) { openDisabled = true; openReason = "无手动入口"; }

    const el = document.createElement("div");
    el.className = "hub-app-menu";
    el.setAttribute("role", "menu");
    el.setAttribute("data-app-menu-for", app.id);
    el.innerHTML =
      '<button type="button" role="menuitem" class="hub-app-menu-item" data-act="edit"' + (canEdit ? "" : ' disabled title="无编辑权限"') + '><span>编辑信息</span>' + (canEdit ? "" : '<span class="hub-app-menu-hint">无权限</span>') + '</button>' +
      '<div class="hub-app-menu-div" role="separator"></div>' +
      '<button type="button" role="menuitem" class="hub-app-menu-item" data-act="copy"' + (canCopy ? "" : ' disabled title="无复制权限"') + '><span>复制</span></button>' +
      '<button type="button" role="menuitem" class="hub-app-menu-item" data-act="export"' + (canExport ? "" : ' disabled title="' + (!isCanvas ? "仅支持 Chatflow/Workflow" : "无权限") + '"') + '><span>导出应用</span>' + (canExport ? "" : '<span class="hub-app-menu-hint">' + (!isCanvas ? "不支持" : "无权限") + '</span>') + '</button>' +
      '<div class="hub-app-menu-div" role="separator"></div>' +
      '<button type="button" role="menuitem" class="hub-app-menu-item" data-act="open"' + (openDisabled ? ' disabled title="' + openReason + '"' : "") + '><span>打开左侧 Web App</span>' + (openDisabled ? '<span class="hub-app-menu-hint">' + openReason + '</span>' : "") + '</button>' +
      '<div class="hub-app-menu-div" role="separator"></div>' +
      '<button type="button" role="menuitem" class="hub-app-menu-item is-danger" data-act="delete"' + (canDelete ? "" : ' disabled title="' + (app.builtin ? "内置应用不能删除" : "无权限") + '"') + '><span>删除</span>' + (app.builtin ? '<span class="hub-app-menu-hint">内置</span>' : "") + '</button>';

    document.body.appendChild(el);
    const rect = anchor.getBoundingClientRect();
    const mw = 216;
    const mh = el.offsetHeight || 210;
    let left = rect.right - mw;
    if (left < 8) left = 8;
    if (left + mw > window.innerWidth - 8) left = window.innerWidth - mw - 8;
    let top = rect.bottom + 6;
    if (top + mh > window.innerHeight - 8) top = Math.max(8, rect.top - mh - 6);
    el.style.left = Math.round(left) + "px";
    el.style.top = Math.round(top) + "px";
    anchor.classList.add("hub-more-active");
    anchor.setAttribute("aria-expanded", "true");

    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const btn = ev.target.closest("[data-act]");
      if (!btn || btn.disabled) return;
      const act = btn.getAttribute("data-act");
      closeAppMenu();
      if (act === "edit") openEditAppModal(app, toast);
      else if (act === "copy") window.__hubDuplicateApp(app, toast);
      else if (act === "export") window.__hubExportApp && window.__hubExportApp(app, toast);
      else if (act === "open") navigate(app.type === "workflow" ? "/workflow/" + app.id : "/chat/" + app.id);
      else if (act === "delete") openDeleteAppModal(app, toast);
    });
    const onDocClick = (ev) => {
      if (el.contains(ev.target) || anchor.contains(ev.target)) return;
      closeAppMenu();
    };
    const onKey = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); closeAppMenu(); } };
    const onScroll = () => closeAppMenu();
    document.addEventListener("mousedown", onDocClick, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    activeMenu = { el, anchor, onDocClick, onKey, onScroll };
  };

  /* ---------- 4. 已发布 Workflow 运行页 (#/workflow/:appId) ---------- */
  async function readSseStream(response, onEvent) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const parts = buf.split("\n\n");
      buf = parts.pop() || "";
      parts.forEach((chunk) => {
        chunk.split("\n").forEach((line) => {
          if (line.startsWith("data:")) {
            const raw = line.slice(5).trim();
            if (!raw) return;
            try { onEvent(JSON.parse(raw)); } catch { /* 忽略 */ }
          }
        });
      });
    }
  }

  function HubWorkflowRunPage() {
    const params = H.useParams();
    const navigate = H.useNavigate();
    const appId = params.appId || "";
    const [app, setApp] = k.useState(null);
    const [loadErr, setLoadErr] = k.useState("");
    const [values, setValues] = k.useState({});
    const [uploads, setUploads] = k.useState([]);
    const [running, setRunning] = k.useState(false);
    const [runId, setRunId] = k.useState("");
    const [steps, setSteps] = k.useState([]);
    const [answer, setAnswer] = k.useState("");
    const [outputs, setOutputs] = k.useState({});
    const [runErr, setRunErr] = k.useState("");
    const [status, setStatus] = k.useState("idle");

    k.useEffect(() => {
      let alive = true;
      setApp(null); setLoadErr(""); setStatus("idle"); setSteps([]); setAnswer(""); setOutputs({}); setRunErr("");
      H.hubApi("GET", "/apps/" + encodeURIComponent(appId)).then((data) => {
        if (!alive) return;
        setApp(data);
        const flds = data.liveFields || (data.draft && data.draft.fields) || [];
        const init = {};
        flds.forEach((f) => {
          if (f.type === "checkbox") init[f.key] = f.defaultChecked === true;
          else if (f.default != null) init[f.key] = String(f.default);
          else init[f.key] = "";
        });
        setValues(init);
      }).catch((err) => { if (alive) setLoadErr(err.message || "加载应用失败"); });
      return () => { alive = false; };
    }, [appId]);

    if (loadErr) return n.jsxs("div", { className: "hub-wf-page", children: [n.jsx("p", { className: "hub-err", children: loadErr }), n.jsx("button", { className: "btn sm", onClick: () => navigate("/apps"), children: "返回应用列表" })] });
    if (!app) return n.jsx("div", { className: "hub-wf-page", children: n.jsx("p", { className: "faint", children: "正在加载工作流…" }) });

    const isPublished = app.status === "published";
    const isWorkflow = app.type === "workflow";
    const hasStart = app.hasManualStart !== false;
    const fields = (app.liveFields || []).filter((f) => !f.hidden);
    const allowUpload = !!app.liveAllowUpload;
    const canRun = isPublished && isWorkflow && hasStart && !running;

    const uploadFile = async (file, fieldKey, multi) => {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", credentials: "same-origin", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || "上传失败");
      if (fieldKey) {
        setValues((prev) => {
          if (multi) {
            const cur = Array.isArray(prev[fieldKey]) ? prev[fieldKey] : [];
            return { ...prev, [fieldKey]: cur.concat([data]) };
          }
          return { ...prev, [fieldKey]: data };
        });
      } else {
        setUploads((prev) => prev.concat([data]));
      }
    };

    const runWorkflow = async (ev) => {
      ev.preventDefault();
      if (!canRun) return;
      setRunning(true); setStatus("running"); setRunErr(""); setAnswer(""); setOutputs({}); setSteps([]); setRunId("");
      const payloadFields = {};
      (app.liveFields || []).forEach((f) => {
        if (f.hidden) {
          if (f.type === "checkbox" && f.defaultChecked != null) payloadFields[f.key] = f.defaultChecked;
          else if (f.default != null) payloadFields[f.key] = f.default;
        } else {
          payloadFields[f.key] = values[f.key];
        }
      });
      try {
        const res = await fetch("/api/apps/" + encodeURIComponent(app.id) + "/workflow/run", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fields: payloadFields, uploadIds: uploads.map((u) => u.id) }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || "运行失败");
        }
        await readSseStream(res, (msg) => {
          if (msg.runId) setRunId(msg.runId);
          if (msg.type === "step") {
            const stObj = msg.step || msg;
            setSteps((prev) => {
              const next = prev.slice();
              const i = next.findIndex((s) => s.id === stObj.id);
              if (i >= 0) next[i] = stObj; else next.push(stObj);
              return next;
            });
          } else if ((msg.type === "token" || msg.type === "delta") && msg.text) {
            setAnswer((prev) => prev + msg.text);
          } else if (msg.type === "done") {
            setStatus("done");
            if (msg.outputs) setOutputs(msg.outputs);
          } else if (msg.type === "paused") {
            setStatus("waiting");
          } else if (msg.type === "error") {
            setStatus("failed");
            setRunErr(msg.message || "执行出错");
          }
        });
      } catch (err) {
        setStatus("failed");
        setRunErr(err.message || "运行失败");
      } finally {
        setRunning(false);
      }
    };

    const outKeys = Object.keys(outputs || {});
    return n.jsxs("div", { className: "hub-wf-page", "data-workflow-run-page": app.id, children: [
      n.jsxs("div", { className: "row", style: { alignItems: "center", gap: 12 }, children: [
        n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => navigate("/apps"), children: "← 返回" }),
        n.jsx("h1", { style: { margin: 0, fontSize: 20 }, children: app.name }),
        app.liveVersion ? n.jsx("span", { className: "tag", children: "已发布 v" + app.liveVersion }) : null,
      ] }),
      app.description ? n.jsx("p", { className: "faint", style: { margin: 0 }, children: app.description }) : null,
      !isPublished ? n.jsx("div", { className: "hub-err", children: "该应用尚未发布，无法通过 Web App 运行。请先在编排页发布。" }) : null,
      isPublished && !hasStart ? n.jsx("div", { className: "hub-err", children: "该工作流没有手动用户输入入口，仅支持触发器运行。" }) : null,
      n.jsxs("div", { className: "hub-wf-grid", children: [
        n.jsxs("form", { className: "card pad", onSubmit: runWorkflow, children: [
          n.jsx("strong", { style: { display: "block", marginBottom: 12 }, children: "输入参数" }),
          fields.length ? fields.map((f) => n.jsxs("div", { className: "hub-var-group", style: { marginBottom: 12 }, children: [
            n.jsxs("label", { className: "hub-var-label", children: [f.label || f.key, f.required ? n.jsx("span", { style: { color: "#d92d20" }, children: "*" }) : null] }),
            f.type === "textarea" ? n.jsx("textarea", { className: "hub-var-textarea", "aria-label": f.label || f.key, placeholder: f.placeholder || "", value: values[f.key] || "", onChange: (e) => setValues({ ...values, [f.key]: e.target.value }) })
              : f.type === "select" ? n.jsxs("select", { className: "hub-var-select", "aria-label": f.label || f.key, value: values[f.key] || "", onChange: (e) => setValues({ ...values, [f.key]: e.target.value }), children: [n.jsx("option", { value: "", children: "请选择" }), (f.options || []).map((opt) => n.jsx("option", { value: opt, children: opt }, opt))] })
              : f.type === "checkbox" ? n.jsxs("label", { className: "hub-var-check-row", children: [n.jsx("input", { type: "checkbox", checked: !!values[f.key], onChange: (e) => setValues({ ...values, [f.key]: e.target.checked }) }), f.placeholder || "是"] })
              : (f.type === "file" || f.type === "file-list") ? n.jsxs("div", { children: [
                  n.jsx("input", { type: "file", multiple: f.type === "file-list", onChange: (e) => { Array.from(e.target.files || []).forEach((file) => uploadFile(file, f.key, f.type === "file-list").catch((err) => setRunErr(err.message))); } }),
                  values[f.key] ? n.jsx("div", { className: "faint", style: { fontSize: 12, marginTop: 4 }, children: Array.isArray(values[f.key]) ? values[f.key].map((u) => u.name).join("、") : values[f.key].name }) : null,
                ] })
              : n.jsx("input", { className: "hub-var-input", type: f.type === "number" ? "number" : "text", "aria-label": f.label || f.key, placeholder: f.placeholder || "", value: values[f.key] == null ? "" : values[f.key], onChange: (e) => setValues({ ...values, [f.key]: e.target.value }) }),
          ] }, f.key)) : n.jsx("p", { className: "faint", style: { fontSize: 12 }, children: "无需填写额外输入参数。" }),
          allowUpload ? n.jsxs("div", { className: "hub-var-group", style: { marginBottom: 12 }, children: [
            n.jsx("label", { className: "hub-var-label", children: "上传文件" }),
            n.jsx("input", { type: "file", multiple: true, onChange: (e) => { Array.from(e.target.files || []).forEach((file) => uploadFile(file, null, false).catch((err) => setRunErr(err.message))); } }),
            uploads.length ? n.jsx("div", { className: "faint", style: { fontSize: 12, marginTop: 4 }, children: uploads.map((u) => u.name).join("、") }) : null,
          ] }) : null,
          n.jsx("button", { type: "submit", className: "hub-btn-save", style: { width: "100%" }, disabled: !canRun, children: running ? "正在运行…" : "运行" }),
        ] }),
        n.jsxs("div", { className: "card pad", "data-workflow-result": status, children: [
          n.jsxs("div", { className: "row", style: { justifyContent: "space-between", marginBottom: 12 }, children: [
            n.jsx("strong", { children: "运行结果" }),
            runId ? n.jsx("span", { className: "hub-badge-type", "data-run-id": runId, children: "runId: " + runId }) : null,
          ] }),
          runErr ? n.jsx("div", { className: "hub-err", children: runErr }) : null,
          status === "idle" ? n.jsx("p", { className: "faint", children: "填写左侧参数后点击「运行」。" }) : null,
          outKeys.length ? n.jsxs("div", { style: { marginBottom: 14 }, "data-workflow-outputs": "true", children: [
            n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 6 }, children: "命名输出" }),
            outKeys.map((ok) => n.jsxs("div", { className: "hub-field-row", children: [
              n.jsx("strong", { children: ok }),
              n.jsx("span", { style: { wordBreak: "break-word" }, children: typeof outputs[ok] === "string" ? outputs[ok] : JSON.stringify(outputs[ok]) }),
            ] }, ok)),
          ] }) : null,
          answer ? n.jsxs("div", { style: { marginBottom: 14 }, children: [
            n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 6 }, children: "回复内容" }),
            n.jsx("div", { className: "hub-preview-box", style: { whiteSpace: "pre-wrap" }, children: answer }),
          ] }) : null,
          steps.length ? n.jsxs("div", { children: [
            n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 6 }, children: "执行步骤" }),
            steps.map((st) => n.jsxs("div", { className: "hub-sys-row", children: [
              n.jsx("span", { children: (st.name || st.nodeId || "步骤") + (st.detail ? " · " + st.detail : "") }),
              n.jsx("span", { className: "hub-badge-type", children: st.status + (st.durationMs != null ? " " + st.durationMs + "ms" : "") }),
            ] }, st.id)),
          ] }) : null,
        ] }),
      ] }),
    ] });
  }
  window.__hubWorkflowRunPage = HubWorkflowRunPage;

  /* ---------- 5. 真实「上次运行」视图 ---------- */
  function fmtJson(v) {
    if (v == null || v === "") return "";
    if (typeof v === "string") return v;
    try { return JSON.stringify(v, null, 2); } catch { return String(v); }
  }
  function HubLastRunView({ node }) {
    const app = window.__hubFlowApp;
    const appId = app && app.id;
    const nodeId = node && node.id;
    const type = node && node.data && node.data.hubType;
    const [state, setState] = k.useState({ loading: true, error: "", data: null });
    const [tick, setTick] = k.useState(0);
    k.useEffect(() => {
      let alive = true;
      setState({ loading: true, error: "", data: null });
      if (!appId || !nodeId) { setState({ loading: false, error: "", data: { found: false } }); return undefined; }
      H.hubApi("GET", "/apps/" + encodeURIComponent(appId) + "/nodes/" + encodeURIComponent(nodeId) + "/last-run")
        .then((data) => { if (alive) setState({ loading: false, error: "", data }); })
        .catch((err) => { if (alive) setState({ loading: false, error: err.message || "读取失败", data: null }); });
      return () => { alive = false; };
    }, [appId, nodeId, tick]);

    if (state.loading) return n.jsx("div", { className: "hub-empty-box", children: "正在读取最近一次运行记录…" });
    if (state.error) return n.jsxs("div", { className: "hub-last-run", children: [
      n.jsx("div", { className: "hub-err", children: state.error }),
      n.jsx("button", { type: "button", className: "btn sm", onClick: () => setTick((t) => t + 1), children: "重试" }),
    ] });
    const data = state.data;
    if (!data || !data.found || !data.step) {
      return n.jsxs("div", { className: "hub-empty-box", "data-last-run": "empty", children: [
        n.jsx("p", { style: { margin: "0 0 8px" }, children: "还没有运行过这一步。" }),
        !H.HUB_NO_TRY[type] ? n.jsx("button", { type: "button", className: "btn sm", onClick: () => window.__hubTryStep && window.__hubTryStep(node), children: "试这一步" }) : null,
      ] });
    }
    const st = data.step;
    const ok = st.status === "done" || st.nodeStatus === "succeeded";
    const fail = st.status === "failed" || st.nodeStatus === "failed";
    return n.jsxs("div", { className: "hub-last-run", "data-last-run": "found", "data-run-id": data.runId, children: [
      n.jsxs("div", { className: "hub-last-status " + (ok ? "is-done" : fail ? "is-failed" : "is-other"), children: [
        n.jsx("span", { children: ok ? "成功" : fail ? "失败" : (st.status || "已完成") }),
        n.jsx("span", { children: (st.durationMs != null ? st.durationMs + " ms" : "") }),
      ] }),
      n.jsxs("div", { className: "hub-sys-row", style: { padding: "2px 0" }, children: [
        n.jsx("span", { className: "faint", children: "运行编号" }),
        n.jsx("span", { className: "hub-badge-type", children: data.runId }),
      ] }),
      st.handle ? n.jsxs("div", { className: "hub-sys-row", style: { padding: "2px 0" }, children: [
        n.jsx("span", { className: "faint", children: "命中出口" }),
        n.jsx("span", { className: "hub-badge-type", children: st.handle }),
      ] }) : null,
      st.detail ? n.jsxs("div", { children: [
        n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 4 }, children: "摘要" }),
        n.jsx("pre", { className: "hub-pre", children: st.detail }),
      ] }) : null,
      st.inputs && Object.keys(st.inputs).length ? n.jsxs("div", { children: [
        n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 4 }, children: "输入" }),
        n.jsx("pre", { className: "hub-pre", children: fmtJson(st.inputs) }),
      ] }) : null,
      (st.outputs != null && (typeof st.outputs !== "object" || Object.keys(st.outputs).length > 0)) ? n.jsxs("div", { children: [
        n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 4 }, children: "输出" }),
        n.jsx("pre", { className: "hub-pre", children: fmtJson(st.outputs) }),
      ] }) : (st.output ? n.jsxs("div", { children: [
        n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 4 }, children: "输出" }),
        n.jsx("pre", { className: "hub-pre", children: st.output }),
      ] }) : null),
      st.error ? n.jsxs("div", { children: [
        n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 4 }, children: "错误" }),
        n.jsx("pre", { className: "hub-pre", style: { color: "#b42318" }, children: st.error }),
      ] }) : null,
    ] });
  }
  window.__hubLastRunView = HubLastRunView;

  /* ---------- 6. 带类型、分组、搜索的变量选择器与光标处插入 ---------- */
  function inferFieldType(node, field) {
    if (!node) return "String";
    if (node.type === "start") return H.hubStartOutputType(node, field);
    if (node.type === "extract") {
      const f = ((node.config || {}).fields || []).find((x) => x.key === field);
      if (f && f.type === "number" || f && f.type === "integer") return "Number";
      if (f && f.type === "boolean") return "Boolean";
      if (f && f.type === "array") return "Array";
      if (f && f.type === "object") return "Object";
      return "String";
    }
    if (node.type === "llm") return field === "usage" ? "Object" : "String";
    if (node.type === "knowledge") return field === "引用数量" ? "Number" : "String";
    if (node.type === "iteration") return field === "结果" ? "Array" : (field === "索引" || field === "总数" || field === "已处理数") ? "Number" : "String";
    if (node.type === "loop") return (field === "序号" || field === "执行次数" || field === "轮次" || field === "总数" || field === "已处理数") ? "Number" : "String";
    if (node.type === "list_op") return field === "数量" ? "Number" : "Array";
    if (node.type === "http") return field === "状态码" ? "Number" : "String";
    if (node.type === "export") return field === "文件信息" ? "Object" : "String";
    if (node.type === "tool") {
      const tid = (node.config || {}).toolId;
      const defs = (window.__hubToolOutputsMap && tid && window.__hubToolOutputsMap[tid]) || [];
      const hit = defs.find((d) => d.name === field);
      if (hit) {
        if (hit.type === "file") return "File";
        if (hit.type === "file-list") return "Array[File]";
        if (hit.type === "integer" || hit.type === "number") return "Number";
        if (hit.type === "boolean") return "Boolean";
        if (hit.type === "array") return "Array";
        if (hit.type === "object") return "Object";
      }
      return "String";
    }
    return "String";
  }

  function typedVarChoices(nodeId) {
    const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
    const items = [];
    const seen = new Set();
    const add = (group, field, value, type) => {
      if (seen.has(value)) return;
      seen.add(value);
      items.push({ group, field, value, type: type || "String", label: group + " / " + field });
    };
    const current = flow && (flow.nodes || []).find((x) => x.id === nodeId);
    if (current && current.type === "iteration") {
      add(current.title, "当前项", "{{" + current.title + ".当前项}}", "String");
      add(current.title, "索引", "{{" + current.title + ".索引}}", "Number");
    }
    if (current && current.type === "loop") {
      const lfs = current.config && current.config.mode === "condition"
        ? ["执行次数", "轮次"].concat(((current.config.variables) || []).map((v) => v.key).filter(Boolean))
        : ["当前项", "当前项名称", "序号"];
      lfs.forEach((f) => add(current.title, f, "{{" + current.title + "." + f + "}}", inferFieldType(current, f)));
    }
    H.hubUpstream(nodeId).forEach((node) => {
      const fields = H.hubNodeOutputs(node).slice();
      if (node.type === "tool") {
        const tid = (node.config || {}).toolId;
        const defs = (window.__hubToolOutputsMap && tid && window.__hubToolOutputsMap[tid]) || [];
        defs.forEach((d) => { if (d.name && !fields.includes(d.name)) fields.push(d.name); });
      }
      fields.forEach((field) => {
        if (!field) return;
        add(node.title || node.id, field, "{{" + (node.title || node.id) + "." + field + "}}", inferFieldType(node, field));
      });
    });
    (((flow && flow.settings && flow.settings.variables) || []).filter((x) => x.valueType !== "llm")).forEach((x) => {
      add("全局", x.label || x.key, "{{全局." + x.key + "}}", "String");
    });
    H.hubSystemVarChoices(window.__hubFlowApp).forEach((x) => {
      add("系统", x.label.replace(/^系统\s*\/\s*/, ""), x.value, "String");
    });
    return items;
  }

  function insertAtCursor(el, currentVal, token, onChange) {
    const str = String(currentVal == null ? "" : currentVal);
    if (el && typeof el.selectionStart === "number") {
      const start = el.selectionStart;
      const end = el.selectionEnd != null ? el.selectionEnd : start;
      const next = str.slice(0, start) + token + str.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        try {
          el.focus();
          el.setSelectionRange(start + token.length, start + token.length);
        } catch { /* 忽略 */ }
      });
      return;
    }
    onChange(str + token);
  }

  function HubVarPicker({ nodeId, onPick, filterTypes, label, inputRef }) {
    const [open, setOpen] = k.useState(false);
    const [q, setQ] = k.useState("");
    const [pos, setPos] = k.useState({ left: 0, top: 0 });
    const btnRef = k.useRef(null);
    const popRef = k.useRef(null);
    const savedSel = k.useRef(null);

    k.useEffect(() => {
      if (!open) return undefined;
      const onDown = (ev) => {
        if (popRef.current && popRef.current.contains(ev.target)) return;
        if (btnRef.current && btnRef.current.contains(ev.target)) return;
        setOpen(false);
      };
      const onKey = (ev) => { if (ev.key === "Escape") setOpen(false); };
      document.addEventListener("mousedown", onDown, true);
      document.addEventListener("keydown", onKey, true);
      return () => {
        document.removeEventListener("mousedown", onDown, true);
        document.removeEventListener("keydown", onKey, true);
      };
    }, [open]);

    const toggle = (ev) => {
      ev.preventDefault();
      if (open) { setOpen(false); return; }
      if (inputRef && inputRef.current && typeof inputRef.current.selectionStart === "number") {
        savedSel.current = [inputRef.current.selectionStart, inputRef.current.selectionEnd];
      } else {
        savedSel.current = null;
      }
      const r = btnRef.current.getBoundingClientRect();
      let left = r.right - 270;
      if (left < 8) left = 8;
      if (left + 270 > window.innerWidth - 8) left = window.innerWidth - 278;
      let top = r.bottom + 6;
      if (top + 280 > window.innerHeight - 8) top = Math.max(8, r.top - 286);
      setPos({ left, top });
      setQ("");
      setOpen(true);
    };

    const all = typedVarChoices(nodeId);
    const filtered = all.filter((item) => {
      if (filterTypes && filterTypes.length && !filterTypes.some((t) => item.type.toLowerCase() === t.toLowerCase())) return false;
      if (!q.trim()) return true;
      const kw = q.trim().toLowerCase();
      return item.label.toLowerCase().includes(kw) || item.value.toLowerCase().includes(kw) || item.type.toLowerCase().includes(kw);
    });
    const groups = [];
    const byGroup = {};
    filtered.forEach((item) => {
      if (!byGroup[item.group]) { byGroup[item.group] = []; groups.push(item.group); }
      byGroup[item.group].push(item);
    });

    const pick = (val) => {
      setOpen(false);
      if (inputRef && inputRef.current && savedSel.current) {
        try {
          inputRef.current.setSelectionRange(savedSel.current[0], savedSel.current[1]);
        } catch { /* 忽略 */ }
      }
      onPick(val, savedSel.current);
    };

    return n.jsxs("span", { className: "hub-vp-wrap", children: [
      n.jsx("button", { ref: btnRef, type: "button", className: "hub-vp-btn", "aria-label": "插入变量", onMouseDown: (e) => e.preventDefault(), onClick: toggle, children: label || "{x}" }),
      open ? n.jsxs("div", { ref: popRef, className: "hub-vp-pop", role: "listbox", "aria-label": "变量列表", style: { left: pos.left, top: pos.top }, children: [
        n.jsx("input", { className: "hub-var-input", style: { height: 30, fontSize: 12 }, placeholder: "搜索变量…", autoFocus: true, value: q, onChange: (e) => setQ(e.target.value) }),
        n.jsx("div", { className: "hub-vp-list", children: groups.length ? groups.map((g) => n.jsxs("div", { children: [
          n.jsx("div", { className: "hub-vp-group", children: g }),
          byGroup[g].map((item) => n.jsxs("button", { type: "button", className: "hub-vp-item", onClick: () => pick(item.value), children: [
            n.jsx("span", { children: item.field }),
            n.jsx("span", { className: "hub-badge-type", children: item.type }),
          ] }, item.value)),
        ] }, g)) : n.jsx("div", { className: "hub-empty-box", style: { padding: 12 }, children: "没有匹配的变量" }) }),
      ] }) : null,
    ] });
  }

  function renderVarChips(text) {
    const str = String(text || "");
    if (!str) return null;
    const parts = str.split(/(\{\{[^{}]+\}\})/g);
    return parts.map((part, idx) => {
      if (part.startsWith("{{") && part.endsWith("}}")) {
        const inner = part.slice(2, -2).trim();
        return n.jsx("span", { className: "hub-chip", children: inner }, "c" + idx);
      }
      return n.jsx("span", { children: part }, "t" + idx);
    });
  }

  function HubVarInput({ nodeId, value, onChange, multiline, placeholder, ariaLabel, minHeight, filterTypes, singleReplace }) {
    const ref = k.useRef(null);
    const handlePick = (token, sel) => {
      if (singleReplace) { onChange(token); return; }
      const str = String(value == null ? "" : value);
      if (sel && typeof sel[0] === "number") {
        const next = str.slice(0, sel[0]) + token + str.slice(sel[1]);
        onChange(next);
        requestAnimationFrame(() => {
          try { if (ref.current) { ref.current.focus(); ref.current.setSelectionRange(sel[0] + token.length, sel[0] + token.length); } } catch { /* 忽略 */ }
        });
      } else {
        insertAtCursor(ref.current, str, token, onChange);
      }
    };
    return n.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 4 }, children: [
      n.jsxs("div", { style: { display: "flex", alignItems: "flex-start", gap: 6 }, children: [
        multiline
          ? n.jsx("textarea", { ref, className: "hub-var-textarea", style: { flex: 1, minHeight: minHeight || 84 }, "aria-label": ariaLabel, placeholder: placeholder || "", value: value || "", onChange: (e) => onChange(e.target.value) })
          : n.jsx("input", { ref, className: "hub-var-input", style: { flex: 1, height: 34 }, "aria-label": ariaLabel, placeholder: placeholder || "", value: value == null ? "" : value, onChange: (e) => onChange(e.target.value) }),
        n.jsx(HubVarPicker, { nodeId, onPick: handlePick, filterTypes, inputRef: ref, label: "{x}" }),
      ] }),
      multiline && String(value || "").includes("{{") ? n.jsx("div", { className: "hub-preview-box", "data-var-preview": "true", children: renderVarChips(value) }) : null,
    ] });
  }

  /* ---------- 7. GitHub 溯源工具注册与同步弹窗 ---------- */
  async function reloadToolsList() {
    const res = await H.hubTry("/tools");
    if (!res.ok || !Array.isArray(res.data)) return;
    window.__hubToolOutputsMap = window.__hubToolOutputsMap || {};
    res.data.forEach((t) => {
      if (t.outputs && t.outputs.length) window.__hubToolOutputsMap[t.id] = t.outputs;
    });
    const list = H.getTools && H.getTools();
    if (Array.isArray(list) && H.hubToTool) {
      list.splice(0, list.length, ...res.data.map(H.hubToTool));
      if (H.renderShell) H.renderShell();
    }
  }

  window.__hubSyncGithubTool = async (toolId, toast) => {
    try {
      const updated = await H.hubApi("POST", "/tools/" + encodeURIComponent(toolId) + "/sync", {});
      await reloadToolsList();
      const sha = updated && updated.source && updated.source.commitSha ? updated.source.commitSha.slice(0, 7) : "";
      if (toast) toast("已同步「" + (updated.name || "") + "」@" + sha);
    } catch (err) {
      if (toast) toast(err.message || "同步失败");
    }
  };

  window.__hubOpenGithubToolModal = async (toast) => {
    const [catRes, secRes] = await Promise.all([H.hubTry("/tools/github/catalog"), H.hubTry("/secrets")]);
    const catalog = catRes.ok && Array.isArray(catRes.data) ? catRes.data : [];
    const secrets = secRes.ok && Array.isArray(secRes.data) ? secRes.data.filter((s) => s.purpose === "tool") : [];
    const defRepo = (catalog[0] && catalog[0].repo) || "Ethan3114/enterprise-knowledge-hub";
    const defPath = (catalog[0] && catalog[0].path) || "tools/pdf_strip_watermark";

    const mask = document.createElement("div");
    mask.className = "hub-var-mask";
    mask.setAttribute("data-hub-modal", "github-tool");
    mask.innerHTML =
      '<div class="hub-var-modal is-wide" role="dialog" aria-modal="true" aria-label="从 GitHub 注册可溯源工具">' +
        '<h2 class="hub-var-title">从 GitHub 注册可溯源工具</h2>' +
        '<div class="hub-var-body">' +
          (catalog.length ? '<div class="hub-var-group"><label class="hub-var-label">本仓已发现的工具（一键填充）</label><div style="display:flex;gap:6px;flex-wrap:wrap" data-f="chips">' +
            catalog.map((c, idx) => '<button type="button" class="btn sm" data-chip="' + idx + '">' + escHtml(c.name) + ' (' + escHtml(c.key) + ')</button>').join("") +
          '</div></div>' : "") +
          '<div class="hub-kv-row">' +
            '<div class="hub-var-group" style="flex:2"><label class="hub-var-label">GitHub 仓库 (owner/repo)</label><input class="hub-var-input" data-f="repo" value="' + escHtml(defRepo) + '" /></div>' +
            '<div class="hub-var-group" style="flex:1"><label class="hub-var-label">来源模式</label><select class="hub-var-select" data-f="mode"><option value="local">本仓 Git 校验</option><option value="github">GitHub 远程拉取</option></select></div>' +
          '</div>' +
          '<div class="hub-kv-row">' +
            '<div class="hub-var-group" style="flex:2"><label class="hub-var-label">工具目录路径</label><input class="hub-var-input" data-f="path" value="' + escHtml(defPath) + '" placeholder="tools/pdf_strip_watermark" /></div>' +
            '<div class="hub-var-group" style="flex:1"><label class="hub-var-label">分支 / Tag / Commit</label><input class="hub-var-input" data-f="ref" value="main" /></div>' +
          '</div>' +
          '<div data-f="secrets-box"></div>' +
          '<div data-f="preview-box" class="hub-preview-box" style="display:none"></div>' +
          '<div class="hub-err" data-f="err" style="display:none"></div>' +
        '</div>' +
        '<div class="hub-var-foot">' +
          '<button type="button" class="hub-btn-cancel" data-act="cancel">取消</button>' +
          '<button type="button" class="hub-btn-cancel" data-act="preview">预检清单</button>' +
          '<button type="button" class="hub-btn-save" data-act="register">确认注册上线</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mask);
    const close = () => { document.removeEventListener("keydown", onKey, true); mask.remove(); };
    const onKey = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); close(); } };
    document.addEventListener("keydown", onKey, true);
    mask.addEventListener("mousedown", (ev) => { if (ev.target === mask) close(); });
    mask.querySelector("[data-act=cancel]").onclick = close;

    const errEl = mask.querySelector("[data-f=err]");
    const prevEl = mask.querySelector("[data-f=preview-box]");
    const secBox = mask.querySelector("[data-f=secrets-box]");

    const renderSecrets = (secDefs) => {
      if (!secDefs || !secDefs.length) { secBox.innerHTML = ""; return; }
      secBox.innerHTML = '<div class="hub-var-group"><label class="hub-var-label">密钥绑定（从平台密钥库选择，明文不可见）</label>' +
        secDefs.map((sd) =>
          '<div class="hub-kv-row"><span style="width:120px;font-size:12px">' + escHtml(sd.name) + (sd.required ? " *" : "") + '</span>' +
          '<select class="hub-var-select" style="flex:1" data-sec-name="' + escHtml(sd.name) + '"><option value="">不绑定（使用服务端默认）</option>' +
          secrets.map((s) => '<option value="' + escHtml(s.id) + '">' + escHtml(s.name) + '</option>').join("") +
          '</select></div>'
        ).join("") + '</div>';
    };

    const collectPayload = () => {
      const secretBindings = {};
      secBox.querySelectorAll("[data-sec-name]").forEach((sel) => {
        if (sel.value) secretBindings[sel.getAttribute("data-sec-name")] = sel.value;
      });
      return {
        repo: mask.querySelector("[data-f=repo]").value.trim(),
        path: mask.querySelector("[data-f=path]").value.trim(),
        ref: mask.querySelector("[data-f=ref]").value.trim() || "main",
        sourceMode: mask.querySelector("[data-f=mode]").value,
        secretBindings,
      };
    };

    const doPreview = async () => {
      errEl.style.display = "none";
      try {
        const res = await H.hubApi("POST", "/tools/github/preview", collectPayload());
        const m = res.manifest, s = res.source;
        renderSecrets(m.secrets || []);
        prevEl.style.display = "block";
        prevEl.innerHTML =
          '<div><strong>' + escHtml(m.name) + '</strong> (<code>' + escHtml(m.key) + '</code> · v' + escHtml(m.version) + ')</div>' +
          '<div class="faint" style="margin:4px 0">' + escHtml(m.description) + '</div>' +
          '<div style="font-size:12px">Commit: <code>' + escHtml(s.commitSha.slice(0, 12)) + '</code> · SHA256: <code>' + escHtml(s.codeSha256.slice(0, 12)) + '</code> · <a href="' + escHtml(s.permalink) + '" target="_blank" rel="noopener noreferrer" style="color:#155eef">查看 GitHub 源码 ↗</a></div>' +
          '<div style="font-size:12px;margin-top:6px">入参：' + ((m.parameters || []).map((p) => '<code>' + escHtml(p.name) + ':' + escHtml(p.type) + '</code>').join("、") || "无") + '</div>' +
          '<div style="font-size:12px;margin-top:2px">出参：' + ((m.outputs || []).map((o) => '<code>' + escHtml(o.name) + ':' + escHtml(o.type) + '</code>').join("、") || "结果") + '</div>';
      } catch (err) {
        prevEl.style.display = "none";
        errEl.textContent = err.message || "预检失败";
        errEl.style.display = "block";
      }
    };

    mask.querySelectorAll("[data-chip]").forEach((btn) => {
      btn.onclick = () => {
        const item = catalog[Number(btn.getAttribute("data-chip"))];
        if (!item) return;
        mask.querySelector("[data-f=repo]").value = item.repo;
        mask.querySelector("[data-f=path]").value = item.path;
        mask.querySelector("[data-f=ref]").value = item.ref || "main";
        doPreview();
      };
    });
    mask.querySelector("[data-act=preview]").onclick = doPreview;
    mask.querySelector("[data-act=register]").onclick = async () => {
      errEl.style.display = "none";
      try {
        const created = await H.hubApi("POST", "/tools/github", collectPayload());
        await reloadToolsList();
        if (toast) toast("已注册 GitHub 工具「" + created.name + "」");
        close();
      } catch (err) {
        errEl.textContent = err.message || "注册失败";
        errEl.style.display = "block";
      }
    };
  };

  /* 导出给 hub-ui-start.js 和 hub-ui-nodes.js */
  window.__hubCore = {
    scheduleNodeSave, flushNodeSave, cancelNodeSave,
    collectBodyChildren, typedVarChoices, insertAtCursor,
    HubVarPicker, HubVarInput, renderVarChips, HubLastRunView,
    escHtml,
  };
})();
