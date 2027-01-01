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

  /* 导入长文档（data/docs.js 等文件往 window.SITE_DOCS 里 push 的对象） */
  (window.SITE_DOCS || []).forEach(function (doc, di) {
    var s = subjectById[doc.subject];
    if (!s || !doc.body) return;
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
      ctxLabel = '<span class="item-ctx">' + esc(s.name + " · " + s.chapterName(it.chapter)) + "</span>";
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
        '<div class="body">' + blocks(it.body || "") + "</div>" +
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

  function renderSubject(s, params) {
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

    return '<nav class="crumbs"><a href="#/">首页</a><span>/</span><b>' + esc(s.name) + "</b></nav>" +
      '<div class="subject-head"><h1>' + esc(s.name) + '</h1><p class="muted">' + s.notes + " 个知识点 · " + s.questions + " 道题目</p></div>" +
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

    var html = head + '<div class="search-head"><h1>搜索：“' + esc(q) + '”</h1>' +
      '<p class="muted">共找到 ' + hits.length + " 条结果</p></div>";
    if (!hits.length) {
      html += '<p class="empty">没有找到相关内容，换个关键词试试。</p>';
    } else {
      html += hits.map(function (h) {
        return itemHtml(h.s, h.it, { mode: "search" });
      }).join("");
    }
    return html;
  }

  var app = document.getElementById("app");
  var searchInput = document.getElementById("searchInput");

  function route() {
    var raw = location.hash.replace(/^#/, "") || "/";
    var qi = raw.indexOf("?");
    var path = qi === -1 ? raw : raw.slice(0, qi);
    var params = new URLSearchParams(qi === -1 ? "" : raw.slice(qi + 1));

    if (path === "/search") {
      var q = (params.get("q") || "").trim();
      if (searchInput.value !== q) searchInput.value = q;
      app.innerHTML = renderSearch(q);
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
    var btn = e.target.closest ? e.target.closest("[data-toggle-answer]") : null;
    if (!btn) return;
    var card = btn.closest(".item");
    var ans = card.querySelector(".answer");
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
