# FRAME INDEX 편집 지침 (GPT·Claude 공용)

> 이 문서는 FRAME INDEX 사이트에 매주 글을 채우는 GPT에게 주는 지침이다. 사이트의 틀(화면·디자인·스크립트)은 고정되어 있고, GPT는 **조사와 글쓰기만** 맡는다. 틀은 Claude가 고친다.
> 원본은 이 저장소다(2026-12-04 chatgpt.site에서 옮김, Claude 작성). 편집은 저장소 주인 계정으로만 한다: 사용자 본인, 그리고 사용자 PC에서 그 계정으로 일하는 GPT(Codex)와 Claude. 방문자는 읽기만 한다.

## 1. 파일 구성과 고칠 수 있는 범위

| 파일 | 하는 일 | GPT가 고치나 |
|---|---|---|
| `data/articles.json` | 모든 글·호·주제 목록 | **고친다 (유일한 작업 파일)** |
| `media/` | 직접 올리는 그림(강연 슬라이드, 스틸 등) | 그림을 더할 때만 |
| `EDITING.md` | 이 지침 | 고치지 않는다(바꿀 점은 사용자에게) |
| `index.html` `article.html` `archive.html` `check.html` | 첫 화면·기사·전체 목록·점검 화면의 빈 틀 | 고치지 않는다 |
| `assets/app.js` `assets/style.css` | 화면을 그리는 스크립트와 디자인 | 고치지 않는다 |
| `read/*.html` | 옛 주소(`/read/press-play.html` 등)를 새 주소로 넘겨 주는 파일 | 고치지 않는다 |

화면을 바꾸고 싶으면 사용자에게 알리고 Claude 쪽에서 고친다. 편집실 링크·편집 버튼을 독자 화면에 넣지 않는다.

## 2. 매주 순서

1. `issues` 배열 **맨 앞**에 새 호를 넣는다: `{"id":"2026-12-11","date":"2026-12-11","cover":"<표지 글 id>","hero":"F3","note":"이번 호를 한두 문장으로"}`
   - `cover` 글이 첫 화면 전체를 덮는 표지가 된다. 그림이 강한 MV를 고른다(강연 슬라이드만 있는 글은 표지로 약하다).
   - `hero`는 표지 배경으로 깔 프레임 id(F1~F4). 인물이 크고 글자가 적은 장면이 좋다. 비우면 F3, F3이 없으면 첫 프레임.
2. `entries`에 글을 넣는다. 본문 글은 `kind:"article"`, 바깥 원문만 소개하면 `kind:"link"`.
3. `site.updated`를 오늘 날짜로 바꾼다.
4. 내 컴퓨터에서 미리 본다: 저장소 폴더에서 `python -m http.server 8765` → http://127.0.0.1:8765/check.html 에서 **빨간 줄이 0개**인지 본다. 회색 참고 줄은 가능하면 줄인다.
5. 커밋하고 `main`에 push한다. 1~2분 뒤 사이트에 반영된다. 커밋 메일은 저장소 설정(`user.email` = GitHub noreply 주소)을 그대로 쓴다.

## 3. 본문 글(`kind:"article"`) 칸

