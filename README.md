# My Space — 개인 / 업무용 대시보드

다크 미니멀 디자인의 개인용 시작 페이지입니다. **정적 HTML, CSS, JavaScript**로 구성되어 빌드 단계나 별도 서버가 필요 없습니다.

## 포함된 기능

- 개인용 / 업무용 탭
- 개인용: 포털(네이버·구글), AI(ChatGPT·Claude·Gemini·Muse·네이버 버드), 개발(GitHub·Supabase·Vercel), 소셜(Gmail·LinkedIn·네이버 카페·Instagram·Threads), 미디어(Netflix·쿠팡플레이·YouTube), 저장소(Google Drive·네이버 MYBOX)
- 업무용: Slack, Google Calendar, Gmail, Google Drive
- 각 사이트 클릭 시 새 탭에서 열기
- 일반 즐겨찾기 링크 추가·편집·삭제
- 사이트/카테고리 실시간 검색 및 Ctrl+K 검색 바로가기
- 개인 프로젝트: 승인된 공개 목록을 로그인 없이 조회, 본인 로그인 후 프로젝트 추가·수정·삭제·메모 확인
- Hoon series 관리: Mechanomancer 인스타그램(@mechanomancer3d)·유튜브(@Mechanomancer3D) 공개 업로드 일정. 일정 데이터는 `projects.js`의 `UPLOAD_SCHEDULE`에서 수정
- 개인 제작 사이트 섹션은 개인 프로젝트 탭과 중복되어 숨김 (기존 저장 자료는 삭제하지 않음)
- 나머지 일반 링크: 브라우저의 `localStorage`에 변경 사항 저장
- JSON으로 데이터 백업/복원
- 반응형 레이아웃과 접근 가능한 입력 폼

## 내 컴퓨터에서 실행

`index.html`을 브라우저로 열면 됩니다. 개발용 간이 서버를 원하면 다음을 실행하세요.

```bash
python -m http.server 8000
```

이후 http://localhost:8000 접속.

## 스마트폰(갤럭시 S23 등)에서 앱처럼 사용하기 (PWA)

My Space는 **PWA(Progressive Web App)**를 지원합니다. 별도 APK 설치 없이 갤럭시 S23에서 일반 앱처럼 홈 화면에 설치해 주소창 없는 전체화면으로 사용할 수 있으며, GitHub Pages가 업데이트되면 스마트폰 앱도 자동 반영됩니다.

- **Chrome (권장)**: `https://hsh3167.github.io/my-space-dashboard/` 접속 → 상단 **앱 설치** 버튼(또는 우측 상단 `⋮` → **홈 화면에 추가 / 앱 설치**) 선택
- **삼성 인터넷**: 접속 후 주소창 우측 설치 아이콘(`↓`) 또는 하단 `≡` → **현재 페이지 추가** → **홈 화면** 선택
- **홈 화면 아이콘 길게 누르기**: 개인용·업무용·자산관리·건강관리 탭으로 바로 이동하는 안드로이드 앱 바로가기를 지원합니다.
- **보안 정책**: 서비스 워커(`sw.js`)는 동일 출처 정적 UI 셸만 캐시하며, Supabase 금융 데이터·Google OAuth/Drive 건강 데이터·인증 헤더·비밀번호 재설정 페이지는 캐시하지 않습니다.

## GitHub Pages 배포

1. GitHub에서 새 저장소 `my-space-dashboard`를 생성합니다. 기존 프로젝트 저장소와 분리하는 것을 권장합니다.
2. 이 폴더의 **파일을 저장소 루트에** 올립니다. (ZIP 파일 자체를 올리는 게 아니라 압축을 풀어 파일을 업로드)
3. GitHub 저장소 **Settings → Pages → Build and deployment**에서 `Deploy from a branch`를 고르고 `main` 브랜치의 `/ (root)`를 선택합니다.
4. 공개 저장소라면 보통 `https://<username>.github.io/my-space-dashboard/` 형태로 접속합니다. 배포 주소는 GitHub Pages 설정에 표시되는 값을 확인하세요.
5. 이후 `index.html`, `styles.css`, `app.js`를 수정하고 push하면 배포가 갱신됩니다.

CLI를 사용한다면:

```bash
git init
git add .
git commit -m "feat: initial personal dashboard"
git branch -M main
git remote add origin https://github.com/<username>/my-space-dashboard.git
git push -u origin main
```

