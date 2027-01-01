# My Space — 개인 / 업무용 대시보드

다크 미니멀 디자인의 개인용 시작 페이지입니다. **정적 HTML, CSS, JavaScript**로 구성되어 빌드 단계나 별도 서버가 필요 없습니다.

## 포함된 기능

- 개인용 / 업무용 탭
- 개인용: 포털(네이버·구글), AI(ChatGPT·Claude·Gemini·Muse·네이버 버드), 개발(GitHub·Firebase·Vercel), 소셜(Gmail·LinkedIn·네이버 카페·Instagram·Threads), 미디어(Netflix·쿠팡플레이·YouTube), 저장소(Google Drive·네이버 MYBOX)
- 업무용: Slack, Google Calendar, Gmail, Google Drive
- 각 사이트 클릭 시 새 탭에서 열기
- 일반 즐겨찾기 링크 추가·편집·삭제
- 사이트/카테고리 실시간 검색 및 Ctrl+K 검색 바로가기
- 개인 프로젝트: 승인된 공개 목록을 로그인 없이 조회, 본인 Google 로그인 후 프로젝트 추가·수정·삭제·메모 확인
- Hoon series 관리: Mechanomancer 인스타그램(@mechanomancer3d)·유튜브(@Mechanomancer3D) 공개 업로드 일정. 일정 데이터는 `projects.js`의 `UPLOAD_SCHEDULE`에서 수정
- 개인 제작 사이트 섹션은 개인 프로젝트 탭과 중복되어 숨김 (기존 저장 자료는 삭제하지 않음)
- 나머지 일반 링크: 브라우저의 `localStorage`에 변경 사항 저장 및 로그인 시 Firestore 동기화
- JSON으로 데이터 백업/복원
- 반응형 레이아웃과 접근 가능한 입력 폼

## 내 컴퓨터에서 실행

개발용 간이 서버를 실행한 뒤 `http://localhost:8000`으로 접속하세요(Firebase Google 로그인은 `127.0.0.1` 대신 `localhost`를 사용합니다).

```bash
python -m http.server 8000
```

## 스마트폰(갤럭시 S23 등)에서 앱처럼 사용하기 (PWA)

My Space는 **PWA(Progressive Web App)**를 지원합니다. 별도 APK 설치 없이 갤럭시 S23에서 일반 앱처럼 홈 화면에 설치해 주소창 없는 전체화면으로 사용할 수 있으며, GitHub Pages가 업데이트되면 스마트폰 앱도 자동 반영됩니다.

- **Chrome (권장)**: `https://hsh3167.github.io/my-space-dashboard/` 접속 → 상단 **앱 설치** 버튼(또는 우측 상단 `⋮` → **홈 화면에 추가 / 앱 설치**) 선택
- **삼성 인터넷**: 접속 후 주소창 우측 설치 아이콘(`↓`) 또는 하단 `≡` → **현재 페이지 추가** → **홈 화면** 선택
- **홈 화면 아이콘 길게 누르기**: 개인용·업무용·자산관리·건강관리 탭으로 바로 이동하는 안드로이드 앱 바로가기를 지원합니다.
- **보안 정책**: 서비스 워커(`sw.js`)는 동일 출처 정적 UI 셸만 캐시하며, Firebase 인증·Firestore 금융 데이터·Google OAuth/Drive 건강 데이터·인증 헤더는 캐시하지 않습니다.

## GitHub Pages 배포

GitHub 저장소의 `main` 브랜치에 push하면 `.github/workflows/pages.yml`이 `npm test`와 `npm run build:site`를 실행해 `_site` 정적 아티팩트를 GitHub Pages로 자동 배포합니다.

**중요:** GitHub 저장소 중심으로 정리한 15개 공개 프로젝트(로봇·기구설계·웹/AI·게임·가족/교육)는 로그인 없이 개인 프로젝트 탭에 표시됩니다. 회사 로컬 링크와 작업 메모는 공개하지 않습니다. 각 프로젝트 편집기의 **로그인하지 않아도 프로젝트 표시** 옵션으로 공개 여부를 변경할 수 있으며, 로그인 후 개인 프로젝트 탭의 **GitHub 목록 반영** 버튼을 누르면 15개 프로젝트가 Firestore(`project_hub_projects` 및 `project_hub_public`)에 반영됩니다. 세션은 **최대 1시간** 유지되며, 모든 비공개 컬렉션은 `firestore.rules`에서 검증된 본인 Google 계정(`email_verified == true`)만 접근하도록 제한됩니다.

**보안:** GitHub Pages에 공개된 파일은 누구나 볼 수 있습니다. 회사 내부 URL, 비밀번호, 비밀 API 키, 기밀 자료 등을 코드/JSON 파일에 넣어 공개 저장소에 올리지 마세요. `localStorage` 역시 민감정보 저장용이 아닙니다.

## Firebase 백엔드 구성