| 칸 | 필수 | 쓰는 법 |
|---|---|---|
| `id` | ● | 영문 소문자·하이픈. 주소가 된다(`article.html?id=...`). 한 번 정하면 바꾸지 않는다 |
| `issue` | ● | 실린 호의 `id` |
| `accent` | 권장 | 이 글의 강조색 `#RRGGBB`. 대표 그림에서 가장 눈에 띄는 색 하나를 고른다(예: 분홍 리본이 주인공이면 `#ff3b5f`). 카드 번호·태그·보는 점 그림자·기사 머리에 쓰인다. 비우면 분류 기본색(MV 분홍 / 제작 노트 청록). 어두운 바탕 위에 쓰이므로 너무 어두운 색은 피한다 |
| `section` | ● | `mv`(MV 상영관: 완성 MV를 장면 단위로) / `note`(제작 노트: 강연·인터뷰·제작 공개 자료) |
| `topics` | ● | 아래 주제 id 중 1~3개 |
| `title` | ● | 원제 그대로 |
| `title_ko` | 일본어 제목이면 ● | 한국어 뜻. 확실하지 않으면 `"… · 뜻 확인 필요"` |
| `deck` | ● | 한 줄 부제. 무엇을 보는 글인지 |
| `maker` | ● | 아티스트·스튜디오·매체. 일본 이름은 `悠針れい (유바리 레이)`처럼 읽는 법을 괄호로 |
| `thumb` | ● | 목록에 쓸 그림 1장(아래 그림 규칙) |
| `work` | ● | `format`(오리지널곡 MV, 강연 취재 기사 등), `released`, `length`, `event`, `url`, `youtube`(유튜브 영상 id. 있으면 기사에서 바로 재생됨) |
| `credits` | ● | `{"role":"영상","name":"U"}` 목록. **공식 출처에 있는 이름만** |
| `credit_check` | ● | 크레딧을 어디와 대조했는지, 날짜 포함 |
| `lead` | ● | 2~4문장. 이 작품이 무엇이고 왜 볼 만한지 |
| `frames` | ● | 그림 목록. MV는 3~4장, 제작 노트는 1장 이상 |
| `points` | ● | "보는 점". MV는 2개 이상. `frame`에 frames의 id(F1…)를 적으면 그 그림이 붙는다 |
| `timecodes` | MV면 권장 | `{"start":"0:54","end":"1:10","note":"…"}`. 기사에서 그 시점부터 재생된다 |
| `maker_said` | 찾으면 | 제작진이 밝힌 것. `{"text":"…","who":"이름 또는 '강연 내용 (CGWORLD 요약)'"}` |
| `maker_said_note` | 못 찾으면 ● | 찾지 못했다는 사실과 날짜. `maker_said`와 둘 중 하나는 반드시 |
| `takeaways` | ● | "작업에 가져올 점" 2~3개. 사용자는 After Effects로 MV·PV를 만드는 모션그래픽 디자이너다 |
| `sources` | ● | `{"label":"공식 MV (YouTube)","url":"…","type":"공식"}`. type은 공식/취재/인터뷰 |
| `checked` | ● | `done`: 무엇을 대조했는지 / `not`: 확인하지 못한 것. 못 한 것을 숨기지 않는다 |

**주제 id:** `type` 타이포그래피 · `composition` 구도 · `color` 색과 빛 · `layout` 카메라·레이아웃 · `texture` 효과·질감 · `process` 제작 과정. 새 주제가 필요하면 `topics`에 더하기 전에 사용자에게 묻는다.

`topics`와 `sections` 목록의 `en` 칸(TYPOGRAPHY, MV THEATER 등)은 화면의 큰 영문 레터링에 쓰인다. 고치지 않는다.

## 4. 링크 추천(`kind:"link"`) 칸

`id`, `issue`, `section`, `title`, `title_ko`(일본어면), `maker`, `url`, `note`. **`note`에는 왜 볼 만한지 한 줄**을 쓴다(예: "16초 안에 거대 메카가 변형되는 컷을 원화 단계부터 공개"). 주소를 모르면 `url`은 비우고 `note`에 "링크 없음"이라고 적는다.

## 5. 그림 규칙

- **유튜브 MV:** 그림 파일을 올리지 말고 `yt:<영상id>:<이름>`으로 적는다. 이름은 `maxresdefault`(공식 썸네일), `maxres1` `maxres2` `maxres3`(유튜브가 영상 1/4·1/2·3/4 근처에서 자동으로 뽑은 1280×720 장면). `hq1~3`(480×360, 위아래 검은 띠)은 쓰지 않는다.
  - 자동 추출 프레임은 정확한 시점을 모른다. `kind`를 `"자동 추출 프레임"`으로 적고, 시점을 지어내지 않는다.
- **직접 올리는 그림:** 저장소 `media/`에 넣고 `media/파일명`으로 적는다(**앞에 `/`를 붙이지 않는다**. 붙이면 사이트 주소 아래 경로가 어긋난다). 가로 1280px 이상, 한 장 1MB 안팎으로 줄여서 넣는다. `kind`에는 `강연 슬라이드`, `완성 스틸`, `기사 비교 이미지`처럼 무엇인지 적는다.
  - `/media/`로 시작하는 옛 그림 6장(archive-0.webp, archive-1.png, fonts.jpg, go5.png, miku-rgb.jpg, miku-skin.jpg)은 아직 옛 chatgpt.site에서 불러온다. 옮기면 파일을 `media/`에 넣고 경로 앞의 `/`를 지운다.
