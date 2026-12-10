/* 工地三个窗口。挂在老师页面上：从工作台点进查规范、施工日志、报销单。
   不改老师原来的画面结构。规定不一致时，两张卡片并排，不自动选更严的。 */
(function () {
  const APPS = {
    "code-lookup": "lookup",
    "site-log": "log",
    "expense-check": "expense",
  };
  const TITLES = {
    lookup: "查规范",
    log: "施工日志",
    expense: "报销单",
  };
  let mounted = "";

  function kindFromHash() {
    const hash = (location.hash || "").replace(/^#/, "");
    const match = hash.match(/^\/chat\/([^/?]+)/);
    if (!match) return "";
    return APPS[decodeURIComponent(match[1])] || "";
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  async function api(path, body) {
    const response = await fetch("/api/site" + path, {
      method: body ? "POST" : "GET",
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      const message = data.detail || "没有完成";
      throw new Error(typeof message === "string" ? message : "没有完成");
    }
    return data;
  }

  function statusTag(status) {
    const tone = status === "现行" ? "green" : status === "已被替换" ? "red" : "orange";
    return el("span", "tag " + tone, status);
  }

  function bookCard(book) {
    const card = el("article", "site-book");
    card.dataset.number = book.number || "";
    card.appendChild(el("div", "faint", book.shelfLabel || ""));
    const title = el("h3", "", book.name || "");
    card.appendChild(title);
    const row = el("div", "row");
    row.style.gap = "6px";
    row.style.marginBottom = "8px";
    row.appendChild(statusTag(book.status || "不确定"));
    row.appendChild(el("span", "faint", (book.number || "") + " · " + (book.year || "")));
    card.appendChild(row);
    card.appendChild(el("p", "", "适用范围：" + (book.scope || "")));
    card.appendChild(el("p", "", "现在还用不用：" + (book.statusNote || "")));
    card.appendChild(el("p", "", "来源：" + (book.source || "")));
    if (book.sourceUrl) {
      const link = el("a", "", "查看来源");
      link.href = book.sourceUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const holder = el("p");
      holder.appendChild(link);
      card.appendChild(holder);
    }
    card.appendChild(el("p", "", "公开可引用的内容：" + (book.excerpt || "")));
    return card;
  }

  function booksBox(books, conflictNote) {
    const wrap = el("div");
    if (conflictNote) wrap.appendChild(el("div", "site-banner", conflictNote));
    const grid = el("div", books && books.length > 1 ? "site-books" : "");
    (books || []).forEach(function (book) { grid.appendChild(bookCard(book)); });
    wrap.appendChild(grid);
    return wrap;
  }

  function head(desk, kind) {
    const page = el("div", "page");
    const top = el("div", "page-head");
    const grow = el("div", "grow");
    grow.appendChild(el("h1", "", TITLES[kind]));
    const who = el("p", "", "给一线施工员、安全员、技术员用。不限定某一个公司。从工作台「全部应用」也能进来。");
    grow.appendChild(who);
    const links = el("div", "site-links");
    [
      ["#/workbench", "回工作台"],
      ["#/chat/code-lookup", "查规范"],
      ["#/chat/site-log", "施工日志"],
      ["#/chat/expense-check", "报销单"],
      ["#/knowledge", "看知识库里的资料"],
    ].forEach(function (item) {
      const link = el("a", "", item[1]);
      link.href = item[0];
      links.appendChild(link);
    });
    grow.appendChild(links);
    top.appendChild(grow);
    page.appendChild(top);
    desk.appendChild(page);
    return page;
  }

  function field(labelText, node) {
    const box = el("label", "form-item");
    box.appendChild(el("div", "field-label", labelText));
    box.appendChild(node);
    return box;
  }

  function input(aria, placeholder) {
    const node = el("input", "input");
    node.setAttribute("aria-label", aria);
    if (placeholder) node.placeholder = placeholder;
    return node;
  }

  function select(aria, options) {
    const node = el("select", "select");
    node.setAttribute("aria-label", aria);
    options.forEach(function (item) {
      const option = el("option", "", item[1]);
      option.value = item[0];
      node.appendChild(option);
    });
    return node;
  }

  function renderLookup(page) {
    page.appendChild(el("p", "muted", "先写要确认的做法。每条结果都有名称、编号和年份。两本说法不一样时并排给你看，你自己定。"));
    const box = input("要查的做法", "例如：有限空间作业要不要专家论证");
    const button = el("button", "btn primary", "查一查");
    button.type = "button";
    const row = el("div", "row");
    row.appendChild(box);
    row.appendChild(button);
    page.appendChild(row);
    const hints = el("div", "suggest");
    hints.style.marginTop = "10px";
    ["有限空间作业要不要专家论证", "施工日志要不要归档", "公司的施工组织设计标准还用不用"].forEach(function (text) {
      const chip = el("button", "", text);
      chip.type = "button";
      chip.onclick = function () { box.value = text; button.click(); };
      hints.appendChild(chip);
    });
    page.appendChild(hints);
    const out = el("div");
    page.appendChild(out);
    button.onclick = async function () {
      out.textContent = "正在翻资料柜…";
      try {
        const data = await api("/lookup", { question: box.value });
        out.textContent = "";
        if (!data.hits || !data.hits.length) {
          out.appendChild(el("p", "", data.answer || "没有对上"));
          return;
        }
        out.appendChild(booksBox(data.hits, data.conflict ? data.conflictNote : ""));
      } catch (error) {
        out.textContent = error.message;
      }
    };
  }

  function renderLog(page) {
    page.appendChild(el("p", "muted", "没有空白表。按常见现场栏目起草稿。你改、你签。草稿不是正式文件，也不送去归档。"));
    const form = el("div", "site-form");
    const fields = [
      ["日期", "date", "例如 2026-12-09"],
      ["白天天气", "dayWeather", "例如 晴"],
      ["夜间天气", "nightWeather", "例如 小雨"],
      ["风力", "wind", "例如 3 级"],
      ["气温", "temperature", "例如 8～16℃"],
      ["施工部位", "place", "例如 三层梁板"],
      ["作业人员", "crew", "例如 木工 12 人"],
      ["机械", "machines", "例如 塔吊 1 台"],
    ];
    const nodes = {};
    fields.forEach(function (item) {
      const node = input(item[0], item[2]);
      nodes[item[1]] = node;
      form.appendChild(field(item[0], node));
    });
    const work = el("textarea", "textarea");
    work.setAttribute("aria-label", "施工内容");
    work.placeholder = "今天做了什么";
    const workBox = field("施工内容", work);
    workBox.classList.add("wide");
    form.appendChild(workBox);
    const quality = el("textarea", "textarea");
    quality.setAttribute("aria-label", "质量安全");
    quality.placeholder = "质量、安全方面的事。写到某条做法时，草稿会附上能对上的规范，两本都在。";
    const qualityBox = field("质量安全", quality);
    qualityBox.classList.add("wide");
    form.appendChild(qualityBox);
    const recorder = input("记录人", "本人姓名，表示你签过这一稿");
    const recorderBox = field("记录人（签名）", recorder);
    recorderBox.classList.add("wide");
    form.appendChild(recorderBox);
    page.appendChild(form);
    const button = el("button", "btn primary", "生成草稿");
    button.type = "button";
    button.style.marginTop = "4px";
    page.appendChild(button);
    const note = el("p", "faint", "生成后可以在下面改字。改完仍是草稿。");
    page.appendChild(note);
    const draft = el("textarea", "textarea site-draft");
    draft.setAttribute("aria-label", "日志草稿");
    draft.hidden = true;
    page.appendChild(draft);
    const extra = el("div");
    page.appendChild(extra);
    button.onclick = async function () {
      extra.textContent = "正在起草稿…";
      try {
        const body = { work: work.value, quality: quality.value, recorder: recorder.value };
        Object.keys(nodes).forEach(function (key) { body[key] = nodes[key].value; });
        const data = await api("/log", body);
        draft.hidden = false;
        draft.value = data.draft || "";
        extra.textContent = "";
        if (data.hits && data.hits.length) extra.appendChild(booksBox(data.hits, data.conflict ? data.conflictNote : ""));
      } catch (error) {
        extra.textContent = error.message;
      }
    };
  }

  function renderExpense(page) {
    page.appendChild(el("p", "muted", "只做提交前对照：能不能往下交、还缺什么。不对接飞速报账，不入账。金额上限没有单位正式文本，不会按更严的标准把单子判掉。"));
    const form = el("div", "site-form");
    const kind = select("费用种类", [
      ["", "请选择"],
      ["差旅交通", "差旅交通"],
      ["差旅住宿", "差旅住宿"],
      ["招待", "招待"],
      ["办公用品", "办公用品"],
      ["材料", "材料"],
      ["其他", "其他"],
    ]);
    const amount = input("金额", "例如 860");
    const invoice = select("发票种类", [
      ["", "请选择"],
      ["增值税普通发票", "增值税普通发票"],
      ["增值税专用发票", "增值税专用发票"],
      ["火车票或机票", "火车票或机票"],
      ["没有发票", "没有发票"],
    ]);
    form.appendChild(field("费用种类", kind));
    form.appendChild(field("金额（元）", amount));
    const invoiceBox = field("发票", invoice);
    invoiceBox.classList.add("wide");
    form.appendChild(invoiceBox);
    const buyer = el("input");
    buyer.type = "checkbox";
    buyer.setAttribute("aria-label", "购买方名称已填写");
    const tax = el("input");
    tax.type = "checkbox";
    tax.setAttribute("aria-label", "纳税人识别号已填写");
    const checks = el("div", "row wide");
    checks.appendChild(buyer);
    checks.appendChild(el("span", "", "购买方名称已填写"));
    checks.appendChild(tax);
    checks.appendChild(el("span", "", "纳税人识别号已填写"));
    form.appendChild(checks);
    page.appendChild(form);
    const button = el("button", "btn primary", "对照一下");
    button.type = "button";
    page.appendChild(button);
    const out = el("div");
    page.appendChild(out);
    button.onclick = async function () {
      out.textContent = "正在对照…";
      try {
        const data = await api("/expense", {
          kind: kind.value,
          amount: amount.value,
          invoice: invoice.value,
          buyerFilled: buyer.checked,
          taxIdFilled: tax.checked,
        });
        out.textContent = "";
        const verdict = el("h2", "", data.verdict || "");
        verdict.style.fontSize = "18px";
        verdict.style.margin = "16px 0 8px";
        out.appendChild(verdict);
        out.appendChild(el("p", "", data.summary || ""));
        out.appendChild(el("p", "", "还缺：" + ((data.missing || []).join("、") || "没有")));
        out.appendChild(el("p", "faint", "不对接飞速报账，不入账。"));
        out.appendChild(booksBox(data.books || data.hits || [], data.conflictNote || ""));
      } catch (error) {
        out.textContent = error.message;
      }
    };
  }

  function render(kind) {
    const desk = el("div", "site-desk");
    desk.setAttribute("role", "region");
    desk.setAttribute("aria-label", TITLES[kind]);
    const page = head(desk, kind);
    if (kind === "lookup") renderLookup(page);
    if (kind === "log") renderLog(page);
    if (kind === "expense") renderExpense(page);
    document.body.appendChild(desk);
  }

  function sync() {
    const kind = kindFromHash();
    if (kind === mounted && document.querySelector(".site-desk")) return;
    const old = document.querySelector(".site-desk");
    if (old) old.remove();
    mounted = kind;
    if (kind) render(kind);
  }

  window.addEventListener("hashchange", sync);
  window.setInterval(sync, 400);
  sync();
})();
