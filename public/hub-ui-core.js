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

  function fmtFileSize(bytes) {
    const nBytes = Number(bytes);
    if (!Number.isFinite(nBytes) || nBytes < 0) return "";
    if (nBytes < 1024) return nBytes + " B";
    if (nBytes < 1024 * 1024) return (nBytes / 1024).toFixed(1) + " KB";
    return (nBytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function isFileLikeObj(v) {
    if (!v || typeof v !== "object" || Array.isArray(v)) return false;
    if (typeof v.downloadUrl === "string" && v.downloadUrl) return true;
    if (typeof v.id === "string" && v.id && typeof v.name === "string" && v.name && (v.transferMethod === "tool_file" || v.extension != null || v.size != null)) return true;
    return false;
  }

  function parseOutputValue(raw) {
    if (raw == null) return { kind: "empty", value: "" };
    let val = raw;
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
        try { val = JSON.parse(trimmed); } catch { val = raw; }
      }
    }
    if (isFileLikeObj(val)) {
      return {
        kind: "file",
        file: {
          ...val,
          downloadUrl: val.downloadUrl || ("/api/uploads/" + encodeURIComponent(val.id) + "/download"),
        },
      };
    }
    if (Array.isArray(val) && val.length === 0) {
      return { kind: "empty-list", value: "无" };
    }
    if (Array.isArray(val) && val.length > 0 && val.every(isFileLikeObj)) {
      return {
        kind: "file-list",
        files: val.map((item) => ({
          ...item,
          downloadUrl: item.downloadUrl || ("/api/uploads/" + encodeURIComponent(item.id) + "/download"),
        })),
      };
    }
    if (typeof val === "string") {
      return { kind: val.length > 160 || val.indexOf("\n") >= 0 ? "long-text" : "text", value: val };
    }
    if (typeof val === "object") {
      return { kind: "json", value: JSON.stringify(val, null, 2) };
    }
    return { kind: "text", value: String(val) };
  }

  function triggerTextDownload(filename, text) {
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function uploadSingleFile(file) {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/uploads", { method: "POST", credentials: "same-origin", body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || "文件上传失败");
    return data;
  }

  function initFieldValues(fields) {
    const init = {};
    (fields || []).forEach((f) => {
      if (f.type === "checkbox") init[f.key] = f.defaultChecked === true;
      else if (f.type === "file") init[f.key] = null;
      else if (f.type === "file-list") init[f.key] = [];
      else if (f.default != null && f.default !== "") init[f.key] = String(f.default);
      else init[f.key] = "";
    });
    return init;
  }

  function buildPayloadFields(allFields, values) {
    const payload = {};
    (allFields || []).forEach((f) => {
      if (f.hidden) {
        if (f.type === "checkbox" && f.defaultChecked != null) payload[f.key] = f.defaultChecked;
        else if (f.default != null) payload[f.key] = f.default;
        return;
      }
      const v = values[f.key];
      if (f.type === "json_object" && typeof v === "string") {
        const t = v.trim();
        if (!t) { payload[f.key] = ""; return; }
        try { payload[f.key] = JSON.parse(t); } catch { payload[f.key] = t; }
        return;
      }
      if (f.type === "file") {
        payload[f.key] = v || "";
        return;
      }
      if (f.type === "file-list") {
        payload[f.key] = Array.isArray(v) ? v : [];
        return;
      }
      payload[f.key] = v;
    });
    return payload;
  }

  function HubFileUploadField({ field, value, onChange, onError }) {
    const multi = field.type === "file-list";
    const [busy, setBusy] = k.useState(false);
    const inputRef = k.useRef(null);
    const exts = Array.isArray(field.extensions) ? field.extensions.filter(Boolean) : [];
    const accept = exts.length
      ? exts.map((e) => (String(e).startsWith(".") ? e : "." + e)).join(",")
      : undefined;
    const files = multi ? (Array.isArray(value) ? value : []) : (value ? [value] : []);

    const handleFiles = async (fileList) => {
      const arr = Array.from(fileList || []);
      if (!arr.length) return;
      setBusy(true);
      try {
        const uploaded = [];
        for (const f of arr) {
          const saved = await uploadSingleFile(f);
          uploaded.push(saved);
        }
        if (multi) onChange(files.concat(uploaded));
        else onChange(uploaded[uploaded.length - 1]);
      } catch (err) {
        if (onError) onError(err.message || "上传失败");
      } finally {
        setBusy(false);
        if (inputRef.current) inputRef.current.value = "";
      }
    };

    const removeAt = (idx) => {
      if (multi) onChange(files.filter((_, i) => i !== idx));
      else onChange(null);
    };

    return n.jsxs("div", { className: "hub-file-field", children: [
      n.jsx("input", {
        ref: inputRef,
        type: "file",
        multiple: multi,
        accept: accept,
        style: { display: "none" },
        "aria-label": field.label || field.key,
        onChange: (e) => handleFiles(e.target.files),
      }),
      files.map((item, idx) => n.jsxs("div", { className: "hub-file-chip", children: [
        n.jsx("span", { className: "hub-file-chip-icon", children: "📄" }),
        n.jsxs("div", { className: "hub-file-chip-meta", children: [
          n.jsx("div", { className: "hub-file-chip-name", title: item.name, children: item.name || item.id }),
          item.size != null ? n.jsx("div", { className: "faint", style: { fontSize: 11 }, children: fmtFileSize(item.size) }) : null,
        ] }),
        n.jsx("button", { type: "button", className: "btn sm ghost", style: { padding: "0 6px", height: 22, color: "#667085", flex: "none" }, "aria-label": "移除文件", onClick: () => removeAt(idx), children: "×" }),
      ] }, item.id || idx)),
      (!files.length || multi) ? n.jsxs("button", {
        type: "button",
        className: "hub-file-drop",
        disabled: busy,
        onClick: () => inputRef.current && inputRef.current.click(),
        children: [
          n.jsx("span", { style: { fontSize: 13, fontWeight: 500, color: "#155eef" }, children: busy ? "正在上传…" : (files.length ? "+ 继续上传文件" : "点击上传文件") }),
          exts.length ? n.jsx("span", { className: "faint", style: { fontSize: 11 }, children: "支持 " + exts.map((e) => "." + String(e).replace(/^\./, "")).join(" / ") }) : null,
        ],
      }) : n.jsx("button", {
        type: "button",
        className: "btn sm ghost",
        style: { marginTop: 4, fontSize: 12, color: "#155eef", padding: "0 6px", height: 24 },
        disabled: busy,
        onClick: () => inputRef.current && inputRef.current.click(),
        children: busy ? "正在上传…" : "重新选择文件",
      }),
    ] });
  }

  function HubFieldInputControl({ field, value, onChange, onError }) {
    const label = field.label || field.key;
    if (field.type === "file" || field.type === "file-list") {
      return n.jsx(HubFileUploadField, { field, value, onChange, onError });
    }
    if (field.type === "textarea" || field.type === "json_object") {
      return n.jsx("textarea", {
        className: "hub-var-textarea",
        "aria-label": label,
        placeholder: field.placeholder || (field.type === "json_object" ? '{"key": "value"}' : ""),
        value: typeof value === "string" ? value : (value ? JSON.stringify(value, null, 2) : ""),
        onChange: (e) => onChange(e.target.value),
      });
    }
    if (field.type === "select") {
      return n.jsxs("select", {
        className: "hub-var-select",
        "aria-label": label,
        value: value || "",
        onChange: (e) => onChange(e.target.value),
        children: [n.jsx("option", { value: "", children: field.placeholder || "请选择" })].concat(
          (field.options || []).map((opt) => n.jsx("option", { value: opt, children: opt }, opt))
        ),
      });
    }
    if (field.type === "multiselect") {
      const selected = String(value || "").split("、").filter(Boolean);
      const toggle = (opt) => {
        const next = selected.includes(opt) ? selected.filter((x) => x !== opt) : selected.concat([opt]);
        onChange(next.join("、"));
      };
      return n.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 6 }, children: (field.options || []).map((opt) => n.jsx("button", {
        type: "button",
        className: "btn sm" + (selected.includes(opt) ? " primary" : ""),
        style: { height: 26, fontSize: 12 },
        onClick: () => toggle(opt),
        children: opt,
      }, opt)) });
    }
    if (field.type === "checkbox") {
      return n.jsxs("label", { className: "hub-var-check-row", children: [
        n.jsx("input", { type: "checkbox", checked: !!value, onChange: (e) => onChange(e.target.checked) }),
        field.placeholder || "开启",
      ] });
    }
    return n.jsx("input", {
      className: "hub-var-input",
      type: field.type === "number" ? "number" : "text",
      "aria-label": label,
      placeholder: field.placeholder || "",
      value: value == null ? "" : value,
      onChange: (e) => onChange(e.target.value),
    });
  }

  function HubFileDownloadCard({ file }) {
    const ext = (file.extension || (file.name && file.name.includes(".") ? file.name.split(".").pop() : "") || "FILE").toUpperCase();
    return n.jsxs("div", { className: "hub-out-file", children: [
      n.jsx("span", { className: "hub-out-file-badge", children: ext.slice(0, 4) }),
      n.jsxs("div", { className: "hub-out-file-meta", children: [
        n.jsx("div", { className: "hub-out-file-name", title: file.name, children: file.name || file.id }),
        file.size != null ? n.jsx("div", { className: "faint", style: { fontSize: 11 }, children: fmtFileSize(file.size) }) : null,
      ] }),
      n.jsx("a", {
        className: "btn sm primary",
        style: { flex: "none", height: 26, padding: "0 10px", fontSize: 12, textDecoration: "none" },
        href: file.downloadUrl,
        download: file.name || "download",
        children: "下载",
      }),
    ] });
  }

  const OUTPUT_KEY_LABELS = {
    markdown: { label: "Markdown 正文", hint: "解析后的正文（含表格、公式与图片引用）" },
    merged_markdown: { label: "合并 Markdown 正文", hint: "各分片合并后的完整正文" },
    retrieval_markdown: { label: "检索优化 Markdown", hint: "已规范化表格、适合直接导入知识库" },
    markdown_file: { label: "Markdown 文件", hint: "" },
    result_zip: { label: "完整解析包（.zip）", hint: "包含 Markdown 正文与全部图片目录" },
    images: { label: "PDF 中提取的图片", hint: "原 PDF 中的图表/配图，与 Markdown 配套使用" },
    images_zip: { label: "提取图片压缩包", hint: "" },
    clean_pdf: { label: "去水印 PDF", hint: "已清除水印的干净 PDF 文件" },
    summary: { label: "执行统计", hint: "工具运行的字数/图片数统计，非 AI 内容摘要" },
    page_count: { label: "总页数", hint: "" },
    removed_slanted: { label: "去除斜向水印", hint: "" },
    part_count: { label: "切分片数", hint: "" },
  };

  function outputKeyMeta(key) {
    return OUTPUT_KEY_LABELS[key] || { label: key, hint: "" };
  }

  function HubOutputRenderer({ outputs, answer, runId }) {
    const [copiedKey, setCopiedKey] = k.useState("");
    const [expandedLists, setExpandedLists] = k.useState({});
    const keys = Object.keys(outputs || {});
    const parsedList = keys.map((ok) => ({ key: ok, meta: outputKeyMeta(ok), parsed: parseOutputValue(outputs[ok]) }));
    const hasDownloadable = parsedList.some((x) => ["file", "file-list", "long-text"].includes(x.parsed.kind)) || (answer && answer.length > 0);
    const copyText = (key, text) => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          setCopiedKey(key);
          setTimeout(() => setCopiedKey((cur) => (cur === key ? "" : cur)), 1600);
        }).catch(() => {});
      }
    };
    return n.jsxs("div", { className: "hub-out-wrap", "data-workflow-outputs": keys.length ? "true" : undefined, children: [
      (runId && hasDownloadable) ? n.jsxs("div", { className: "hub-bundle-bar", children: [
        n.jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [
          n.jsx("div", { style: { fontSize: 12, fontWeight: 700, color: "#101828" }, children: "一键打包下载全部产物" }),
          n.jsx("div", { className: "faint", style: { fontSize: 11 }, children: "包含 Markdown 与配套图片目录（.zip）" }),
        ] }),
        n.jsx("a", {
          className: "btn sm primary",
          style: { flex: "none", textDecoration: "none" },
          href: "/api/flow-runs/" + encodeURIComponent(runId) + "/bundle.zip",
          download: "result-" + String(runId).slice(0, 8) + ".zip",
          children: "打包下载 .zip",
        }),
      ] }) : null,
      parsedList.map(({ key: ok, meta, parsed }) => {
        const titleRow = n.jsxs("div", { className: "row", style: { gap: 6, minWidth: 0, flexWrap: "wrap" }, children: [
          n.jsx("span", { className: "hub-out-key", style: { marginBottom: 0, textTransform: "none", color: "#344054", fontSize: 12 }, children: meta.label }),
          meta.label !== ok ? n.jsx("span", { className: "hub-badge-type", style: { fontSize: 10 }, children: ok }) : null,
        ] });
        if (parsed.kind === "file") {
          return n.jsxs("div", { className: "hub-out-block", children: [
            titleRow,
            n.jsx(HubFileDownloadCard, { file: parsed.file }),
          ] }, ok);
        }
        if (parsed.kind === "empty-list") {
          return n.jsxs("div", { className: "hub-out-kv", children: [
            n.jsx("strong", { style: { flex: "none", color: "#344054" }, children: meta.label }),
            n.jsx("span", { className: "faint", children: "未提取到文件" }),
          ] }, ok);
        }
        if (parsed.kind === "file-list") {
          const isLong = parsed.files.length > 3;
          const open = !isLong || !!expandedLists[ok];
          return n.jsxs("div", { className: "hub-out-block", children: [
            n.jsxs("div", { className: "hub-sec-head", style: { marginBottom: 2 }, children: [
              n.jsxs("div", { className: "row", style: { gap: 6 }, children: [
                n.jsx("span", { className: "hub-out-key", style: { marginBottom: 0, textTransform: "none", color: "#344054", fontSize: 12 }, children: meta.label + "（共 " + parsed.files.length + " 个）" }),
              ] }),
              isLong ? n.jsx("button", {
                type: "button",
                className: "btn sm ghost",
                style: { height: 22, padding: "0 6px", fontSize: 11, color: "#155eef" },
                onClick: () => setExpandedLists((prev) => ({ ...prev, [ok]: !prev[ok] })),
                children: open ? "收起列表" : "展开单张下载",
              }) : null,
            ] }),
            meta.hint ? n.jsx("div", { className: "faint", style: { fontSize: 11 }, children: meta.hint }) : null,
            open ? n.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6, maxHeight: 240, overflowY: "auto", marginTop: 4 }, children: parsed.files.map((f, i) => n.jsx(HubFileDownloadCard, { file: f }, f.id || i)) }) : null,
          ] }, ok);
        }
        if (parsed.kind === "long-text" || parsed.kind === "json" || /markdown|^md$|_md$/i.test(ok)) {
          const isMd = /markdown|^md$|_md$/i.test(ok);
          const isJson = parsed.kind === "json";
          return n.jsxs("div", { className: "hub-out-block", children: [
            n.jsxs("div", { className: "hub-sec-head", style: { marginBottom: 4 }, children: [
              titleRow,
              n.jsxs("div", { style: { display: "flex", gap: 4, flex: "none" }, children: [
                n.jsx("button", { type: "button", className: "btn sm", style: { height: 24, padding: "0 8px", fontSize: 11 }, onClick: () => copyText(ok, parsed.value), children: copiedKey === ok ? "已复制" : "复制" }),
                n.jsx("button", { type: "button", className: "btn sm primary", style: { height: 24, padding: "0 8px", fontSize: 11 }, onClick: () => triggerTextDownload(ok + (isJson ? ".json" : (isMd ? ".md" : ".txt")), parsed.value), children: isJson ? "下载 JSON" : (isMd ? "下载 .md" : "下载文本") }),
              ] }),
            ] }),
            meta.hint ? n.jsx("div", { className: "faint", style: { fontSize: 11, marginBottom: 2 }, children: meta.hint }) : null,
            n.jsx("pre", { className: "hub-pre", style: { maxHeight: 220 }, children: parsed.value }),
          ] }, ok);
        }
        return n.jsxs("div", { className: "hub-out-kv", children: [
          n.jsxs("div", { style: { flex: "none" }, children: [
            n.jsx("strong", { style: { color: "#344054" }, children: meta.label }),
            meta.hint ? n.jsx("div", { className: "faint", style: { fontSize: 10 }, children: meta.hint }) : null,
          ] }),
          n.jsx("span", { style: { wordBreak: "break-word", color: "#101828", textAlign: "right", minWidth: 0 }, children: parsed.value === "" ? "（空）" : parsed.value }),
        ] }, ok);
      }),
      answer ? n.jsxs("div", { className: "hub-out-block", children: [
        n.jsxs("div", { className: "hub-sec-head", style: { marginBottom: 4 }, children: [
          n.jsx("span", { className: "hub-out-key", style: { marginBottom: 0, textTransform: "none", color: "#344054", fontSize: 12 }, children: "输出内容" }),
          n.jsx("button", { type: "button", className: "btn sm", style: { height: 24, padding: "0 8px", fontSize: 11 }, onClick: () => copyText("__answer", answer), children: copiedKey === "__answer" ? "已复制" : "复制" }),
        ] }),
        n.jsx("div", { className: "hub-preview-box", style: { whiteSpace: "pre-wrap", maxHeight: 280, overflowY: "auto" }, children: answer }),
      ] }) : null,
    ] });
  }

  /* ---------- 4. 编排页「运行调试」真实面板（对齐 Dify：输入 / 结果 / 追踪） ---------- */
  function HubDebugPanel({ app, nodes, onClose, onPick }) {
    const navigate = H.useNavigate();
    const isWorkflow = app && app.type === "workflow";
    const [tab, setTab] = k.useState("input");
    const [question, setQuestion] = k.useState("");
    const [values, setValues] = k.useState({});
    const [uploads, setUploads] = k.useState([]);
    const [running, setRunning] = k.useState(false);
    const [status, setStatus] = k.useState("idle");
    const [runId, setRunId] = k.useState("");
    const [durationMs, setDurationMs] = k.useState(0);
    const [steps, setSteps] = k.useState([]);
    const [answer, setAnswer] = k.useState("");
    const [outputs, setOutputs] = k.useState({});
    const [pending, setPending] = k.useState(null);
    const [resumeForm, setResumeForm] = k.useState({});
    const [resumeNote, setResumeNote] = k.useState("");
    const [runErr, setRunErr] = k.useState("");
    const [openStep, setOpenStep] = k.useState("");
    const [restoredFromHistory, setRestoredFromHistory] = k.useState(false);

    k.useEffect(() => {
      if (!app || !app.id) return undefined;
      let alive = true;
      H.hubTry("/apps/" + encodeURIComponent(app.id) + "/flow-runs?limit=1").then((listRes) => {
        if (!alive || !listRes.ok || !Array.isArray(listRes.data) || !listRes.data.length) return;
        const latest = listRes.data[0];
        if (!latest || !latest.id) return;
        return H.hubTry("/flow-runs/" + encodeURIComponent(latest.id)).then((detailRes) => {
          if (!alive || !detailRes.ok || !detailRes.data) return;
          const d = detailRes.data;
          setRunId((cur) => cur || d.id || "");
          setStatus((cur) => (cur === "idle" ? (d.status || "done") : cur));
          setDurationMs((cur) => cur || Number(d.durationMs) || 0);
          setSteps((cur) => (cur.length ? cur : (Array.isArray(d.steps) ? d.steps : [])));
          setAnswer((cur) => cur || d.answer || "");
          setOutputs((cur) => (Object.keys(cur || {}).length ? cur : (d.outputs || {})));
          if (d.error) setRunErr((cur) => cur || d.error);
          setRestoredFromHistory(true);
        });
      });
      return () => { alive = false; };
    }, [app && app.id]);

    const draftFlow = (window.__hubDraftFlow && app && window.__hubDraftFlow[app.id]) || null;
    const startNode = draftFlow && (draftFlow.nodes || []).find((nd) => nd.type === "start");
    const allFields = (startNode && startNode.config && Array.isArray(startNode.config.fields)) ? startNode.config.fields : [];
    const visibleFields = allFields.filter((f) => !f.hidden);
    const allowUpload = !!(startNode && startNode.config && startNode.config.allowUpload);
    const fieldSig = allFields.map((f) => f.key + ":" + f.type + ":" + (f.default ?? "") + ":" + (f.defaultChecked ?? "")).join("|");

    k.useEffect(() => {
      const defaults = initFieldValues(allFields);
      setValues((prev) => {
        const next = { ...defaults };
        Object.keys(next).forEach((kName) => {
          if (prev[kName] !== undefined && prev[kName] !== "" && prev[kName] !== null) next[kName] = prev[kName];
        });
        return next;
      });
    }, [app && app.id, fieldSig]);

    const resetCanvasStatus = () => {
      if (!window.__hubPatchCanvas || !nodes) return;
      nodes.forEach((nd) => window.__hubPatchCanvas(nd.id, { status: undefined, ms: undefined }));
    };

    const consumeStream = async (res) => {
      await readSseStream(res, (msg) => {
        if (msg.runId) setRunId(msg.runId);
        if (msg.type === "step") {
          const stObj = msg.step || msg;
          setSteps((prev) => {
            const next = prev.slice();
            const idx = next.findIndex((s) => s.id === stObj.id);
            if (idx >= 0) next[idx] = { ...next[idx], ...stObj };
            else next.push(stObj);
            return next;
          });
          if (stObj.nodeId && window.__hubPatchCanvas) {
            const mapped = stObj.status === "done" ? "success" : stObj.status === "failed" ? "failed" : stObj.status === "waiting" ? "waiting" : "running";
            window.__hubPatchCanvas(stObj.nodeId, { status: mapped, ms: stObj.durationMs != null ? stObj.durationMs : undefined });
          }
        } else if ((msg.type === "token" || msg.type === "delta") && msg.text) {
          setAnswer((prev) => prev + msg.text);
        } else if (msg.type === "input_required") {
          setPending(msg);
          setStatus("waiting");
          setTab("result");
        } else if (msg.type === "paused") {
          setStatus("waiting");
          setTab("result");
        } else if (msg.type === "done") {
          setStatus("done");
          if (msg.durationMs != null) setDurationMs(msg.durationMs);
          if (msg.outputs) setOutputs(msg.outputs);
          setPending(null);
          setTab("result");
        } else if (msg.type === "error") {
          setStatus("failed");
          setRunErr(msg.message || "执行出错");
          setTab("result");
        }
      });
    };

    const startRun = async (ev) => {
      if (ev && ev.preventDefault) ev.preventDefault();
      if (running || !app) return;
      if (window.__hubFlushSaves) {
        try { await window.__hubFlushSaves(); } catch {}
      }
      setRunning(true);
      setStatus("running");
      setRunErr("");
      setAnswer("");
      setOutputs({});
      setSteps([]);
      setPending(null);
      setDurationMs(0);
      setRunId("");
      setRestoredFromHistory(false);
      resetCanvasStatus();

      const liveFlow = (window.__hubDraftFlow && window.__hubDraftFlow[app.id]) || null;
      const payloadFields = buildPayloadFields(allFields, values);
      try {
        const res = await fetch("/api/apps/" + encodeURIComponent(app.id) + "/flow/run", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            flow: liveFlow || undefined,
            question: isWorkflow ? "" : question,
            fields: payloadFields,
            uploadIds: uploads.map((u) => u.id),
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || "运行失败");
        }
        setTab("trace");
        await consumeStream(res);
      } catch (err) {
        setStatus("failed");
        setRunErr(err.message || "运行失败");
      } finally {
        setRunning(false);
      }
    };

    const resumeRun = async (payload) => {
      if (!runId || running) return;
      setRunning(true);
      setStatus("running");
      setRunErr("");
      try {
        const res = await fetch("/api/runs/" + encodeURIComponent(runId) + "/resume", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || "继续运行失败");
        }
        setPending(null);
        await consumeStream(res);
      } catch (err) {
        setStatus("failed");
        setRunErr(err.message || "继续运行失败");
      } finally {
        setRunning(false);
      }
    };

    const runningStep = steps.find((s) => s.status === "running");
    const totalMs = durationMs || steps.reduce((acc, s) => acc + (Number(s.durationMs) || 0), 0);
    const hasResult = status !== "idle" || Object.keys(outputs || {}).length > 0 || !!answer || !!runErr;

    return n.jsxs("div", { className: "hub-panel", "data-debug-panel": isWorkflow ? "workflow" : "chatflow", children: [
      n.jsxs("div", { className: "hub-panel-head", style: { borderBottom: "1px solid #eaecf0", paddingBottom: 10 }, children: [
        n.jsx("span", { className: "hub-panel-icon", style: { background: "#155eef" }, children: "▶" }),
        n.jsx("strong", { style: { fontSize: 14, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: "测试运行" }),
        n.jsx("span", { className: "tag orange", style: { flex: "none" }, children: "草稿" }),
        n.jsx("button", { type: "button", className: "btn sm ghost", style: { flex: "none", padding: "0 8px", height: 26, fontSize: 12 }, onClick: () => window.__hubRuns && window.__hubRuns(app), children: "记录" }),
        n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "关闭调试", onClick: () => { resetCanvasStatus(); if (onClose) onClose(); }, children: "×" }),
      ] }),
      n.jsxs("div", { className: "hub-panel-tabs", role: "tablist", children: [
        n.jsx("button", { type: "button", role: "tab", "aria-selected": tab === "input", className: "hub-panel-tab" + (tab === "input" ? " is-on" : ""), onClick: () => setTab("input"), children: "输入" }),
        n.jsx("button", { type: "button", role: "tab", "aria-selected": tab === "result", className: "hub-panel-tab" + (tab === "result" ? " is-on" : ""), onClick: () => setTab("result"), children: "结果" + (hasResult && status === "done" ? " ●" : "") }),
        n.jsx("button", { type: "button", role: "tab", "aria-selected": tab === "trace", className: "hub-panel-tab" + (tab === "trace" ? " is-on" : ""), onClick: () => setTab("trace"), children: "追踪" + (steps.length ? " (" + steps.length + ")" : "") }),
      ] }),
      n.jsxs("div", { className: "hub-panel-body", children: [
        tab === "input" ? n.jsxs("form", { onSubmit: startRun, style: { display: "flex", flexDirection: "column", gap: 12 }, children: [
          (restoredFromHistory && status === "done" && runId) ? n.jsxs("div", { className: "hub-last-status is-done", style: { cursor: "pointer" }, onClick: () => setTab("result"), children: [
            n.jsx("span", { children: "✓ 已自动恢复上次运行产物" }),
            n.jsx("span", { style: { textDecoration: "underline" }, children: "查看/下载 →" }),
          ] }) : null,
          !startNode ? n.jsx("div", { className: "hub-err", children: "当前流程没有「开始」节点，无法手动测试运行。" }) : null,
          visibleFields.map((f) => n.jsxs("div", { className: "hub-var-group", children: [
            n.jsxs("label", { className: "hub-var-label", children: [
              f.label || f.key,
              f.required ? n.jsx("span", { style: { color: "#d92d20" }, children: "*" }) : null,
              n.jsx("span", { className: "hub-badge-type", style: { marginLeft: "auto" }, children: f.key }),
            ] }),
            n.jsx(HubFieldInputControl, {
              field: f,
              value: values[f.key],
              onChange: (val) => setValues((prev) => ({ ...prev, [f.key]: val })),
              onError: setRunErr,
            }),
          ] }, f.key)),
          !isWorkflow ? n.jsxs("div", { className: "hub-var-group", children: [
            n.jsx("label", { className: "hub-var-label", children: "用户问题" }),
            n.jsx("textarea", {
              className: "hub-var-textarea",
              "aria-label": "用户问题",
              placeholder: "输入测试问题…",
              value: question,
              onChange: (e) => setQuestion(e.target.value),
            }),
          ] }) : null,
          (allowUpload && (!isWorkflow || !visibleFields.some((f) => f.type === "file" || f.type === "file-list"))) ? n.jsxs("div", { className: "hub-var-group", children: [
            n.jsx("label", { className: "hub-var-label", children: "附加文件" }),
            n.jsx(HubFileUploadField, {
              field: { key: "__uploads", label: "附加文件", type: "file-list" },
              value: uploads,
              onChange: (list) => setUploads(Array.isArray(list) ? list : []),
              onError: setRunErr,
            }),
          ] }) : null,
          (isWorkflow && startNode && !visibleFields.length && !allowUpload)
            ? n.jsx("div", { className: "hub-empty-box", children: "此工作流无需输入参数，直接点击下方按钮运行。" })
            : null,
          runErr ? n.jsx("div", { className: "hub-err", children: runErr }) : null,
          n.jsx("button", {
            type: "submit",
            className: "hub-btn-save",
            style: { width: "100%", marginTop: 4 },
            disabled: running || !startNode,
            children: running ? "正在运行…" : (status === "done" ? "重新运行" : "开始运行"),
          }),
        ] }) : null,

        tab === "result" ? n.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 12 }, children: [
          !hasResult ? n.jsx("div", { className: "hub-empty-box", children: "先在「输入」中填写参数并点击「开始运行」。" }) : null,
          status === "running" ? n.jsx("div", { className: "hub-last-status is-other", children: "正在运行…" + (runningStep ? "（" + (runningStep.name || runningStep.nodeId) + "）" : "") }) : null,
          status === "done" ? n.jsxs("div", { className: "hub-last-status is-done", children: [
            n.jsx("span", { children: "✓ 运行成功" }),
            n.jsx("span", { children: steps.length + " 步 · " + (totalMs / 1000).toFixed(1) + "s" }),
          ] }) : null,
          runErr ? n.jsx("div", { className: "hub-err", children: runErr }) : null,
          pending ? n.jsxs("div", { className: "card pad", style: { borderColor: "#fcceee", background: "var(--pink-50)" }, children: [
            n.jsx("strong", { style: { fontSize: 13, display: "block", marginBottom: 8 }, children: pending.title || "流程暂停，等待人工输入" }),
            pending.kind === "confirm" ? n.jsxs("div", { className: "row", children: [
              n.jsx("button", { type: "button", className: "btn primary sm", disabled: running, onClick: () => resumeRun({ approve: true }), children: "确认执行" }),
              n.jsx("button", { type: "button", className: "btn sm", disabled: running, onClick: () => resumeRun({ approve: false }), children: "取消" }),
            ] }) : pending.kind === "choice" ? n.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [
              (pending.options || []).map((opt) => n.jsx("button", {
                type: "button",
                className: "btn sm",
                disabled: running,
                onClick: () => resumeRun({ choice: opt.id || opt.label, note: resumeNote }),
                children: opt.label || opt.id,
              }, opt.id || opt.label)),
              pending.allowNote ? n.jsx("input", { className: "hub-var-input", placeholder: "补充说明（可选）", value: resumeNote, onChange: (e) => setResumeNote(e.target.value) }) : null,
            ] }) : n.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [
              (pending.fields || []).map((pf) => n.jsxs("div", { className: "hub-var-group", children: [
                n.jsx("label", { className: "hub-var-label", children: pf.label || pf.key }),
                n.jsx(HubFieldInputControl, { field: pf, value: resumeForm[pf.key], onChange: (v) => setResumeForm((prev) => ({ ...prev, [pf.key]: v })), onError: setRunErr }),
              ] }, pf.key)),
              n.jsx("button", { type: "button", className: "btn primary sm", disabled: running, onClick: () => resumeRun({ answer: resumeForm }), children: "提交并继续" }),
            ] }),
          ] }) : null,
          n.jsx(HubOutputRenderer, { outputs, answer, runId }),
          hasResult ? n.jsxs("div", { className: "row", style: { gap: 8, marginTop: 4 }, children: [
            n.jsx("button", { type: "button", className: "btn sm", style: { flex: 1 }, onClick: () => setTab("input"), children: "返回输入" }),
            n.jsx("button", {
              type: "button",
              className: "btn sm",
              style: { flex: 1 },
              onClick: () => navigate(isWorkflow ? "/workflow/" + app.id : "/chat/" + app.id),
              children: isWorkflow ? "打开线上工作流页" : "打开对话页",
            }),
          ] }) : null,
        ] }) : null,

        tab === "trace" ? n.jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [
          !steps.length ? n.jsx("div", { className: "hub-empty-box", children: "暂无执行步骤，运行后会按节点顺序显示追踪详情。" }) : null,
          steps.map((st, idx) => {
            const expanded = openStep === st.id;
            const badgeCls = st.status === "done" ? "green" : st.status === "failed" ? "red" : st.status === "running" ? "blue" : "orange";
            const badgeTxt = st.status === "done" ? "成功" : st.status === "failed" ? "失败" : st.status === "running" ? "运行中" : (st.status || "等待");
            return n.jsxs("div", {
              className: "hub-trace-card",
              onClick: () => {
                setOpenStep(expanded ? "" : st.id);
                if (st.nodeId && onPick) onPick(st.nodeId);
              },
              children: [
                n.jsxs("div", { className: "row", style: { gap: 6, minWidth: 0 }, children: [
                  n.jsx("span", { className: "hub-badge-type", style: { flex: "none" }, children: "#" + (idx + 1) }),
                  n.jsx("strong", { style: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12 }, children: st.name || st.nodeId || "步骤" }),
                  st.durationMs != null ? n.jsx("span", { className: "faint", style: { flex: "none", fontSize: 11 }, children: st.durationMs + "ms" }) : null,
                  n.jsx("span", { className: "tag " + badgeCls, style: { flex: "none", height: 20, fontSize: 11, padding: "0 6px" }, children: badgeTxt }),
                ] }),
                st.detail ? n.jsx("div", { className: "faint", style: { fontSize: 11, marginTop: 4, wordBreak: "break-word" }, children: st.detail }) : null,
                expanded && (st.output || st.inputs) ? n.jsxs("div", { style: { marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }, onClick: (e) => e.stopPropagation(), children: [
                  st.inputs ? n.jsxs("div", { children: [
                    n.jsx("div", { className: "faint", style: { fontSize: 11, marginBottom: 2 }, children: "输入" }),
                    n.jsx("pre", { className: "hub-pre", style: { maxHeight: 140 }, children: fmtJson(st.inputs) }),
                  ] }) : null,
                  st.output ? n.jsxs("div", { children: [
                    n.jsx("div", { className: "faint", style: { fontSize: 11, marginBottom: 2 }, children: "输出" }),
                    n.jsx("pre", { className: "hub-pre", style: { maxHeight: 160 }, children: fmtJson(st.output) }),
                  ] }) : null,
                ] }) : null,
              ],
            }, st.id || idx);
          }),
        ] }) : null,
      ] }),
    ] });
  }
  window.HubDebugPanel = HubDebugPanel;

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
    const [durationMs, setDurationMs] = k.useState(0);
    const [steps, setSteps] = k.useState([]);
    const [answer, setAnswer] = k.useState("");
    const [outputs, setOutputs] = k.useState({});
    const [runErr, setRunErr] = k.useState("");
    const [status, setStatus] = k.useState("idle");

    k.useEffect(() => {
      let alive = true;
      setApp(null); setLoadErr(""); setStatus("idle"); setSteps([]); setAnswer(""); setOutputs({}); setRunErr(""); setDurationMs(0);
      H.hubApi("GET", "/apps/" + encodeURIComponent(appId)).then((data) => {
        if (!alive) return;
        setApp(data);
        const flds = data.liveFields || (data.draft && data.draft.fields) || [];
        setValues(initFieldValues(flds));
      }).catch((err) => { if (alive) setLoadErr(err.message || "加载应用失败"); });
      return () => { alive = false; };
    }, [appId]);

    if (loadErr) return n.jsxs("div", { className: "hub-wf-page", children: [n.jsx("p", { className: "hub-err", children: loadErr }), n.jsx("button", { className: "btn sm", onClick: () => navigate("/apps"), children: "返回应用列表" })] });
    if (!app) return n.jsx("div", { className: "hub-wf-page", children: n.jsx("p", { className: "faint", children: "正在加载工作流…" }) });

    const isPublished = app.status === "published";
    const isWorkflow = app.type === "workflow";
    const hasStart = app.hasManualStart !== false;
    const allFields = isPublished ? (app.liveFields || []) : ((app.draft && app.draft.fields) || []);
    const fields = allFields.filter((f) => !f.hidden);
    const allowUpload = isPublished ? !!app.liveAllowUpload : !!(app.draft && app.draft.experience && app.draft.experience.allowUpload);
    const canRun = isPublished && isWorkflow && hasStart && !running;

    const runWorkflow = async (ev) => {
      ev.preventDefault();
      if (!canRun) return;
      setRunning(true); setStatus("running"); setRunErr(""); setAnswer(""); setOutputs({}); setSteps([]); setRunId(""); setDurationMs(0);
      const payloadFields = buildPayloadFields(allFields, values);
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
              if (i >= 0) next[i] = { ...next[i], ...stObj }; else next.push(stObj);
              return next;
            });
          } else if ((msg.type === "token" || msg.type === "delta") && msg.text) {
            setAnswer((prev) => prev + msg.text);
          } else if (msg.type === "done") {
            setStatus("done");
            if (msg.durationMs != null) setDurationMs(msg.durationMs);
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

    const totalMs = durationMs || steps.reduce((acc, s) => acc + (Number(s.durationMs) || 0), 0);
    return n.jsxs("div", { className: "hub-wf-page", "data-workflow-run-page": app.id, children: [
      n.jsxs("div", { className: "row", style: { alignItems: "center", gap: 12 }, children: [
        n.jsx("button", { type: "button", className: "btn sm ghost", onClick: () => navigate("/apps"), children: "← 返回" }),
        n.jsx("h1", { style: { margin: 0, fontSize: 20 }, children: app.name }),
        n.jsx("span", { className: "tag blue", children: "Workflow" }),
        isPublished && app.liveVersion ? n.jsx("span", { className: "tag green", children: "线上 v" + app.liveVersion }) : n.jsx("span", { className: "tag orange", children: "草稿未发布" }),
        n.jsx("span", { className: "grow" }),
        n.jsx("button", { type: "button", className: "btn sm", onClick: () => navigate("/apps/" + app.id), children: "前往编排" }),
      ] }),
      app.description ? n.jsx("p", { className: "faint", style: { margin: 0 }, children: app.description }) : null,
      !isPublished ? n.jsxs("div", { className: "hub-err", style: { background: "#fffaeb", borderColor: "#fedf89", color: "#93370d", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }, children: [
        n.jsx("span", { children: "该工作流尚未发布，线上运行页需先发布才可使用；你也可以在编排页点「运行调试」直接测试草稿。" }),
        n.jsx("button", { type: "button", className: "btn sm primary", style: { flex: "none" }, onClick: () => navigate("/apps/" + app.id), children: "去编排页发布" }),
      ] }) : null,
      isPublished && !hasStart ? n.jsx("div", { className: "hub-err", children: "该工作流没有手动用户输入入口，仅支持定时或 Webhook 触发运行。" }) : null,
      n.jsxs("div", { className: "hub-wf-grid", children: [
        n.jsxs("form", { className: "card pad", onSubmit: runWorkflow, style: { display: "flex", flexDirection: "column", gap: 12 }, children: [
          n.jsx("strong", { style: { fontSize: 15 }, children: "输入" }),
          fields.length ? fields.map((f) => n.jsxs("div", { className: "hub-var-group", children: [
            n.jsxs("label", { className: "hub-var-label", children: [f.label || f.key, f.required ? n.jsx("span", { style: { color: "#d92d20" }, children: "*" }) : null] }),
            n.jsx(HubFieldInputControl, {
              field: f,
              value: values[f.key],
              onChange: (val) => setValues((prev) => ({ ...prev, [f.key]: val })),
              onError: setRunErr,
            }),
          ] }, f.key)) : n.jsx("p", { className: "faint", style: { fontSize: 12 }, children: "无需填写额外输入参数。" }),
          (allowUpload && !fields.some((f) => f.type === "file" || f.type === "file-list")) ? n.jsxs("div", { className: "hub-var-group", children: [
            n.jsx("label", { className: "hub-var-label", children: "上传文件" }),
            n.jsx(HubFileUploadField, {
              field: { key: "__uploads", label: "上传文件", type: "file-list" },
              value: uploads,
              onChange: (list) => setUploads(Array.isArray(list) ? list : []),
              onError: setRunErr,
            }),
          ] }) : null,
          n.jsx("button", { type: "submit", className: "hub-btn-save", style: { width: "100%", marginTop: 4 }, disabled: !canRun, children: running ? "正在运行…" : "开始运行" }),
        ] }),
        n.jsxs("div", { className: "card pad", "data-workflow-result": status, style: { display: "flex", flexDirection: "column", gap: 12 }, children: [
          n.jsxs("div", { className: "row", style: { justifyContent: "space-between" }, children: [
            n.jsx("strong", { style: { fontSize: 15 }, children: "输出结果" }),
            status === "done" ? n.jsx("span", { className: "tag green", children: "已完成 · " + (totalMs / 1000).toFixed(1) + "s" }) : (runId ? n.jsx("span", { className: "hub-badge-type", "data-run-id": runId, children: "runId: " + runId }) : null),
          ] }),
          runErr ? n.jsx("div", { className: "hub-err", children: runErr }) : null,
          status === "idle" ? n.jsx("div", { className: "hub-empty-box", children: "在左侧上传文件或填写参数后，点击「开始运行」即可在此查看并下载结果。" }) : null,
          status === "running" ? n.jsx("div", { className: "hub-last-status is-other", children: "工作流正在执行，请稍候…" }) : null,
          n.jsx(HubOutputRenderer, { outputs, answer, runId }),
          steps.length ? n.jsxs("div", { style: { borderTop: "1px solid #eaecf0", paddingTop: 10 }, children: [
            n.jsx("div", { className: "hub-sec-title", style: { marginBottom: 6 }, children: "执行步骤" }),
            steps.map((st, idx) => n.jsxs("div", { className: "hub-sys-row", children: [
              n.jsx("span", { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: (idx + 1) + ". " + (st.name || st.nodeId || "步骤") + (st.detail ? " · " + st.detail : "") }),
              n.jsx("span", { className: "hub-badge-type", style: { flex: "none", marginLeft: 8 }, children: (st.status === "done" ? "成功" : st.status === "failed" ? "失败" : st.status === "running" ? "运行中" : st.status) + (st.durationMs != null ? " " + st.durationMs + "ms" : "") }),
            ] }, st.id || idx)),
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

  /* ---------- 8. 工具服务账号体系（对标 Dify 多凭据/账号管理） ---------- */
  window.__hubOpenToolAccountModal = (tool, existingCred, opts) => {
    const options = opts || {};
    const toast = options.toast;
    const onSaved = options.onSaved;
    const isEdit = !!(existingCred && existingCred.id);
    const secDefs = (tool && tool.config && Array.isArray(tool.config.secrets) && tool.config.secrets.length)
      ? tool.config.secrets
      : [{ name: "api_token", required: true, description: "外部服务访问令牌" }];
    const maskedPrev = (existingCred && existingCred.maskedPreview) || {};

    const mask = document.createElement("div");
    mask.className = "hub-var-mask";
    mask.setAttribute("data-hub-modal", "tool-account");
    mask.innerHTML =
      '<div class="hub-var-modal" role="dialog" aria-modal="true" aria-label="' + (isEdit ? "编辑服务账号" : "添加服务账号") + '">' +
        '<h2 class="hub-var-title">' + (isEdit ? "编辑服务账号" : "添加服务账号") + ' · ' + escHtml(tool.name || tool.key) + '</h2>' +
        '<div class="hub-var-body">' +
          '<div class="hub-var-group">' +
            '<label class="hub-var-label">账号名称 <span style="color:#d92d20">*</span></label>' +
            '<input class="hub-var-input" data-f="name" placeholder="例如：MinerU 默认账号 / 研发部生产账号" value="' + escHtml(isEdit ? existingCred.name : ((tool.name || tool.key) + " 账号")) + '" />' +
          '</div>' +
          secDefs.map((sd) => {
            const curMask = maskedPrev[sd.name] || "";
            const ph = isEdit && curMask
              ? ("留空保持当前令牌不变（当前：" + curMask + "）")
              : (sd.description || ("请输入 " + sd.name));
            return '<div class="hub-var-group">' +
              '<label class="hub-var-label">' + escHtml(sd.name) + (sd.required && !isEdit ? ' <span style="color:#d92d20">*</span>' : "") + '</label>' +
              '<input class="hub-var-input" type="password" autocomplete="new-password" data-sec-input="' + escHtml(sd.name) + '" placeholder="' + escHtml(ph) + '" />' +
              (sd.description ? '<div class="faint" style="font-size:11px">' + escHtml(sd.description) + '</div>' : "") +
            '</div>';
          }).join("") +
          '<div class="hub-var-group">' +
            '<label class="hub-var-label">备注（可选）</label>' +
            '<input class="hub-var-input" data-f="note" placeholder="例如：配额上限、所属部门或到期时间" value="' + escHtml((existingCred && existingCred.note) || "") + '" />' +
          '</div>' +
          '<label class="hub-var-check-row">' +
            '<input type="checkbox" data-f="isDefault" ' + ((!isEdit || existingCred.isDefault) ? "checked" : "") + ' />' +
            '设为该工具的默认调用账号' +
          '</label>' +
          '<div data-f="verify-msg" style="display:none"></div>' +
          '<div class="hub-err" data-f="err" style="display:none"></div>' +
        '</div>' +
        '<div class="hub-var-foot">' +
          '<button type="button" class="hub-btn-cancel" data-act="cancel">取消</button>' +
          '<button type="button" class="hub-btn-cancel" data-act="verify">测试连通性</button>' +
          '<button type="button" class="hub-btn-save" data-act="save">' + (isEdit ? "保存修改" : "保存账号") + '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mask);
    const close = () => { document.removeEventListener("keydown", onKey, true); mask.remove(); };
    const onKey = (ev) => { if (ev.key === "Escape") { ev.preventDefault(); close(); } };
    document.addEventListener("keydown", onKey, true);
    mask.addEventListener("mousedown", (ev) => { if (ev.target === mask) close(); });
    mask.querySelector("[data-act=cancel]").onclick = close;

    const errEl = mask.querySelector("[data-f=err]");
    const vMsgEl = mask.querySelector("[data-f=verify-msg]");
    const verifyBtn = mask.querySelector("[data-act=verify]");
    const saveBtn = mask.querySelector("[data-act=save]");

    const collectValues = () => {
      const vals = {};
      mask.querySelectorAll("[data-sec-input]").forEach((inp) => {
        const v = inp.value.trim();
        if (v) vals[inp.getAttribute("data-sec-input")] = v;
      });
      return vals;
    };

    const showVerify = (ok, msg) => {
      vMsgEl.style.display = "block";
      vMsgEl.className = "hub-last-status " + (ok ? "is-done" : "is-failed");
      vMsgEl.textContent = (ok ? "✓ " : "✗ ") + msg;
    };

    verifyBtn.onclick = async () => {
      errEl.style.display = "none";
      const vals = collectValues();
      verifyBtn.disabled = true;
      verifyBtn.textContent = "测试中…";
      try {
        let res;
        if (isEdit && !Object.keys(vals).length) {
          res = await H.hubApi("POST", "/tool-credentials/" + encodeURIComponent(existingCred.id) + "/verify", {});
        } else {
          res = await H.hubApi("POST", "/tool-credentials/verify", { toolKey: tool.key, values: vals });
        }
        showVerify(!!res.ok, res.message || (res.ok ? "校验通过" : "校验失败"));
      } catch (err) {
        showVerify(false, err.message || "测试失败");
      } finally {
        verifyBtn.disabled = false;
        verifyBtn.textContent = "测试连通性";
      }
    };

    saveBtn.onclick = async () => {
      errEl.style.display = "none";
      const name = mask.querySelector("[data-f=name]").value.trim();
      const note = mask.querySelector("[data-f=note]").value.trim();
      const isDefault = !!mask.querySelector("[data-f=isDefault]").checked;
      const values = collectValues();
      if (!name) {
        errEl.textContent = "请填写账号名称";
        errEl.style.display = "block";
        return;
      }
      if (!isEdit && !Object.keys(values).length) {
        errEl.textContent = "请至少填写一项凭据令牌";
        errEl.style.display = "block";
        return;
      }
      saveBtn.disabled = true;
      saveBtn.textContent = "保存中…";
      try {
        let saved;
        if (isEdit) {
          saved = await H.hubApi("PATCH", "/tool-credentials/" + encodeURIComponent(existingCred.id), {
            name,
            note,
            isDefault,
            values: Object.keys(values).length ? values : undefined,
          });
        } else {
          saved = await H.hubApi("POST", "/tool-credentials", {
            toolKey: tool.key,
            name,
            values,
            note,
            isDefault,
          });
        }
        await reloadToolsList();
        if (toast) toast((isEdit ? "已更新账号「" : "已添加账号「") + saved.name + "」");
        if (onSaved) onSaved(saved);
        close();
      } catch (err) {
        errEl.textContent = err.message || "保存失败";
        errEl.style.display = "block";
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = isEdit ? "保存修改" : "保存账号";
      }
    };
  };

  function HubToolAccountsTab({ toast }) {
    const [tools, setTools] = k.useState([]);
    const [loading, setLoading] = k.useState(true);
    const [busyId, setBusyId] = k.useState("");
    const [err, setErr] = k.useState("");

    const refresh = async () => {
      setErr("");
      try {
        const res = await H.hubApi("GET", "/tools");
        setTools(Array.isArray(res) ? res : []);
      } catch (e) {
        setErr(e.message || "加载工具账号失败");
      } finally {
        setLoading(false);
      }
    };

    k.useEffect(() => { refresh(); }, []);

    const authTools = tools.filter((t) => t.requiresAuth || (t.config && Array.isArray(t.config.secrets) && t.config.secrets.length > 0));

    const verifyCred = async (cred) => {
      setBusyId(cred.id);
      try {
        const res = await H.hubApi("POST", "/tool-credentials/" + encodeURIComponent(cred.id) + "/verify", {});
        await refresh();
        await reloadToolsList();
        if (toast) toast((res.ok ? "✓ " : "✗ ") + (res.message || "校验完成"));
      } catch (e) {
        if (toast) toast(e.message || "校验失败");
      } finally {
        setBusyId("");
      }
    };

    const patchCred = async (cred, body, okMsg) => {
      setBusyId(cred.id);
      try {
        await H.hubApi("PATCH", "/tool-credentials/" + encodeURIComponent(cred.id), body);
        await refresh();
        await reloadToolsList();
        if (toast && okMsg) toast(okMsg);
      } catch (e) {
        if (toast) toast(e.message || "操作失败");
      } finally {
        setBusyId("");
      }
    };

    const removeCred = async (cred) => {
      if (!window.confirm("确定删除服务账号「" + cred.name + "」？")) return;
      setBusyId(cred.id);
      try {
        await H.hubApi("DELETE", "/tool-credentials/" + encodeURIComponent(cred.id));
        await refresh();
        await reloadToolsList();
        if (toast) toast("已删除服务账号「" + cred.name + "」");
      } catch (e) {
        if (toast) toast(e.message || "删除失败");
      } finally {
        setBusyId("");
      }
    };

    if (loading) return n.jsx("p", { className: "faint", children: "正在加载外部服务工具账号…" });

    return n.jsxs("div", { className: "col", style: { gap: 16 }, "data-tool-accounts-tab": "true", children: [
      n.jsx("p", { className: "muted", style: { margin: 0, fontSize: 13 }, children: "对标模型供应商管理：凡是调用外部 API（如 MinerU）的工具均可在此配置多个命名账号，加密存储且永不回显明文；在工作流工具节点里可按需指定调用账号。" }),
      err ? n.jsx("div", { className: "hub-err", children: err }) : null,
      !authTools.length
        ? n.jsx("div", { className: "hub-empty-box", children: "当前没有声明外部令牌（secrets）的工具。从 GitHub 注册需要外部鉴权的工具后，会自动出现在此处。" })
        : authTools.map((tool) => {
            const creds = Array.isArray(tool.credentials) ? tool.credentials : [];
            const enabledCount = creds.filter((c) => c.enabled).length;
            const secDefs = (tool.config && tool.config.secrets) || [];
            return n.jsxs("div", { className: "card pad hub-cred-group", "data-cred-tool": tool.key, children: [
              n.jsxs("div", { className: "row", style: { alignItems: "flex-start", gap: 12 }, children: [
                n.jsxs("div", { className: "grow", children: [
                  n.jsxs("div", { className: "row", style: { gap: 8, flexWrap: "wrap" }, children: [
                    n.jsx("strong", { style: { fontSize: 15 }, children: tool.name }),
                    n.jsx("span", { className: "hub-badge-type", children: tool.key }),
                    enabledCount > 0
                      ? n.jsx("span", { className: "tag green", children: "已配置 " + enabledCount + " 个可用账号" })
                      : n.jsx("span", { className: "tag orange", children: "未配置账号" }),
                  ] }),
                  tool.description ? n.jsx("p", { className: "faint", style: { margin: "6px 0 0", fontSize: 12 }, children: tool.description }) : null,
                  secDefs.length ? n.jsxs("div", { className: "row", style: { gap: 6, marginTop: 6, flexWrap: "wrap" }, children: [
                    n.jsx("span", { className: "faint", style: { fontSize: 11 }, children: "鉴权字段：" }),
                    secDefs.map((s) => n.jsx("span", { className: "hub-chip", children: s.name + (s.required ? " *" : "") }, s.name)),
                  ] }) : null,
                ] }),
                n.jsx("button", {
                  type: "button",
                  className: "btn sm primary",
                  style: { flex: "none" },
                  onClick: () => window.__hubOpenToolAccountModal(tool, null, { toast, onSaved: () => refresh() }),
                  children: "+ 添加账号",
                }),
              ] }),
              creds.length === 0
                ? n.jsx("div", { className: "hub-empty-box", style: { marginTop: 12, padding: "14px 12px" }, children: "暂无已配置账号。点击右上角「+ 添加账号」填入令牌并测试连通性。" })
                : n.jsx("div", { className: "col", style: { gap: 8, marginTop: 12 }, children: creds.map((cred) => {
                    const busy = busyId === cred.id;
                    const masks = Object.entries(cred.maskedPreview || {});
                    return n.jsxs("div", { className: "hub-cred-row", "data-cred-id": cred.id, children: [
                      n.jsxs("div", { className: "grow", style: { minWidth: 0 }, children: [
                        n.jsxs("div", { className: "row", style: { gap: 6, flexWrap: "wrap" }, children: [
                          n.jsx("strong", { style: { fontSize: 13 }, children: cred.name }),
                          cred.isDefault ? n.jsx("span", { className: "tag blue", children: "默认" }) : null,
                          !cred.enabled ? n.jsx("span", { className: "tag orange", children: "已停用" }) : null,
                          cred.lastCheckOk === true ? n.jsx("span", { className: "tag green", title: cred.lastCheckMsg, children: "✓ 校验通过" })
                            : cred.lastCheckOk === false ? n.jsx("span", { className: "tag red", title: cred.lastCheckMsg, children: "✗ 校验失败" })
                            : null,
                        ] }),
                        n.jsxs("div", { className: "row", style: { gap: 8, marginTop: 4, flexWrap: "wrap" }, children: [
                          masks.map(([kName, mVal]) => n.jsx("span", { className: "hub-cred-mask", children: kName + ": " + mVal }, kName)),
                          cred.note ? n.jsx("span", { className: "faint", style: { fontSize: 12 }, children: cred.note }) : null,
                          cred.lastCheckOk === false && cred.lastCheckMsg ? n.jsx("span", { style: { fontSize: 11, color: "#d92d20" }, children: cred.lastCheckMsg }) : null,
                        ] }),
                      ] }),
                      n.jsxs("div", { className: "row", style: { gap: 6, flex: "none", flexWrap: "wrap" }, children: [
                        n.jsx("button", { type: "button", className: "btn sm", disabled: busy, onClick: () => verifyCred(cred), children: busy ? "处理中…" : "测试连通" }),
                        !cred.isDefault && cred.enabled ? n.jsx("button", { type: "button", className: "btn sm", disabled: busy, onClick: () => patchCred(cred, { isDefault: true }, "已设为默认账号"), children: "设为默认" }) : null,
                        n.jsx("button", { type: "button", className: "btn sm ghost", disabled: busy, onClick: () => patchCred(cred, { enabled: !cred.enabled }, cred.enabled ? "已停用账号" : "已启用账号"), children: cred.enabled ? "停用" : "启用" }),
                        n.jsx("button", { type: "button", className: "btn sm ghost", disabled: busy, onClick: () => window.__hubOpenToolAccountModal(tool, cred, { toast, onSaved: () => refresh() }), children: "编辑" }),
                        n.jsx("button", { type: "button", className: "btn sm ghost danger", disabled: busy, onClick: () => removeCred(cred), children: "删除" }),
                      ] }),
                    ] }, cred.id);
                  }) }),
            ] }, tool.id);
          }),
    ] });
  }
  window.HubToolAccountsTab = HubToolAccountsTab;

  /* 导出给 hub-ui-start.js 和 hub-ui-nodes.js */
  window.__hubCore = {
    scheduleNodeSave, flushNodeSave, cancelNodeSave,
    collectBodyChildren, typedVarChoices, insertAtCursor,
    HubVarPicker, HubVarInput, renderVarChips, HubLastRunView,
    reloadToolsList, escHtml,
  };
})();