- `alt`에는 그림에 실제로 보이는 것을 쓴다(사람·글자·색·구도).
- 본문 `points`가 모든 그림을 쓰고 유튜브 영상이 없으면, 기사 위쪽 프레임판은 자동으로 생략된다(같은 그림이 두 번 나오지 않게).

## 6. 쓰기 규칙

1. **확인한 것만 쓴다.** 크레딧·날짜·제작진 발언은 공식 설명란, 제작사 페이지, 취재 기사, 인터뷰 원문에서 확인한 것만. 못 찾으면 못 찾았다고 적는다.
2. **관찰과 사실과 제안을 섞지 않는다.** `points`는 화면에서 보이는 것, `maker_said`는 제작진이 밝힌 것, `takeaways`는 작업 제안. 스틸만 보고 쓴 관찰이면 그렇다고 밝힌다.
3. **화면에 보이는 가사·글자는 원문 그대로 쓰고 괄호에 뜻**을 붙인다: `'喫茶店(찻집)'`.
4. 제작진 발언을 옮길 때는 요약임을 숨기지 않는다. 원문 인용이 아니면 `who`에 "(CGWORLD 요약)"처럼 적는다.
5. 문장은 짧고 평범한 존댓말(-습니다). 과장된 감탄, "~해 버렸다", "A가 아니라 B" 식 뒤집기 문장을 피한다.
6. JSON 문자열 안에서 줄을 바꾸지 않는다(`\n` 금지). 강조는 `**굵게**`만 된다.
7. 구간 설명(`timecodes`)은 실제로 재생해 본 구간만 쓴다. 재생하지 못했으면 `checked.not`에 적는다.

## 7. 최소 예시

```json
{
  "id": "example-mv",
  "kind": "article",
  "accent": "#ff3b5f",
  "issue": "2026-12-11",
  "section": "mv",
  "topics": ["type"],
  "title": "曲名",
  "title_ko": "곡 이름의 뜻",
  "deck": "무엇을 보는 글인지 한 줄",
  "maker": "アーティスト (아티스트)",
  "thumb": "yt:XXXXXXXXXXX:maxres2",
  "work": { "format": "오리지널곡 MV", "released": "2026-12-10", "length": "3:30", "url": "https://www.youtube.com/watch?v=XXXXXXXXXXX", "youtube": "XXXXXXXXXXX" },
  "credits": [ { "role": "영상", "name": "이름" }, { "role": "일러스트", "name": "이름" } ],
  "credit_check": "2026-12-11 공식 MV 설명란과 대조했습니다.",
  "lead": "두세 문장.",
  "frames": [
    { "id": "F1", "src": "yt:XXXXXXXXXXX:maxresdefault", "kind": "공식 썸네일", "alt": "…" },
    { "id": "F2", "src": "yt:XXXXXXXXXXX:maxres1", "kind": "자동 추출 프레임", "alt": "…" },
    { "id": "F3", "src": "yt:XXXXXXXXXXX:maxres2", "kind": "자동 추출 프레임", "alt": "…" }
  ],
  "points": [
    { "title": "보는 점 1", "frame": "F2", "body": "…" },
    { "title": "보는 점 2", "frame": "F3", "body": "…" }
  ],
  "timecodes": [ { "start": "1:02", "end": "1:15", "note": "…" } ],
  "maker_said": [],
  "maker_said_note": "영상 담당의 제작 코멘트는 2026-12-11 기준으로 찾지 못했습니다.",
  "takeaways": [ "…", "…" ],
  "sources": [ { "label": "공식 MV (YouTube)", "url": "https://www.youtube.com/watch?v=XXXXXXXXXXX", "type": "공식" } ],
  "checked": { "done": [ "크레딧: 공식 설명란과 대조" ], "not": [ "…" ] }
}
```

링크 추천 예시:

```json
{ "id": "l-example", "kind": "link", "issue": "2026-12-11", "section": "note", "topics": [], "title": "기사 제목", "title_ko": "", "maker": "매체·스튜디오", "url": "https://…", "note": "왜 볼 만한지 한 줄" }
```