- **프로젝트**: `khaki-acrobat-w4cnq` (Google Cloud Starter Tier, 리전 `asia-east1`)
- **인증**: Firebase Auth Google Sign-In (승인 도메인: `https://hsh3167.github.io`, `http://localhost`)
- **데이터베이스**: Firestore Enterprise (`my-space-dashboard-db`)
- **데이터 모델·보안 규칙**: `firebase-blueprint.json`, `firestore.rules`
- **번들**: `npm run build` 실행 시 `esbuild`가 `assets/firebase-sdk.mjs`와 `assets/xlsx-worker.mjs` 정적 번들을 생성합니다.

## 편집 위치

- `app.js` → `defaults()`에서 초기 카테고리 및 링크 변경
- `app.js` → `CATEGORY_META`에서 카테고리 이름 변경
- `styles.css` → `:root`에서 색상 및 전체 테마 변경
- `banner.js` → `PROFILE`에서 이름·직무 변경, `banner.css` → 배너 디자인
- `index.html` → 기본 레이아웃·메타데이터 변경

## 자산관리 작업 공간

사이드바의 **자산관리**에서 총자산·순자산, 계좌 구성, 투자 포트폴리오, 월별 자산 추이, 주택자금 납부 일정을 확인할 수 있습니다. 초기 화면은 가상 샘플이며 기존 링크 작업 공간은 로그인 없이 사용할 수 있습니다.

**우측 상단 로그인**은 개인 프로젝트 편집, 즐겨찾기 동기화, 자산관리에 공통 적용됩니다. 본인 Google 계정으로 한 번 로그인하면 자산관리 탭에서 본인 자산을 조회하고 삼성증권 CSV/XLSX 보유현황을 가져올 수 있습니다. 금융정보와 증권사 원본 파일은 GitHub에 저장하지 않습니다.

- [삼성증권 CSV/XLSX 가져오기 및 GitHub Pages 배포](docs/import-and-deploy.md)
- [개발 계획과 단계별 검증 기록](docs/asset-development-plan.md)

개발 테스트는 Node 22 이상에서 `npm ci && npm test`로 실행합니다. `assets/firebase-sdk.source.mjs`나 `assets/xlsx-worker.source.mjs`를 수정한 경우 `npm run build`로 번들을 재생성합니다.

## 라이선스 및 외부 의존성

웹 글꼴은 Google Fonts에서 불러옵니다(네트워크 문제 시 시스템 기본 글꼴 사용). 사이트 이름은 각 서비스 운영사의 상표입니다. 링크로 연결한 외부 서비스의 계정에는 접근하지 않습니다. 공통 로그인과 데이터 동기화에는 Firebase Auth 및 Cloud Firestore를 사용합니다. XLSX 처리 의존성의 라이선스는 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)를 참고하세요.


## 건강관리 작업 공간

- 건강관리 탭에는 My Space 공통 계정 로그인이 필요하지 않습니다. Google Drive 자료는 본인 Google OAuth 인증을 완료한 후에만 읽고 표시하며, 미연결 상태에서 개인정보는 표시되지 않습니다. 다른 비공개 탭은 기존 로그인 요구를 유지합니다.
- Google Drive 연동: [Google Cloud Console](https://console.cloud.google.com/)에서 Drive API를 활성화하고 웹 애플리케이션 OAuth 클라이언트를 생성하세요. OAuth 동의 화면을 설정하고 테스트 사용자를 추가하며, 승인된 JavaScript 원본은 실제 Pages 원본(예: `https://hsh3167.github.io`)으로 지정합니다. 운영 페이지에는 OAuth 클라이언트 ID가 기본 설정되어 있으므로 Google Drive 연결을 누르면 됩니다. 별도 클라이언트를 사용할 때만 ID를 입력합니다. 클라이언트 비밀은 사용하지 않습니다.
- Drive의 자기관리 폴더에서 인바디 XLSX/XLSM/Google Sheet, 건강검진 하위 폴더의 정리 문서(.md/.txt)를 찾습니다. 폴더명이 중복되면 해당 폴더 URL을 입력하세요. 연결 중 탭 진입 또는 5분 간격 및 수동 버튼으로 원본을 다시 읽습니다. 새 이미지에서 엑셀에 데이터를 자동 전사하지는 않습니다. 엑셀/문서 자체의 새 기록을 반영합니다.
- 문서 원본과 토큰은 공개 코드, Firestore, 브라우저 영구 저장소에 복사하지 않습니다. 클라이언트 ID만 브라우저에 저장됩니다. Google의 읽기 전용 OAuth 권한은 계정 파일을 읽을 수 있는 권한이지만 앱은 선택된 폴더의 필요한 문서만 조회합니다. 연결 해제, 페이지 종료, Google 토큰 만료 또는 My Space 계정에서 실제 로그아웃할 때 메모리의 건강 데이터와 토큰이 제거됩니다.
- OAuth 설정 전에는 로컬 파일을 직접 열 수 있습니다(업로드 없음). 검진 기준과 소견은 문서의 원문이고 자동 진단을 제공하지 않습니다.
