"""기사마다 공유 미리보기가 붙은 쪽(a/<글id>.html)을 만든다.

기사 화면은 article.html 한 쪽이 스크립트로 그려서, 주소를 퍼 가면 카카오톡·X·인스타 미리보기가 모두
같은 사이트 그림으로 떴다. 이 쪽들은 article.html을 틀로 삼아 그 글의 제목·한 줄 소개·대표 그림을
미리보기 태그로 넣고, 화면은 article.html과 똑같이 그린다(<base href="../">로 사이트 맨 위 기준).

쓰는 법: 저장소 맨 위에서 `python tools/pages.py`. 글을 넣거나 제목·한 줄 소개·대표 그림을 바꾼 뒤마다 돌린다.
빠진 쪽은 check.html이 빨간 줄로 알린다.
"""
import html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://nukgam.github.io/frame-index/"


def image_url(src):
    m = re.fullmatch(r"yt:([\w-]{11}):(\w+)", src or "")
    if m:
        return "https://i.ytimg.com/vi/%s/%s.jpg" % (m.group(1), m.group(2))
    if src and src.startswith("https://"):
        return src
    if src and not re.match(r"^[a-z][\w+.-]*:|^//", src, re.I):
        return SITE + src.lstrip("/")
    return SITE + "media/og.jpg"


def page(tpl, e):
    a = html.escape
    ko = (e.get("title_ko") or "").split(" · ")[0]  # 번역만. ' · ' 뒤 언어 풀이는 공유 제목에 넣지 않는다
    title = e["title"] + (" (%s)" % ko if ko else "")
    desc = e.get("deck") or "주간 MV 상영관 · 게임 PV 제작 노트"
    url = SITE + "a/%s.html" % e["id"]
    s = tpl.replace("<head>\n", '<head>\n<base href="../">\n', 1)
    s = re.sub(r"<title>.*?</title>", "<title>%s · FRAME INDEX</title>" % a(title), s, count=1)
    s = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="%s">' % a(desc), s, count=1)
    s = re.sub(r'<meta property="og:type" content="[^"]*">', '<meta property="og:type" content="article">', s, count=1)
    s = re.sub(r'<meta property="og:title" content="[^"]*">', '<meta property="og:title" content="%s">' % a(title), s, count=1)
    s = re.sub(r'<meta property="og:description" content="[^"]*">', '<meta property="og:description" content="%s">' % a(desc), s, count=1)
    s = re.sub(r'<meta property="og:url" content="[^"]*">', '<meta property="og:url" content="%s">\n<link rel="canonical" href="%s">' % (url, url), s, count=1)
    img = image_url(e.get("thumb"))
    s = re.sub(r'<meta property="og:image" content="[^"]*">', '<meta property="og:image" content="%s">' % a(img), s, count=1)
    if not img.endswith("media/og.jpg"):  # 크기를 모르는 그림이면 크기 줄을 뺀다
        s = re.sub(r'<meta property="og:image:(width|height)" content="\d+">\n', "", s)
    s = s.replace('<body data-page="article">', '<body data-page="article" data-id="%s">' % a(e["id"]), 1)
    return s


def main():
    tpl = open(os.path.join(ROOT, "article.html"), encoding="utf-8").read()
    data = json.load(open(os.path.join(ROOT, "data", "articles.json"), encoding="utf-8"))
    out = os.path.join(ROOT, "a")
    os.makedirs(out, exist_ok=True)
    want = set()
    for e in data["entries"]:
        if e.get("kind") != "article":
            continue
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", e["id"]):
            sys.exit("글 id '%s'는 영문 소문자·숫자·- 로만 적습니다" % e["id"])
        name = e["id"] + ".html"
        want.add(name)
        with open(os.path.join(out, name), "w", encoding="utf-8", newline="\n") as f:
            f.write(page(tpl, e))
    gone = [n for n in os.listdir(out) if n.endswith(".html") and n not in want]
    for n in gone:
        os.remove(os.path.join(out, n))
    print("쪽 %d개 만듦%s" % (len(want), (", 없어진 글의 쪽 지움: " + ", ".join(gone)) if gone else ""))


if __name__ == "__main__":
    main()
