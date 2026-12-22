# CLAUDE.md

## 이 프로젝트는

**제주노위스키**: 제주시의 실제 가게를 모티브로 만든 3D 웹 게임. 제주 식재료를 구해 낮에는 브런치, 밤에는 칵테일·하이볼을 만든다. 모바일 가로 화면이 기준(844x390으로 확인).

- 게임: https://nowhisky.vercel.app
- 발표 자료: https://bigtony0961-hash.github.io/nowhisky/presentation.html
- 저장소: https://github.com/bigtony0961-hash/nowhisky (공개)
- `main`에 푸시하면 게임(Vercel)과 GitHub Pages가 자동으로 갱신된다.

## 참고할 곳

| 파일 | 내용 |
|---|---|
| `index.html` | 게임 전체(화면·대화·미니게임·멀티플레이). 한 파일이라 필요한 부분을 검색해서 읽는다 |
| `chars.js`, `charsheet.html` | 바텐더 3D 캐릭터와 캐릭터 미리보기 도구 |
| `lib/` | Three.js, GLTFLoader, PeerJS (외부 CDN 대신 저장소에 둔 것) |
| `img/`, `tex/`, `models/` | 그림, 무늬, 3D 모델 |
| `supabase/` | 계정·클라우드 저장·편지 DB 설정(SQL) |
| `android/`, `.github/workflows/android.yml` | 안드로이드 앱과 APK 빌드 |
| `manifest.webmanifest` | 홈 화면에 추가(PWA) |
| `presentation.html` | 발표 슬라이드(사진·영상 포함 한 파일) |
| `기획서.md` | 처음 기획 내용 |
| `개발일지.md` | 날짜별 개발 기록 |
| `continue.md` | 새 대화에서 이어갈 때 쓰는 프롬프트와 남은 일 |

## 작업 방식

- 게임 모양을 바꾸기 전에 예시를 보여 주고 승인받는다.
- 사용자가 저장·배포·푸시를 말할 때만 커밋·푸시하고, 실제 주소에서 반영을 확인한다.
- `index.html`은 UTF-8(BOM 없음), CRLF. PC는 Windows PowerShell 5.1이며 Python·Node는 없다.
- 확인할 때는 로컬 HTTP 서버로 열어 본다(파일을 더블클릭해 여는 것과 다르게 동작할 수 있다).
- 안드로이드 서명 키는 저장소에 넣지 않는다. Supabase의 secret/service_role 키와 DB 비밀번호는 읽거나 붙여 넣지 않는다.

## 개발일지 규칙 (반드시 지킬 것)

- 작업이 끝날 때마다 `개발일지.md` 맨 아래에 이어서 적는다. 기존 내용은 지우거나 다시 쓰지 않는다.
- 제목은 `## 날짜 · 한 줄 요약`, 내용은 쉬운 말로 된 짧은 목록. 같은 날짜가 있으면 그 아래에 항목을 덧붙인다.
- 아직 배포하지 않았거나 확인하지 못한 것은 그렇게 적는다.
- 이어서 할 일이 바뀌면 `continue.md`의 "지금 상태"와 "남은 일"도 고친다.
- 이 저장소는 공개다. 비밀 키, 비밀번호, 개인 이메일은 어느 파일에도 적지 않는다.