**중요:** GitHub 저장소 중심으로 정리한 15개 공개 프로젝트(로봇·기구설계·웹/AI·게임·가족/교육)는 로그인 없이 개인 프로젝트 탭에 표시됩니다. 회사 로컬 링크와 작업 메모는 공개하지 않았습니다. 각 프로젝트 편집기의 **로그인하지 않아도 프로젝트 표시** 옵션으로 공개 여부를 변경할 수 있습니다. Supabase 운영 DB에 새 카테고리(`game`, `family`)와 최신 15개 목록을 반영하려면 SQL Editor에서 `supabase/migrations/007_github_projects_sync.sql`, `008_add_webbook_project.sql`, `009_add_ai_fitness_project.sql`을 실행하거나, 대시보드 로그인 후 개인 프로젝트 탭의 **GitHub 목록 반영** 버튼을 누르세요. 일반 즐겨찾기는 로컬 저장이므로 다른 PC로 옮기려면 JSON 백업/가져오기를 사용하세요. 세션은 **최대 1시간**이며 새로고침하면 다시 로그인합니다. `supabase/migrations/005_public_project_catalog.sql`에 공개 열람 전용 DB와 RLS 정책이 정의되어 있습니다.

**보안:** GitHub Pages에 공개된 파일은 누구나 볼 수 있습니다. 회사 내부 URL, 비밀번호, API 키, 기밀 자료 등을 코드/JSON 파일에 넣어 공개 저장소에 올리지 마세요. `localStorage` 역시 민감정보 저장용이 아닙니다.

## 2026-12 업데이트

- **개인 프로젝트에 Formfit (AI-FITNESS) 추가**: 웹/AI 카테고리에 **Formfit (AI 운동 자세 분석)**(`hsh3167/AI-FITNESS`)을 추가했습니다(`supabase/migrations/009_add_ai_fitness_project.sql`).
- **개인 프로젝트에 WebBook 추가**: 가족/교육 카테고리에 **WebBook (우리 아이 영어 그림책 도서관)**(`hsh3167/webbook`)을 추가했습니다(`supabase/migrations/008_add_webbook_project.sql`).
- **개인 프로젝트 GitHub 중심 정리**: 최신 GitHub 저장소 15개를 로봇(3)·기구설계(3)·웹/AI(4)·게임(2)·가족/교육(3)으로 분류하고, 각 카드 하단에 `GitHub ↗` 바로가기 버튼과 카테고리별 개수 칩을 추가했습니다. 빈 저장소(`리프팅 모듈`)와 미연결 샘플(`AMR 동역학 시뮬레이션`)은 기본 목록에서 제외했으며, 로그인 후 **GitHub 목록 반영** 버튼 또는 마이그레이션 SQL로 기존 메모·비공개 항목을 유지한 채 DB를 일괄 갱신할 수 있습니다.
- **배너**: 로보틱스 기구설계 엔지니어 콘셉트의 CAD 도면(정적). 차동구동(DD 2WD) AMR 위에 6축 로봇팔을 얹은 모바일 매니퓰레이터 측면도와 평면도, 부품표(LiDAR·RGB-D 카메라·휠모터·캐스터·로봇팔)를 담았고, 하단 상태바에 TCP 좌표·관절 각도·링크 수가 표시됩니다. 프로필(이니셜·이름·직무)은 `banner.js` 맨 위 `PROFILE`에서 수정합니다.
- **사이트 아이콘**: 공개 사이트는 Google 아이콘 서비스로 파비콘을 표시합니다. `회사 시스템` 카테고리와 내부 주소(IP, `.local`, `.corp` 등)는 외부로 전송하지 않으며, 설정에서 끌 수 있습니다.
- **자주 쓰는 링크**: 링크를 열 때마다 횟수를 기록해 검색창 아래에 사용 순으로 보여줍니다.
- **즐겨찾기 클라우드 동기화**: 로그인하면 일반 즐겨찾기와 사용 기록이 Supabase `dashboard_bookmarks` 테이블로 동기화됩니다. 처음 한 번 Supabase SQL Editor에서 `supabase/migrations/006_dashboard_bookmarks.sql`을 실행하세요. 동기화 규칙: 처음 연결한 PC는 클라우드 내용을 받고 이 PC에서만 추가한 링크를 합칩니다. 이후에는 더 최근에 수정한 쪽이 반영되고, 사용 횟수는 기기별 기록을 합칩니다.
- **단축키**: 숫자 `1`–`5`로 탭 전환, `Ctrl/⌘ + K` 검색.
- **스타일 정리**: `styles.css`·`assets/assets.css`·`obsidian.css` 3중 덮어쓰기 구조를 `styles.css` 하나로 합쳤습니다(화면 결과 동일). 배너·자주 쓰는 링크·업무 배너 스타일은 `banner.css`에 있습니다.

## 편집 위치

