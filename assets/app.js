(function () {
  "use strict";

  var SITE_TITLE = "我的学习笔记";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* 把一段 LaTeX 交给 KaTeX 渲染成 HTML；失败时退回显示源码 */
  function katexHtml(tex, display) {
    try {
      if (window.katex) {
        return window.katex.renderToString(tex, {
          displayMode: display,
          throwOnError: false,
          strict: "ignore"
        });
      }
    } catch (e) { /* 忽略，走降级显示 */ }
    return '<code class="tex-fallback">' + esc(tex) + "</code>";
  }

  /*
   * 文本格式化：
   *   1. 先转义 HTML，避免内容里的尖括号被当成标签
   *   2. **加粗**、换行转 <br>
   *   3. 公式：$$...$$ 独立成行显示，$...$ 行内显示（LaTeX 语法，KaTeX 渲染）
   */
  function fmt(s) {
    var text = String(s == null ? "" : s);
    var maths = [];

    // 独立公式 $$...$$（连同两侧换行一起吸收，避免多出空行）
    text = text.replace(/\n?\$\$([\s\S]+?)\$\$\n?/g, function (_, tex) {
      maths.push({ tex: tex, display: true });
      return "\u0000" + (maths.length - 1) + "\u0000";
    });
    // 行内公式 $...$
    text = text.replace(/\$([^$\n]+?)\$/g, function (_, tex) {
      maths.push({ tex: tex, display: false });
      return "\u0000" + (maths.length - 1) + "\u0000";
    });

    var html = esc(text);
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\n/g, "<br>");
    html = html.replace(/\u0000(\d+)\u0000/g, function (_, n) {
      var m = maths[+n];
      return katexHtml(m.tex, m.display);
    });
    return html;
  }

  /* 各学科的定义文件（data/xx.js），按需增删 */
  var subjects = [
    window.DATA_CHINESE,
    window.DATA_MATH,
    window.DATA_ENGLISH,
    window.DATA_PHYSICS,
    window.DATA_CHEMISTRY,
    window.DATA_BIOLOGY
  ].filter(Boolean);

  var subjectById = {};
  subjects.forEach(function (s) {
    s.chapters = s.chapters || [];
    s.items = s.items || [];
    subjectById[s.id] = s;
  });

  /* 把 "## 标题" 开头的长文档切成若干小节，每节成为一条笔记 */
  function splitSections(body) {
    var lines = String(body || "").replace(/\r\n/g, "\n").split("\n");
    var secs = [];
    var cur = null;
    lines.forEach(function (line) {
      var m = /^##\s+(.+?)\s*$/.exec(line);
      if (m) {
        cur = { title: m[1], lines: [] };
        secs.push(cur);
      } else if (cur) {
        cur.lines.push(line);
      }
    });
    return secs
      .map(function (x) { return { title: x.title, body: x.lines.join("\n").trim() }; })
      .filter(function (x) { return x.title && x.body; });
  }

  /* 化学 / 生物：按教材分册 → 章 → 节 三级检索（字体第二、第三大的加粗标题） */
  var KB3_L1 = {
    chemistry: ["必修一", "必修二", "选必一", "选必二", "选必三", "通用", "易错库"],
    biology: ["必修一", "必修二", "选必一", "选必二", "选必三"]
  };
  subjects.forEach(function (s) {
    if (KB3_L1[s.id]) {
      s.navMode = "kb3";
      s.l1Order = KB3_L1[s.id];
    }
  });

  /* 导入长文档（data/kb_*.js 往 window.SITE_DOCS 里 push 的对象） */
  (window.SITE_DOCS || []).forEach(function (doc, di) {
    var s = subjectById[doc.subject];
    if (!s || !doc.body) return;
    if (doc.html) {
      // 直读 Word 生成：保留原格式、原编号、插图位置，正文已是 HTML（公式已由 KaTeX 渲染）
      if (s.navMode !== "kb3" && !s.chapters.some(function (c) { return c.id === doc.chapterId; })) {
        s.chapters.push({ id: doc.chapterId, name: doc.chapter });
      }
      s.items.push({
        id: doc.chapterId + "-" + (di + 1),
        kind: "note",
        chapter: doc.chapterId,
        tags: (doc.tags || []).slice(),
        title: doc.title || "",
        body: doc.body,
        html: true,
        nav: doc.nav || null
      });
      return;
    }
    if (!s.chapters.some(function (c) { return c.id === doc.chapterId; })) {
      s.chapters.push({ id: doc.chapterId, name: doc.chapter });
    }
    var sections = splitSections(doc.body);
    if (!sections.length) {
      sections = [{ title: doc.title || "知识点", body: doc.body.trim() }];
    }
    sections.forEach(function (sec, i) {
      s.items.push({
        id: doc.chapterId + "-" + (di + 1) + "-" + (i + 1),
        kind: "note",
        chapter: doc.chapterId,
        tags: (doc.tags || []).slice(),
        title: sec.title,
        body: sec.body
      });
    });
  });

  subjects.forEach(function (s) {
    var byId = {};
    s.chapters.forEach(function (c) { byId[c.id] = c.name; });
    s.chapterName = function (id) { return byId[id] || "未分章"; };
    s.items.forEach(function (it) {
      it.tags = it.tags || [];
      it.kind = it.kind || "question";
      if (it.kind === "question") it.options = it.options || [];
    });
    s.notes = s.items.filter(function (it) { return it.kind === "note"; }).length;
    s.questions = s.items.length - s.notes;
  });

  /* 题库（data/bank_*.js）：题目和知识点条目分开，按 一级/二级/三级 标签筛选 */
  var banks = {};
  [window.BANK_MATH].filter(Boolean).forEach(function (b) {
    b.problems = b.problems || [];
    b.l1 = b.l1 || [];
    b.l2 = b.l2 || [];
    b.problems.forEach(function (p, i) {
      p.id = p.id || b.subject + "-" + (i + 1);
      p.l1 = p.l1 || [];
      p.l2 = p.l2 || [];
      p.l3 = p.l3 || [];
      p.options = p.options || [];
      p.review = p.review || "";
    });
    banks[b.subject] = b;
    var s = subjectById[b.subject];
    if (s) {
      s.bank = b;
      s.bankCount = b.problems.length;
      s.questions += b.problems.length;
    }
  });

  /*
   * 题目校对状态：pending 未校对 / ok 已通过 / bad 有问题
   * 数据文件里的 proof 是基准；在“题目校对”页点按钮时把结果先记在浏览器 localStorage（覆盖基准），
   * 页面上可以“复制校对清单”发给我，我再把结果写回数据文件（同步到所有设备）
   */
  var PROOF_KEY = "bank-proof-v1";
  var PROOF_TEXT = { pending: "未校对", ok: "已通过", bad: "有问题" };

  function proofStore() {
    try {
      var ls = window.localStorage;
      if (!ls) return {};
      return JSON.parse(ls.getItem(PROOF_KEY) || "{}") || {};
    } catch (e) { return {}; }
  }
  function proofOf(bank, p) {
    var all = proofStore();
    var v = all[bank.subject + ":" + p.id] || p.proof || "pending";
    return PROOF_TEXT[v] ? v : "pending";
  }
  function proofSet(bank, p, v) {
    try {
      var ls = window.localStorage;
      if (!ls) return;
      var all = proofStore();
      all[bank.subject + ":" + p.id] = v;
      ls.setItem(PROOF_KEY, JSON.stringify(all));
    } catch (e) { /* 忽略：无痕模式等存不了 */ }
  }
  function proofCounts(bank) {
    var c = { pending: 0, ok: 0, bad: 0 };
    bank.problems.forEach(function (p) { c[proofOf(bank, p)]++; });
    return c;
  }
  function proofBadgeHtml(st) {
    return '<span class="proof-tag proof-' + st + '" data-proof-tag>' + PROOF_TEXT[st] + "</span>";
  }

  function subjectHref(id, ch, tag) {
    var qs = [];
    if (ch) qs.push("ch=" + encodeURIComponent(ch));
    if (tag) qs.push("tag=" + encodeURIComponent(tag));
    return "#/s/" + encodeURIComponent(id) + (qs.length ? "?" + qs.join("&") : "");
  }

  /* Markdown 表格 → HTML 表格 */
  function tableHtml(rows) {
    function cells(r) {
      return r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(function (c) { return c.trim(); });
    }
    var hasHead = rows.length > 1 && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(rows[1]);
    var data = rows.filter(function (_, idx) { return !(hasHead && idx === 1); });
    var html = '<div class="table-wrap"><table class="md-table">';
    data.forEach(function (row, idx) {
      var tag = hasHead && idx === 0 ? "th" : "td";
      html += "<tr>" + cells(row).map(function (c) {
        return "<" + tag + ">" + fmt(c) + "</" + tag + ">";
      }).join("") + "</tr>";
    });
    return html + "</table></div>";
  }

  /* 块级排版：段落、换行、表格（供笔记正文使用） */
  function blocks(src) {
    var lines = String(src == null ? "" : src).replace(/\r\n/g, "\n").split("\n");
    var out = [];
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }
      var im = /^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/.exec(line);
      if (im) {
        out.push('<div class="figure-block"><img class="figure" src="' + esc(im[2]) + '" alt="' + esc(im[1]) + '" loading="lazy"></div>');
        i++;
        continue;
      }
      if (/^\s*\|.*\|\s*$/.test(line)) {
        var rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(lines[i]); i++; }
        out.push(tableHtml(rows));
        continue;
      }
      var buf = [];
      while (i < lines.length && lines[i].trim() && !/^\s*\|.*\|\s*$/.test(lines[i])) {
        var cur = lines[i].replace(/^#{1,6}\s+/, "");
        buf.push(cur);
        i++;
      }
      out.push("<p>" + fmt(buf.join("\n")) + "</p>");
    }
    return out.join("");
  }

  function itemHtml(s, it, ctx) {
    var ctxLabel = "";
    if (ctx.mode === "search") {
      var where = it.nav
        ? [it.nav.l1, it.nav.l2, it.nav.l3].filter(Boolean).join(" / ")
        : s.name + " · " + s.chapterName(it.chapter);
      ctxLabel = '<span class="item-ctx">' + esc(where) + "</span>";
    }

    var tagsHtml = "";
    if (it.tags.length) {
      tagsHtml = '<div class="tags">' + it.tags.map(function (t) {
        if (ctx.mode === "subject") {
          var active = ctx.tag === t;
          return '<a class="tag' + (active ? " active" : "") + '" href="' +
            subjectHref(s.id, ctx.ch, active ? "" : t) + '">' + esc(t) + "</a>";
        }
        return '<a class="tag" href="' + subjectHref(s.id, "", t) + '">' + esc(t) + "</a>";
      }).join("") + "</div>";
    }

    if (it.kind === "note") {
      return '<article class="item item-note">' +
        '<div class="item-head"><span class="badge badge-note">笔记</span>' + ctxLabel + "</div>" +
        '<div class="title">' + esc(it.title || "") + "</div>" +
        '<div class="body' + (it.html ? " kb-body" : "") + '">' + (it.html ? it.body : blocks(it.body || "")) + "</div>" +
        tagsHtml +
        "</article>";
    }

    var optionsHtml = "";
    if (it.options.length) {
      optionsHtml = '<ul class="options">' + it.options.map(function (o, i) {
        return '<li><span class="opt-letter">' + "ABCDEFGH".charAt(i) + '</span><span>' + fmt(o) + "</span></li>";
      }).join("") + "</ul>";
    }

    var answerHtml = "";
    if (it.answer) {
      answerHtml += '<div class="answer-row"><span class="answer-label">答案</span><div class="answer-content">' + fmt(it.answer) + "</div></div>";
    }
    if (it.analysis) {
      answerHtml += '<div class="answer-row"><span class="answer-label">解析</span><div class="answer-content">' + fmt(it.analysis) + "</div></div>";
    }

    var figureHtml = it.figure
      ? '<img class="figure" src="' + esc(it.figure) + '" alt="题目配图" loading="lazy">'
      : "";

    return '<article class="item item-question">' +
      '<div class="item-head"><span class="badge badge-q">题目</span>' + ctxLabel + "</div>" +
      '<div class="stem">' + fmt(it.stem || "") + "</div>" +
      figureHtml +
      optionsHtml +
      tagsHtml +
      (answerHtml
        ? '<button type="button" class="toggle" data-toggle-answer>显示答案</button><div class="answer" hidden>' + answerHtml + "</div>"
        : "") +
      "</article>";
  }

  /* ---------- 题库 ---------- */

  function splitList(v) {
    return String(v || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function bankHref(bank, sel) {
    var qs = [];
    ["l1", "l2", "l3"].forEach(function (k) {
      var list = (sel && sel[k]) || [];
      if (list.length) qs.push(k + "=" + list.map(encodeURIComponent).join(","));
    });
    return "#/bank/" + encodeURIComponent(bank.subject) + (qs.length ? "?" + qs.join("&") : "");
  }

  function toggleTag(list, t) {
    return list.indexOf(t) === -1 ? list.concat([t]) : list.filter(function (x) { return x !== t; });
  }

  function matchAny(have, want) {
    if (!want.length) return true;
    return want.some(function (t) { return have.indexOf(t) !== -1; });
  }

  function bankCardHtml(bank, p, idx, ctx) {
    var sel = ctx.sel || { l1: [], l2: [], l3: [] };
    function tagLink(dim, t) {
      var next = ctx.mode === "bank"
        ? { l1: sel.l1.slice(), l2: sel.l2.slice(), l3: sel.l3.slice() }
        : { l1: [], l2: [], l3: [] };
      next[dim] = toggleTag(next[dim], t);
      return bankHref(bank, next);
    }
    function chip(dim, t) {
      var active = sel[dim].indexOf(t) !== -1;
      return '<a class="tag tag-' + dim + (active ? " active" : "") + '" href="' + tagLink(dim, t) + '">' + esc(t) + "</a>";
    }
    var allTags = p.l1.map(function (t) { return chip("l1", t); })
      .concat(p.l2.map(function (t) { return chip("l2", t); }))
      .concat(p.l3.map(function (t) { return chip("l3", t); }));
    var tagsHtml = allTags.length ? '<div class="tags">' + allTags.join("") + "</div>" : "";

    var s = subjectById[bank.subject];
    var ctxLabel = ctx.mode === "search"
      ? '<a class="item-ctx" href="#/bank/' + encodeURIComponent(bank.subject) + "?focus=" + encodeURIComponent(p.id) + '">' +
        esc(s ? s.name : bank.subject) + " · 题库</a>"
      : "";
    var titleHtml = p.title ? '<div class="title">' + esc(p.title) + "</div>" : "";
    var figureHtml = p.figure
      ? '<img class="figure" src="' + esc(p.figure) + '" alt="题目配图" loading="lazy">'
      : "";

    /* 选择题：点选项后判断对错并展开答案；其他题直接展开答案、解析、点评 */
    var interactive = p.options.length > 0 && !!p.answerKey;
    var optionsHtml = "";
    if (p.options.length) {
      optionsHtml = '<ul class="options bank-options">' + p.options.map(function (o, i) {
        var letter = "ABCDEFGH".charAt(i);
        if (interactive) {
          return '<li><button type="button" class="option-btn" data-pick="' + letter + '">' +
            '<span class="opt-letter">' + letter + "</span>" +
            '<span class="opt-text">' + fmt(o) + "</span></button></li>";
        }
        return '<li><span class="opt-letter">' + letter + "</span><span>" + fmt(o) + "</span></li>";
      }).join("") + "</ul>";
    }

    var answerBody = p.answer ? blocks(p.answer) : '<p class="muted">暂无答案</p>';
    var analysisBody = p.analysis ? blocks(p.analysis) : '<p class="muted">暂无解析</p>';
    var reviewBody = p.review ? blocks(p.review) : '<p class="muted">暂无点评</p>';

    var reveal =
      '<div class="pick-result" hidden></div>' +
      '<section class="bank-sec"><div class="sec-label sec-answer">答案</div><div class="sec-body">' + answerBody + "</div></section>" +
      '<section class="bank-sec"><div class="sec-label sec-analysis">解析</div><div class="sec-body">' + analysisBody + "</div></section>" +
      '<section class="bank-sec"><div class="sec-label sec-review">点评</div><div class="sec-body">' + reviewBody + "</div></section>";

    return '<article class="item item-question bank-item' + (interactive ? " is-choice" : " is-revealed") + '" id="p-' + esc(p.id) + '"' +
      ' data-proof="' + proofOf(bank, p) + '"' +
      (interactive ? ' data-answer-key="' + esc(p.answerKey) + '"' : "") + ">" +
      '<div class="item-head"><span class="badge badge-q">题目</span><span class="bank-id">' + esc(p.id) + "</span>" +
      proofBadgeHtml(proofOf(bank, p)) + ctxLabel + "</div>" +
      titleHtml +
      '<section class="bank-sec bank-sec-stem"><div class="sec-label sec-stem">题目</div>' +
      '<div class="stem">' + (p.stem ? blocks(p.stem) : "") + "</div>" +
      figureHtml + optionsHtml + "</section>" +
      '<div class="bank-reveal"' + (interactive ? " hidden" : "") + ">" + reveal + "</div>" +
      tagsHtml +
      "</article>";
  }

  function renderBank(bank, params) {
    var s = subjectById[bank.subject];
    var sel = {
      l1: splitList(params.get("l1")).filter(function (t) { return bank.l1.indexOf(t) !== -1; }),
      l2: splitList(params.get("l2")).filter(function (t) { return bank.l2.indexOf(t) !== -1; }),
      l3: []
    };

    // 一级数量看全库；二级数量只在已选一级内统计；三级列表只在已选一级+二级内出现
    var l1Counts = {}, l2Counts = {};
    bank.l1.forEach(function (t) { l1Counts[t] = 0; });
    bank.l2.forEach(function (t) { l2Counts[t] = 0; });
    bank.problems.forEach(function (p) {
      p.l1.forEach(function (t) { if (t in l1Counts) l1Counts[t]++; });
      if (matchAny(p.l1, sel.l1)) {
        p.l2.forEach(function (t) { if (t in l2Counts) l2Counts[t]++; });
      }
    });

    var scope = bank.problems.filter(function (p) {
      return matchAny(p.l1, sel.l1) && matchAny(p.l2, sel.l2);
    });
    var l3Counts = {}, l3List = [];
    scope.forEach(function (p) {
      p.l3.forEach(function (t) {
        if (!(t in l3Counts)) { l3Counts[t] = 0; l3List.push(t); }
        l3Counts[t]++;
      });
    });
    l3List.sort(function (a, b) { return l3Counts[b] - l3Counts[a] || a.localeCompare(b, "zh"); });
    // 上层筛选变化后，已不在当前范围内的三级标签自动忽略
    sel.l3 = splitList(params.get("l3")).filter(function (t) { return l3List.indexOf(t) !== -1; });

    var shown = scope.filter(function (p) { return matchAny(p.l3, sel.l3); });

    function hrefWith(dim, list) {
      var o = { l1: sel.l1, l2: sel.l2, l3: sel.l3 };
      o[dim] = list;
      return bankHref(bank, o);
    }
    function chipRow(label, dim, list, counts, sm) {
      var cls = "chip" + (sm ? " chip-sm" : "");
      return '<div class="filter-row"><span class="filter-label">' + label + "</span>" +
        '<a class="' + cls + (sel[dim].length ? "" : " active") + '" href="' + hrefWith(dim, []) + '">全部</a>' +
        list.map(function (t) {
          var active = sel[dim].indexOf(t) !== -1;
          var n = counts[t] || 0;
          return '<a class="' + cls + (active ? " active" : "") + (n ? "" : " is-zero") + '" href="' + hrefWith(dim, toggleTag(sel[dim], t)) + '">' +
            esc(t) + "<i>" + n + "</i></a>";
        }).join("") + "</div>";
    }

    var row1 = chipRow("一级", "l1", bank.l1, l1Counts, false);
    var row2 = chipRow("二级", "l2", bank.l2, l2Counts, false);
    var row3 = l3List.length
      ? chipRow("三级", "l3", l3List, l3Counts, true)
      : '<div class="filter-row"><span class="filter-label">三级</span>' +
        '<a class="chip chip-sm' + (sel.l3.length ? "" : " active") + '" href="' + hrefWith("l3", []) + '">全部</a>' +
        '<span class="filter-hint">' + (bank.problems.length ? "当前分类下暂无三级标签" : "题目录入后显示") + "</span></div>";

    var activeCount = sel.l1.length + sel.l2.length + sel.l3.length;
    var clearHref = bankHref(bank, { l1: [], l2: [], l3: [] });
    var summary = '<div class="bank-summary"><span>共 <b>' + bank.problems.length + "</b> 题" +
      (activeCount ? "，当前筛选出 <b>" + shown.length + "</b> 题" : "") + "</span>" +
      (activeCount ? '<a href="' + clearHref + '">清空筛选</a>' : "") + "</div>";

    var content;
    if (!bank.problems.length) {
      content = '<p class="empty">题库正在整理中，题目会陆续加入。</p>';
    } else if (!shown.length) {
      content = '<p class="empty">没有符合当前筛选条件的题目，<a href="' + clearHref + '">清空筛选</a>。</p>';
    } else {
      content = shown.map(function (p) {
        return bankCardHtml(bank, p, bank.problems.indexOf(p), { mode: "bank", sel: sel });
      }).join("");
    }

    return '<nav class="crumbs"><a href="#/">首页</a><span>/</span><a href="' + subjectHref(bank.subject, "", "") + '">' +
      esc(s ? s.name : bank.subject) + '</a><span>/</span><b>题库</b></nav>' +
      '<div class="subject-head"><div class="subject-head-text"><h1>' + esc(s ? s.name : "") + "题库</h1>" +
      '<p class="muted">按 一级 / 二级 / 三级 标签筛选，标签可多选，再点一次取消</p></div>' +
      '<a class="bank-entry" href="#/bank/' + encodeURIComponent(bank.subject) + '/proof">' +
      '<span class="bank-entry-title">题目校对</span>' +
      '<span class="bank-entry-meta">已校对 ' + (proofCounts(bank).ok + proofCounts(bank).bad) + " / " + bank.problems.length + " 题</span></a></div>" +
      '<div class="filters">' + row1 + row2 + row3 + "</div>" +
      summary + content;
  }

  /* ---------- 题目校对页（只显示 OCR 出来的文字，不显示原题图片） ---------- */

  /* 校对页只看文字：把题干 / 解析里单独成行的示意图标记换成文字占位，不显示图片 */
  function stripFigures(s) {
    return String(s == null ? "" : s).replace(/^\s*!\[([^\]]*)\]\([^)]+\)\s*$/gm, function (_, alt) {
      return "［" + (alt ? "图：" + alt : "示意图") + "］";
    });
  }

  function proofCardHtml(bank, p) {
    var st = proofOf(bank, p);
    var tags = [];
    [["l1", p.l1], ["l2", p.l2], ["l3", p.l3]].forEach(function (pair) {
      pair[1].forEach(function (t) {
        tags.push('<span class="tag tag-' + pair[0] + '">' + esc(t) + "</span>");
      });
    });
    tags = tags.join("");
    function sec(cls, label, body, emptyText) {
      return '<section class="bank-sec"><div class="sec-label ' + cls + '">' + label + "</div>" +
        '<div class="sec-body">' + (body ? blocks(stripFigures(body)) : '<p class="muted">' + emptyText + "</p>") + "</div></section>";
    }
    var optionsHtml = "";
    if (p.options.length) {
      optionsHtml = '<ul class="options">' + p.options.map(function (o, i) {
        return '<li><span class="opt-letter">' + "ABCDEFGH".charAt(i) + '</span><span>' + fmt(o) + "</span></li>";
      }).join("") + "</ul>";
    }
    var btn = function (val, cls, text) {
      return '<button type="button" class="proof-btn' + (cls ? " " + cls : "") + (st === val ? " active" : "") +
        '" data-proof-set="' + val + '">' + text + "</button>";
    };
    return '<article class="item bank-item proof-item" id="proof-' + esc(p.id) + '"' +
      ' data-proof-id="' + esc(p.id) + '" data-proof-subject="' + esc(bank.subject) + '" data-proof="' + st + '">' +
      '<div class="item-head"><span class="bank-id">' + esc(p.id) + "</span>" + proofBadgeHtml(st) + "</div>" +
      (tags ? '<div class="tags">' + tags + "</div>" : "") +
      '<section class="bank-sec bank-sec-stem"><div class="sec-label sec-stem">题目</div>' +
      '<div class="stem">' + (p.stem ? blocks(stripFigures(p.stem)) : "") + "</div>" + optionsHtml + "</section>" +
      sec("sec-answer", "答案", p.answer, "暂无答案") +
      sec("sec-analysis", "解析", p.analysis, "暂无解析") +
      sec("sec-review", "点评", p.review, "暂无点评") +
      '<div class="proof-actions">' + btn("ok", "proof-btn-ok", "OCR 正确 · 通过") + btn("bad", "proof-btn-bad", "有问题") + btn("pending", "", "撤回") + "</div>" +
      "</article>";
  }

  function proofReport(bank) {
    var c = proofCounts(bank);
    var groups = { ok: [], bad: [], pending: [] };
    bank.problems.forEach(function (p) { groups[proofOf(bank, p)].push(p.id); });
    var d = new Date();
    function pad(n) { return n < 10 ? "0" + n : "" + n; }
    return [
      "数学题库校对结果（" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "）",
      "共 " + bank.problems.length + " 题：通过 " + c.ok + " · 有问题 " + c.bad + " · 未校对 " + c.pending,
      "通过：" + (groups.ok.join("、") || "无"),
      "有问题：" + (groups.bad.join("、") || "无"),
      "未校对：" + (groups.pending.join("、") || "无")
    ].join("\n");
  }

  function renderProof(bank, params) {
    var s = subjectById[bank.subject];
    var base = "#/bank/" + encodeURIComponent(bank.subject) + "/proof";
    var f = params.get("f") || "all";
    if (!PROOF_TEXT[f]) f = "all";
    var c = proofCounts(bank);
    var total = bank.problems.length;
    var shown = bank.problems.filter(function (p) { return f === "all" || proofOf(bank, p) === f; });
    var tabs = [["all", "全部", total], ["pending", "未校对", c.pending], ["ok", "已通过", c.ok], ["bad", "有问题", c.bad]]
      .map(function (t) {
        return '<a class="chip' + (f === t[0] ? " active" : "") + '" href="' + base + (t[0] === "all" ? "" : "?f=" + t[0]) + '">' +
          t[1] + "<i>" + t[2] + "</i></a>";
      }).join("");

    var content;
    if (!total) {
      content = '<p class="empty">题库里还没有题目。</p>';
    } else if (!shown.length) {
      content = '<p class="empty">这个状态下暂时没有题目，<a href="' + base + '">看全部</a>。</p>';
    } else {
      content = shown.map(function (p) { return proofCardHtml(bank, p); }).join("");
    }

    return '<nav class="crumbs"><a href="#/">首页</a><span>/</span><a href="' + subjectHref(bank.subject, "", "") + '">' +
      esc(s ? s.name : bank.subject) + '</a><span>/</span><a href="#/bank/' + encodeURIComponent(bank.subject) + '">题库</a><span>/</span><b>校对</b></nav>' +
      '<div class="subject-head"><div class="subject-head-text"><h1>' + esc(s ? s.name : "") + "题目校对</h1>" +
      '<p class="muted">逐题核对 OCR 识别出的题目、答案、解析是否与原题一致：没问题点“通过”，有问题点“有问题”，并在 ima 的表格里记下编号和问题。</p></div>' +
      '<a class="bank-entry" href="#/bank/' + encodeURIComponent(bank.subject) + '">' +
      '<span class="bank-entry-title">返回题库</span><span class="bank-entry-meta">' + total + " 题</span></a></div>" +
      '<div class="proof-bar"><span class="proof-progress">已校对 <b>' + (c.ok + c.bad) + "</b> / " + total +
      " 题（通过 " + c.ok + " · 有问题 " + c.bad + " · 未校对 " + c.pending + "）</span>" +
      '<button type="button" class="proof-btn" data-copy-proof="' + esc(bank.subject) + '">复制校对清单</button></div>' +
      '<div class="filters">' + tabs + "</div>" + content;
  }

  function renderHome() {
    var notes = 0;
    var qs = 0;
    subjects.forEach(function (s) { notes += s.notes; qs += s.questions; });

    var cards = subjects.map(function (s) {
      return '<a class="subject-card" href="' + subjectHref(s.id, "", "") + '" style="--c:' + esc(s.color || "var(--accent)") + '">' +
        '<div class="subject-name">' + esc(s.name) + "</div>" +
        '<div class="subject-meta">' + s.notes + " 个知识点 · " + s.questions + " 道题目 · " + s.chapters.length + " 个章节</div>" +
        "</a>";
    }).join("");

    return '<section class="hero"><h1>' + esc(SITE_TITLE) + "</h1>" +
      '<p class="muted">' + subjects.length + " 门科目 · " + notes + " 个知识点 · " + qs + " 道题目</p></section>" +
      '<div class="subject-grid">' + cards + "</div>";
  }

  /* ---------- 化学 / 生物：教材 → 章 → 节 三级检索 ---------- */
  function renderKb3(s, params) {
    var notes = s.items.filter(function (it) { return it.kind === "note" && it.nav; });
    var l1Order = s.l1Order || [];
    var l1 = params.get("l1") || "";
    var l2 = params.get("l2") || "";
    var l3 = params.get("l3") || "";
    if (l1 && l1Order.indexOf(l1) === -1) l1 = "";

    function uniqueOrdered(list, key) {
      var seen = {}, out = [];
      list.forEach(function (it) {
        var v = it.nav[key];
        if (v && !seen[v]) { seen[v] = true; out.push(v); }
      });
      return out;
    }
    var l2List = uniqueOrdered(l1 ? notes.filter(function (it) { return it.nav.l1 === l1; }) : notes, "l2");
    if (l2 && l2List.indexOf(l2) === -1) l2 = "";
    var inL2 = notes.filter(function (it) {
      return (!l1 || it.nav.l1 === l1) && (!l2 || it.nav.l2 === l2);
    });
    var l3List = uniqueOrdered(inL2, "l3");
    if (l3 && l3List.indexOf(l3) === -1) l3 = "";

    function href(a, b, c) {
      var qs = [];
      if (a) qs.push("l1=" + encodeURIComponent(a));
      if (b) qs.push("l2=" + encodeURIComponent(b));
      if (c) qs.push("l3=" + encodeURIComponent(c));
      return "#/s/" + encodeURIComponent(s.id) + (qs.length ? "?" + qs.join("&") : "");
    }
    function row(label, dim, list, counts, choose) {
      var active = { l1: l1, l2: l2, l3: l3 }[dim];
      return '<div class="filter-row"><span class="filter-label">' + label + "</span>" +
        '<a class="chip' + (active ? "" : " active") + '" href="' + choose("") + '">全部</a>' +
        list.map(function (t) {
          var on = active === t;
          var n = counts[t] || 0;
          return '<a class="chip' + (on ? " active" : "") + (n ? "" : " is-zero") + '" href="' + choose(on ? "" : t) + '">' +
            esc(t) + "<i>" + n + "</i></a>";
        }).join("") + "</div>";
    }
    var c1 = {}, c2 = {}, c3 = {};
    notes.forEach(function (it) {
      if (it.nav.l1) c1[it.nav.l1] = (c1[it.nav.l1] || 0) + 1;
      if (!l1 || it.nav.l1 === l1) c2[it.nav.l2] = (c2[it.nav.l2] || 0) + 1;
      if ((!l1 || it.nav.l1 === l1) && (!l2 || it.nav.l2 === l2) && it.nav.l3)
        c3[it.nav.l3] = (c3[it.nav.l3] || 0) + 1;
    });
    var row1 = row("一级", "l1", l1Order, c1, function (v) { return href(v, "", ""); });
    var row2 = row("二级", "l2", l2List, c2, function (v) { return href(l1, v, ""); });
    var row3 = l3List.length
      ? row("三级", "l3", l3List, c3, function (v) { return href(l1, l2, v); })
      : '<div class="filter-row"><span class="filter-label">三级</span>' +
        '<a class="chip active" href="' + href(l1, l2, "") + '">全部</a>' +
        '<span class="filter-hint">当前范围没有字体第三大的加粗小标题</span></div>';

    var shown = notes.filter(function (it) {
      return (!l1 || it.nav.l1 === l1) && (!l2 || it.nav.l2 === l2) && (!l3 || it.nav.l3 === l3);
    });
    var summary = '<div class="bank-summary"><span>共 <b>' + notes.length + "</b> 节" +
      ((l1 || l2 || l3) ? "，当前筛选出 <b>" + shown.length + "</b> 节" : "") + "</span>" +
      ((l1 || l2 || l3) ? '<a href="' + href("", "", "") + '">清空筛选</a>' : "") + "</div>";

    var content = "";
    if (!shown.length) {
      content = '<p class="empty">' + (l1 === "选必三" && !l2 && !l3
        ? "选必三暂时没有知识点。"
        : "这里还没有内容，后面会慢慢补上。") + "</p>";
    } else {
      var lastL1 = "", lastL2 = "";
      shown.forEach(function (it) {
        if (!l1 && it.nav.l1 !== lastL1) {
          lastL1 = it.nav.l1; lastL2 = "";
          content += '<h2 class="chapter-title">' + esc(lastL1) + "</h2>";
        }
        if (!l2 && it.nav.l2 !== lastL2) {
          lastL2 = it.nav.l2;
          content += '<h3 class="kb-l2-title">' + esc(lastL2) + "</h3>";
        }
        content += itemHtml(s, it, { mode: "subject", ch: "", tag: "" });
      });
    }

    return '<nav class="crumbs"><a href="#/">首页</a><span>/</span><b>' + esc(s.name) + "</b></nav>" +
      '<div class="subject-head"><div class="subject-head-text"><h1>' + esc(s.name) + '</h1><p class="muted">' +
      notes.length + " 节知识点 · 按 教材 → 章 → 节 三级检索</p></div></div>" +
      '<div class="filters">' + row1 + row2 + row3 + "</div>" + summary + content;
  }

  function renderSubject(s, params) {
    if (s.navMode === "kb3") return renderKb3(s, params);
    var ch = params.get("ch") || "";
    var tag = params.get("tag") || "";
    if (ch && !s.chapters.some(function (c) { return c.id === ch; })) ch = "";

    var scoped = s.items.filter(function (it) { return !ch || it.chapter === ch; });

    var tagCounts = {};
    scoped.forEach(function (it) {
      it.tags.forEach(function (t) { tagCounts[t] = (tagCounts[t] || 0) + 1; });
    });
    var tagList = Object.keys(tagCounts).sort(function (a, b) {
      return tagCounts[b] - tagCounts[a] || a.localeCompare(b, "zh");
    });
    if (tag && tagList.indexOf(tag) === -1) tag = "";

    var chaptersBar = '<div class="filter-row"><span class="filter-label">章节</span>' +
      '<a class="chip' + (ch ? "" : " active") + '" href="' + subjectHref(s.id, "", tag) + '">全部</a>' +
      s.chapters.map(function (c) {
        return '<a class="chip' + (ch === c.id ? " active" : "") + '" href="' + subjectHref(s.id, c.id, tag) + '">' + esc(c.name) + "</a>";
      }).join("") + "</div>";

    var tagsBar = "";
    if (tagList.length) {
      tagsBar = '<div class="filter-row"><span class="filter-label">标签</span>' +
        tagList.map(function (t) {
          var active = tag === t;
          return '<a class="tag' + (active ? " active" : "") + '" href="' + subjectHref(s.id, ch, active ? "" : t) + '">' +
            esc(t) + "<i>" + tagCounts[t] + "</i></a>";
        }).join("") + "</div>";
    }

    var shown = scoped.filter(function (it) { return !tag || it.tags.indexOf(tag) !== -1; });
    var content = "";
    if (!shown.length) {
      content = '<p class="empty">这里还没有内容，后面会慢慢补上。</p>';
    } else if (ch) {
      content = shown.map(function (it) {
        return itemHtml(s, it, { mode: "subject", ch: ch, tag: tag });
      }).join("");
    } else {
      var known = {};
      s.chapters.forEach(function (c) {
        known[c.id] = true;
        var list = shown.filter(function (it) { return it.chapter === c.id; });
        if (!list.length) return;
        content += '<h2 class="chapter-title">' + esc(c.name) + '<span class="count">' + list.length + " 条</span></h2>" +
          list.map(function (it) {
            return itemHtml(s, it, { mode: "subject", ch: "", tag: tag });
          }).join("");
      });
      var rest = shown.filter(function (it) { return !known[it.chapter]; });
      if (rest.length) {
        content += '<h2 class="chapter-title">未分章<span class="count">' + rest.length + " 条</span></h2>" +
          rest.map(function (it) {
            return itemHtml(s, it, { mode: "subject", ch: "", tag: tag });
          }).join("");
      }
    }

    var bankEntry = "";
    if (s.bank) {
      bankEntry = '<a class="bank-entry" href="#/bank/' + encodeURIComponent(s.id) + '">' +
        '<span class="bank-entry-title">题库</span>' +
        '<span class="bank-entry-meta">' + s.bank.problems.length + " 题 · 三级标签筛选</span>" +
        "</a>";
    }

    return '<nav class="crumbs"><a href="#/">首页</a><span>/</span><b>' + esc(s.name) + "</b></nav>" +
      '<div class="subject-head"><div class="subject-head-text"><h1>' + esc(s.name) + '</h1><p class="muted">' +
      s.notes + " 个知识点 · " + s.questions + " 道题目</p></div>" + bankEntry + "</div>" +
      '<div class="filters">' + chaptersBar + tagsBar + "</div>" +
      content;
  }

  function renderSearch(q) {
    var head = '<nav class="crumbs"><a href="#/">首页</a><span>/</span><b>搜索</b></nav>';
    if (!q) {
      return head + '<p class="empty">输入关键词，搜索知识点、题目和标签。</p>';
    }
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    var hits = [];
    subjects.forEach(function (s) {
      s.items.forEach(function (it) {
        var hay = [it.title || "", it.stem || "", it.body || "", it.analysis || "", it.tags.join(" ")]
          .join(" ")
          .toLowerCase();
        var ok = terms.every(function (t) { return hay.indexOf(t) !== -1; });
        if (ok) hits.push({ s: s, it: it });
      });
    });
    Object.keys(banks).forEach(function (bid) {
      var bank = banks[bid];
      bank.problems.forEach(function (p, idx) {
        var hay = [p.title || "", p.stem || "", p.options.join(" "), p.answer || "", p.analysis || "",
          p.l1.concat(p.l2).concat(p.l3).join(" ")]
          .join(" ")
          .toLowerCase();
        if (terms.every(function (t) { return hay.indexOf(t) !== -1; })) hits.push({ bank: bank, p: p, idx: idx });
      });
    });

    var html = head + '<div class="search-head"><h1>搜索：“' + esc(q) + '”</h1>' +
      '<p class="muted">共找到 ' + hits.length + " 条结果 · 右下角 ↑↓ 可逐条切换</p></div>";
    if (!hits.length) {
      html += '<p class="empty">没有找到相关内容，换个关键词试试。</p>';
    } else {
      html += hits.map(function (h, n) {
        var card = h.bank
          ? bankCardHtml(h.bank, h.p, h.idx, { mode: "search" })
          : itemHtml(h.s, h.it, { mode: "search" });
        return '<div class="hit" id="hit-' + n + '">' + card + "</div>";
      }).join("");
    }
    searchCtx.rendered = hits.length;
    return html;
  }

  /* ---------- 搜索结果导航：↑↓ 逐条切换，切换到的结果内关键词柔和高亮并放大 ---------- */
  var searchCtx = { q: "", idx: 0, count: 0, rendered: 0, terms: [] };

  function escRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function clearSearchMarks() {
    if (typeof document.querySelectorAll !== "function") return;
    var marks = document.querySelectorAll("mark.search-hit");
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i];
      var parent = m.parentNode;
      if (!parent) continue;
      parent.replaceChild(document.createTextNode(m.textContent), m);
      parent.normalize();
    }
  }

  function highlightCard(el, terms) {
    if (!el || !terms.length) return;
    var re = new RegExp("(" + terms.map(escRe).join("|") + ")", "gi");
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var v = n.nodeValue;
        if (!v || !v.trim()) return NodeFilter.FILTER_REJECT;
        var tag = n.parentNode.nodeName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "MARK") return NodeFilter.FILTER_REJECT;
        if (n.parentNode.closest && n.parentNode.closest(".katex")) return NodeFilter.FILTER_REJECT;
        var low = v.toLowerCase();
        for (var i = 0; i < terms.length; i++) {
          if (low.indexOf(terms[i]) !== -1) return NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var frag = document.createDocumentFragment();
      var last = 0, m;
      re.lastIndex = 0;
      while ((m = re.exec(n.nodeValue)) !== null) {
        if (m.index > last) frag.appendChild(document.createTextNode(n.nodeValue.slice(last, m.index)));
        var mk = document.createElement("mark");
        mk.className = "search-hit";
        mk.textContent = m[0];
        frag.appendChild(mk);
        last = m.index + m[0].length;
        if (!m[0].length) re.lastIndex++;
      }
      if (last < n.nodeValue.length) frag.appendChild(document.createTextNode(n.nodeValue.slice(last)));
      n.parentNode.replaceChild(frag, n);
    });
  }

  function setupSearchNav(q, count) {
    clearSearchMarks();
    if (typeof document.createElement !== "function") return;
    if (searchCtx.q !== q) {
      searchCtx.q = q;
      searchCtx.idx = 0;
    }
    searchCtx.count = count;
    searchCtx.terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    var old = document.getElementById("search-nav");
    if (old) old.remove();
    if (!count) return;
    if (searchCtx.idx >= count) searchCtx.idx = 0;
    var nav = document.createElement("div");
    nav.className = "search-nav";
    nav.id = "search-nav";
    nav.innerHTML =
      '<button type="button" data-sn="-1" title="上一个结果" aria-label="上一个结果">↑</button>' +
      '<span class="sn-count">' + (searchCtx.idx + 1) + " / " + count + "</span>" +
      '<button type="button" data-sn="1" title="下一个结果" aria-label="下一个结果">↓</button>';
    document.body.appendChild(nav);
    highlightCard(document.getElementById("hit-" + searchCtx.idx), searchCtx.terms);
    nav.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-sn]") : null;
      if (!b || !searchCtx.count) return;
      var d = parseInt(b.getAttribute("data-sn"), 10);
      searchCtx.idx = (searchCtx.idx + d + searchCtx.count) % searchCtx.count;
      clearSearchMarks();
      var el = document.getElementById("hit-" + searchCtx.idx);
      highlightCard(el, searchCtx.terms);
      nav.querySelector(".sn-count").textContent = (searchCtx.idx + 1) + " / " + searchCtx.count;
      if (el && el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }

  var app = document.getElementById("app");
  var searchInput = document.getElementById("searchInput");

  function route() {
    var raw = location.hash.replace(/^#/, "") || "/";
    var qi = raw.indexOf("?");
    var path = qi === -1 ? raw : raw.slice(0, qi);
    var params = new URLSearchParams(qi === -1 ? "" : raw.slice(qi + 1));

    /* 离开搜索页：清理结果导航与关键词高亮 */
    if (path !== "/search" && typeof document.querySelectorAll === "function") {
      var staleNav = document.getElementById("search-nav");
      if (staleNav) {
        clearSearchMarks();
        staleNav.remove();
      }
    }

    var focusId = "";
    if (path === "/search") {
      var q = (params.get("q") || "").trim();
      if (searchInput.value !== q) searchInput.value = q;
      app.innerHTML = renderSearch(q);
      setupSearchNav(q, searchCtx.rendered);
    } else if (path.indexOf("/bank/") === 0) {
      var rest = path.slice(6);
      var isProof = /\/proof$/.test(rest);
      var bid = decodeURIComponent(isProof ? rest.replace(/\/proof$/, "") : rest);
      var bank = banks[bid];
      if (searchInput.value) searchInput.value = "";
      if (!bank) {
        app.innerHTML = '<p class="empty">没有找到这个题库，<a href="#/">回到首页</a>。</p>';
      } else if (isProof) {
        app.innerHTML = renderProof(bank, params);
      } else {
        app.innerHTML = renderBank(bank, params);
        focusId = params.get("focus") || "";
      }
    } else if (path.indexOf("/s/") === 0) {
      var id = decodeURIComponent(path.slice(3));
      var s = subjectById[id];
      if (searchInput.value) searchInput.value = "";
      if (!s) {
        app.innerHTML = '<p class="empty">没有找到这个科目，<a href="#/">回到首页</a>。</p>';
      } else {
        app.innerHTML = renderSubject(s, params);
      }
    } else {
      if (searchInput.value) searchInput.value = "";
      app.innerHTML = renderHome();
    }
    window.scrollTo(0, 0);
    if (focusId) {
      var el = document.getElementById("p-" + focusId);
      if (el) {
        if (el.classList) el.classList.add("focus");
        if (el.scrollIntoView) el.scrollIntoView({ block: "center" });
      }
    }
  }

  searchInput.addEventListener("input", function () {
    var q = searchInput.value.trim();
    if (!q) {
      if (location.hash && location.hash !== "#/") location.hash = "#/";
      return;
    }
    history.replaceState(null, "", "#/search?q=" + encodeURIComponent(q));
    route();
  });

  app.addEventListener("click", function (e) {
    /* 校对页：通过 / 有问题 / 撤回 */
    var pbtn = e.target.closest ? e.target.closest("[data-proof-set]") : null;
    if (pbtn) {
      var pcard = pbtn.closest(".proof-item");
      if (!pcard) return;
      var pbank = banks[pcard.getAttribute("data-proof-subject")];
      var pid = pcard.getAttribute("data-proof-id");
      if (!pbank) return;
      var prob = null;
      pbank.problems.forEach(function (x) { if (x.id === pid) prob = x; });
      if (!prob) return;
      proofSet(pbank, prob, pbtn.getAttribute("data-proof-set"));
      var keepY = window.scrollY || 0;
      route();
      window.scrollTo(0, keepY);
      return;
    }

    /* 校对页：复制校对清单，方便发给我写回数据 */
    var cbtn = e.target.closest ? e.target.closest("[data-copy-proof]") : null;
    if (cbtn) {
      var cbank = banks[cbtn.getAttribute("data-copy-proof")];
      if (!cbank) return;
      var report = proofReport(cbank);
      var restore = function (txt) {
        cbtn.textContent = txt;
        setTimeout(function () { cbtn.textContent = "复制校对清单"; }, 1800);
      };
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(report).then(function () { restore("已复制 ✓"); }, function () { window.prompt("复制下面的校对清单：", report); });
          return;
        }
      } catch (err) { /* 走下面的降级 */ }
      window.prompt("复制下面的校对清单：", report);
      return;
    }

    /* 选择题：点选项判断对错，展开答案 / 解析 / 点评 */
    var pick = e.target.closest ? e.target.closest("[data-pick]") : null;
    if (pick) {
      var card = pick.closest(".bank-item");
      if (!card) return;
      var key = card.getAttribute("data-answer-key");
      var chosen = pick.getAttribute("data-pick");
      var correct = chosen === key;
      card.classList.remove("is-correct", "is-wrong");
      card.classList.add(correct ? "is-correct" : "is-wrong");
      var btns = card.querySelectorAll("[data-pick]");
      for (var i = 0; i < btns.length; i++) {
        var b = btns[i];
        b.classList.remove("selected", "correct", "wrong");
        var letter = b.getAttribute("data-pick");
        if (letter === key) b.classList.add("correct");
        if (letter === chosen) {
          b.classList.add("selected");
          if (!correct) b.classList.add("wrong");
        }
      }
      var reveal = card.querySelector(".bank-reveal");
      if (reveal) reveal.removeAttribute("hidden");
      var result = card.querySelector(".pick-result");
      if (result) {
        result.removeAttribute("hidden");
        result.className = "pick-result " + (correct ? "ok" : "bad");
        result.textContent = correct ? "回答正确！" : "回答错误，正确答案是 " + key + "。";
      }
      return;
    }

    var btn = e.target.closest ? e.target.closest("[data-toggle-answer]") : null;
    if (!btn) return;
    var card2 = btn.closest(".item");
    var ans = card2.querySelector(".answer");
    if (!ans) return;
    if (ans.hasAttribute("hidden")) {
      ans.removeAttribute("hidden");
      btn.textContent = "收起答案";
    } else {
      ans.setAttribute("hidden", "");
      btn.textContent = "显示答案";
    }
  });

  document.addEventListener("keydown", function (e) {
    var tag = document.activeElement ? document.activeElement.tagName : "";
    if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
      e.preventDefault();
      searchInput.focus();
    }
  });

  window.addEventListener("hashchange", route);
  route();
})();
