/* FRAME INDEX v2 — 화면을 그리는 스크립트.
   글은 data/articles.json(목록 칸)과 data/a/<글id>.json(본문 칸)에 쓴다. 이 파일은 고칠 일이 거의 없다.
   쓰는 법은 EDITING.md 참고. */
(function () {
  "use strict";

  // 그림 경로: 그림은 이 저장소 media/ 에 넣고 "media/파일명"(앞에 / 없이)으로 적는다.
  var SECTION_AC = { mv: "#ff3d8b", note: "#45ecff" };
  // 첫 화면 표지·꼬리의 소개 한 줄(2026-12-14 사이트 정리 C). 처음 온 사람(인스타에서 휴대폰으로)이 무엇을 하는 매거진인지 바로 알게
  var ABOUT = "매주 금요일, MV와 게임 PV를 장면 단위로 읽는 웹 매거진";
  // 꼬리 '만든 사람' 줄(2026-12-14). 주소가 빈 칸은 화면에 내지 않는다(사용자가 계정을 만들면 채운다).
  // 크몽 같은 외주 장터는 매거진 → 장터 한 방향 링크만. 메일은 공개용 업무 메일 하나만, 스팸을 줄이려고 [아이디, 도메인]으로 나눠 두고 화면에서 잇는다.
  // 이 메일은 실린 장면·글에 관한 권리자 문의 창구도 겸한다(꼬리에 그 뜻의 한 줄)
  var ISSUE_LOOK = "v2"; // 첫 화면 이번 호 칸 모양: "v2" | "grid"(home() 안 설명)
  var MAKER = { name: "Nukgam", portfolio: "", work: "", support: "", mail: ["eme002233", "gmail.com"] };

  var page = document.body.getAttribute("data-page");
  // 기사마다의 공유 쪽(a/<글id>.html, tools/pages.py가 만듦)은 <base href="../">로 사이트 맨 위를 기준 삼는다.
  // 그 쪽 안의 '#…' 이동은 맨 위 주소로 새지 않게 자기 주소를 앞에 붙인다
  var SELF = document.querySelector("base") ? (location.pathname.match(/a\/[^/]+$/) || [""])[0] + location.search : "";
  function artId() { return document.body.getAttribute("data-id") || new URLSearchParams(location.search).get("id"); }
  var D, byId = {}, topicById = {}, sectionById = {}, issueById = {};

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // **굵게** 만 허용하는 아주 작은 글 서식
  function txt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); }
  // 링크·그림 주소는 https:// 이거나 이 사이트 안의 주소만 쓴다(javascript: 같은 주소가 데이터에 섞여도 실행되지 않게)
  function safe(u) {
    u = String(u == null ? "" : u).trim();
    return (/^https:\/\//i.test(u) || !/^([a-z][\w+.-]*:|\/\/)/i.test(u)) ? u : "#";
  }
  function img(src) {
    if (!src) return "";
    var m = /^yt:([\w-]{11}):(\w+)$/.exec(src);
    if (m) return "https://i.ytimg.com/vi/" + m[1] + "/" + m[2] + ".jpg";
    if (src.charAt(0) === "/") return src.slice(1); // 실수로 붙인 앞 / 는 떼고 읽는다(check.html은 빨간 줄로 알림)
    return safe(src);
  }
  function isYt(src) { return /^yt:/.test(src || ""); }
  function ac(e) { return e.accent || SECTION_AC[e.section] || "#ff3d8b"; }
  function acStyle(e) { return ' style="--ac:' + esc(ac(e)) + '"'; }
  // 제목 글자에 맞는 서체: 라틴 문자만이면 큰 레터링, 일본어면 일본어 고딕, 그 밖은 한국어
  function tcls(t) {
    if (/[぀-ヿ一-鿿]/.test(t) && !/[가-힣]/.test(t)) return "ja";
    if (/^[\x20-\x7e‘’À-ſ]+$/.test(t)) return "";
    return "ko";
  }
  function issueLabel(id) { var i = issueById[id]; return i ? (i.label || i.date) : (id || ""); }
  // B-SIDE(B-SIDE, 옛 이름 STUDY): 주간 호 바깥에서 비정기로 내는 본문 글. issue를 비우고 written(쓴 날짜)만 둔다.
  // 옛 링크를 글로 바꾼 것은 issue를 그대로 두고 written을 더한다(EDITING 4절). 둘 다 B-SIDE에 함께 모인다
  function isStudy(e) { return e.kind === "article" && !e.issue; }
  // B-SIDE 목록: written이 있는 본문 글, 쓴 날 최신 순. 같은 날짜면 issue 없는 글 먼저, 그다음 entries 순서
  // (비교 함수가 같은 날을 0으로 돌려주지 않으면 순서가 뒤집힌다)
  function bsideList() {
    var ord = function (e) { return D.entries.indexOf(e); };
    return D.entries.filter(function (e) { return e.kind === "article" && e.written; }).sort(function (a, b) { return a.written !== b.written ? (a.written < b.written ? 1 : -1) : (isStudy(b) - isStudy(a)) || (ord(a) - ord(b)); });
  }
  // 새 막간: 가장 최근 게시일에 실린 B-SIDE 글(그날이 days일 안일 때만). 막간 쪽 맨 위와 메뉴의 NEW 표시가 쓴다(12-06)
  function newBside(days) {
    var l = bsideList().filter(isStudy);
    if (!l.length) return [];
    var d = l[0].written, age = (Date.now() - Date.parse(d + "T00:00:00+09:00")) / 864e5;
    return age <= days ? l.filter(function (e) { return e.written === d; }) : [];
  }
  // 게시일(연재 당일): 이 사이트에 글로 실린 날. 옛 링크를 글로 바꾼 글은 바꾼 날(written), 주간 글은 호 날짜, B-SIDE 글은 쓴 날.
  // 카드·목록·정렬은 모두 이 날짜 하나를 기준으로 한다(사용자 12-05 "연재 당일 기준으로 하려고. 프로그램에서도 그렇고")
  function edate(e) { return e.written || (issueById[e.issue] || {}).date || "0"; }
  function nArt(n) { return n + (n === 1 ? " ARTICLE" : " ARTICLES"); }
  function nLink(n) { return n + (n === 1 ? " LINK" : " LINKS"); }
  // 글 한 편의 발행 표시는 게시일 하나: 주간 글은 호, B-SIDE 글은 B-SIDE, 옛 링크를 글로 바꾼 글은 바꾼 날만(처음 링크로 실린 호는 본문 머리 표에)
  function edLabel(e) {
    if (isStudy(e)) return "B-SIDE · " + dot(e.written);
    return e.written ? dot(e.written) : dot(issueLabel(e.issue)) + " ISSUE";
  }
  function topicNames(ids) { return (ids || []).map(function (t) { return topicById[t] ? topicById[t].name : t; }); }
  function sec(id) { return sectionById[id] || { name: id, en: id }; }
  // 글 주소는 공유 미리보기가 붙은 a/<글id>.html(옛 article.html?id= 주소도 그대로 열림)
  function link(e) { return e.kind === "article" ? "a/" + encodeURIComponent(e.id) + ".html" : safe(e.url); }
  function secs(t) { var p = String(t).split(":"); return p.length === 2 ? (+p[0]) * 60 + (+p[1]) : (+p[0]) * 3600 + (+p[1]) * 60 + (+p[2]); }
  function dot(d) { return String(d || "").replace(/-/g, "."); }
  function each(sel, fn, root) { Array.prototype.forEach.call((root || document).querySelectorAll(sel), fn); }
  function pad2(n) { return String(n).padStart(2, "0"); }
  var reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/></svg>'; }
  var ICON_L = svg("M15 4 7 12l8 8"), ICON_R = svg("m9 4 8 8-8 8"), ICON_U = svg("M5 12l7-7 7 7M12 5v15");

  function picHTML(src, alt, cls) {
    if (!src) return '<div class="noimg">LINK</div>';
    return '<div class="' + (cls || "pic") + (isYt(src) ? "" : " contain") + '"><img loading="lazy" src="' + esc(img(src)) + '" alt="' + esc(alt || "") + '"></div>';
  }
  function frHTML(f, opts) {
    opts = opts || {};
    return '<a class="fr' + (isYt(f.src) ? "" : " contain") + '" href="' + esc(img(f.src)) + '" target="_blank" rel="noopener">' +
      '<img loading="lazy" src="' + esc(img(f.src)) + '" alt="' + esc(f.alt || "") + '">' +
      (opts.tag === false ? "" : '<span class="tag"><b>' + esc(f.id || "") + "</b></span>") + "</a>";
  }
  // 장면 그림(shots): 확인 구간·그림 없는 보는 점 아래에 붙는 공식 영상 장면(사용자 12-04 "설명만 주고 있는 것에 이미지").
  // 그림을 누르면 원본 크기로 열리고, 시각 단추는 그 장면부터 영상을 튼다
  function shotsHTML(list, ytId) {
    if (!list || !list.length) return "";
    return '<div class="shots n' + list.length + '">' + list.map(function (s) {
      var t = ytId ? '<button type="button" class="st" data-t="' + secs(s.t) + '" aria-label="' + esc(s.t) + '부터 재생">▶ ' + esc(s.t) + "</button>" : '<span class="st">' + esc(s.t) + "</span>";
      return '<figure class="scn"><a href="' + esc(img(s.src)) + '" target="_blank" rel="noopener"><img loading="lazy" src="' + esc(img(s.src)) + '" alt="' + esc(s.alt || "") + '"></a>' +
        "<figcaption>" + t + "<span>" + esc(s.alt || "") + "</span></figcaption></figure>";
    }).join("") + "</div>";
  }
  // 작품명 꼬리표: 원제 + 한국어 풀이(있으면). 큰 제목은 편집 한 줄(deck)이 맡는다(2026-12-14 사이트 정리: 매거진은 편집 관점이 제목, 작품명은 머리 꼬리표)
  function work(e) { return e.title + (e.title_ko ? " · " + e.title_ko : ""); }
  function workHTML(e) { return '<p class="work' + (tcls(e.title) === "ja" ? " ja" : "") + '">' + esc(work(e)) + "</p>"; }
  function headOf(e) { return e.deck || e.title; }
  // 카드: 그림 → 번호·분류 한 줄 → 작품명 → 편집 제목 → 제작자. 꼬리표(주제)는 글 쪽에서만(2026-12-14, 카드마다 2~4개라 제목보다 먼저 눈을 잡았다)
  function cardHTML(e, n, cover, showIssue, cls) {
    var ext = e.kind === "link";
    return '<a class="card' + (cover ? " cov" : "") + (cls ? " " + cls : "") + '" data-s="' + esc(e.section) + '" href="' + esc(link(e)) + '"' + acStyle(e) + (ext ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" +
      picHTML(e.thumb, e.title) +
      '<div class="body"><p class="kick">' + (n ? '<b class="no">' + pad2(n) + "</b>" : "") + '<span class="sn">' + esc(sec(e.section).en) + "</span>" +
      (showIssue ? '<span class="cdate">' + esc(isStudy(e) ? "B-SIDE " + dot(e.written) : dot(e.written || issueLabel(e.issue))) + "</span>" : "") + "</p>" +
      workHTML(e) + "<h3>" + esc(headOf(e)) + '</h3><p class="by">' + esc(e.maker || "") + "</p></div></a>";
  }
  // v2 포스터 카드(2026-12-04 판 그대로): 첫 화면 이번 호에만 쓰는 사이트 정리의 예외(ISSUE_LOOK "v2").
  // 원래 영상 제목을 글자 종류에 맞는 큰 레터링으로(라틴은 Big Shoulders 대문자, keep_case는 대소문자 그대로), 꼬리표는 분류 + 주제, 아래 한국어 풀이·편집 한 줄
  function cardV2(e, n, cover) {
    var t = tcls(e.title) + (e.keep_case ? " keep" : "");
    var chips = '<span class="chip ac en">' + esc(sec(e.section).en) + "</span>" + topicNames(e.topics).map(function (x) { return '<span class="chip">' + esc(x) + "</span>"; }).join("");
    return '<a class="card v2' + (cover ? " cov" : "") + '" data-s="' + esc(e.section) + '" href="' + esc(link(e)) + '"' + acStyle(e) + ">" + picHTML(e.thumb, e.title) +
      '<div class="body">' + (cover ? '<span class="covtag">COVER STORY</span>' : "") + (n ? '<span class="no">' + pad2(n) + "</span>" : "") +
      '<div class="kicker">' + chips + '</div><h3 class="' + t + '">' + esc(e.title) + "</h3>" + (e.title_ko ? '<p class="gloss">' + esc(e.title_ko) + "</p>" : "") +
      (e.deck ? '<p class="deck">' + esc(e.deck) + "</p>" : "") + '<p class="by">' + esc(e.maker || "") + "</p></div></a>";
  }
  // 호 번호: 날짜 있는 호를 오래된 순으로 센 차례(데이터 칸을 새로 만들지 않는다)
  function vol(i) { var asc = datedIssues().slice().reverse(); return asc.indexOf(i) + 1; }
  // 지난 호·이번 호 링크 목록의 한 줄(본문 글은 ARTICLE, 바깥 원문은 LINK)
  function liHTML(e) {
    var ext = e.kind === "link";
    var href = e.kind === "article" || e.url ? link(e) : "";
    var inner = '<span class="kind' + (ext ? "" : " art") + '">' + (ext ? "LINK" : "ARTICLE") + "</span><b" + (ext && href ? ' class="ext"' : "") + ">" + esc(e.title) + (e.title_ko ? " (" + esc(e.title_ko) + ")" : "") + "</b><small>" + esc([e.maker, e.deck || e.note, e.kind === "article" && e.written ? dot(e.written) + " 새로 씀" : ""].filter(Boolean).join(" · ")) + "</small>";
    return '<li data-s="' + esc(e.section) + '"' + acStyle(e) + ">" + (href ? '<a href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + inner + "</a>" : "<span>" + inner + "</span>") + "</li>";
  }

  // 날짜 있는 호(최신 순)와 이번 호(본문 글이 있는 가장 최근 호. 새 호를 먼저 만들고 글을 아직 안 넣었을 때 첫 화면이 깨지지 않게. 점검 화면은 빨간 줄로 알린다)
  function datedIssues() { return D.issues.filter(function (i) { return i.date; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }); }
  function currentIssue() {
    return datedIssues().filter(function (i) { return D.entries.some(function (e) { return e.issue === i.id && e.kind === "article"; }); })[0];
  }
  // 메뉴는 쪽마다 따로 연다(이번 호 = 첫 화면, 주제별·지난 호·전체 목록은 각자의 쪽). 노란 표시는 지금 열린 쪽에만
  function chrome(solid) {
    var nav = [
      ["index.html", "ISSUE", "이번 호", "home"],
      ["bside.html", "B-SIDE", "막간", "bside"],
      ["topics.html", "TOPICS", "주제별", "topics"],
      ["archive.html", "INDEX", "전체 목록", "archive"]
    ].map(function (n) {
      // 막간에 7일 안 새 글이 있으면 메뉴에 작은 NEW(첫 화면을 어지럽히지 않고 막간으로 안내, 사용자 12-06)
      var nb = n[3] === "bside" && newBside(7).length ? '<i class="nb-dot" aria-label="새 글 있음">NEW</i>' : "";
      return '<a href="' + n[0] + '"' + (n[3] === page ? ' aria-current="page"' : "") + "><small>" + n[2] + nb + "</small><span>" + n[1] + "</span></a>";
    }).join("");
    var top = document.getElementById("top");
    top.innerHTML = '<a class="skip" href="' + SELF + '#main">본문으로</a><div class="wrap"><a class="brand" href="index.html"><b>FRAME</b><i>Index</i></a><nav class="nav" aria-label="사이트">' + nav + "</nav></div>";
    // 꼬리: 어느 쪽에서든 맨 아래에서 메인·이번 호·지난 호·전체 목록으로 갈 수 있게
    var first = page === "home" ? '<a class="fhome" href="#top">' + ICON_U + "맨 위로<small>BACK TO TOP</small></a>"
      : '<a class="fhome" href="index.html">' + ICON_L + "메인으로<small>BACK TO MAIN</small></a>";
    var fl = [["index.html#this", "이번 호", "home"], ["bside.html", "B-SIDE", "bside"], ["topics.html", "주제별", "topics"], ["issues.html", "지난 호", "back"], ["archive.html", "전체 목록", "archive"]].map(function (n) {
      return '<a href="' + n[0] + '"' + (n[2] === page ? ' aria-current="page"' : "") + ">" + n[1] + "</a>";
    }).join("");
    document.getElementById("foot").innerHTML =
      '<div class="wrap"><nav class="fnav" aria-label="아래쪽 이동">' + first + fl +
      (page === "home" ? "" : '<a class="ftop" href="' + SELF + '#top">맨 위로</a>') + "</nav>" +
      colophon() + '<div class="row"><span>' + esc(D.site.tagline) + "</span><span>LAST UPDATE " + esc(dot(D.site.updated)) + "</span></div></div>";
    var m = document.querySelector("#foot .mk-mail");
    if (m) { var ad = MAKER.mail.join("@"); m.href = "mailto:" + ad; m.textContent = ad; }
  }
  // 꼬리 판권: 작은 제호(큰 제호는 첫 화면 표지 한 곳에만) + 소개 + 만든 사람 줄(주소가 빈 링크는 숨김) + 문의 줄(메일이 생기면).
  // 메일 주소는 여기서 잇지 않고 위에서 화면에 넣는다(페이지 원문에 통째로 남지 않게). 2026-12-14 사이트 정리·수익화 ①
  function colophon() {
    var links = [["portfolio", "포트폴리오"], ["work", "외주 문의"], ["support", "후원"]].filter(function (l) { return /^https:\/\//.test(MAKER[l[0]]); })
      .map(function (l) { return '<a class="ext" href="' + esc(MAKER[l[0]]) + '" target="_blank" rel="noopener noreferrer">' + l[1] + "</a>"; });
    var mail = MAKER.mail[0] && MAKER.mail[1];
    if (mail) links.push('외주·문의 <a class="mk-mail" href="#"></a>');
    return '<div class="colo"><a class="fb" href="index.html" aria-label="FRAME INDEX 메인으로"><b>FRAME</b><i>Index</i></a><p class="about">' + esc(ABOUT) + "</p>" +
      '<p class="mk">편집 <b>' + esc(MAKER.name) + "</b>" + links.map(function (a) { return "<span>·</span>" + a; }).join("") + "</p>" +
      (mail ? '<p class="ask">실린 장면·글에 관한 문의(권리 관련 포함)도 위 주소로 받습니다<span lang="ja">掲載画像・内容に関するお問い合わせもこちらへ</span></p>' : "") +
      '<p class="ask">방문 수는 쿠키 없이 GoatCounter로 셉니다</p></div>';
  }

  // 뒤로 가기로 돌아오면 보던 자리로. 화면은 articles.json을 받은 뒤에 그려서 브라우저의 자동 복원은 맨 위로 떨어진다.
  // 떠날 때 스크롤 위치와 쪽마다의 상태(슬라이드 번호·MORE·필터 펼침·이어 읽기 줄)를 sessionStorage에 두고, 뒤로·새로고침으로 왔을 때 다 그린 뒤 되돌린다
  var POS = { extra: {}, saved: {}, rails: [] };
  (function () {
    var nav = "";
    try { var n = performance.getEntriesByType("navigation")[0]; nav = n ? n.type : ""; } catch (e) {}
    POS.key = function () { return "fi-pos:" + location.pathname + location.search; };
    try { if (nav === "back_forward" || nav === "reload") POS.saved = JSON.parse(sessionStorage.getItem(POS.key()) || "null") || {}; } catch (e) {}
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  })();
  function savePos() {
    var o = { y: Math.round(window.scrollY) };
    Object.keys(POS.extra).forEach(function (k) { o[k] = POS.extra[k]; });
    POS.rails.forEach(function (r) { if (r[1].scrollLeft > 0) o[r[0]] = Math.round(r[1].scrollLeft); });
    try { sessionStorage.setItem(POS.key(), JSON.stringify(o)); } catch (e) {}
  }
  function restorePos() {
    window.addEventListener("pagehide", savePos);
    document.addEventListener("click", function (ev) { if (ev.target.closest && ev.target.closest("a[href]")) savePos(); }, true);
    // 휴대폰에서 당겨서 새로고침하면 pagehide가 오지 않을 때가 있어, 글을 누를 때 저장한 아래쪽 자리로 되돌아갔다(12-05 사용자 신고).
    // 스크롤이 멈출 때마다 지금 자리를 저장해 새로고침 직전의 자리가 남게 한다
    var st = 0;
    window.addEventListener("scroll", function () { clearTimeout(st); st = setTimeout(savePos, 150); }, { passive: true });
    // 뒤로 왔을 때는 주소의 #(이번 호 등)보다 보던 자리가 먼저. 맨 위(0)도 저장된 자리다:
    // 예전엔 0을 '저장 없음'으로 읽어, 맨 위에서 새로고침하면 주소의 #this(이번 호 지점)로 내려갔다(12-05 사용자 신고)
    var y = POS.saved.y;
    if (typeof y !== "number") return;
    var stop = false;
    ["wheel", "touchstart", "keydown", "mousedown"].forEach(function (t) { window.addEventListener(t, function () { stop = true; }, { once: true, passive: true }); });
    function go() { if (!stop) window.scrollTo(0, y); }
    go(); requestAnimationFrame(go);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
    if (document.readyState !== "complete") window.addEventListener("load", go, { once: true });
  }

  // 움직임(12-06 사용자 "서브컬쳐와 모션그래픽 사이트에 맞게 … HTML5에서 모션을 넣을 수 있다는 장점도 좀 살려보고").
  // 칸은 화면에 들어올 때 마스크로 닦이며 들어오고(컷 인), 손 표시(밑줄·귀퉁이)는 그 뒤에 그려진다.
  // 눈금자·눈금 트랙은 쓰지 않는다(12-06 사용자 "클로드는 왜 눈금선을 못넣어서 안달일까", 한 번 넣었다가 뺐다). 움직임을 줄이도록 설정한 기기와 IntersectionObserver가 없는 브라우저는 모두 그대로 보인다
  function motion() {
    if (reduce || !("IntersectionObserver" in window)) return;
    document.documentElement.classList.add("mo");
    var t0 = performance.now(), nb = !!document.querySelector(".nb-b");
    var SEL = ".card,.lrow,.issue,.mr,.point,.h,.sh,.nb-b,.rail,.tc li,.said li,.take li,.endcap,.links li,.mlinks,.facts";
    // 주제별 타일(.tile)·묶음 제목(.tgroup)은 움직이지 않는다(12-06 사용자 "긴 박스까지 애니메이션 들어가니까 좀 정신없네")
    var io = new IntersectionObserver(function (es) {
      // 한 번에 들어온 칸들은 화면 위→아래, 왼→오른 순으로 70ms씩 늦춰(한 칸씩 컷이 붙는 느낌) 최대 0.56초
      var inn = es.filter(function (en) { return en.isIntersecting; }).map(function (en) { return en.target; });
      inn.sort(function (a, b) { var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return (ra.top - rb.top) || (ra.left - rb.left); });
      // 막간 쪽을 처음 열 때는 새 막간 띠가 먼저 펼쳐지고, 같은 화면의 아래 목록 칸은 띠가 끝날 무렵 들어온다(두 움직임이 겹쳐 시선이 갈리지 않게)
      var late = nb && performance.now() - t0 < 400 ? 1.2 : 0;
      inn.forEach(function (el, k) { el.style.setProperty("--d", (Math.min(k, 8) * 0.07 + (late && el.closest(".posters") ? late : 0)).toFixed(2) + "s"); show(el); });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    var wait = [];
    function show(el) { el.classList.add("in"); io.unobserve(el); var i = wait.indexOf(el); if (i > -1) wait.splice(i, 1); }
    function scan() {
      each(SEL, function (el) { if (el.hasAttribute("data-rv") || el.closest(".hero,.rail-track")) return; el.setAttribute("data-rv", ""); io.observe(el); wait.push(el); });
    }
    scan();
    // 빠르게 스크롤해 화면을 한 번도 걸치지 않고 위로 지나간 칸(관찰자가 알리지 않음)은 움직임 없이 바로 보이게
    var tk = false;
    window.addEventListener("scroll", function () {
      if (tk || !wait.length) return; tk = true;
      requestAnimationFrame(function () {
        tk = false;
        wait.slice().forEach(function (el) { var r = el.getBoundingClientRect(); if (r.height && r.bottom < 0) { el.style.setProperty("--d", "0s"); el.style.animation = "none"; show(el); } });
      });
    }, { passive: true });
    // MORE·필터로 새로 그려지는 칸도 같은 방식으로. 화면에 그려지기 전(같은 틱)에 숨겨야 한 번 보였다 사라지는 깜빡임이 없다
    new MutationObserver(scan).observe(document.getElementById("main"), { childList: true, subtree: true });
  }

  // 오른쪽 아래 '맨 위로' 버튼. 테두리가 읽은 만큼 차오른다
  function toTop() {
    var b = document.createElement("button");
    b.type = "button"; b.className = "totop"; b.setAttribute("aria-label", "맨 위로");
    b.innerHTML = ICON_U + "<span>TOP</span>";
    document.body.appendChild(b);
    var ticking = false, lastY = window.scrollY;
    function upd() {
      ticking = false;
      var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
      b.classList.toggle("show", y > Math.min(600, max * 0.3));
      // 읽으며 내려갈 때는 숨기고(휴대폰에서 글줄·카드 글자를 가리지 않게), 위로 올릴 때 다시 보인다
      if (y > lastY + 6) b.classList.add("away"); else if (y < lastY - 6) b.classList.remove("away");
      lastY = y;
      b.style.setProperty("--p", (max > 0 ? Math.min(100, y / max * 100) : 0).toFixed(1) + "%");
    }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    window.addEventListener("resize", upd);
    // 꼬리의 이동 링크(메인으로·맨 위로)가 보이면 떠 있는 단추는 숨긴다(휴대폰에서 '메인으로'를 가리지 않게)
    var fn = document.querySelector(".fnav");
    if (fn && "IntersectionObserver" in window) new IntersectionObserver(function (es) { b.classList.toggle("infoot", es[0].isIntersecting); }).observe(fn);
    b.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      var br = document.querySelector(".brand"); if (br) br.focus({ preventScroll: true });
    });
    upd();
  }

  // 가로로 넘기는 카드 줄(이어 읽기 등): 화살표는 구역 머리의 쪽수 옆에(카드·맨 위로 단추와 겹치지 않게). 한 화면씩 넘기고, 손가락·트랙패드로 밀어도 된다
  function railBtns(label) {
    return '<button class="rbtn prev" type="button" aria-label="' + esc(label) + ' 앞으로">' + ICON_L + "</button>" +
      '<button class="rbtn next" type="button" aria-label="' + esc(label) + ' 더 보기">' + ICON_R + "</button>";
  }
  function railHTML(inner, label) {
    return '<div class="rail"><div class="rail-track" role="region" aria-label="' + esc(label) + '" tabindex="0">' + inner + "</div></div>";
  }
  var railNo = 0;
  function initRails(root) {
    each(".rail", function (r) {
      var box = r.closest(".sec") || r.parentNode;
      var t = r.querySelector(".rail-track"), p = box.querySelector(".rbtn.prev"), n = box.querySelector(".rbtn.next");
      var rk = "rail" + (railNo++);
      if (POS.saved[rk]) t.scrollLeft = POS.saved[rk];
      POS.rails.push([rk, t]);
      var cnt = box.querySelector(".rcount");
      function gap() { return parseFloat(getComputedStyle(t).columnGap) || 0; }
      function step() { var c = t.firstElementChild; return c ? c.getBoundingClientRect().width + gap() : t.clientWidth; }
      function per() { return Math.max(1, Math.round((t.clientWidth + gap()) / step())); }
      function upd() {
        var max = t.scrollWidth - t.clientWidth;
        p.disabled = t.scrollLeft <= 2; n.disabled = t.scrollLeft >= max - 2;
        box.classList.toggle("rstatic", max <= 2);
        if (cnt) {
          var tot = t.children.length, a = Math.min(tot, Math.round(t.scrollLeft / step()) + 1), b = Math.min(tot, a + per() - 1);
          cnt.textContent = pad2(a) + (b > a ? "–" + pad2(b) : "") + " / " + pad2(tot);
        }
      }
      function go(d) { t.scrollBy({ left: d * step() * per(), behavior: reduce ? "auto" : "smooth" }); }
      p.addEventListener("click", function () { go(-1); });
      n.addEventListener("click", function () { go(1); });
      t.addEventListener("scroll", function () { requestAnimationFrame(upd); }, { passive: true });
      t.addEventListener("keydown", function (ev) {
        if (ev.key === "ArrowRight") { ev.preventDefault(); go(1); } else if (ev.key === "ArrowLeft") { ev.preventDefault(); go(-1); }
      });
      window.addEventListener("resize", upd);
      upd();
    }, root);
  }

  // 첫 화면 표지 슬라이드: 배경·글 상자·프레임 띠를 한 장씩 바꾸고 강조색(--ac)도 그 글의 색으로 옮긴다
  function heroSrc(e, want) {
    var fr = e.frames || [];
    function byFid(id) { return fr.filter(function (f) { return f.id === id; })[0]; }
    if (want) { var w = byFid(want) || fr[0]; return w ? w.src : e.thumb; } // 표지 글: 호의 hero → 첫 프레임
    if (e.hero && byFid(e.hero)) return byFid(e.hero).src;               // 다른 글: 글의 hero → 유튜브 썸네일 → 유튜브 프레임 → 썸네일
    if (isYt(e.thumb)) return e.thumb;
    var y = fr.filter(function (f) { return isYt(f.src); })[0];
    return y ? y.src : (e.thumb || (fr[0] || {}).src);
  }
  function heroCard(e, i) {
    var u = esc(link(e));
    // 분류 한 줄 → 작품명 꼬리표 → 편집 제목(deck) → 소개(2026-12-14 사이트 정리 C)
    var h = '<span class="sticker">' + (i === 0 ? "COVER<br>STORY" : "ISSUE<b>" + pad2(i + 1) + "</b>") + '</span><p class="kick"><span class="sn">' + esc(sec(e.section).en) + "</span></p>" + workHTML(e);
    h += '<h2 class="hd"><a href="' + u + '">' + esc(headOf(e)) + "</a></h2>";
    if (e.lead) h += '<p class="cl">' + txt(e.lead) + "</p>";
    return h + '<p class="by">' + esc(e.maker) + '</p><a class="btn" href="' + u + '">READ THE STORY →</a>';
  }
  function heroSlider() {
    var hero = document.getElementById("hero");
    if (!hero) return;
    var bgs = hero.querySelectorAll(".hero-bg>.hb"), figs = hero.querySelectorAll(".hfigs>div"), cards = hero.querySelectorAll(".hcards>.cover-card"), strips = hero.querySelectorAll(".hstrips>.strip"), pips = hero.querySelectorAll(".pip");
    var live = hero.querySelector(".hlive");
    var N = cards.length, cur = -1;
    var acs = Array.prototype.map.call(cards, function (c) { return c.style.getPropertyValue("--ac"); });
    var titles = Array.prototype.map.call(cards, function (c) { var t = c.querySelector("h2"); return t ? t.textContent : ""; });
    function load(i) {
      i = (i + N) % N;
      [bgs[i], figs[i], strips[i]].forEach(function (box) {
        if (box) each("img[data-src]", function (im) { if (!im.getAttribute("src")) im.src = im.dataset.src; }, box);
      });
    }
    function swap(list, i, dir) {
      Array.prototype.forEach.call(list, function (el, k) {
        if (k === i) {
          if (dir && !reduce) { el.style.transition = "none"; el.style.transform = "translateX(" + (dir * 40) + "px)"; void el.offsetWidth; el.style.transition = ""; }
          el.style.transform = ""; el.classList.add("on"); el.removeAttribute("aria-hidden"); el.inert = false;
        } else {
          if (el.classList.contains("on") && dir && !reduce) el.style.transform = "translateX(" + (-dir * 40) + "px)";
          el.classList.remove("on"); el.setAttribute("aria-hidden", "true"); el.inert = true;
        }
      });
    }
    function show(i, dir) {
      i = (i + N) % N;
      if (i === cur) return;
      var old = cur; cur = i; POS.extra.slide = i;
      // 글 상자 안(제목·버튼)에 초점이 있었으면 새 글 상자의 제목으로 옮긴다(숨는 상자에 초점이 갇히지 않게)
      var had = old > -1 && cards[old].contains(document.activeElement);
      load(i); load(i + 1); load(i - 1);
      // 배경은 그림이 다 불러와진 뒤에 바꾼다(느린 연결에서 빈 배경이 보이지 않게). 그동안 앞 배경을 그대로 둔다
      function setBg() {
        if (cur !== i) return;
        Array.prototype.forEach.call(bgs, function (b, k) { b.classList.toggle("on", k === i); });
        Array.prototype.forEach.call(figs, function (b, k) { b.classList.toggle("on", k === i); });
        hero.classList.toggle("flat", bgs[i].classList.contains("flat"));
      }
      var im = bgs[i].querySelector("img");
      if (!im || (im.complete && im.naturalWidth)) setBg();
      else { im.addEventListener("load", setBg, { once: true }); im.addEventListener("error", setBg, { once: true }); }
      hero.style.setProperty("--ac", acs[i]);
      swap(cards, i, dir); swap(strips, i, dir);
      Array.prototype.forEach.call(pips, function (p, k) { p.setAttribute("aria-current", k === i ? "true" : "false"); });
      var c = hero.querySelector(".hcount b"); if (c) c.textContent = pad2(i + 1);
      if (had) { var tl = cards[i].querySelector("h2 a"); if (tl) tl.focus({ preventScroll: true }); }
      if (live && old > -1) live.textContent = pad2(i + 1) + " / " + pad2(N) + " · " + titles[i];
    }
    var s0 = POS.saved.slide;
    show(s0 > 0 && s0 < N ? s0 : 0, 0);
    if (N < 2) return;
    each(".prev", function (b) { b.addEventListener("click", function () { show(cur - 1, -1); }); }, hero);
    each(".next", function (b) { b.addEventListener("click", function () { show(cur + 1, 1); }); }, hero);
    Array.prototype.forEach.call(pips, function (p, k) { p.addEventListener("click", function () { show(k, k > cur ? 1 : -1); }); });
    hero.addEventListener("keydown", function (ev) {
      if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      var tg = ev.target;
      if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return;
      if (ev.key === "ArrowRight") show(cur + 1, 1); else if (ev.key === "ArrowLeft") show(cur - 1, -1);
    });
    var sx = null, sy = 0;
    hero.addEventListener("pointerdown", function (ev) { if (ev.pointerType !== "mouse") { sx = ev.clientX; sy = ev.clientY; } });
    hero.addEventListener("pointercancel", function () { sx = null; });
    hero.addEventListener("pointerup", function (ev) {
      if (sx === null) return;
      var dx = ev.clientX - sx, dy = ev.clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) show(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });
  }

  /* ---------- 첫 화면 ---------- */
  function home() {
    var cur = currentIssue();
    if (!cur) { document.getElementById("main").innerHTML = '<div class="wrap page-head"><h1>아직 실린 글이 없습니다</h1></div>'; return; }
    var curEntries = D.entries.filter(function (e) { return e.issue === cur.id; });
    var cover = (byId[cur.cover] && byId[cur.cover].kind === "article" && byId[cur.cover].issue === cur.id ? byId[cur.cover] : null) || curEntries.filter(function (e) { return e.kind === "article"; })[0];
    var rest = curEntries.filter(function (e) { return e !== cover; });
    var arts = curEntries.filter(function (e) { return e.kind === "article"; }).length;
    // 표지 슬라이드: 표지 글이 01, 그 뒤로 이번 호 본문 글. 배경 그림은 처음엔 주소만 두고(data-src) 보일 차례에 불러온다
    var slides = [cover].concat(curEntries.filter(function (e) { return e !== cover && e.kind === "article"; }));
    var N = slides.length;
    var bgsrc = slides.map(function (e, i) { return heroSrc(e, i === 0 ? (cur.hero || "F3") : null); });
    // 유튜브 장면이 아니면(강연 슬라이드 등) 흐리고 어둡게 깔고, 넓은 화면에서는 그 그림을 오른쪽에 읽을 수 있는 크기로 한 장 더 띄운다
    var h = '<section class="hero" id="hero" aria-roledescription="carousel" aria-label="이번 호 글 넘겨 보기"' + acStyle(cover) + '><div class="hero-bg">' +
      bgsrc.map(function (s) { return '<div class="hb' + (isYt(s) ? "" : " flat") + '"><img alt="" data-src="' + esc(img(s)) + '"></div>'; }).join("") + "</div>";
    h += '<div class="hfigs" aria-hidden="true">' + bgsrc.map(function (s) { return "<div>" + (isYt(s) ? "" : '<img alt="" data-src="' + esc(img(s)) + '">') + "</div>"; }).join("") + "</div>";
    h += '<p class="sr hlive" aria-live="polite"></p>';
    // 표지 제호(외곽선 FRAME + 그라데이션 Index + 별)는 사이트에서 여기 한 곳에만 세게 쓴다. 바로 아래 노란 호 스티커와 소개 한 줄(2026-12-14 사이트 정리 C)
    h += '<div class="wrap hero-in"><div class="mastbox"><h1 class="mast" aria-label="FRAME INDEX"><span class="m1">FRAME</span><span class="m2">Index<span class="spk" aria-hidden="true"><img class="s1" src="assets/deco/star-pink.webp" alt=""><img class="s2" src="assets/deco/star-cyan.webp" alt=""><img class="s3" src="assets/deco/star-yellow.webp" alt=""></span></span></h1>' +
      '<div class="mtag"><p class="vol"><b>VOL.' + pad2(vol(cur)) + "</b><span>" + esc(dot(cur.date)) + ' ISSUE</span></p><p class="about">' + esc(ABOUT) + "</p></div></div>";
    h += '<div class="hstack hcards">' + slides.map(function (e, i) {
      return '<div class="cover-card" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + " / " + N + '"' + acStyle(e) + ">" + heroCard(e, i) + "</div>";
    }).join("") + "</div>";
    h += '<div class="hstack hstrips">' + slides.map(function (e) {
      return '<div class="strip"' + acStyle(e) + ">" + (e.frames || []).slice(0, 4).map(function (f) {
        return '<a href="' + esc(link(e)) + '" tabindex="-1"><img data-src="' + esc(img(f.src)) + '" alt="' + esc(f.alt || "") + '"' + (isYt(f.src) ? "" : ' class="contain"') + "><b>" + esc(f.id) + "</b></a>";
      }).join("") + "</div>";
    }).join("") + "</div>";
    if (N > 1) {
      h += '<div class="hctl"><button class="carrow prev" type="button" aria-label="이전 글">' + ICON_L + '</button><div class="pips">' +
        slides.map(function (e, i) { return '<button type="button" class="pip"' + acStyle(e) + ' aria-label="' + (i + 1) + "번째 글: " + esc(e.title) + '"><span></span></button>'; }).join("") +
        '</div><p class="hcount" aria-hidden="true"><b>01</b> / ' + pad2(N) + '</p><button class="carrow next" type="button" aria-label="다음 글">' + ICON_R + "</button></div>";
    }
    h += "</div>";
    if (N > 1) h += '<button class="harrow prev" type="button" aria-label="이전 글">' + ICON_L + '<span>PREV</span></button><button class="harrow next" type="button" aria-label="다음 글">' + ICON_R + "<span>NEXT</span></button>";
    h += "</section>";

    // 흐르는 띠
    var words = ["FRAME INDEX", dot(cur.date) + " ISSUE", "MV 상영관", "MV THEATER", "제작 노트", "MAKING NOTES", "フレーム・インデックス", "본문 " + arts + "편"];
    var run = words.map(function (w) { return esc(w) + "<i>✦</i>"; }).join("");
    h += '<div class="tape" aria-hidden="true"><div class="tape-in"><span>' + run + run + "</span><span>" + run + run + "</span></div></div>";

    // 이번 호. 칸 모양(ISSUE_LOOK):
    //  "v2"   = 2026-12-04 v2 그대로(외곽선 THIS ISSUE, 포스터 카드: 원래 영상 제목 큰 글자·꼬리표·손 고리 번호). 사이트 정리(C)의 예외 —
    //           사용자 12-14 「메인화면 이 부분은 예전이 더 이뻤던거같은데」 → 「여기만 예전 그대로로 예외를 두자」
    //  "grid" = C 처음 판(표지 글은 한 줄, 나머지는 큰 두 칸 → 세 칸, 큰 제목 = 편집 한 줄)
    var v2 = ISSUE_LOOK !== "grid";
    h += '<section class="sec' + (v2 ? " v2sec" : " this") + '" id="this"><div class="wrap"><div class="sh">' +
      (v2 ? '<span class="ghost" aria-hidden="true">THIS ISSUE</span>' : '<small class="lab">THIS ISSUE · VOL.' + pad2(vol(cur)) + "</small>") + "<h2>이번 호<em>" + esc(dot(cur.date)) + "</em></h2>";
    h += '<div class="tabs" role="group" aria-label="이번 호 분류"><button data-f="" aria-pressed="true">ALL<small>전체</small></button>' +
      D.sections.map(function (s) { return '<button data-f="' + esc(s.id) + '" aria-pressed="false">' + esc(s.en) + "<small>" + esc(s.name) + "</small></button>"; }).join("") + "</div></div>";
    if (cur.note) h += '<p class="issue-note">' + txt(cur.note) + "</p>";
    // 링크 추천은 그림이 없으니 아래 납작한 목록으로
    var restLinks = rest.filter(function (e) { return e.kind !== "article"; });
    if (v2) {
      // 마지막 줄에 빈 칸이 남으면 그 자리에 아래 지난 호로 내려가는 칸을 둔다(layout이 칸 수를 보고 켜고 끈다)
      h += '<div class="posters v2" id="cur-rows">' + slides.map(function (e, i) { return cardV2(e, i + 1, i === 0); }).join("") +
        '<a class="endcap" href="#past" hidden><small>BACK ISSUES</small><b>지난 호</b><span>지난 호의 글과 링크 추천</span><i aria-hidden="true"></i></a></div>';
    } else {
      h += '<a class="covref" href="#top" data-s="' + esc(cover.section) + '"><b>01</b><span class="lab">COVER STORY</span><span class="t">' + esc(headOf(cover)) + "</span><i>↑ 표지</i></a>";
      h += '<div class="igrid" id="cur-rows">' + slides.slice(1).map(function (e, i) { return cardHTML(e, i + 2, false, false); }).join("") + "</div>";
    }
    if (restLinks.length) h += '<div class="links" id="cur-links"><p class="links-h"><b>LINKS</b>링크 추천 · 바깥 원문으로 갑니다</p><ul>' + restLinks.map(liHTML).join("") + "</ul></div>";
    h += "</div></section>";
    // 지난 호: 이번 호 아래에 가장 최근 지난 호 3개(전체는 issues.html). B-SIDE·주제별·전체 목록은 아래 한 줄로
    var pastIs = datedIssues().filter(function (i) { return i !== cur; }).slice(0, 3);
    h += '<section class="sec more-reads" id="past"><div class="wrap"><div class="sh"><small class="lab">BACK ISSUES</small><h2>지난 호</h2>' +
      "<p>" + (pastIs.length ? "최근 호부터 " + pastIs.length + "개 호입니다." : "아직 지난 호가 없습니다.") + "</p></div>";
    if (pastIs.length) h += '<div class="issues">' + pastIs.map(function (i) { return issueHTML(i, cur); }).join("") + "</div>";
    h += '<nav class="mlinks" aria-label="더 둘러보기"><a href="issues.html"><small>ARCHIVE</small>지난 호 모두 보기</a><a href="bside.html"><small>B-SIDE</small>B-SIDE 글 보기</a><a href="topics.html"><small>TOPICS</small>주제별로 보기</a><a href="archive.html"><small>INDEX</small>전체 목록</a></nav></div></section>';

    document.getElementById("main").innerHTML = h;
    // 칸 크기: 보이는 글이 3·6편이면 세 칸 줄만, 그 밖엔 첫 줄 두 칸(크게) → 세 칸 줄. 마지막 줄이 둘이면 두 칸, 하나면 한 줄 가득(분류 탭으로 거른 뒤에도 다시 나눈다)
    function layout() {
      var cs = Array.prototype.filter.call(document.querySelectorAll("#cur-rows .card"), function (c) { return !c.hidden; });
      // v2: 카드가 5장을 넘으면 마지막 줄에 한두 장만 남지 않게 줄마다 같은 수로(6→3+3, 7→4+3, 8→4+4, 넓은 화면만 style.css .posters.cN),
      // 마지막 줄의 빈 칸은 '지난 호' 칸으로 채운다(분류 탭을 고른 동안은 끈다)
      if (v2) {
        var g = document.getElementById("cur-rows"), n = cs.length, c = n > 5 ? Math.ceil(n / Math.ceil(n / 5)) : 0;
        g.className = "posters v2" + (c ? " c" + c : "");
        var cap = g.querySelector(".endcap");
        cap.hidden = true;
        var all = !document.querySelector("[data-f][aria-pressed=true]:not([data-f=''])");
        var cols = getComputedStyle(g).gridTemplateColumns.split(" ").filter(Boolean).length;
        var empty = cols > 1 ? (cols - n % cols) % cols : 0;
        if (all && empty) { cap.hidden = false; cap.style.gridColumn = "span " + empty; }
        return;
      }
      var r = cs.length, halves = r === 1 || r === 3 || r === 6 ? 0 : 2, left = r - halves;
      cs.forEach(function (c, i) {
        var k = i - halves, w = i < halves ? "half" : "third";
        if (w === "third" && left % 3 === 2 && k >= left - 2) w = "half";
        if (w === "third" && left % 3 === 1 && k === left - 1) w = "wide";
        c.classList.remove("half", "third", "wide"); c.classList.add(w);
      });
    }
    layout();
    if (v2) window.addEventListener("resize", layout);
    heroSlider();
    each("[data-f]", function (b) {
      b.addEventListener("click", function () {
        each("[data-f]", function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        each("#cur-rows .card, #cur-links li, .covref", function (r) { r.hidden = !!b.dataset.f && r.dataset.s !== b.dataset.f; });
        layout();
      });
    });
    document.title = D.site.name + " · " + dot(cur.date) + " ISSUE";
  }

  /* ---------- 주제별 ---------- */
  function topicsPage() {
    var h = '<div class="wrap"><header class="page-head"><small class="lab">TOPICS</small><h1>주제로 모아 보기</h1><p>본문이 있는 글만 셉니다. 누르면 전체 목록이 그 주제로 걸러집니다.</p></header>';
    var usedPic = {}, usedArt = {};
    // 무엇을 보는 글인가(주제 6개)와, AI로 만든 작업인가(AI 묶음, group "ai")를 따로 한 줄씩(사용자 12-05)
    function tiles(list) { return list.map(tile).join(""); }
    function tile(t) {
      var es = D.entries.filter(function (e) { return e.kind === "article" && (e.topics || []).indexOf(t.id) > -1; });
      // 타일마다 다른 글의 그림: 다른 타일에 안 쓴 글의 유튜브 썸네일 → 안 쓴 글의 썸네일 → 안 쓴 그림(프레임) 순.
      // 같은 글의 슬라이드 두 장이 두 타일에 깔려 구별이 안 되던 것(12-04 검수 9번)을 막는다
      function pick() {
        var k, c;
        for (k = 0; k < es.length; k++) if (!usedArt[es[k].id] && isYt(es[k].thumb) && !usedPic[es[k].thumb]) return [es[k], es[k].thumb];
        for (k = 0; k < es.length; k++) if (!usedArt[es[k].id] && es[k].thumb && !usedPic[es[k].thumb]) return [es[k], es[k].thumb];
        for (k = 0; k < es.length; k++) {
          var cands = [es[k].thumb].concat((es[k].frames || []).map(function (f) { return f.src; }));
          for (c = 0; c < cands.length; c++) if (cands[c] && !usedPic[cands[c]]) return [es[k], cands[c]];
        }
        return [es[0] || {}, (es[0] || {}).thumb || ""];
      }
      var pr = pick(), rep = pr[0], pic = pr[1];
      if (pic) usedPic[pic] = 1;
      if (rep.id) usedArt[rep.id] = 1;
      return '<a class="tile' + (pic && !isYt(pic) ? " doc" : "") + '" href="archive.html?topic=' + esc(t.id) + '"' + (rep.id ? acStyle(rep) : "") + ">" + (pic ? '<img loading="lazy" src="' + esc(img(pic)) + '" alt="">' : "") +
        '<span class="en">' + esc(t.en || t.name) + '</span><span class="ko">' + esc(t.name) + "<span>" + nArt(es.length) + "</span></span><p>" + esc(t.hint) + "</p></a>";
    }
    // 글이 한 편도 없는 주제는 타일을 내지 않는다('0 ARTICLES'가 공개 화면에 보이던 것, 2026-12-14 점검 F3)
    function has(t) { return D.entries.some(function (e) { return e.kind === "article" && (e.topics || []).indexOf(t.id) > -1; }); }
    var craft = D.topics.filter(function (t) { return !t.group && has(t); }), ai = D.topics.filter(function (t) { return t.group === "ai" && has(t); });
    h += '<div class="topics">' + tiles(craft) + "</div>";
    if (ai.length) h += '<h2 class="tgroup"><span class="en">AI</span>AI로 만든 작업</h2><div class="topics ai">' + tiles(ai) + "</div>";
    h += "</div>";
    document.getElementById("main").innerHTML = h;
    document.title = "주제별 · " + D.site.name;
  }

  /* ---------- B-SIDE ---------- */
  function bsidePage() {
    var list = bsideList();
    // 새 막간(가장 최근 게시일의 B-SIDE 글, 14일 안): 노란 테이프 라벨 아래 새 글 칸(최대 3편, 나머지는 아래 목록).
    // 사용자 12-06 "B안으로 가고, 서브컬쳐와 모션그래픽 사이트에 맞게 … HTML5에서 모션을 넣을 수 있다는 장점도"
    var fresh = newBside(14), d = fresh.length ? fresh[0].written : "";
    var show = fresh.slice(0, 3);
    var rest = list.filter(function (e) { return show.indexOf(e) < 0; });
    var top = "";
    if (show.length) {
      top = '<section class="nb-b n' + show.length + '" aria-label="새 막간"><div class="nb-head">' +
        '<p class="nb-label"><b>JUST IN</b><span>새 막간 · ' + esc(dot(d)) + (fresh.length > show.length ? " · 외 " + (fresh.length - show.length) + "편은 아래" : "") + "</span></p>" +
        '<img class="nb-arrow" src="assets/deco/arrow.webp" alt="" aria-hidden="true" width="320" height="195"></div>' +
        '<img class="nb-burst" src="assets/deco/new-burst.webp" alt="" aria-hidden="true" width="360" height="260">' +
        '<div class="nb-row">' + show.map(function (e, i) {
        return '<a class="nb-item" href="' + esc(link(e)) + '" style="--ac:' + esc(ac(e)) + ";--k:" + i + '"><div class="nb-pic' + (isYt(e.thumb) ? "" : " contain") + '"><img src="' + esc(img(e.thumb)) + '" alt=""></div>' +
          '<div class="nb-t"><p class="nb-date">B-SIDE · ' + esc(dot(e.written)) + "</p>" + workHTML(e) + "<h3>" + esc(headOf(e)) + "</h3>" +
          '<p class="nb-by">' + esc(e.maker || "") + "</p></div></a>";
      }).join("") + "</div></section>";
    }
    // 이전 글: 쓴 날짜별로 묶은 줄 목록(그림 왼쪽 · 편집 제목 오른쪽). 같은 크기 카드가 끝없이 이어져 어디까지 읽었는지 안 보이던 것(사용자 12-14 「정신없어보이진않나」)
    var days = [];
    rest.forEach(function (e) { var d0 = days[days.length - 1]; if (d0 && d0.d === e.written) d0.es.push(e); else days.push({ d: e.written, es: [e] }); });
    var dayHTML = function (g) {
      return '<section class="bday"><h2 class="bd"><b>' + esc(dot(g.d).slice(5)) + "</b><small>" + esc(String(g.d).slice(0, 4)) + " · " + g.es.length + "편</small></h2>" +
        '<div class="brows">' + g.es.map(function (e) { return cardHTML(e, 0, false, false, "row"); }).join("") + "</div></section>";
    };
    var h = '<div class="wrap"><header class="page-head"><small class="lab">B-SIDE</small><h1>B-SIDE</h1>' +
      "<p>주간 호 바깥에서 따로 내는 글입니다. 옛 링크 추천을 원문까지 읽고 다시 쓴 글도 여기에 모입니다.</p></header>" + top +
      '<p class="count">' + (top ? "EARLIER — " : "") + nArt(rest.length) + "</p>" +
      (rest.length ? '<div class="bdays">' + days.map(dayHTML).join("") + "</div>" : '<p class="empty">아직 실린 글이 없습니다.</p>') +
      '<p class="count"><a href="archive.html">ALL ENTRIES — 전체 목록에서 찾기 →</a></p></div>';
    document.getElementById("main").innerHTML = h;
    document.title = "B-SIDE · " + D.site.name;
  }

  /* ---------- 지난 호 ---------- */
  // 호 한 칸: 날짜(이번 호는 NOW) + 그 호의 글·링크 목록
  function issueHTML(i, cur) {
    // 주소 없는 링크 추천은 독자에게 갈 곳이 없어 목록에서 뺀다(편집 메모 '링크 없음 — …'이 공개 화면에 보이던 것, 2026-12-14 점검 F4). 데이터에는 그대로
    var es = D.entries.filter(function (e) { return e.issue === i.id && (e.kind === "article" || e.url); });
    var now = i === cur ? '<b class="now">NOW</b>' : "";
    var dt = i.date ? '<p class="date">' + esc(i.date.slice(5).replace("-", ".")) + now + "<small>" + esc(i.date.slice(0, 4)) + " · " + es.length + " ENTRIES</small></p>"
      : '<p class="date word">' + esc(i.label) + "<small>" + es.length + " ENTRIES</small></p>";
    return '<div class="issue" id="is-' + esc(i.id) + '">' + dt + "<ul>" + es.map(liHTML).join("") + "</ul></div>";
  }
  // 모든 호를 최신 순으로(이번 호는 NOW 표시, 날짜 없는 초기 기록은 맨 뒤). 호가 쌓이면 BACK_PAGE개씩 끊고 MORE로 잇는다
  function backPage() {
    var cur = currentIssue();
    var all = datedIssues().concat(D.issues.filter(function (i) { return !i.date; }));
    var BACK_PAGE = 10, limit = Math.max(BACK_PAGE, POS.saved.more || 0);
    var h = '<div class="wrap"><header class="page-head"><small class="lab">BACK ISSUES</small><h1>지난 호</h1>' +
      '<p><span class="kind art" style="display:inline">ARTICLE</span> 이 사이트에서 읽는 글 &nbsp; <span class="kind" style="display:inline">LINK</span> 바깥 원문으로 가는 추천</p></header>' +
      '<div class="issues" id="issues"></div><p class="count"><a href="archive.html">ALL ENTRIES — 전체 목록에서 찾기 →</a></p></div>';
    document.getElementById("main").innerHTML = h;
    var box = document.getElementById("issues");
    function draw() {
      POS.extra.more = limit;
      box.innerHTML = all.slice(0, limit).map(function (i) { return issueHTML(i, cur); }).join("") + (all.length > limit ? '<p class="more"><button type="button">MORE<small>' + (all.length - limit) + "개 호 더 보기</small></button></p>" : "");
    }
    box.addEventListener("click", function (ev) { if (ev.target.closest(".more button")) { limit += BACK_PAGE; draw(); } });
    draw();
    document.title = "지난 호 · " + D.site.name;
  }

  /* ---------- 기사 ---------- */
  function article() {
    var e = byId[artId()];
    var main = document.getElementById("main");
    if (!e || e.kind !== "article") {
      main.innerHTML = '<div class="wrap page-head"><h1>글을 찾지 못했습니다</h1><p><a href="archive.html">전체 목록</a>에서 찾아 주세요.</p></div>';
      return;
    }
    if (BODY_MISS.length) {
      main.innerHTML = '<div class="wrap page-head"><h1>본문을 불러오지 못했습니다</h1><p>잠시 뒤 다시 열어 주세요. <a href="archive.html">전체 목록</a></p></div>';
      return;
    }
    document.title = e.title + " · " + D.site.name;
    document.documentElement.style.setProperty("--ac", ac(e));
    var w = e.work || {};
    var frames = e.frames || [];
    var fmap = {}; frames.forEach(function (f) { fmap[f.id] = f; });
    var ytId = /^[\w-]{11}$/.test(w.youtube || "") ? w.youtube : ""; // 유튜브 영상 ID 꼴(11자)만 플레이어로
    // 머리 배경: 글의 hero(프레임 id) → 첫 그림이 공식 썸네일이면 목록 그림(thumb, 유튜브 장면일 때) → 첫 그림.
    // 공식 썸네일에는 제목 글자가 박힌 것이 많아 큰 제목 뒤에 글자가 비쳐 보였다(12-04)
    var hf = e.hero && fmap[e.hero], f0 = frames[0];
    var heroSrc = hf ? hf.src
      : (f0 && isYt(f0.src)) ? ((f0.kind === "공식 썸네일" && isYt(e.thumb)) ? e.thumb : f0.src)
      : (e.thumb || (f0 || {}).src);

    // 머리 그림: 유튜브 장면은 화면 가득. 강연 슬라이드·기사 그림 같은 자료는 흐리게 깔면 회색 안개가 되고 글자가 로고 뒤에 겹쳐서(12-04 검수 5번),
    // 밤 바탕 위 오른쪽에 붙인 자료처럼 한 장 둔다(좁은 화면에서는 아래 프레임판·보는 점이 보여 주므로 숨김)
    var docHero = !!heroSrc && !isYt(heroSrc);
    var h = '<section class="ahero' + (docHero ? " doc" : "") + '"><div class="hero-bg">' + (heroSrc && !docHero ? '<img src="' + esc(img(heroSrc)) + '" alt="">' : "") + "</div>" +
      (docHero ? '<div class="afig" aria-hidden="true"><img src="' + esc(img(heroSrc)) + '" alt=""></div>' : "") + '<div class="wrap">';
    // 호 칩: 이번 호 글이면 첫 화면의 이번 호로, 지난 호 글이면 지난 호 쪽의 그 호로, B-SIDE 글이면 B-SIDE 쪽으로
    var isCur = (currentIssue() || {}).id === e.issue;
    // 옛 링크를 글로 바꾼 글은 게시일(바꾼 날)만 칩으로, 처음 실린 호는 아래 머리 표 ISSUE 줄로 조용히(사용자 12-05)
    var edChip = isStudy(e) ? '<a class="chip" href="bside.html">B-SIDE · ' + esc(dot(e.written)) + "</a>"
      : e.written ? '<span class="chip">' + esc(dot(e.written)) + "</span>"
      : '<a class="chip" href="' + (isCur ? "index.html#this" : "issues.html#is-" + esc(e.issue)) + '">' + esc(dot(issueLabel(e.issue))) + " ISSUE</a>";
    // 머리: 호·분류 칩 → 작품명 꼬리표 → 편집 제목(deck). 주제 칩은 아래 CREDITS 상자에서(2026-12-14 사이트 정리)
    h += '<div class="kicker">' + edChip + '<span class="chip ac en">' + esc(sec(e.section).en) + "</span></div>";
    h += workHTML(e) + '<h1 class="hd">' + esc(headOf(e)) + "</h1>";
    // ORIGINAL: 외국어 원문을 읽고 쓴 글이면 원문 언어와 원문 링크. ISSUE: 옛 링크를 글로 바꾼 글이 처음 링크로 실린 호(게시일은 위 칩)
    var firstIssue = !isStudy(e) && e.written && e.issue ? dot(issueLabel(e.issue)) : "";
    var hud = [["MAKER", e.maker], ["FORMAT", w.format], ["RELEASE", w.released], ["LENGTH", w.length], ["ORIGINAL", w.lang], ["ISSUE", firstIssue]].filter(function (r) { return r[1]; });
    h += '<dl class="hud">' + hud.map(function (r) {
      var v = esc(r[1]);
      if (r[0] === "ORIGINAL" && w.url) v = '<a class="ext" href="' + esc(safe(w.url)) + '" target="_blank" rel="noopener noreferrer">' + v + "</a>";
      return "<div><dt>" + r[0] + "</dt><dd>" + v + "</dd></div>";
    }).join("") + "</dl></div></section>";

    // 프레임판: 본문 '보는 점'에 붙는 그림은 빼고 나머지만(같은 그림을 두 번 보여 주지 않게, 12-04 검수 7번).
    // 남는 그림이 없으면 판은 생략하고, 유튜브 영상이 있으면 재생 단추 줄만 둔다
    var used = (e.points || []).map(function (p) { return p.frame; });
    var restF = frames.filter(function (f) { return used.indexOf(f.id) < 0; });
    h += '<div class="wrap">';
    if (frames.length && (ytId || restF.length)) {
      var fs = restF.slice(0, 4);
      if (fs.length) h += '<div class="frames n' + fs.length + '">' + fs.map(function (f) { return frHTML(f); }).join("") + "</div>";
      // 그림 출처·쓰는 법 안내 문장은 두지 않는다(사용자 12-05 "부연설명이 들어가면 … 사이트의 세련미가 떨어진다")
      h += '<div class="fbar">';
      if (ytId) h += '<button class="watch" type="button" data-t="0">▶ PLAY THE MV</button>';
      h += '</div><div id="player"></div>';
    }

    // 작품 정보 + 본문
    h += '<div class="abody"><aside class="facts" aria-label="작품 정보"><h2>CREDITS</h2><dl>';
    if (w.event) h += "<div><dt>행사</dt><dd>" + esc(w.event) + "</dd></div>";
    (e.credits || []).forEach(function (c) { h += "<div><dt>" + esc(c.role) + "</dt><dd>" + esc(c.name) + "</dd></div>"; });
    h += "</dl>";
    // 주제: 머리에서 내린 칩을 여기 둔다. 누르면 전체 목록이 그 주제로 걸러진다
    if ((e.topics || []).length) h += '<p class="ftopics">' + e.topics.filter(function (tp) { return topicById[tp]; }).map(function (tp) { return '<a class="chip" href="archive.html?topic=' + esc(tp) + '">' + esc(topicById[tp].name) + "</a>"; }).join("") + "</p>";
    if (e.sources && e.sources.length) h += '<div class="src">' + e.sources.map(function (s) { return '<a class="ext" href="' + esc(safe(s.url)) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + "</a>"; }).join("") + "</div>";
    h += '</aside><div class="main">';
    // 요약: 무엇·왜 두 문장(lead) + 배경 문단(context, 본문 글자). 12-04 사용자 "요약설명 … 가독성이 좋지 않아. 특히 모바일에서 더"
    // 요지(thesis): 이 작품·자료가 왜 볼 만한지, 이 잡지의 판단 한 문단(사용자 12-06 "처음 보는 사람이 이해할 수 있는 본문 구조가 아니야").
    // 꼬리표·상자 없이 배경 다음 본문 문단으로 둔다. 'WHY · 이 글의 요지' 꼬리표는 보고서·슬라이드처럼 보였다(사용자 12-06 "매거진 사이트치고 너무 세련되지 못하고")
    if (e.lead) h += '<div class="intro"><p class="lead">' + txt(e.lead) + "</p>" + (e.context ? '<p class="ctx">' + txt(e.context) + "</p>" : "") +
      (e.thesis ? '<p class="ctx thesis">' + txt(e.thesis) + "</p>" : "") + "</div>";
    if (e.points && e.points.length) {
      h += '<div class="h"><b>POINTS</b><span>보는 점</span></div>';
      h += e.points.map(function (p, i) {
        var f = p.frame && fmap[p.frame];
        return '<section class="point"><h3><span class="n">' + String(i + 1).padStart(2, "0") + "</span>" + esc(p.title) + "</h3>" +
          (f ? "<figure>" + frHTML(f) + "<figcaption>" + esc(f.id + " · " + (f.alt || "")) + "</figcaption></figure>" : "") + shotsHTML(p.shots, ytId) + "<p>" + txt(p.body) + "</p></section>";
      }).join("");
    }
    if (e.timecodes && e.timecodes.length) {
      h += '<div class="h"><b>TIMECODE</b><span>확인 구간</span></div><ul class="tc">' + e.timecodes.map(function (tc) {
        var lab = tc.start + (tc.end ? "–" + tc.end : "");
        // 구간 이름은 설명 위 한 줄. 장면 그림마다 ▶ 시각 단추가 있으니 왼쪽 큰 재생 단추는 뺐다(12-04 사용자 "자리만 차지").
        // 장면 그림이 없는 구간(보는 점에 그림이 있는 곳 등)만 구간 이름이 작은 재생 단추가 된다
        var hasShots = !!(tc.shots && tc.shots.length);
        var head = hasShots ? "<span>" + esc(lab) + "</span>"
          : ytId ? '<button type="button" data-t="' + secs(tc.start) + '" aria-label="' + esc(lab) + ' 재생">▶ ' + esc(lab) + "</button>"
          : '<a class="lab" href="' + esc(safe(w.url)) + '">' + esc(lab) + "</a>";
        // 같은 구간을 보는 점이 이미 그림으로 보여 주면 그림을 다시 싣지 않고 그 자리를 알린다(같은 그림 두 번 금지)
        var see = tc.see_point ? '<p class="see">장면 그림은 위 보는 점 ' + pad2(tc.see_point) + "에 있습니다.</p>" : "";
        return '<li><p class="rng">' + head + '</p><div class="tcb"><p>' + txt(tc.note) + "</p>" + see + shotsHTML(tc.shots, ytId) + "</div></li>";
      }).join("") + "</ul>";
    }
    // 제작진 발언: 찾은 것이 있을 때만 VOICES 구역.
    // 대조 기록(checked·credit_check·maker_said_note)은 글을 쓰는 AI와 편집자용이라 독자 화면에 내지 않는다(12-04 사용자
    // "FACT CHECK … 본문을 쓰는 LLM에게 필요한거지 … 독자들에게 필요하진 않아"). 2026-12-24부터 공개 파일에도 싣지 않는다(PRIVATE_KEYS)
    var said = !!(e.maker_said && e.maker_said.length);
    // said_from: 발언 출처를 구역 머리에 한 줄로(발언마다 '(… 요약)' 꼬리표를 붙이지 않게)
    if (said) h += '<div class="h"><b>VOICES</b><span>제작진이 밝힌 것</span></div>' + (e.said_from ? '<p class="snote">' + txt(e.said_from) + "</p>" : "") + '<ul class="said">' + e.maker_said.map(function (s) { return "<li>" + txt(s.text) + "<small>" + esc(s.who || "") + "</small></li>"; }).join("") + "</ul>";
    // 가져올 점은 문장 하나, 또는 {text, pics}: 공간·순서를 말하는 항목에만 칸별 설명 그림을 붙인다(12-04 사용자, A안 어두운 바탕). 그림 안에는 글자가 없고 설명은 칸마다 캡션
    if (e.takeaways && e.takeaways.length) h += '<div class="h"><b>TAKEAWAYS</b><span>작업에 가져올 점</span></div><ol class="take">' + e.takeaways.map(function (x) {
      var o = typeof x === "string" ? { text: x } : (x || {});
      var pics = (o.pics || []).filter(function (p) { return p && p.src; });
      return "<li><div><p>" + txt(o.text) + "</p>" + (pics.length ? '<div class="tpics n' + pics.length + '">' + pics.map(function (p) {
        return '<figure><a href="' + esc(img(p.src)) + '" target="_blank" rel="noopener"><img loading="lazy" src="' + esc(img(p.src)) + '" alt="' + esc(p.alt || "") + '"></a>' + (p.cap ? "<figcaption>" + txt(p.cap) + "</figcaption>" : "") + "</figure>";
      }).join("") + "</div>" : "") + "</div></li>";
    }).join("") + "</ol>";
    h += "</div></div>";

    // 이어 읽기: 같은 주제가 많이 겹치는 글 → 같은 호 → 최근 호 순으로 최대 12편. 가로로 넘긴다
    var rel = D.entries.filter(function (x) { return x.kind === "article" && x !== e; }).map(function (x, k) {
      var s = (x.topics || []).filter(function (tp) { return (e.topics || []).indexOf(tp) > -1; }).length * 2 + (x.issue && x.issue === e.issue ? 1 : 0);
      return { x: x, s: s, d: edate(x), k: k };
    }).sort(function (a, b) { return b.s - a.s || (a.d === b.d ? a.k - b.k : (a.d < b.d ? 1 : -1)); }).slice(0, 12);
    if (rel.length) h += '<section class="sec nextread"><div class="sh"><small class="lab">NEXT READ</small><h2>이어 읽기</h2><div class="rhead"><p class="rcount" aria-hidden="true"></p>' + railBtns("이어 읽을 글") + "</div></div>" +
      railHTML(rel.map(function (o) { return cardHTML(o.x); }).join(""), "이어 읽을 글") + "</section>";
    h += "</div>";
    main.innerHTML = h;
    initRails(main);

    // 작품 정보 상자(PC에서 따라 내려옴): 화면보다 길면 아랫부분이 글 끝에서야 보였다(12-04).
    // 긴 상자는 붙는 위치를 위로 올려, 따라 내려올 때 아랫단이 화면 안에 걸리게 한다
    var facts = main.querySelector(".facts");
    if (facts) {
      var fitFacts = function () {
        var vh = window.innerHeight, fh = facts.offsetHeight;
        facts.style.setProperty("--ftop", (fh + 48 > vh ? vh - fh - 24 : 24) + "px");
      };
      fitFacts();
      window.addEventListener("resize", fitFacts);
      if (window.ResizeObserver) new ResizeObserver(fitFacts).observe(facts);
    }

    // 영상: 누를 때만 불러온다(처음부터 유튜브를 띄우지 않음).
    // 처음 한 번만 플레이어를 만들고 소리 끈 채 시작한다(앞 광고가 큰 소리로 터지지 않게, 12-04 사용자).
    // 그다음 시각 단추는 플레이어를 다시 만들지 않고 시각만 옮긴다: 광고가 단추마다 다시 붙지 않고, 독자가 켠 소리도 그대로
    var YT = "https://www.youtube-nocookie.com";
    each("[data-t]", function (b) {
      b.addEventListener("click", function () {
        var p = document.getElementById("player");
        if (!p) return;
        var t = +b.dataset.t || 0, f = p.querySelector("iframe");
        if (f && f.contentWindow) {
          ["seekTo", "playVideo"].forEach(function (fn) {
            f.contentWindow.postMessage(JSON.stringify({ event: "command", func: fn, args: fn === "seekTo" ? [t, true] : [] }), YT);
          });
        } else {
          p.className = "player";
          p.innerHTML = '<iframe title="' + esc(e.title) + ' 영상" src="' + YT + "/embed/" + esc(ytId) + "?start=" + t + "&autoplay=1&mute=1&rel=0&playsinline=1&enablejsapi=1&origin=" + encodeURIComponent(location.origin) + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
        }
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
    // 필터는 접어 두고(고른 것만 칩으로), 글을 먼저 보이게 한다. 주제·분류·호로 들어오면 그 이름이 머리 제목이 된다
    var LAB = { kind: "TYPE", section: "SECTION", topic: "TOPIC", issue: "ISSUE" };
    // TYPE: 주간 글(호에 실린 본문) / B-SIDE(written이 있는 글: issue 없는 글과 옛 링크를 글로 바꾼 것, 주소 값은 옛 그대로 study) / 링크. 옛 주소의 kind=article(본문 전체)도 읽는다
    function kindOk(e) {
      if (!st.kind) return true;
      if (st.kind === "link") return e.kind === "link";
      if (e.kind !== "article") return false;
      return st.kind === "weekly" ? !e.written : st.kind === "study" ? !!e.written : true;
    }
    function label(key, v) {
      if (key === "kind") return { weekly: "주간 글", study: "B-SIDE", article: "본문 글", link: "링크" }[v] || v;
      if (key === "section") return sec(v).name;
      if (key === "topic") return topicById[v] ? topicById[v].name : v;
      if (key === "issue") { var i = issueById[v]; return i ? (i.date ? dot(i.date) : i.label) : v; }
      return v;
    }
    var h = '<div class="wrap"><header class="page-head" id="ahead"></header>';
    h += '<div class="sbar"><label class="sfield"><input class="search" type="search" placeholder="제목·제작자·크레딧 이름" value="' + esc(st.text) + '" aria-label="검색"></label>' +
      '<button class="ftoggle" type="button" aria-expanded="false" aria-controls="fpanel">FILTER<small>필터</small><b class="fnum"></b>' + svg("m6 9 6 6 6-6") + "</button></div>";
    h += '<div class="afs" id="afs"></div>';
    h += '<div class="filters" id="fpanel" hidden>';
    h += group("TYPE", "kind", [["weekly", "WEEKLY", "주간 글"], ["study", "B-SIDE", "막간"], ["link", "LINK", "링크"]]);
    h += group("SECTION", "section", D.sections.map(function (s) { return [s.id, s.en, s.name]; }));
    h += group("TOPIC", "topic", D.topics.filter(function (t) { return !t.group; }).map(function (t) { return [t.id, t.en, t.name]; }));
    if (D.topics.some(function (t) { return t.group === "ai"; }))   // AI 묶음은 따로 한 줄(같은 주제 거르기를 씀)
      h += group("AI", "topic", D.topics.filter(function (t) { return t.group === "ai"; }).map(function (t) { return [t.id, t.en, t.name]; }));
    // 호는 매주 늘어나므로 단추 대신 고르기 상자로
    h += '<div class="line"><span class="lab">ISSUE</span><select class="isel" aria-label="호 고르기"><option value="">ALL · 모든 호</option>' +
      issues.map(function (i) { return '<option value="' + esc(i.id) + '"' + (st.issue === i.id ? " selected" : "") + ">" + esc(i.date ? dot(i.date) : i.label) + "</option>"; }).join("") + "</select></div>";
    h += '</div><p class="count" id="count"></p><div id="list"></div></div>';
    document.getElementById("main").innerHTML = h;
    var panel = document.getElementById("fpanel"), tog = document.querySelector(".ftoggle");

    function hay(e) { return [e.title, e.title_ko, e.deck, e.maker, e.note, e.lead].concat((e.credits || []).map(function (c) { return c.name; })).join(" ").toLowerCase(); }
    function head() {
      var g, en, ko, p;
      if (st.topic && topicById[st.topic]) { g = topicById[st.topic]; en = g.en || g.name; ko = g.name; p = g.hint; }
      else if (st.section && sectionById[st.section]) { g = sectionById[st.section]; en = g.en; ko = g.name; p = g.hint; }
      else if (st.issue && issueById[st.issue]) { g = issueById[st.issue]; en = "ISSUE"; ko = (g.date ? dot(g.date) : g.label) + " 호"; p = g.note; }
      else if (st.kind === "study") { en = "B-SIDE"; ko = "B-SIDE"; p = "주간 호 바깥에서 따로 내는 글입니다. 옛 링크 추천을 원문까지 읽고 다시 쓴 글도 여기에 모입니다."; }
      else { en = "ALL ENTRIES"; ko = "전체 목록"; p = "지금까지 실린 글을 한곳에서 찾습니다."; }
      document.getElementById("ahead").innerHTML = '<small class="lab">' + esc(en) + "</small><h1>" + esc(ko) + "</h1>" + (p ? "<p>" + txt(p) + "</p>" : "");
      document.title = ko + " · " + D.site.name;
    }
    function chipsBar() {
      var keys = ["topic", "section", "issue", "kind"].filter(function (k) { return st[k]; });
      var n = keys.length + (st.text.trim() ? 1 : 0);
      document.querySelector(".fnum").textContent = n ? n : "";
      var b = keys.map(function (k) { return '<button type="button" data-k="' + k + '" aria-label="' + esc(label(k, st[k])) + ' 필터 빼기"><small>' + LAB[k] + "</small>" + esc(label(k, st[k])) + "<i>×</i></button>"; });
      if (st.text.trim()) b.push('<button type="button" data-k="text" aria-label="검색어 지우기"><small>SEARCH</small>' + esc(st.text.trim()) + "<i>×</i></button>");
      if (n > 1) b.push('<button type="button" class="clear" data-k="*">모두 지우기</button>');
      document.getElementById("afs").innerHTML = b.join("");
    }
    function sync() {
      each(".filters .tabs", function (g) { each("button", function (x) { x.setAttribute("aria-pressed", String(x.dataset.v === st[g.dataset.key])); }, g); });
      document.querySelector(".isel").value = st.issue;
    }
    // 글이 많아지면 24편씩 끊어 보이고 '더 보기'로 잇는다
    var PAGE = 24, limit = Math.max(PAGE, POS.saved.more || 0);
    function draw(keep) {
      if (!keep) limit = PAGE;
      POS.extra.more = limit;
      var t = st.text.trim().toLowerCase();
      var out = D.entries.filter(function (e) {
        return kindOk(e) && (!st.section || e.section === st.section) &&
          (!st.topic || (e.topics || []).indexOf(st.topic) > -1) && (!st.issue || e.issue === st.issue) && (!t || hay(e).indexOf(t) > -1);
      }).sort(function (a, b) {
        var da = edate(a), db = edate(b);
        // 같은 날짜면 글 먼저, 그다음 entries 순서(둘 다 글일 때 -1만 돌려주면 정렬이 흔들린다)
        if (da !== db) return da < db ? 1 : -1;
        return ((b.kind === "article") - (a.kind === "article")) || (D.entries.indexOf(a) - D.entries.indexOf(b));
      });
      var arts = out.filter(function (e) { return e.kind === "article"; }), links = out.filter(function (e) { return e.kind !== "article"; });
      head(); chipsBar();
      document.getElementById("count").textContent = nArt(arts.length) + (links.length ? " · " + nLink(links.length) : "");
      var l = "";
      if (arts.length) l += '<div class="posters">' + arts.slice(0, limit).map(function (e) { return cardHTML(e, 0, false, true); }).join("") + "</div>";
      if (arts.length > limit) l += '<p class="more"><button type="button">MORE<small>' + (arts.length - limit) + "편 더 보기</small></button></p>";
      if (links.length) l += '<div class="links"><p class="links-h"><b>LINKS</b>아직 본문 글로 바꾸지 않은 링크 · 바깥 원문으로 갑니다</p><ul>' + links.map(liHTML).join("") + "</ul></div>";
      document.getElementById("list").innerHTML = l || '<p class="empty">맞는 글이 없습니다. 위의 필터 칩을 지워 보세요.</p>';
      var p = new URLSearchParams();
      Object.keys(st).forEach(function (k) { if (st[k]) p.set(k === "text" ? "q" : k, st[k]); });
      history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
    }
    tog.addEventListener("click", function () {
      var open = tog.getAttribute("aria-expanded") !== "true";
      tog.setAttribute("aria-expanded", String(open)); panel.hidden = !open; POS.extra.open = open;
    });
    if (POS.saved.open) { tog.setAttribute("aria-expanded", "true"); panel.hidden = false; POS.extra.open = true; }
    each(".filters .tabs", function (g) {
      g.addEventListener("click", function (ev) {
        var b = ev.target.closest("button"); if (!b) return;
        // 이미 켜진 태그를 다시 누르면 끈다(ALL로 돌아감, 위 칩도 사라짐)
        var k = g.dataset.key;
        st[k] = (b.dataset.v && st[k] === b.dataset.v) ? "" : b.dataset.v; sync(); draw();
      });
    });
    document.getElementById("afs").addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      var k = b.dataset.k;
      if (k === "*") { Object.keys(st).forEach(function (x) { st[x] = ""; }); }
      else st[k] = "";
      if (k === "text" || k === "*") document.querySelector(".search").value = "";
      sync(); draw();
    });
    document.querySelector(".search").addEventListener("input", function (ev) { st.text = ev.target.value; draw(); });
    document.querySelector(".isel").addEventListener("change", function (ev) { st.issue = ev.target.value; draw(); });
    document.getElementById("list").addEventListener("click", function (ev) {
      if (ev.target.closest(".more button")) { limit += PAGE; draw(true); }
    });
    draw(true);
  }

  /* ---------- 점검 ---------- */
  function lum(hex) {
    var c = [1, 3, 5].map(function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function check() {
    var out = [], ids = {}, seen = {}, links = [];
    function bad(e, m) { out.push(["bad", (e ? e.id + ": " : "") + m]); }
    // 목록·본문 나누기(EDITING 1절): 본문 칸은 data/a/<글id>.json에만. 목록 파일에 있으면 첫 화면·목록이 다시 무거워진다
    LIST_BODY.forEach(function (m) { out.push(["bad", m[0] + ": 본문 칸 " + m[1].join("·") + "이 목록 파일(articles.json)에 있습니다. data/a/" + m[0] + ".json으로 옮깁니다"]); });
    BODY_MISS.forEach(function (m) { out.push(["bad", m[0] + ": " + m[1]]); });
    PAGE_MISS.forEach(function (id) { out.push(["bad", id + ": 공유 쪽 a/" + id + ".html이 없습니다. 저장소 맨 위에서 python tools/pages.py"]); });
    // 같은 영상·원문을 두 번 추천하지 않게: 유튜브는 영상 ID, 그 밖은 주소(앞 https://www.·끝 /·# 뒤 제외)로 견준다
    function srcKey(u) {
      if (!u) return "";
      var m = /(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/)([\w-]{11})/.exec(u);
      return m ? "yt:" + m[1] : u.replace(/^https?:\/\/(www\.)?/i, "").replace(/#.*$/, "").replace(/\/$/, "").toLowerCase();
    }
    D.entries.forEach(function (e) {
      if (ids[e.id]) bad(e, "id가 겹칩니다"); ids[e.id] = 1;
      var pk = PRIVATE_KEYS.filter(function (k) { return k in e; });
      if (pk.length) bad(e, "작업 기록 칸 " + pk.join("·") + "이 공개 파일에 있습니다. 공개 파일에서 빼고 작업실 기록에 둡니다");
      var w = e.work || {}, mine = {};
      (e.kind === "link" ? [e.url] : [w.youtube ? "https://youtu.be/" + w.youtube : "", w.url]).forEach(function (u) {
        var k = srcKey(u);
        if (!k || mine[k]) return; mine[k] = 1;
        if (seen[k]) bad(e, "'" + seen[k] + "'와 같은 원문입니다(영상 ID·주소 기준). 이미 추천한 것이면 새로 넣은 쪽을 뺍니다"); else seen[k] = e.id;
      });
      var urls = [e.url, w.url, e.thumb].concat((e.sources || []).map(function (x) { return x.url; }), (e.frames || []).map(function (f) { return f.src; }));
      urls.forEach(function (u) { if (u && !isYt(u) && safe(u) === "#") bad(e, "주소 '" + u + "'는 https:// 이나 사이트 안 주소가 아닙니다(화면에서는 막힘)"); });
      if (w.youtube && !/^[\w-]{11}$/.test(w.youtube)) bad(e, "work.youtube '" + w.youtube + "'가 유튜브 영상 ID(11자) 꼴이 아닙니다");
      // 주간 글은 실린 호 id. B-SIDE 글은 issue를 비우고 written(쓴 날짜)을 적는다
      if (e.issue) { if (!issueById[e.issue]) bad(e, "issue '" + e.issue + "'가 issues 목록에 없습니다"); }
      else if (!(e.kind === "article" && e.written)) bad(e, "issue가 비어 있습니다. 주간 글은 실린 호 id를, B-SIDE 글은 issue를 비우고 written(쓴 날짜)을 적습니다");
      if (e.written && !/^\d{4}-\d{2}-\d{2}$/.test(e.written)) bad(e, "written '" + e.written + "'는 2026-12-11처럼 YYYY-MM-DD로 적습니다");
      if (!sectionById[e.section]) bad(e, "section '" + e.section + "'가 sections 목록에 없습니다");
      (e.topics || []).forEach(function (t) { if (!topicById[t]) bad(e, "topic '" + t + "'가 topics 목록에 없습니다"); });
      // AI 묶음은 글마다 0~1개, 주제(무엇을 보는 글인가)는 따로 1~3개(EDITING 3절)
      if ((e.topics || []).filter(function (t) { return topicById[t] && topicById[t].group === "ai"; }).length > 1) bad(e, "AI 묶음 주제(ai-…)는 한 글에 하나만 답니다");
      if (/[぀-ヿ]/.test(e.title) && !e.title_ko) bad(e, "일본어 제목에 한국어 뜻(title_ko)이 없습니다");
      if (e.accent && !/^#[0-9a-fA-F]{6}$/.test(e.accent)) bad(e, "accent는 #RRGGBB 형식이어야 합니다");
      else if (e.accent) {
        // 밤 바탕 위 강조색이라 밝기(상대 휘도)가 낮으면 태그 글자·외곽선이 묻힌다
        var L = lum(e.accent);
        if (L < 0.08) bad(e, "accent " + e.accent + "가 너무 어둡습니다(밝기 " + L.toFixed(2) + ", 0.2 이상 권장)");
        else if (L < 0.18) out.push(["", e.id + ": accent " + e.accent + "가 조금 어둡습니다(밝기 " + L.toFixed(2) + ", 0.2 이상 권장)"]);
      }
      // 링크 추천은 2026-12-04부터 새로 만들지 않는다. 옛 링크 → 글 전환은 3편에서 멈추고 남은 것은 링크로 둔다(사용자 12-04, EDITING 4절)
      if (e.kind === "link") { links.push(e.id + (e.url ? "" : "(주소 없음)")); return; }
      if (!e.accent) out.push(["", e.id + ": accent(강조색) 없음 — 분류 기본색을 씁니다"]);
      ["title", "deck", "maker", "lead", "thumb"].forEach(function (k) { if (!e[k]) bad(e, k + " 비어 있음"); });
      [e.thumb].concat((e.frames || []).map(function (fr) { return fr.src; })).forEach(function (src) {
        if (src && src.charAt(0) === "/") bad(e, src + ": 그림은 앞에 / 없이 media/파일명 으로 적습니다");
      });
      if (!e.work || !e.work.url) bad(e, "work.url(원문·공식 영상 주소) 없음");
      if (!(e.credits || []).length) bad(e, "credits 없음");
      if ((e.frames || []).length < (e.section === "mv" ? 3 : 1)) bad(e, "frames가 모자랍니다(MV는 3장 이상)");
      if ((e.points || []).length < 2 && e.section === "mv") bad(e, "보는 점(points)이 2개보다 적습니다");
      (e.points || []).forEach(function (p) { if (p.frame && !(e.frames || []).some(function (f) { return f.id === p.frame; })) bad(e, "points의 frame '" + p.frame + "'가 frames에 없습니다"); });
      // 장면 그림(shots): 확인 구간마다, 그림 없는 보는 점마다 붙인다(EDITING '장면 그림'). 그림은 사이트 안 media/shots/에만
      function shotCheck(list, where) {
        (list || []).forEach(function (s) {
          if (!s.src || !/^media\/shots\//.test(s.src)) bad(e, where + "의 shots src '" + (s.src || "") + "'는 media/shots/<글id>/파일 로 적습니다");
          if (!s.alt) bad(e, where + "의 shots에 alt(장면 설명)가 없습니다");
          if (!/^\d{1,2}:\d{2}$/.test(s.t || "")) bad(e, where + "의 shots t '" + (s.t || "") + "'는 2:06처럼 적습니다");
        });
      }
      (e.points || []).forEach(function (p, i) {
        shotCheck(p.shots, "보는 점 " + pad2(i + 1));
        if (!p.frame && !(p.shots || []).length) out.push(["", e.id + ": 보는 점 " + pad2(i + 1) + "에 그림(frame)도 장면 그림(shots)도 없습니다"]);
      });
      (e.timecodes || []).forEach(function (tc) {
        shotCheck(tc.shots, "확인 구간 " + tc.start);
        if (tc.see_point && !(e.points || [])[tc.see_point - 1]) bad(e, "확인 구간 " + tc.start + "의 see_point " + tc.see_point + "번 보는 점이 없습니다");
        if (!(tc.shots || []).length && !tc.see_point) out.push(["", e.id + ": 확인 구간 " + tc.start + "에 장면 그림(shots)이 없습니다"]);
      });
      // 독자 글 흐름(EDITING 6절 머리): 12-05 이후 글만 본다. 12-04까지 실린 14편은 그대로 두기로 했다(사용자 12-04 "다 고치지 말고 그냥 다음부터")
      if (edate(e) > "2026-12-04") {
        if ((e.lead || "").length > 130) out.push(["", e.id + ": 요약(lead)이 " + e.lead.length + "자입니다. 무엇·왜 두 문장(100자 안팎)으로 줄이고 배경은 context로"]);
        // 영상 내용 소개(EDITING 6절, 사용자 12-04 "뮤비가 무슨 내용인지도 모르는데 기술 설명부터 들어가니까 이해가 안가더라고")
        if (e.work && e.work.youtube && !(e.context || "").trim()) out.push(["", e.id + ": 영상이 무슨 내용인지(곡의 쓰임·화면에서 일어나는 일) 소개하는 context가 없습니다"]);
        var body = [e.lead, e.context].concat((e.points || []).map(function (p) { return p.body; }), (e.timecodes || []).map(function (t) { return t.note; }), (e.takeaways || []).map(function (x) { return typeof x === "string" ? x : (x && x.text) || ""; })).join("\n");
        if (/(^|[^A-Za-z0-9])F[1-4](?![0-9])/.test(body)) out.push(["", e.id + ": 본문이 그림을 번호(F1~F4)로 부릅니다. '위 그림', '이 장면'처럼 씁니다"]);
        var how = body.match(/2초 간격|정지 화면으로|설명란을 보면|이 글은 그중|대조\)|아닙니다\)/);
        if (how) out.push(["", e.id + ": 본문에 작업 경위 말('" + how[0] + "')이 있습니다. checked로 옮깁니다"]);
        // 보는 점이 시각을 늘어놓기만 하면 요점이 안 보인다(EDITING 6절 '결론을 먼저', 12-06 슬롯바운드 보는 점 3에 시각 7개)
        (e.points || []).forEach(function (p, i) {
          var n = ((p.body || "").match(/\b\d{1,2}:\d{2}\b/g) || []).length;
          if (n >= 5) out.push(["", e.id + ": 보는 점 " + pad2(i + 1) + "에 시각이 " + n + "개 늘어서 있습니다. 요점 한 문장을 먼저 쓰고 시각은 그 요점에 필요한 것만"]);
        });
      }
      // 요지(EDITING 3·6절): 12-06 이후 글은 필수. 이 글이 말하려는 것이 없으면 보는 점이 묘사 나열이 된다(사용자 12-06)
      if (edate(e) >= "2026-12-06" && !(e.thesis || "").trim()) bad(e, "요지(thesis)가 없습니다. 이 작품·자료에서 무엇이 왜 볼 만한지 한 문단을 씁니다");
      // 틀이 된 글(EDITING 6절 '틀이 되지 않게', 사용자 12-06 "AI문체 티가 너무 나네"): 12-06 이후 글만 참고 줄로
      if (edate(e) >= "2026-12-06") {
        var pts = e.points || [];
        var said = /따르면|밝혔|밝힌다|밝힙니다|전했|소개한다|소개합니다|공개했|공개한다|공개합니다/g;
        pts.forEach(function (p, i) {
          var tl = (p.title || "").trim();
          if (/[.。]$|(니다|한다|된다|준다|있다)$/.test(tl)) out.push(["", e.id + ": 보는 점 " + pad2(i + 1) + " 제목이 완결 문장입니다('" + tl + "'). 무엇을 보는 대목인지 짧은 구로"]);
          var ns = ((p.body || "").match(said) || []).length;
          if (ns >= 2) out.push(["", e.id + ": 보는 점 " + pad2(i + 1) + "에 출처 말('따르면·밝혔·소개' 등)이 " + ns + "번입니다. 한 번 이하로, 제작진 말은 VOICES로"]);
        });
        var prose = [e.lead, e.context, e.thesis].concat(pts.map(function (p) { return p.body; }), (e.takeaways || []).map(function (x) { return typeof x === "string" ? x : (x && x.text) || ""; })).join(" ");
        var rd = (prose.match(/읽힌다|읽힙니다/g) || []).length;
        if (rd >= 2) out.push(["", e.id + ": '~로 읽힌다'가 " + rd + "번입니다. 문단 맺음을 같은 문형으로 되풀이하지 않습니다"]);
        var hap = (prose.match(/니다[.?!]/g) || []).length;
        if (hap >= 3) out.push(["", e.id + ": '-습니다' 문장이 " + hap + "개입니다. 12-06 이후 글은 '-다'체로"]);
      }
      // 이름표 칸에는 이름·값만(EDITING 6절, 사용자 12-05 "부연설명이 들어가면 좀 짜쳐지거든"): 제목 번역 뒤 ' · 풀이', 발언자 '(… 요약)' 꼬리표
      if (edate(e) > "2026-12-04" && / · /.test(e.title_ko || "")) out.push(["", e.id + ": 제목 번역(title_ko)에 덧붙임이 있습니다('" + e.title_ko + "'). 뜻을 되풀이하는 풀이면 빼고, 줄임말·말장난 같은 언어 정보면 둡니다"]);
      // 일본어 이름의 한글 표기는 국내 관행(EDITING 6절, 사용자 12-05 "하츠네 미쿠를 '하쓰네 미쿠' 라고 적는거보고 좀 충격")
      var jw = JSON.stringify(e).match(/[가-힣]쓰[네시키코카타토]|하쓰네/);
      if (jw) out.push(["", e.id + ": 일본어 이름이 외래어 표기법 꼴('" + jw[0] + "')로 보입니다. 국내에서 쓰는 표기(츠, 첫소리 카·타·토)로"]);
      // 인물은 생김새가 아니라 공식 이름으로(EDITING 6절). 실린 글은 모두 고쳤으니 전부 본다
      var look = JSON.stringify(e).match(/(?:[가-힣]+ 머리|금발|은발|흑발|백발) (?:멤버|인물|캐릭터|소녀|소년)/);
      if (look) out.push(["", e.id + ": 인물을 생김새('" + look[0] + "')로 부릅니다. 공식 자료로 누구인지 확인되면 이름으로, 안 되면 '인물'로"]);
      (e.maker_said || []).forEach(function (m) { if (/\((?:[^()]*)(?:요약|정리|번역)\)$/.test(m.who || "")) out.push(["", e.id + ": 발언자 이름표에 출처 꼬리표가 있습니다('" + m.who + "'). 출처는 said_from 한 줄로"]); });
      if (!(e.takeaways || []).length) bad(e, "takeaways 없음");
      // 가져올 점 그림(EDITING 5절 '가져올 점 그림'): {text, pics:[{src, alt, cap}]}, 그림은 media/take/<글id>/에만
      (e.takeaways || []).forEach(function (x, i) {
        var where = "가져올 점 " + pad2(i + 1);
        if (typeof x === "string") return;
        if (!x || typeof x !== "object" || !x.text) { bad(e, where + "은 문장이거나 {\"text\": …, \"pics\": […]} 꼴로 적습니다(text 없음)"); return; }
        var pics = x.pics || [];
        if (!Array.isArray(pics)) { bad(e, where + "의 pics는 목록([…])으로 적습니다"); return; }
        if (pics.length > 4) out.push(["", e.id + ": " + where + "의 그림이 " + pics.length + "칸입니다. 4칸 안으로 줄입니다"]);
        pics.forEach(function (p, k) {
          var w2 = where + " 그림 " + (k + 1);
          if (!p || !p.src || !/^media\/take\//.test(p.src)) bad(e, w2 + "의 src '" + ((p && p.src) || "") + "'는 media/take/<글id>/파일 로 적습니다");
          if (!p || !p.alt) bad(e, w2 + "에 alt(그림에 보이는 것)가 없습니다");
          if (p && !p.cap) out.push(["", e.id + ": " + w2 + "에 캡션(cap)이 없습니다. 그림 안에 글자가 없으니 칸마다 무엇을 보는지 한 줄로"]);
        });
      });
      if (!(e.sources || []).length) bad(e, "sources 없음");
    });
    if (links.length) out.push(["", "옛 링크 " + links.length + "편은 링크로 둡니다(12-04 사용자: 글 전환은 3편에서 멈춤, 다시 시키면 이어서): " + links.join(", ")]);
    var latest = D.issues.filter(function (i) { return i.date; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0];
    if (latest && !D.entries.some(function (e) { return e.issue === latest.id && e.kind === "article"; }))
      out.push(["bad", "issue " + latest.id + ": 가장 최근 호에 본문 글이 없습니다. 첫 화면은 그 앞 호를 이번 호로 보여 줍니다"]);
    D.issues.forEach(function (i) {
      if (!i.cover) return;
      var c = byId[i.cover];
      if (!c) { out.push(["bad", "issue " + i.id + ": cover '" + i.cover + "' 글이 없습니다"]); return; }
      if (c.kind !== "article") out.push(["bad", "issue " + i.id + ": cover는 본문 글(kind article)이어야 합니다"]);
      if (i.hero && !(c.frames || []).some(function (f) { return f.id === i.hero; })) out.push(["bad", "issue " + i.id + ": hero '" + i.hero + "'가 표지 글의 frames에 없습니다"]);
      if (!(c.frames || []).some(function (f) { return isYt(f.src); })) out.push(["", "issue " + i.id + ": 표지 글에 유튜브 장면이 없어 첫 화면 배경이 흐린 그림으로 깔립니다. 가능하면 MV 글을 표지로"]);
    });
    var arts = D.entries.filter(function (e) { return e.kind === "article"; }).length;
    var h = '<div class="wrap"><header class="page-head"><span class="ghost" aria-hidden="true">EDITOR CHECK</span><h1>데이터 점검</h1><p>articles.json과 글마다의 본문 파일(data/a/)을 읽어 빠진 칸을 찾습니다. 빨간 줄이 0개여야 올립니다.</p></header>';
    h += '<p class="count">' + D.entries.length + " ENTRIES (ARTICLE " + arts + ") · 빨간 줄 " + out.filter(function (o) { return o[0] === "bad"; }).length + "개 · 참고 줄 " + out.filter(function (o) { return o[0] !== "bad"; }).length + "개</p>";
    h += '<ul class="check">' + (out.length ? out.map(function (o) { return '<li class="' + o[0] + '">' + esc(o[1]) + "</li>"; }).join("") : '<li class="ok">빠진 칸이 없습니다.</li>') + "</ul></div>";
    document.getElementById("main").innerHTML = h;
  }

  // 본문 칸은 글마다 data/a/<글id>.json에 따로 둔다(목록 파일이 해마다 수 MB로 커져 모든 쪽이 무거워지지 않게, 사용자 12-05 "네 추천대로").
  // 첫 화면·주제별·지난 호·전체 목록은 목록 파일만, 기사 쪽은 그 글 하나, 점검 쪽은 모든 글의 본문을 받아 목록 칸에 합친다
  // 이 줄은 제작 프로그램(작업실) 발행기가 그대로 읽는 계약이다: 이름을 바꾸거나 여러 줄로 나누지 않는다. 바꾸면 작업실에 알린다
  var BODY_KEYS = ["context", "thesis", "work", "sources", "points", "timecodes", "maker_said", "said_from", "takeaways"];
  // 작업 기록 칸: 공개 파일(목록·본문)에 싣지 않는다. 화면에 안 나와도 파일을 열면 읽힌다. 있으면 점검 쪽이 빨간 줄을 띄운다
  var PRIVATE_KEYS = ["maker_said_note", "checked", "credit_check"];
  var BODY_MISS = [], LIST_BODY = [], PAGE_MISS = [];
  // 점검 쪽: 글마다 공유 쪽(a/<글id>.html)이 있는지. 없으면 python tools/pages.py
  function checkPages(list) {
    return Promise.all(list.map(function (e) {
      return fetch("a/" + encodeURIComponent(e.id) + ".html", { method: "HEAD", cache: "no-cache" }).then(function (r) { if (!r.ok) PAGE_MISS.push(e.id); }, function () { PAGE_MISS.push(e.id); });
    }));
  }
  function loadBodies(list) {
    return Promise.all(list.map(function (e) {
      return fetch("data/a/" + encodeURIComponent(e.id) + ".json", { cache: "no-cache" }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }).then(function (b) {
        if (!b || b.id !== e.id) { BODY_MISS.push([e.id, "본문 파일 data/a/" + e.id + ".json의 id가 '" + (b && b.id) + "'입니다"]); return; }
        Object.keys(b).forEach(function (k) { if (k !== "id") e[k] = b[k]; });
      }).catch(function (err) { BODY_MISS.push([e.id, "본문 파일 data/a/" + e.id + ".json을 읽지 못했습니다(" + err.message + ")"]); });
    }));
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
    // 옛 주소(첫 화면 안의 #topics·#back)로 들어오면 새 쪽으로 보낸다
    if (page === "home" && /^#(topics|back)$/.test(location.hash)) { location.replace(location.hash === "#topics" ? "topics.html" : "issues.html"); return; }
    D.entries.forEach(function (e) {
      var k = BODY_KEYS.filter(function (x) { return e.kind === "article" && x in e; });
      if (k.length) LIST_BODY.push([e.id, k]);
    });
    var one = byId[artId()];
    var need = page === "check" ? D.entries.filter(function (e) { return e.kind === "article"; })
      : page === "article" && one && one.kind === "article" ? [one] : [];
    return Promise.all([loadBodies(need), page === "check" ? checkPages(need) : null]).then(draw);
  }).catch(function (err) {
    document.getElementById("main").innerHTML = '<div class="wrap page-head"><h1>불러오지 못했습니다</h1><p>글 목록(data/articles.json)을 읽지 못했습니다: ' + esc(err.message) + "<br>JSON 문법(쉼표·따옴표)을 먼저 확인하세요.</p></div>";
  });
  function draw() {
    chrome();
    ({ home: home, bside: bsidePage, topics: topicsPage, back: backPage, article: article, archive: archive, check: check })[page]();
    toTop();
    motion();
    // 주소의 #은 id로만 찾는다(이상한 # 값이 들어와도 화면 전체가 멈추지 않게)
    if (location.hash && typeof POS.saved.y !== "number") { var t = null; try { t = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (x) {} if (t) t.scrollIntoView(); }
    restorePos();
  }
})();