- `app.js` → `defaults()`에서 초기 카테고리 및 링크 변경
- `app.js` → `CATEGORY_META`에서 카테고리 이름 변경
- `styles.css` → `:root`에서 색상 및 전체 테마 변경
- `banner.js` → `PROFILE`에서 이름·직무 변경, `banner.css` → 배너 디자인
- `index.html` → 기본 레이아웃·메타데이터 변경

## 자산관리 작업 공간

사이드바의 **자산관리**에서 총자산·순자산, 계좌 구성, 투자 포트폴리오, 월별 자산 추이, 주택자금 납부 일정을 확인할 수 있습니다. 초기 화면은 가상 샘플이며 기존 링크 작업 공간은 로그인 없이 사용할 수 있습니다. 자금 확보 시뮬레이터는 포함하지 않습니다.

**우측 상단 로그인**은 개인 프로젝트 편집과 자산관리에 공통 적용됩니다. 한 번 로그인한 뒤 자산관리 탭을 누르면 본인 자산을 조회할 수 있습니다. 세션은 최대 1시간이며 새로고침하면 다시 로그인해야 합니다. Supabase 프로젝트에 본인 계정 한 명이 등록되어 있어야 실제 데이터를 사용할 수 있습니다. 금융정보와 증권사 원본 파일은 GitHub에 저장하지 않습니다. 실제 금융정보는 인증·RLS·업로드·배포 검증을 모두 마친 뒤 사용하세요.

- [Supabase 생성·인증·RLS 설정](docs/supabase-setup.md)
- [삼성증권 CSV/XLSX 가져오기 및 GitHub Pages 배포](docs/import-and-deploy.md)
- [개발 계획과 단계별 검증 기록](docs/asset-development-plan.md)

개발 테스트는 Node 22 이상에서 `npm ci && npm test`로 실행합니다. 정적 페이지는 빌드 없이 실행할 수 있고, XLSX Worker를 수정한 경우 `npm run build`로 재생성합니다.

## 라이선스 및 외부 의존성

웹 글꼴은 Google Fonts에서 불러옵니다(네트워크 문제 시 시스템 기본 글꼴 사용). 사이트 이름은 각 서비스 운영사의 상표입니다. 링크로 연결한 외부 서비스의 계정에는 접근하지 않습니다. 자산관리 로그인에는 Supabase Auth를 사용합니다. XLSX 처리 의존성의 라이선스는 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)를 참고하세요.


## 건강관리 작업 공간

- 건강관리 탭에는 My Space 공통 계정 로그인이 필요하지 않습니다. Google Drive 자료는 본인 Google OAuth 인증을 완료한 후에만 읽고 표시하며, 미연결 상태에서 개인정보는 표시되지 않습니다. 다른 비공개 탭은 기존 로그인 요구를 유지합니다.
- Google Drive 연동: [Google Cloud Console](https://console.cloud.google.com/)에서 Drive API를 활성화하고 웹 애플리케이션 OAuth 클라이언트를 생성하세요. OAuth 동의 화면을 설정하고 테스트 사용자를 추가하며, 승인된 JavaScript 원본은 실제 Pages 원본(예: `https://hsh3167.github.io`)으로 지정합니다. 운영 페이지에는 OAuth 클라이언트 ID가 기본 설정되어 있으므로 Google Drive 연결을 누르면 됩니다. 별도 클라이언트를 사용할 때만 ID를 입력합니다. 클라이언트 비밀은 사용하지 않습니다.
- Drive의 자기관리 폴더에서 인바디 XLSX/XLSM/Google Sheet, 건강검진 하위 폴더의 정리 문서(.md/.txt)를 찾습니다. 폴더명이 중복되면 해당 폴더 URL을 입력하세요. 연결 중 탭 진입 또는 5분 간격 및 수동 버튼으로 원본을 다시 읽습니다. 새 이미지에서 엑셀에 데이터를 자동 전사하지는 않습니다. 엑셀/문서 자체의 새 기록을 반영합니다.
- 문서 원본과 토큰은 공개 코드, Supabase, 브라우저 영구 저장소에 복사하지 않습니다. 클라이언트 ID만 브라우저에 저장됩니다. Google의 읽기 전용 OAuth 권한은 계정 파일을 읽을 수 있는 권한이지만 앱은 선택된 폴더의 필요한 문서만 조회합니다. 연결 해제, 페이지 종료, Google 토큰 만료 또는 My Space 계정에서 실제 로그아웃할 때 메모리의 건강 데이터와 토큰이 제거됩니다.
- OAuth 설정 전에는 로컬 파일을 직접 열 수 있습니다(업로드 없음). 검진 기준과 소견은 문서의 원문이고 자동 진단을 제공하지 않습니다.
