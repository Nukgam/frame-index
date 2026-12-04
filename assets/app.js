/* FRAME INDEX v2 — 화면을 그리는 스크립트.
   글은 data/articles.json 하나에만 쓴다. 이 파일은 고칠 일이 거의 없다.
   쓰는 법은 EDITING.md 참고. */
(function () {
  "use strict";

  // 그림 경로: 그림은 이 저장소 media/ 에 넣고 "media/파일명"(앞에 / 없이)으로 적는다.
  var SECTION_AC = { mv: "#ff3d8b", note: "#45ecff" };

  var page = document.body.getAttribute("data-page");
  var D, byId = {}, topicById = {}, sectionById = {}, issueById = {};

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // **굵게** 만 허용하는 아주 작은 글 서식
  function txt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); }
  function img(src) {
    if (!src) return "";
    var m = /^yt:([\w-]{11}):(\w+)$/.exec(src);
    if (m) return "https://i.ytimg.com/vi/" + m[1] + "/" + m[2] + ".jpg";
    if (src.charAt(0) === "/") return src.slice(1); // 실수로 붙인 앞 / 는 떼고 읽는다(check.html은 빨간 줄로 알림)
    return src;
  }
  function isYt(src) { return /^yt:/.test(src || ""); }
  // 제목이 길면 표지 글자를 한 단계 줄인다(일본어·한국어는 12자, 영문은 18자 넘으면)
  function longCls(t) { t = t || ""; return t.length > (/^[\x00-\x7F]*$/.test(t) ? 18 : 12) ? " long" : ""; }
  function ac(e) { return e.accent || SECTION_AC[e.section] || "#ff3d8b"; }
  function acStyle(e) { return ' style="--ac:' + esc(ac(e)) + '"'; }
  // 제목 글자에 맞는 서체: 라틴 문자만이면 큰 레터링, 일본어면 일본어 고딕, 그 밖은 한국어
  function tcls(t) {
    if (/[぀-ヿ一-鿿]/.test(t) && !/[가-힣]/.test(t)) return "ja";
    if (/^[\x20-\x7e‘’À-ſ]+$/.test(t)) return "";
    return "ko";
  }
  function issueLabel(id) { var i = issueById[id]; return i ? (i.label || i.date) : (id || ""); }
  function topicNames(ids) { return (ids || []).map(function (t) { return topicById[t] ? topicById[t].name : t; }); }
  function sec(id) { return sectionById[id] || { name: id, en: id }; }
  function link(e) { return e.kind === "article" ? "article.html?id=" + encodeURIComponent(e.id) : e.url; }
  function secs(t) { var p = String(t).split(":"); return p.length === 2 ? (+p[0]) * 60 + (+p[1]) : (+p[0]) * 3600 + (+p[1]) * 60 + (+p[2]); }
  function dot(d) { return String(d || "").replace(/-/g, "."); }
  function each(sel, fn, root) { Array.prototype.forEach.call((root || document).querySelectorAll(sel), fn); }

  function chips(e, withSection) {
    var h = "";
    if (withSection !== false) h += '<span class="chip ac en">' + esc(sec(e.section).en) + "</span>";
    h += topicNames(e.topics).map(function (n) { return '<span class="chip">' + esc(n) + "</span>"; }).join("");
    return h;
  }
  function picHTML(src, alt, cls) {
    if (!src) return '<div class="noimg">LINK</div>';
    return '<div class="' + (cls || "pic") + (isYt(src) ? "" : " contain") + '"><img loading="lazy" src="' + esc(img(src)) + '" alt="' + esc(alt || "") + '"></div>';
  }
  function frHTML(f, opts) {
    opts = opts || {};
    return '<a class="fr' + (isYt(f.src) ? "" : " contain") + '" href="' + esc(img(f.src)) + '" target="_blank" rel="noopener">' +
      '<img loading="lazy" src="' + esc(img(f.src)) + '" alt="' + esc(f.alt || "") + '">' +
      (opts.tag === false ? "" : '<span class="tag"><b>' + esc(f.id || "") + "</b>" + esc(f.kind || "") + "</span>") + "</a>";
  }
  function cardHTML(e, n) {
    var ext = e.kind === "link";
    var t = tcls(e.title);
    return '<a class="card" data-s="' + esc(e.section) + '" href="' + esc(link(e)) + '"' + acStyle(e) + (ext ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" +
      picHTML(e.thumb, e.title) +
      '<div class="body">' + (n ? '<span class="no">' + String(n).padStart(2, "0") + "</span>" : "") +
      '<div class="kicker">' + chips(e) + "</div>" +
      '<h3 class="' + t + '">' + esc(e.title) + "</h3>" +
      (e.title_ko ? '<p class="gloss">' + esc(e.title_ko) + "</p>" : "") +
      (e.deck ? '<p class="deck">' + esc(e.deck) + "</p>" : "") +
      '<p class="by">' + esc(e.maker || "") + "</p></div></a>";
  }
  // 지난 호·이번 호 링크 목록의 한 줄(본문 글은 ARTICLE, 바깥 원문은 LINK)
  function liHTML(e) {
    var ext = e.kind === "link";
    var href = e.kind === "article" || e.url ? link(e) : "";
    var inner = '<span class="kind' + (ext ? "" : " art") + '">' + (ext ? "LINK" : "ARTICLE") + "</span><b" + (ext && href ? ' class="ext"' : "") + ">" + esc(e.title) + (e.title_ko ? " (" + esc(e.title_ko) + ")" : "") + "</b><small>" + esc([e.maker, e.deck || e.note].filter(Boolean).join(" · ")) + "</small>";
    return '<li data-s="' + esc(e.section) + '"' + acStyle(e) + ">" + (href ? '<a href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + inner + "</a>" : "<span>" + inner + "</span>") + "</li>";
  }
  function lrowHTML(e) {
    var ext = e.kind === "link";
    var href = link(e);
    var inner = (e.thumb ? picHTML(e.thumb, e.title) : '<div class="noimg">LINK</div>') +
      '<div><div class="kicker">' + chips(e) + "</div><h3" + (ext && href ? ' class="ext"' : "") + ">" + esc(e.title) + (e.title_ko ? ' <small class="gloss">(' + esc(e.title_ko) + ")</small>" : "") + "</h3>" +
      '<p class="deck">' + esc([e.maker, e.deck || e.note].filter(Boolean).join(" · ")) + "</p></div>" +
      '<p class="side">' + esc(dot(issueLabel(e.issue))) + "<br>" + (ext ? "LINK" : "ARTICLE") + "</p>";
    return href ? '<a class="lrow"' + acStyle(e) + ' href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + inner + "</a>"
      : '<div class="lrow"' + acStyle(e) + ">" + inner + "</div>";
  }

  function chrome(solid) {
    var nav = [
      ["index.html#this", "ISSUE", "이번 호", "home"],
      ["index.html#topics", "TOPICS", "주제별", "topics", "opt"],
      ["index.html#back", "ARCHIVE", "지난 호", "back"],
      ["archive.html", "INDEX", "전체 목록", "archive"]
    ].map(function (n) {
      return '<a href="' + n[0] + '"' + (n[4] ? ' class="' + n[4] + '"' : "") + (n[3] === page ? ' aria-current="page"' : "") + "><small>" + n[2] + "</small><span>" + n[1] + "</span></a>";
    }).join("");
    var top = document.getElementById("top");
    top.innerHTML = '<a class="skip" href="#main">본문으로</a><div class="wrap"><a class="brand" href="index.html"><b>FRAME</b><i>Index</i></a><nav class="nav" aria-label="사이트">' + nav + "</nav></div>";
    document.getElementById("foot").innerHTML =
      '<div class="wrap"><p class="big" aria-hidden="true">FRAME <i>Index</i></p><div class="row"><span>' + esc(D.site.tagline) + "</span><span>LAST UPDATE " + esc(dot(D.site.updated)) + "</span></div></div>";
  }

  /* ---------- 첫 화면 ---------- */
  function home() {
    var issues = D.issues.filter(function (i) { return i.date; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var cur = issues[0];
    var curEntries = D.entries.filter(function (e) { return e.issue === cur.id; });
    var cover = byId[cur.cover] || curEntries.filter(function (e) { return e.kind === "article"; })[0];
    var rest = curEntries.filter(function (e) { return e !== cover; });
    var arts = curEntries.filter(function (e) { return e.kind === "article"; }).length;
    var frames = (cover.frames || []).slice(0, 4);
    // 첫 화면 배경: 호의 hero(프레임 id) → F3 → 첫 프레임 → 썸네일
    var heroId = cur.hero || "F3";
    var bg = (cover.frames || []).filter(function (f) { return f.id === heroId; })[0] || frames[0] || { src: cover.thumb };
    var ct = tcls(cover.title) + longCls(cover.title);
    // 표지 배경이 유튜브 장면이 아니면(강연 슬라이드 등) 흐리고 어둡게 깔아 글자와 부딪치지 않게 한다
    var flat = !isYt(bg.src);

    var h = '<section class="hero' + (flat ? " flat" : "") + '"' + acStyle(cover) + '><div class="hero-bg"><img src="' + esc(img(bg.src)) + '" alt=""></div>';
    h += '<p class="vlabel">WEEKLY MOTION JOURNAL — <b>' + esc(dot(cur.date)) + "</b> ISSUE</p>";
    h += '<div class="wrap hero-in"><h1 class="mast" aria-label="FRAME INDEX"><span class="m1">FRAME</span><span class="m2">Index</span></h1>';
    h += '<div class="cover-card"><span class="sticker">COVER<br>STORY</span><div class="kicker">' + chips(cover) + "</div>";
    h += '<h2 class="ct ' + ct + '"><a href="' + esc(link(cover)) + '">' + esc(cover.title) + "</a></h2>";
    if (cover.title_ko) h += '<p class="gloss">' + esc(cover.title_ko) + "</p>";
    h += '<p class="cd">' + esc(cover.deck) + "</p>";
    if (cover.lead) h += '<p class="cl">' + txt(cover.lead) + "</p>";
    h += '<p class="by">' + esc(cover.maker) + '</p><a class="btn" href="' + esc(link(cover)) + '">READ THE STORY →</a></div>';
    if (frames.length) h += '<div class="strip">' + frames.map(function (f) { return '<a href="' + esc(link(cover)) + '"><img src="' + esc(img(f.src)) + '" alt="' + esc(f.alt || "") + '"><b>' + esc(f.id) + "</b></a>"; }).join("") + "</div>";
    h += "</div></section>";

    // 흐르는 띠
    var words = ["FRAME INDEX", dot(cur.date) + " ISSUE", "MV 상영관", "MV THEATER", "제작 노트", "MAKING NOTES", "フレーム・インデックス", "본문 " + arts + "편"];
    var run = words.map(function (w) { return esc(w) + "<i>✦</i>"; }).join("");
    h += '<div class="tape" aria-hidden="true"><div class="tape-in"><span>' + run + run + "</span><span>" + run + run + "</span></div></div>";

    // 이번 호
    h += '<section class="sec" id="this"><div class="wrap"><div class="sh"><span class="ghost" aria-hidden="true">THIS ISSUE</span><h2>이번 호<em>' + esc(dot(cur.date)) + "</em></h2>";
    h += '<div class="tabs" role="group" aria-label="이번 호 분류"><button data-f="" aria-pressed="true">ALL<small>전체</small></button>' +
      D.sections.map(function (s) { return '<button data-f="' + esc(s.id) + '" aria-pressed="false">' + esc(s.en) + "<small>" + esc(s.name) + "</small></button>"; }).join("") + "</div></div>";
    if (cur.note) h += '<p class="issue-note">' + txt(cur.note) + "</p>";
    // 본문 글은 포스터 카드, 링크 추천은 그림이 없으니 아래 납작한 목록으로
    var restArts = rest.filter(function (e) { return e.kind === "article"; });
    var restLinks = rest.filter(function (e) { return e.kind !== "article"; });
    if (restArts.length) h += '<div class="posters" id="cur-rows">' + restArts.map(function (e, i) { return cardHTML(e, i + 2); }).join("") + "</div>";
    if (restLinks.length) h += '<div class="links" id="cur-links"><p class="links-h"><b>LINKS</b>링크 추천 · 바깥 원문으로 갑니다</p><ul>' + restLinks.map(liHTML).join("") + "</ul></div>";
    h += "</div></section>";

    // 주제별
    h += '<section class="sec" id="topics"><div class="wrap"><div class="sh"><span class="ghost" aria-hidden="true">TOPICS</span><h2>주제로 모아 보기</h2><p>본문이 있는 글만 셉니다. 누르면 전체 목록이 그 주제로 걸러집니다.</p></div><div class="topics">';
    var usedPic = {};
    h += D.topics.map(function (t) {
      var es = D.entries.filter(function (e) { return (e.topics || []).indexOf(t.id) > -1; });
      // 타일마다 다른 그림: 아직 안 쓴 썸네일 → 안 쓴 프레임 → 첫 글 썸네일 순
      var rep = es[0] || {}, pic = rep.thumb || "";
      outer: for (var k = 0; k < es.length; k++) {
        var cands = [es[k].thumb].concat((es[k].frames || []).map(function (f) { return f.src; }));
        for (var c = 0; c < cands.length; c++) {
          if (cands[c] && !usedPic[cands[c]]) { rep = es[k]; pic = cands[c]; break outer; }
        }
      }
      if (pic) usedPic[pic] = 1;
      return '<a class="tile" href="archive.html?topic=' + esc(t.id) + '"' + (rep.id ? acStyle(rep) : "") + ">" + (pic ? '<img loading="lazy" src="' + esc(img(pic)) + '" alt="">' : "") +
        '<span class="en">' + esc(t.en || t.name) + '</span><span class="ko">' + esc(t.name) + "<span>" + es.length + " ARTICLES</span></span><p>" + esc(t.hint) + "</p></a>";
    }).join("");
    h += "</div></div></section>";

    // 지난 호: 첫 화면에는 최근 BACK_MAX개만. 나머지(날짜 없는 초기 기록 포함)는 전체 목록의 호 필터로
    var BACK_MAX = 6;
    var older = issues.slice(1).concat(D.issues.filter(function (i) { return !i.date; }));
    var back = older.slice(0, BACK_MAX), hiddenN = older.length - back.length;
    h += '<section class="sec" id="back"><div class="wrap"><div class="sh"><span class="ghost" aria-hidden="true">BACK ISSUES</span><h2>지난 호</h2><p><span class="kind art" style="display:inline">ARTICLE</span> 이 사이트에서 읽는 글 &nbsp; <span class="kind" style="display:inline">LINK</span> 바깥 원문으로 가는 추천</p></div><div class="issues">';
    h += back.map(function (i) {
      var es = D.entries.filter(function (e) { return e.issue === i.id; });
      var dt = i.date ? '<p class="date">' + esc(i.date.slice(5).replace("-", ".")) + "<small>" + esc(i.date.slice(0, 4)) + " · " + es.length + " ENTRIES</small></p>"
        : '<p class="date word">' + esc(i.label) + "<small>" + es.length + " ENTRIES</small></p>";
      return '<div class="issue">' + dt + "<ul>" + es.map(liHTML).join("") + "</ul></div>";
    }).join("");
    h += '</div><p class="count"><a href="archive.html">' + (hiddenN ? "지난 호 " + hiddenN + "개 더 · " : "") + "ALL ENTRIES — 전체 목록에서 찾기 →</a></p></div></section>";

    document.getElementById("main").innerHTML = h;
    // 카드가 5장을 넘으면 마지막 줄에 한두 장만 남지 않게 줄마다 같은 수로 나눈다(6→3+3, 7→4+3, 8→4+4). 넓은 화면에서만 적용(style.css .posters.cN)
    function balance() {
      var g = document.getElementById("cur-rows");
      if (!g) return;
      var n = g.querySelectorAll(".card:not([hidden])").length;
      var c = n > 5 ? Math.ceil(n / Math.ceil(n / 5)) : 0;
      g.className = "posters" + (c ? " c" + c : "");
    }
    balance();
    var btns = document.querySelectorAll("[data-f]");
    each("[data-f]", function (b) {
      b.addEventListener("click", function () {
        each("[data-f]", function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        each("#cur-rows .card, #cur-links li", function (r) { r.hidden = !!b.dataset.f && r.dataset.s !== b.dataset.f; });
        balance();
      });
    });
    document.title = D.site.name + " · " + dot(cur.date) + " ISSUE";
  }

  /* ---------- 기사 ---------- */
  function article() {
    var id = new URLSearchParams(location.search).get("id");
    var e = byId[id];
    var main = document.getElementById("main");
    if (!e || e.kind !== "article") {
      main.innerHTML = '<div class="wrap page-head"><h1>글을 찾지 못했습니다</h1><p><a href="archive.html">전체 목록</a>에서 찾아 주세요.</p></div>';
      return;
    }
    document.title = e.title + " · " + D.site.name;
    document.documentElement.style.setProperty("--ac", ac(e));
    var w = e.work || {};
    var frames = e.frames || [];
    var fmap = {}; frames.forEach(function (f) { fmap[f.id] = f; });
    var ytId = w.youtube;
    var heroSrc = (frames[0] && isYt(frames[0].src)) ? frames[0].src : (e.thumb || (frames[0] || {}).src);
    var t = tcls(e.title);

    var h = '<section class="ahero"><div class="hero-bg"><img src="' + esc(img(heroSrc)) + '" alt=""' + (isYt(heroSrc) ? "" : ' style="object-fit:cover;filter:blur(2px) brightness(.7)"') + '></div><div class="wrap">';
    h += '<div class="kicker"><a class="chip" href="index.html#' + (issueLabel(e.issue) === (D.issues[0] || {}).id ? "this" : "back") + '">' + esc(dot(issueLabel(e.issue))) + " ISSUE</a>" + chips(e) + "</div>";
    h += '<h1 class="ct ' + t + longCls(e.title) + '">' + esc(e.title) + "</h1>";
    if (e.title_ko) h += '<p class="gloss">' + esc(e.title_ko) + "</p>";
    h += '<p class="cd">' + esc(e.deck) + "</p>";
    var hud = [["MAKER", e.maker], ["FORMAT", w.format], ["RELEASE", w.released], ["LENGTH", w.length]].filter(function (r) { return r[1]; });
    h += '<dl class="hud">' + hud.map(function (r) { return "<div><dt>" + r[0] + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") + "</dl></div></section>";

    // 프레임판: 본문 '보는 점'에서 이미 다 보여 주는 그림이면 생략(같은 그림 두 번 방지)
    var used = (e.points || []).map(function (p) { return p.frame; });
    var allUsed = frames.every(function (f) { return used.indexOf(f.id) > -1; });
    h += '<div class="wrap">';
    if (frames.length && (ytId || !allUsed)) {
      var fs = frames.slice(0, 4);
      h += '<div class="frames n' + fs.length + '">' + fs.map(function (f) { return frHTML(f); }).join("") + "</div>";
      h += '<div class="fbar"><p>' + (frames.some(function (f) { return f.kind === "자동 추출 프레임"; }) ? "자동 추출 프레임은 유튜브가 영상에서 뽑은 장면이라 정확한 시점을 알 수 없습니다. 시점이 필요한 장면은 아래 '확인 구간'에서 재생하세요." : "그림을 누르면 원본 크기로 열립니다.") + "</p>";
      if (ytId) h += '<button class="watch" type="button" data-t="0">▶ PLAY THE MV</button>';
      h += '</div><div id="player"></div>';
    }

    // 작품 정보 + 본문
    h += '<div class="abody"><aside class="facts" aria-label="작품 정보"><h2>CREDITS</h2><dl>';
    if (w.event) h += "<div><dt>행사</dt><dd>" + esc(w.event) + "</dd></div>";
    (e.credits || []).forEach(function (c) { h += "<div><dt>" + esc(c.role) + "</dt><dd>" + esc(c.name) + "</dd></div>"; });
    h += "</dl>";
    if (e.sources && e.sources.length) h += '<div class="src">' + e.sources.map(function (s) { return '<a class="ext" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + "</a>"; }).join("") + "</div>";
    if (e.credit_check) h += '<p class="verify">' + txt(e.credit_check) + "</p>";
    h += '</aside><div class="main">';
    if (e.lead) h += '<p class="lead">' + txt(e.lead) + "</p>";
    if (e.points && e.points.length) {
      h += '<div class="h"><b>POINTS</b><span>보는 점</span></div>';
      h += e.points.map(function (p, i) {
        var f = p.frame && fmap[p.frame];
        return '<section class="point"><h3><span class="n">' + String(i + 1).padStart(2, "0") + "</span>" + esc(p.title) + "</h3>" +
          (f ? "<figure>" + frHTML(f) + "<figcaption>" + esc(f.id + " · " + (f.alt || "")) + "</figcaption></figure>" : "") + "<p>" + txt(p.body) + "</p></section>";
      }).join("");
    }
    if (e.timecodes && e.timecodes.length) {
      h += '<div class="h"><b>TIMECODE</b><span>확인 구간</span></div><ul class="tc">' + e.timecodes.map(function (tc) {
        var lab = tc.start + (tc.end ? "–" + tc.end : "");
        var btn = ytId ? '<button type="button" data-t="' + secs(tc.start) + '">▶ ' + esc(lab) + "</button>" : '<a class="lab" href="' + esc(w.url) + '">' + esc(lab) + "</a>";
        return "<li>" + btn + "<p>" + txt(tc.note) + "</p></li>";
      }).join("") + "</ul>";
    }
    h += '<div class="h"><b>VOICES</b><span>제작진이 밝힌 것</span></div>';
    if (e.maker_said && e.maker_said.length) h += '<ul class="said">' + e.maker_said.map(function (s) { return "<li>" + txt(s.text) + "<small>" + esc(s.who || "") + "</small></li>"; }).join("") + "</ul>";
    if (e.maker_said_note) h += '<p class="none">' + txt(e.maker_said_note) + "</p>";
    if (e.takeaways && e.takeaways.length) h += '<div class="h"><b>TAKEAWAYS</b><span>작업에 가져올 점</span></div><ol class="take">' + e.takeaways.map(function (x) { return "<li><p>" + txt(x) + "</p></li>"; }).join("") + "</ol>";
    if (e.checked && ((e.checked.done || []).length || (e.checked.not || []).length)) {
      h += '<section class="memo"><h3>FACT CHECK · 무엇을 대조했고 무엇을 못 했나</h3>';
      if ((e.checked.done || []).length) h += "<ul>" + e.checked.done.map(function (x) { return "<li>" + txt(x) + "</li>"; }).join("") + "</ul>";
      if ((e.checked.not || []).length) h += '<ul class="no">' + e.checked.not.map(function (x) { return "<li>" + txt(x) + "</li>"; }).join("") + "</ul>";
      h += "</section>";
    }
    h += "</div></div>";

    // 같은 주제로 이어 읽기
    var rel = D.entries.filter(function (x) { return x.kind === "article" && x !== e; }).map(function (x) {
      var s = (x.topics || []).filter(function (tp) { return (e.topics || []).indexOf(tp) > -1; }).length * 2 + (x.issue === e.issue ? 1 : 0);
      return { x: x, s: s };
    }).filter(function (o) { return o.s > 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 4);
    if (rel.length) h += '<section class="sec next"><div class="sh"><span class="ghost" aria-hidden="true">NEXT READ</span><h2>같은 주제로 이어 읽기</h2></div><div class="posters">' + rel.map(function (o) { return cardHTML(o.x); }).join("") + "</div></section>";
    h += "</div>";
    main.innerHTML = h;

    // 영상: 누를 때만 불러온다(처음부터 유튜브를 띄우지 않음)
    each("[data-t]", function (b) {
      b.addEventListener("click", function () {
        var p = document.getElementById("player");
        if (!p) return;
        p.className = "player";
        p.innerHTML = '<iframe title="' + esc(e.title) + ' 영상" src="https://www.youtube-nocookie.com/embed/' + esc(ytId) + "?start=" + (+b.dataset.t) + '&autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
        p.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }, main);
  }

  /* ---------- 전체 목록 ---------- */
  function archive() {
    var q = new URLSearchParams(location.search);
    var st = { kind: q.get("kind") || "", section: q.get("section") || "", topic: q.get("topic") || "", issue: q.get("issue") || "", text: q.get("q") || "" };
    var issues = D.issues.slice().sort(function (a, b) { return (a.date || "0") < (b.date || "0") ? 1 : -1; });
    function group(name, key, items) {
      return '<div class="line"><span class="lab">' + name + '</span><div class="tabs" data-key="' + key + '">' +
        [["", "ALL", ""]].concat(items).map(function (o) { return '<button data-v="' + esc(o[0]) + '" aria-pressed="' + (st[key] === o[0]) + '">' + esc(o[1]) + (o[2] ? "<small>" + esc(o[2]) + "</small>" : "") + "</button>"; }).join("") + "</div></div>";
    }
    var h = '<div class="wrap"><header class="page-head"><span class="ghost" aria-hidden="true">ALL ENTRIES</span><h1>전체 목록</h1><p>본문 글과 링크 추천을 한곳에서 찾습니다.</p></header>';
    h += '<div class="filters"><div class="line"><span class="lab">SEARCH</span><input class="search" type="search" placeholder="제목·제작자·크레딧 이름" value="' + esc(st.text) + '" aria-label="검색"></div>';
    h += group("TYPE", "kind", [["article", "ARTICLE", "본문"], ["link", "LINK", "링크"]]);
    h += group("SECTION", "section", D.sections.map(function (s) { return [s.id, s.en, s.name]; }));
    h += group("TOPIC", "topic", D.topics.map(function (t) { return [t.id, t.en, t.name]; }));
    h += group("ISSUE", "issue", issues.map(function (i) { return [i.id, i.date ? dot(i.date) : "EARLY", i.date ? "" : i.label]; }));
    h += '</div><p class="count" id="count"></p><div class="list" id="list"></div></div>';
    document.getElementById("main").innerHTML = h;

    function hay(e) { return [e.title, e.title_ko, e.deck, e.maker, e.note, e.lead].concat((e.credits || []).map(function (c) { return c.name; })).join(" ").toLowerCase(); }
    function draw() {
      var t = st.text.trim().toLowerCase();
      var out = D.entries.filter(function (e) {
        return (!st.kind || e.kind === st.kind) && (!st.section || e.section === st.section) &&
          (!st.topic || (e.topics || []).indexOf(st.topic) > -1) && (!st.issue || e.issue === st.issue) && (!t || hay(e).indexOf(t) > -1);
      }).sort(function (a, b) {
        var da = (issueById[a.issue] || {}).date || "0", db = (issueById[b.issue] || {}).date || "0";
        return da === db ? (a.kind === "article" ? -1 : 1) : (da < db ? 1 : -1);
      });
      document.getElementById("count").textContent = out.length + " ENTRIES" + (st.topic ? " · 주제는 본문 글에만 붙어 있습니다" : "");
      document.getElementById("list").innerHTML = out.length ? out.map(lrowHTML).join("") : '<p class="empty">맞는 글이 없습니다.</p>';
      var p = new URLSearchParams();
      Object.keys(st).forEach(function (k) { if (st[k]) p.set(k === "text" ? "q" : k, st[k]); });
      history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
    }
    each(".filters .tabs", function (g) {
      g.addEventListener("click", function (ev) {
        var b = ev.target.closest("button"); if (!b) return;
        st[g.dataset.key] = b.dataset.v;
        each("button", function (x) { x.setAttribute("aria-pressed", String(x === b)); }, g);
        draw();
      });
    });
    document.querySelector(".search").addEventListener("input", function (ev) { st.text = ev.target.value; draw(); });
    draw();
  }

  /* ---------- 점검 ---------- */
  function lum(hex) {
    var c = [1, 3, 5].map(function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function check() {
    var out = [], ids = {}, seen = {};
    function bad(e, m) { out.push(["bad", (e ? e.id + ": " : "") + m]); }
    // 같은 영상·원문을 두 번 추천하지 않게: 유튜브는 영상 ID, 그 밖은 주소(앞 https://www.·끝 /·# 뒤 제외)로 견준다
    function srcKey(u) {
      if (!u) return "";
      var m = /(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/)([\w-]{11})/.exec(u);
      return m ? "yt:" + m[1] : u.replace(/^https?:\/\/(www\.)?/i, "").replace(/#.*$/, "").replace(/\/$/, "").toLowerCase();
    }
    D.entries.forEach(function (e) {
      if (ids[e.id]) bad(e, "id가 겹칩니다"); ids[e.id] = 1;
      var w = e.work || {}, mine = {};
      (e.kind === "link" ? [e.url] : [w.youtube ? "https://youtu.be/" + w.youtube : "", w.url]).forEach(function (u) {
        var k = srcKey(u);
        if (!k || mine[k]) return; mine[k] = 1;
        if (seen[k]) bad(e, "'" + seen[k] + "'와 같은 원문입니다(영상 ID·주소 기준). 이미 추천한 것이면 새로 넣은 쪽을 뺍니다"); else seen[k] = e.id;
      });
      if (!issueById[e.issue]) bad(e, "issue '" + e.issue + "'가 issues 목록에 없습니다");
      if (!sectionById[e.section]) bad(e, "section '" + e.section + "'가 sections 목록에 없습니다");
      (e.topics || []).forEach(function (t) { if (!topicById[t]) bad(e, "topic '" + t + "'가 topics 목록에 없습니다"); });
      if (/[぀-ヿ]/.test(e.title) && !e.title_ko) bad(e, "일본어 제목에 한국어 뜻(title_ko)이 없습니다");
      if (e.accent && !/^#[0-9a-fA-F]{6}$/.test(e.accent)) bad(e, "accent는 #RRGGBB 형식이어야 합니다");
      else if (e.accent) {
        // 밤 바탕 위 강조색이라 밝기(상대 휘도)가 낮으면 태그 글자·외곽선이 묻힌다
        var L = lum(e.accent);
        if (L < 0.08) bad(e, "accent " + e.accent + "가 너무 어둡습니다(밝기 " + L.toFixed(2) + ", 0.2 이상 권장)");
        else if (L < 0.18) out.push(["", e.id + ": accent " + e.accent + "가 조금 어둡습니다(밝기 " + L.toFixed(2) + ", 0.2 이상 권장)"]);
      }
      if (e.kind === "link") { if (!e.url) out.push(["", e.id + ": 링크 주소 없음(원래 기록에 없던 것이면 괜찮음)"]); if (!e.note) out.push(["", e.id + ": 한 줄 소개(note) 비어 있음"]); return; }
      if (!e.accent) out.push(["", e.id + ": accent(강조색) 없음 — 분류 기본색을 씁니다"]);
      ["title", "deck", "maker", "lead", "thumb", "credit_check"].forEach(function (k) { if (!e[k]) bad(e, k + " 비어 있음"); });
      [e.thumb].concat((e.frames || []).map(function (fr) { return fr.src; })).forEach(function (src) {
        if (src && src.charAt(0) === "/") bad(e, src + ": 그림은 앞에 / 없이 media/파일명 으로 적습니다");
      });
      if (!e.work || !e.work.url) bad(e, "work.url(원문·공식 영상 주소) 없음");
      if (!(e.credits || []).length) bad(e, "credits 없음");
      if ((e.frames || []).length < (e.section === "mv" ? 3 : 1)) bad(e, "frames가 모자랍니다(MV는 3장 이상)");
      if ((e.points || []).length < 2 && e.section === "mv") bad(e, "보는 점(points)이 2개보다 적습니다");
      (e.points || []).forEach(function (p) { if (p.frame && !(e.frames || []).some(function (f) { return f.id === p.frame; })) bad(e, "points의 frame '" + p.frame + "'가 frames에 없습니다"); });
      if (!(e.maker_said || []).length && !e.maker_said_note) bad(e, "제작진 발언도, 못 찾았다는 메모(maker_said_note)도 없습니다");
      if (!(e.takeaways || []).length) bad(e, "takeaways 없음");
      if (!(e.sources || []).length) bad(e, "sources 없음");
      if (!e.checked || !(e.checked.done || []).length) bad(e, "checked.done(무엇을 대조했나) 없음");
    });
    D.issues.forEach(function (i) {
      if (!i.cover) return;
      var c = byId[i.cover];
      if (!c) { out.push(["bad", "issue " + i.id + ": cover '" + i.cover + "' 글이 없습니다"]); return; }
      if (c.kind !== "article") out.push(["bad", "issue " + i.id + ": cover는 본문 글(kind article)이어야 합니다"]);
      if (i.hero && !(c.frames || []).some(function (f) { return f.id === i.hero; })) out.push(["bad", "issue " + i.id + ": hero '" + i.hero + "'가 표지 글의 frames에 없습니다"]);
      if (!(c.frames || []).some(function (f) { return isYt(f.src); })) out.push(["", "issue " + i.id + ": 표지 글에 유튜브 장면이 없어 첫 화면 배경이 흐린 그림으로 깔립니다. 가능하면 MV 글을 표지로"]);
    });
    var arts = D.entries.filter(function (e) { return e.kind === "article"; }).length;
    var h = '<div class="wrap"><header class="page-head"><span class="ghost" aria-hidden="true">EDITOR CHECK</span><h1>데이터 점검</h1><p>articles.json을 읽어 빠진 칸을 찾습니다. 빨간 줄이 0개여야 올립니다.</p></header>';
    h += '<p class="count">' + D.entries.length + " ENTRIES (ARTICLE " + arts + ") · 빨간 줄 " + out.filter(function (o) { return o[0] === "bad"; }).length + "개 · 참고 줄 " + out.filter(function (o) { return o[0] !== "bad"; }).length + "개</p>";
    h += '<ul class="check">' + (out.length ? out.map(function (o) { return '<li class="' + o[0] + '">' + esc(o[1]) + "</li>"; }).join("") : '<li class="ok">빠진 칸이 없습니다.</li>') + "</ul></div>";
    document.getElementById("main").innerHTML = h;
  }

  fetch("data/articles.json", { cache: "no-cache" }).then(function (r) {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }).then(function (data) {
    D = data;
    D.entries.forEach(function (e) { byId[e.id] = e; });
    D.topics.forEach(function (t) { topicById[t.id] = t; });
    D.sections.forEach(function (s) { sectionById[s.id] = s; });
    D.issues.forEach(function (i) { issueById[i.id] = i; });
    chrome();
    ({ home: home, article: article, archive: archive, check: check })[page]();
    if (location.hash) { var t = document.querySelector(location.hash); if (t) t.scrollIntoView(); }
  }).catch(function (err) {
    document.getElementById("main").innerHTML = '<div class="wrap page-head"><h1>불러오지 못했습니다</h1><p>글 목록(data/articles.json)을 읽지 못했습니다: ' + esc(err.message) + "<br>JSON 문법(쉼표·따옴표)을 먼저 확인하세요.</p></div>";
  });
})();
