(function () {
  "use strict";
  const KEY = "myspace.project-lab.v1";
  const MAIN_KEY = "myspace.dashboard.v1";
  const TYPE_NAMES = { web: "웹페이지", simulation: "시뮬레이션", github: "GitHub", drive: "Google Drive", chatgpt: "ChatGPT", other: "기타 자료" };
  const CATEGORY_NAMES = {
    robotics: "로봇",
    mechanical: "기구설계",
    web: "웹 · AI",
    game: "게임",
    family: "가족 · 교육",
    simulation: "시뮬레이션",
    other: "기타"
  };
  const CATEGORY_ICONS = {
    robotics: "♧",
    mechanical: "⚙",
    web: "▦",
    game: "◈",
    family: "★",
    simulation: "⌁",
    other: "✧"
  };
  const LEGACY_CATEGORY_FALLBACK = { game: "simulation", family: "other" };
  const RETIRED_IDS = ["lifting", "amr-sim"];
  const GITHUB_PROJECTS = () => [
    {
      id: "robot-arm",
      name: "SCARA 5절 링크 로봇 암",
      category: "robotics",
      summary: "회사 재고 부품 기반 5절 링크 SCARA 로봇 암 설계 및 V5.9 Astra 카메라 장착 3D 시뮬레이션",
      notes: "",
      links: [
        { type: "simulation", label: "SCARA V5.9 시뮬레이션", url: "https://hsh3167.github.io/ROBOT-AMR-4-AXIS/sim/v59.html#camera" },
        { type: "web", label: "프로젝트 페이지", url: "https://hsh3167.github.io/ROBOT-AMR-4-AXIS/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/ROBOT-AMR-4-AXIS" }
      ]
    },
    {
      id: "project-1794929106616-1h7qd",
      name: "대학생 AMR 프로젝트 (Pro · Eco)",
      category: "robotics",
      summary: "대학생 팀과 진행하는 build123d 기반 6륜 보기 링크 Pro·3030 프로파일 Eco 모델 및 주행 동역학 시뮬레이션",
      notes: "",
      links: [
        { type: "simulation", label: "3D 뷰어 · 동역학 시뮬", url: "https://hsh3167.github.io/amr_project/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/amr_project" }
      ]
    },
    {
      id: "rover-x-amr",
      name: "ROVER-X 탑재형 AMR 컨셉 설계",
      category: "robotics",
      summary: "ROVER-X 하부 위에 수직 리프트·360° 회전 모듈·작업 모듈·RGB-D 카메라를 결합한 공장용·식당용 AMR 컨셉 설계",
      notes: "",
      links: [
        { type: "simulation", label: "컨셉 뷰어", url: "https://hsh3167.github.io/amr_project_lifting_rotating_conveyor/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/amr_project_lifting_rotating_conveyor" }
      ]
    },
    {
      id: "cruze",
      name: "Cruze Mechanical Lab",
      category: "mechanical",
      summary: "크루즈 1.4T 전체 차량 R4/R10 모델과 V2 엔진 내부 기계 부품·구동계 동작을 탐구하는 3D 웹 플랫폼",
      notes: "",
      links: [
        { type: "simulation", label: "3D 차량 · 엔진 뷰어", url: "https://hsh3167.github.io/cruze-mechanical-lab/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/cruze-mechanical-lab" }
      ]
    },
    {
      id: "friday-workbench",
      name: "FRIDAY 역설계 워크벤치",
      category: "mechanical",
      summary: "공개 자료와 사진을 바탕으로 유압·전동 복합 로봇 손의 구조와 치수를 추정·계산하는 독립 역설계 워크벤치",
      notes: "",
      links: [
        { type: "simulation", label: "역설계 워크벤치", url: "https://hsh3167.github.io/holiday/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/holiday" }
      ]
    },
    {
      id: "3d-model-showcase",
      name: "3D 모델링 아카이브 & 쇼케이스",
      category: "mechanical",
      summary: "GitHub 및 Google Drive 기반 3D 모델링 아카이브와 Three.js 인터랙티브 웹 쇼케이스",
      notes: "",
      links: [
        { type: "web", label: "3D 쇼케이스", url: "https://hsh3167.github.io/3d-model-showcase/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/3d-model-showcase" }
      ]
    },
    {
      id: "f1",
      name: "F1 2026 패독 대시보드",
      category: "web",
      summary: "2026 F1 드라이버·컨스트럭터 순위, 서킷 도면, 머신 기술 정보와 최신 뉴스를 매일 자동 갱신하는 대시보드",
      notes: "",
      links: [
        { type: "web", label: "대시보드 열기", url: "https://hsh3167.github.io/f1-dashboard/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/f1-dashboard" }
      ]
    },
    {
      id: "myspace",
      name: "My Space 대시보드",
      category: "web",
      summary: "개인·업무 링크, 프로젝트 허브, 자산관리, 건강관리를 하나로 통합한 다크 테마 개인 대시보드",
      notes: "",
      links: [
        { type: "web", label: "배포된 웹페이지", url: "https://hsh3167.github.io/my-space-dashboard/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/my-space-dashboard" }
      ]
    },
    {
      id: "mechanomancer-ai-studio",
      name: "AI Collab Studio (Mechanomancer)",
      category: "web",
      summary: "구독형 AI(ChatGPT·Gemini·Meta Muse) 단체톡방 토론, Mechanomancer 쇼츠 업무 분담 및 토큰 모니터링 로컬 스튜디오",
      notes: "",
      links: [
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/mechanomancer-ai-studio" }
      ]
    },
    {
      id: "ai-fitness",
      name: "Formfit (AI 운동 자세 분석)",
      category: "web",
      summary: "TensorFlow.js MoveNet 기반으로 32종 운동 영상의 반복 횟수·관절 각도·근육 지도·운동역학을 브라우저에서 분석하는 웹앱",
      notes: "",
      links: [
        { type: "web", label: "운동 자세 분석 열기", url: "https://hsh3167.github.io/AI-FITNESS/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/AI-FITNESS" }
      ]
    },
    {
      id: "project-1797431739294-sjeh7",
      name: "APEX FORMULA · MONZA 2026",
      category: "game",
      summary: "11개 팀과 드라이버를 선택해 몬자 서킷을 달리는 WebGL 2 기반 3D F1 레이싱 게임",
      notes: "",
      links: [
        { type: "web", label: "바로 플레이", url: "https://hsh3167.github.io/f1_racing_game-3d-/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/f1_racing_game-3d-" }
      ]
    },
    {
      id: "project-1794929938135-ccvxh",
      name: "Super Kart Grand Prix V5.0",
      category: "game",
      summary: "PBR 텍스처, 9코스 챔피언십 컵, 고스트 타임어택 및 아케이드/시뮬레이션 모드를 지원하는 3D 카트 레이싱 게임",
      notes: "",
      links: [
        { type: "web", label: "게임 실행", url: "https://hsh3167.github.io/CART_RACING/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/CART_RACING" }
      ]
    },
    {
      id: "seojun-edu",
      name: "Hero Academy (서준 초등 교육)",
      category: "family",
      summary: "초등 2학년 수학 12단원과 통합교과 4권을 태블릿 터치 미니게임으로 학습하는 서준이 전용 교육 PWA 웹앱",
      notes: "",
      links: [
        { type: "web", label: "웹앱 열기 (Vercel)", url: "https://seojun-edu.vercel.app/" },
        { type: "web", label: "GitHub Pages", url: "https://hsh3167.github.io/SEOJUN_EDU/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/SEOJUN_EDU" }
      ]
    },
    {
      id: "webbook",
      name: "WebBook (우리 아이 영어 그림책 도서관)",
      category: "family",
      summary: "초등 저학년을 위한 영어 그림책 50권(최신 현대 그림책 20권 + 세계 명작 30권) · 원어민 여성 음성·단어 사전·갤럭시탭 & TV 맞춤 웹앱",
      notes: "",
      links: [
        { type: "web", label: "그림책 도서관 열기", url: "https://hsh3167.github.io/webbook/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/webbook" }
      ]
    },
    {
      id: "hanseojun",
      name: "서준이의 세계 · SEOJUN WORLD",
      category: "family",
      summary: "배움·추억·게임·작품 네 행성으로 구성된 서준이 개인 홈페이지 및 가족 아카이브",
      notes: "",
      links: [
        { type: "web", label: "홈페이지 열기", url: "https://hsh3167.github.io/hanseojun/" },
        { type: "github", label: "GitHub 저장소", url: "https://github.com/hsh3167/hanseojun" }
      ]
    }
  ];
  const defaults = () => GITHUB_PROJECTS().map(p => ({ ...p, links: p.links.map(l => ({ ...l })) }));
  // Mechanomancer public upload schedule. Update this list when the plan changes;
  // mark an item done:true after it is published.
  const UPLOAD_SCHEDULE = {
    updated: "2027-01-01",
    channels: [
      {
        id: "instagram", label: "Instagram", handle: "@mechanomancer3d",
        url: "https://www.instagram.com/mechanomancer3d/",
        note: "쇼츠 매일 1개 · 아침 8시쯤",
        items: [
          { date: "2026-12-29", title: "성벽 V3 Short01", done: true },
          { date: "2026-12-30", title: "RM10 레코드 플레이어" },
          { date: "2026-12-31", title: "HM05 발리스타 Short01" },
          { date: "2027-01-01", title: "HM04 검 Short01" },
          { date: "2027-01-02", title: "AMR 구동 방식 3가지" },
          { date: "2027-01-03", title: "공성추 Short" },
          { date: "2027-01-04", title: "윈들러스 V5 Short02" },
          { date: "2027-01-05", title: "트레뷰셋 V2 Short02" },
          { date: "2027-01-06", title: "필름카메라 Shutter" },
          { date: "2027-01-07", title: "성벽 V3 Short02" },
          { date: "2027-01-08", title: "필름카메라 Loading" },
          { date: "2027-01-09", title: "CD-ROM 3D" },
          { date: "2027-01-10", title: "플로피디스크" },
          { date: "2027-01-11", title: "아케이드" },
          { date: "2027-01-12", title: "VHS" },
          { date: "2027-01-13", title: "EM01 스프링 코일러 Short01" },
          { date: "2027-01-14", title: "EM01 스프링 코일러 Short02" },
          { date: "2027-01-15", title: "EM01 스프링 코일러 Short03 Barrel" },
          { date: "2027-01-16", title: "RM11 오르골 Short01" }
        ]
      },
      {
        id: "youtube", label: "YouTube", handle: "@Mechanomancer3D",
        url: "https://www.youtube.com/@Mechanomancer3D",
        note: "쇼츠 매일 1개 + 주말 롱폼",
        items: [
          { date: "2026-12-28", title: "RM09 타자기 Short01", done: true },
          { date: "2026-12-29", title: "성문 손잡이 쇼츠", done: true },
          { date: "2026-12-30", title: "RM10 레코드 플레이어 쇼츠" },
          { date: "2026-12-31", title: "HM05 발리스타 쇼츠" },
          { date: "2027-01-01", title: "HM04 검 쇼츠" },
          { date: "2027-01-02", title: "AMR 구동 방식 3가지" },
          { date: "2027-01-03", title: "공성추 Short" },
          { date: "2027-01-03", title: "공성추 Long" },
          { date: "2027-01-03", title: "윈들러스 V5 Short02" },
          { date: "2027-01-04", title: "성벽 V3 Short01" },
          { date: "2027-01-05", title: "트레뷰셋 V2 Short02" },
          { date: "2027-01-06", title: "필름카메라 Shutter" },
          { date: "2027-01-07", title: "성벽 V3 Short02" },
          { date: "2027-01-08", title: "필름카메라 Loading" },
          { date: "2027-01-09", title: "CD-ROM 3D" },
          { date: "2027-01-10", title: "성벽 V3 Long" },
          { date: "2027-01-10", title: "플로피디스크" },
          { date: "2027-01-11", title: "아케이드" },
          { date: "2027-01-12", title: "VHS" },
          { date: "2027-01-13", title: "EM01 스프링 코일러 Short01" },
          { date: "2027-01-14", title: "EM01 스프링 코일러 Short02" },
          { date: "2027-01-15", title: "EM01 스프링 코일러 Short03 Barrel" },
          { date: "2027-01-16", title: "RM11 오르골 Short01" },
          { date: "2027-01-17", title: "VHS 로더 Long" },
          { date: "2027-01-24", title: "EM01 스프링 코일러 Long" },
          { date: "2027-01-31", title: "RB AMR E-Stop Long" }
        ]
      }
    ]
  };
  const el = value => String(value == null ? "" : value).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[c]);
  function uploadScheduleHTML() {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
    const weekday = date => "일월화수목금토"[new Date(date + "T12:00:00+09:00").getDay()];
    const shortDate = date => { const [, m, d] = date.split("-"); return Number(m) + "/" + Number(d) + " " + weekday(date); };
    const channel = ch => {
      const next = ch.items.find(item => !item.done && item.date >= today);
      const rows = ch.items.map(item => {
        const state = item.done ? "done" : item.date === today ? "today" : item === next ? "next" : item.date < today ? "past" : "";
        const badge = item.done ? "완료" : item.date === today ? "오늘" : item === next ? "다음" : "";
        return '<li class="lab-schedule-item' + (state ? " is-" + state : "") + '"><time datetime="' + el(item.date) + '">' + el(shortDate(item.date)) + '</time><span>' + el(item.title) + '</span>' +
          (badge ? '<b>' + badge + '</b>' : "") + "</li>";
      }).join("");
      return '<article class="lab-schedule-channel" data-channel="' + el(ch.id) + '">' +
        '<div class="lab-schedule-channel-top"><div><h3>' + el(ch.label) + '</h3><p>' + el(ch.note) + '</p></div>' +
        '<a href="' + el(ch.url) + '" target="_blank" rel="noopener noreferrer">' + el(ch.handle) + ' <span aria-hidden="true">↗</span></a></div>' +
        '<ol class="lab-schedule-list">' + rows + "</ol></article>";
    };
    return '<section class="lab-schedule" aria-label="Mechanomancer 업로드 일정">' +
      '<div class="lab-schedule-head"><div><span class="lab-overline">MECHANOMANCER · UPLOAD SCHEDULE</span>' +
      "<h2>인스타 · 유튜브 업로드 일정</h2><p>역사·레트로 기계 메커니즘 쇼츠와 롱폼 게시 계획입니다.</p></div>" +
      '<span class="lab-schedule-updated">' + el(UPLOAD_SCHEDULE.updated) + " 업데이트</span></div>" +
      '<div class="lab-schedule-grid">' + UPLOAD_SCHEDULE.channels.map(channel).join("") + "</div></section>";
  }
  const safe = value => {
    try {
      const u = new URL(String(value).trim());
      return u.protocol === "https:" || (u.protocol === "http:" && ["localhost","127.0.0.1"].includes(u.hostname));
    } catch { return false; }
  };
  const clean = raw => {
    if (!raw || typeof raw !== "object" || typeof raw.name !== "string") return null;
    return {
      id: typeof raw.id === "string" ? raw.id.replace(/[^A-Za-z0-9_-]/g,"-").slice(0,90) : "p-"+Date.now(),
      name: raw.name.trim().slice(0,80),
      category: Object.hasOwn(CATEGORY_NAMES,raw.category) ? raw.category : "other",
      summary: String(raw.summary || "").slice(0,400),
      notes: String(raw.notes || "").slice(0,3000),
      is_public: raw.is_public === true,
      links: Array.isArray(raw.links) ? raw.links.slice(0,20).filter(x => x && safe(x.url)).map(x => ({
        type:Object.hasOwn(TYPE_NAMES,x.type) ? x.type : "other",
        label:String(x.label || TYPE_NAMES[x.type] || "자료").slice(0,75),
        url:String(x.url).trim().slice(0,1500)
      })) : []
    };
  };
  function initial() {
    const base = defaults();
    try {
      const legacy = JSON.parse(localStorage.getItem(MAIN_KEY) || "{}");
      const saved = Array.isArray(legacy.office) ? legacy.office : [];
      for (const row of saved) {
        if (!row || !safe(row.url) || typeof row.name !== "string") continue;
        base.push({id:"legacy-"+String(row.id || base.length).slice(0,70),name:row.name.slice(0,80),category:"other",summary:"기존 AI 사무실 링크에서 가져온 프로젝트",notes:"",links:[{type:"web",label:"기존 링크",url:row.url}]});
      }
    } catch { /* Default projects remain available. */ }
    return base;
  }
  function read() {
    try {
      const stored = localStorage.getItem(KEY);
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed.slice(0,100).map(clean).filter(x => x && x.name);
      }
    } catch { /* Fall back to the starter collection. */ }
    return initial();
  }
  // Latest owner-approved GitHub-centered public catalog snapshot. Database remains authoritative online.
  const publicFallback = () => GITHUB_PROJECTS().map(p => ({ ...p, notes: "", is_public: true, links: p.links.map(l => ({ ...l })) }));
  let publicItems = publicFallback();
  let items = publicItems, selected = null, editing = null, filter = "all";
  let cloud = null, ready = false, busy = false, cloudPromise = null, cloudMessage = "";
  let personalSites = null;
  const authObservers = new Set();
  const authDialog = document.createElement("dialog");
  authDialog.id = "lab-auth"; authDialog.className = "lab-dialog";
  document.body.append(authDialog);
  const headerAuthButton = document.querySelector('#header-auth-button');
  const headerAuthStatus = document.querySelector('#header-auth-status');
  function emitAuth() {
    const authorized=hasSession();
    if (headerAuthButton) {
      headerAuthButton.textContent=authorized ? '로그아웃' : '로그인';
      headerAuthButton.classList.toggle('signed-in',authorized);
      headerAuthButton.setAttribute('aria-label',authorized ? '본인 계정 로그아웃' : '본인 계정 로그인');
    }
    if (headerAuthStatus) {
      headerAuthStatus.hidden=!authorized;
      headerAuthStatus.textContent=authorized ? '● 로그인됨' : '';
    }
    for(const listener of authObservers)listener(authorized,authorized ? cloud.client : null);
  }
  headerAuthButton?.addEventListener('click',()=>hasSession()?logout():promptLogin());
  const hasSession = () => ready && cloud?.state === "authorized";
  const isSeed = id => defaults().some(p => p.id === id);
  const same = (a,b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));
  async function ensureCloud() {
    if (cloud) return cloud;
    if (!cloudPromise) cloudPromise = Promise.all([
      import("./assets/project-cloud.mjs"), import("./assets/public-config.mjs")
    ]).then(([module,config]) => {
      let connection = config.default;
      try {
        const saved = localStorage.getItem("myspace.firebase.public-config.v1");
        if (saved) connection = JSON.parse(saved);
      } catch { /* Invalid saved config will be rejected by the shared validator. */ }
      cloud = new module.ProjectCloud(connection);
      cloud.subscribe(state => {
        if (state === "locked") {
          ready = false; items = publicItems; personalSites = null;
          emitAuth();
          if (editDialog.open) editDialog.close();
          if (detailDialog.open) detailDialog.close();
          refresh();
        }
      });
      return cloud;
    }).catch(err => { cloudPromise = null; throw err; });
    return await cloudPromise;
  }
  async function syncSignedInSession() {
    items = await migrate();
    await migratePersonalSites();
    ready = true; cloudMessage = "Firebase 동기화 완료";
    emitAuth();
    void reloadPublic();
    if (authDialog.open) authDialog.close();
    refresh();
  }
  // Only public, approved fields are retrieved before login.
  async function reloadPublic() {
    try {
      const client=await ensureCloud();
      const rows=(await client.listPublic()).map(clean).filter(Boolean);
      if (rows.length) publicItems=rows;
      if(!hasSession())items=publicItems;
      refresh();
    } catch {
      // A previously loaded safe list remains available while offline.
    }
  }
  async function restoreSession() {
    try {
      const client = await ensureCloud();
      const state = await client.initSession();
      if (state === "authorized" && !hasSession() && !busy) {
        busy = true;
        try { await syncSignedInSession(); }
        finally { busy = false; refresh(); }
      }
    } catch {
      /* Offline or test environments stay in public mode. */
    }
  }
  // First successful login migrates locally saved projects without replacing newer
  // cloud records. Only confirmed uploads remove the old localStorage data.
  async function migrate() {
    const remote = (await cloud.list()).map(clean).filter(Boolean);
    const remoteById = new Map(remote.map(p => [p.id,p]));
    const staged = read();
    const legacyPresent = localStorage.getItem(KEY) !== null;
    const tasks = [];
    for (const p of staged) {
      const existing = remoteById.get(p.id), seed = defaults().find(x => x.id === p.id);
      // Older backups have no publishing flag: never override an existing project's visibility.
      if (existing) p.is_public = existing.is_public;
      const matchesSeed = seed && JSON.stringify({...clean(p),is_public:false}) === JSON.stringify({...clean(seed),is_public:false});
      if (!existing) {
        // Do not resurrect defaults deleted on another device.
        if (!seed || (legacyPresent && !matchesSeed)) tasks.push({type:"create",p});
      } else if (legacyPresent && !same(p,existing) && (!seed || !matchesSeed)) {
        // Never discard conflicting personal notes/URLs. Keep a separately labeled copy
        // when both local and remote versions were independently edited.
        if (seed && same(existing,seed)) tasks.push({type:"update",p});
        else tasks.push({type:"create",p:{...p,
          id:(p.id.slice(0,62)+"-local-"+Date.now().toString(36)).slice(0,90),
          name:(p.name+" (기존 PC)").slice(0,80)
        }});
      }
    }
    for (const job of tasks) {
      await (job.type === "create" ? cloud.create(job.p) : cloud.update(job.p));
    }
    const synced = (await cloud.list()).map(clean).filter(Boolean);
    if (legacyPresent) localStorage.removeItem(KEY);
    return synced;
  }
  // Only upload legacy browser shortcuts after a verified owner login.
  // A newer cloud record is authoritative; unique local URLs are preserved.
  function cleanSite(item) {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') return null;
    const hex = x => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x);
    return {
      id:item.id.slice(0,80),name:item.name.slice(0,45),
      url:typeof item.url === 'string' && (!item.url || (()=>{try{return ['https:','http:'].includes(new URL(item.url).protocol);}catch{return false;}})()) ? item.url.slice(0,500) : '',
      initial:typeof item.initial === 'string' ? item.initial.slice(0,3) : '↗',
      color:hex(item.color) ? item.color : '#b7baff',
      bg:hex(item.bg) ? item.bg : '#293247'
    };
  }
  const cleanSites = rows => Array.isArray(rows) ? rows.slice(0,100).map(cleanSite).filter(Boolean) : null;
  const isStarterSites = rows => Array.isArray(rows) && rows.length===5 && rows.every((x,i)=>x.id==='slot-'+(i+1)&&x.name==='사이트 '+String(i+1).padStart(2,'0')&&!x.url);
  function localSiteSnapshot() {
    try { return cleanSites(JSON.parse(localStorage.getItem(MAIN_KEY)||'null')?.projects); }
    catch { return null; }
  }
  function clearMigratedSnapshot() {
    // Do not let a stale browser cache resurrect a link removed on another device.
    try {
      const state=JSON.parse(localStorage.getItem(MAIN_KEY)||'null');
      if(state && typeof state==='object' && Object.hasOwn(state,'projects')){
        delete state.projects;
        localStorage.setItem(MAIN_KEY,JSON.stringify(state));
      }
    } catch { /* The old snapshot can be retried on the next login. */ }
  }
  async function migratePersonalSites() {
    const remote=cleanSites(await cloud.listPersonalSites());
    const local=localSiteSnapshot();
    let next=remote;
    if(local && !isStarterSites(local)){
      if(remote===null) next=local;
      else{
        const urls=new Set(remote.filter(x=>x.url).map(x=>x.url));
        const ids=new Set(remote.map(x=>x.id));
        const additions=[];
        for(const item of local){
          if(!item.url||urls.has(item.url))continue;
          const copy={...item};
          if(ids.has(copy.id)){
            copy.id=('migrated-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)).slice(0,80);
            copy.name=(copy.name+' (기존 PC)').slice(0,45);
          }
          ids.add(copy.id);urls.add(copy.url);additions.push(copy);
        }
        if(additions.length)next=[...remote,...additions].slice(0,100);
      }
    }
    if(next!==remote)await cloud.savePersonalSites(next);
    personalSites=next;
    clearMigratedSnapshot();
  }
  function logout() {
    ready=false;items=publicItems;personalSites=null;
    if(editDialog.open)editDialog.close();
    if(detailDialog.open)detailDialog.close();
    void cloud?.logout();
    emitAuth();
    refresh();
  }
  function standaloneLoginUrl() {
    try {
      const u = new URL(window.location.href);
      if (u.hostname === "127.0.0.1") u.hostname = "localhost";
      return u.toString();
    } catch {
      return "./";
    }
  }
  function isEmbeddedFrame() {
    try { return window.self !== window.top; } catch { return true; }
  }
  function promptLogin() {
    if (authDialog.open) return;
    const embedded = isEmbeddedFrame();
    authDialog.innerHTML = '<form id="lab-login-form"><div class="lab-dialog-top"><span class="lab-overline">MY SPACE ACCOUNT · FIREBASE AUTH</span><button class="lab-x" type="button" data-project-action="close-auth" aria-label="닫기">×</button></div>' +
      '<h2>Google 계정으로 로그인</h2><p class="lab-muted">등록된 본인 Google 계정으로 로그인하면 개인 프로젝트 편집, 즐겨찾기 동기화, 내 자산 확인을 할 수 있습니다. 세션은 최대 1시간 유지됩니다.</p>' +
      '<p role="alert" class="lab-error" id="lab-auth-error"></p>' +
      '<p id="lab-auth-fallback" class="lab-muted"' + (embedded ? '' : ' hidden') + '><a href="' + el(standaloneLoginUrl()) + '" target="_blank" rel="noopener noreferrer">새 탭에서 열어 Google 로그인</a></p>' +
      '<div class="lab-dialog-actions"><button type="button" class="lab-secondary" data-project-action="close-auth">취소</button><button type="submit" class="lab-add">Google 계정으로 로그인</button></div></form>';
    authDialog.showModal();
  }
  async function login(event) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const form = event.target, button = form.querySelector('[type="submit"]');
    const errEl = form.querySelector('#lab-auth-error');
    const fallbackEl = form.querySelector('#lab-auth-fallback');
    button.disabled = true; errEl.textContent = "";
    try {
      const client = await ensureCloud();
      await client.login(window);
      if (client.state === "authorized") {
        await syncSignedInSession();
      }
    } catch(e) {
      cloudMessage = "동기화 실패";
      errEl.textContent = e.message || "Google 로그인 또는 동기화를 완료하지 못했습니다.";
      if (e?.needsStandaloneTab && fallbackEl) fallbackEl.hidden = false;
      if (cloud?.state === "authorized") cloud.lock();
    } finally { busy = false; button.disabled = false; refresh(); }
  }
  async function reloadCloud() {
    if (!hasSession() || busy) return;
    busy = true;
    try {
      items=(await cloud.list()).map(clean).filter(Boolean);
      personalSites=cleanSites(await cloud.listPersonalSites());
      await reloadPublic();
      cloudMessage="Firebase 최신 데이터";
    }
    catch(e) {cloudMessage="새로고침 실패: "+e.message;}
    finally {busy=false;refresh();}
  }
  async function writeCloudProject(mode, record) {
    await (mode === "update" ? cloud.update(record) : cloud.create(record));
    return { legacyFallback: false };
  }
  function mergeCuratedLinks(curatedLinks, existingLinks) {
    const merged = curatedLinks.map(l => ({ ...l }));
    const seenUrls = new Set(merged.map(l => l.url));
    for (const link of existingLinks || []) {
      if (!link || !safe(link.url) || seenUrls.has(link.url)) continue;
      if (["drive", "chatgpt", "other"].includes(link.type)) {
        merged.push({ ...link });
        seenUrls.add(link.url);
      }
    }
    return merged.slice(0, 20);
  }
  async function syncGitHubProjects() {
    if (!hasSession()) { promptLogin(); return; }
    if (busy) return;
    if (!window.confirm("GitHub 기준 " + GITHUB_PROJECTS().length + "개 프로젝트를 Firebase에 추가·갱신하고 빈 샘플(리프팅 모듈·AMR 동역학 시뮬레이션)을 정리할까요?\n기존 작업 메모, Drive/ChatGPT 링크, 비공개 프로젝트는 그대로 유지됩니다.")) return;
    busy = true;
    cloudMessage = "GitHub 프로젝트 목록을 반영하는 중...";
    refresh();
    try {
      const remote = (await cloud.list()).map(clean).filter(Boolean);
      const remoteById = new Map(remote.map(p => [p.id, p]));
      let added = 0, updated = 0, removed = 0, keptWithNotes = 0;
      for (const spec of GITHUB_PROJECTS()) {
        const existing = remoteById.get(spec.id);
        const record = clean({
          id: spec.id,
          name: spec.name,
          category: spec.category,
          summary: spec.summary,
          notes: existing ? existing.notes : "",
          is_public: existing ? existing.is_public : true,
          links: mergeCuratedLinks(spec.links, existing?.links)
        });
        await writeCloudProject(existing ? "update" : "create", record);
        if (existing) updated++; else added++;
      }
      for (const retiredId of RETIRED_IDS) {
        const existing = remoteById.get(retiredId);
        if (!existing) continue;
        if (existing.notes && existing.notes.trim()) { keptWithNotes++; continue; }
        await cloud.remove(retiredId);
        removed++;
      }
      items = (await cloud.list()).map(clean).filter(Boolean);
      await reloadPublic();
      const summary = "GitHub 목록 반영 완료 (추가 " + added + " · 갱신 " + updated + (removed ? " · 정리 " + removed : "") + ")";
      const extras = [];
      if (keptWithNotes) extras.push("메모가 있는 기존 항목 " + keptWithNotes + "개는 유지했습니다.");
      cloudMessage = extras.length ? summary + " — " + extras.join(" ") : summary;
    } catch (e) {
      cloudMessage = "GitHub 목록 반영 실패: " + e.message;
    } finally {
      busy = false;
      refresh();
    }
  }
  const byId = id => items.find(p => p.id === id);
  const jump = item => item.links.find(l => l.type === "simulation" || l.type === "web");
  const repo = item => item.links.find(l => l.type === "github");
  function anchor(link, className, title) {
    return '<a class="'+className+'" href="'+el(link.url)+'" target="_blank" rel="noopener noreferrer">'+el(title || link.label)+' <span aria-hidden="true">↗</span></a>';
  }
  function card(item) {
    const live = jump(item), gh = repo(item), category = CATEGORY_NAMES[item.category] || CATEGORY_NAMES.other;
    const icon = CATEGORY_ICONS[item.category] || CATEGORY_ICONS.other;
    const liveLabel = live ? (live.type === "simulation" ? "시뮬레이션" : "웹페이지") : "";
    const actions = '<button type="button" class="lab-secondary" data-project-action="detail" data-project-id="'+el(item.id)+'">상세보기</button>' +
      (gh ? anchor(gh, "lab-github", "GitHub") : "") +
      (live ? anchor(live, "lab-launch", liveLabel) : (gh ? "" : (hasSession() ? '<button type="button" class="lab-launch missing" data-project-action="edit" data-project-id="'+el(item.id)+'">+ 실행 링크 등록</button>' : '<span class="lab-kind">링크 준비 중</span>')));
    return '<article class="lab-card" data-category="'+el(item.category)+'"><div class="lab-card-top"><span class="lab-card-icon" aria-hidden="true">'+icon+'</span><span class="lab-kind" data-category="'+el(item.category)+'">'+el(category)+'</span></div>'+
      '<div class="lab-card-copy"><h3>'+el(item.name)+'</h3><p>'+el(item.summary || "설명을 추가해 주세요.")+'</p></div>'+
      '<div class="lab-card-footer">'+actions+'</div></article>';
  }
  function render(search) {
    const q = String(search || "").trim().toLocaleLowerCase();
    const display = items.filter(p => (filter === "all" || p.category === filter) &&
      (!q || [p.name,p.category,CATEGORY_NAMES[p.category]||"",p.summary,p.notes,...p.links.map(l => l.label+" "+l.url)].join(" ").toLocaleLowerCase().includes(q)));
    const counts = {};
    for (const p of items) counts[p.category] = (counts[p.category] || 0) + 1;
    const chipEntries = [["all", "전체", items.length]];
    for (const [key, name] of Object.entries(CATEGORY_NAMES)) {
      if (counts[key] || filter === key) chipEntries.push([key, name, counts[key] || 0]);
    }
    const chips = chipEntries.map(([key, name, count]) => '<button type="button" class="lab-chip'+(filter===key?" active":"")+'" data-project-action="filter" data-project-filter="'+key+'" aria-pressed="'+(filter===key)+'">'+el(name)+' <span class="lab-chip-count">'+count+'</span></button>').join("");
    const signedIn=hasSession();
    const missingSpecs = signedIn ? GITHUB_PROJECTS().filter(spec => !items.some(p => p.id === spec.id)) : [];
    const needsGitHubSync = missingSpecs.length > 0;
    const syncSubtitle = signedIn
      ? (cloudMessage ? el(cloudMessage) : (needsGitHubSync ? "최신 GitHub 프로젝트 " + GITHUB_PROJECTS().length + "개 중 " + missingSpecs.length + "개가 아직 DB에 반영되지 않았습니다. 오른쪽 버튼을 눌러 한 번에 동기화하세요." : "프로젝트 수정 및 메모는 본인 계정에 저장됩니다."))
      : "공개 프로젝트는 로그인 없이 볼 수 있습니다. 추가·수정 및 개인 메모 확인은 로그인 후 가능합니다.";
    const authBar='<div class="lab-sync"><div><strong>'+ (signedIn ? "● 로그인됨 · 편집 가능" : "● 공개 프로젝트") + '</strong><p>'+ syncSubtitle + '</p></div><div class="lab-sync-actions">'+
      (signedIn ? '<button class="'+(needsGitHubSync?'lab-launch':'lab-secondary')+'" type="button" data-project-action="sync-github"'+(busy?' disabled':'')+'>GitHub 목록 반영</button><button class="lab-secondary" type="button" data-project-action="refresh-cloud"'+(busy?' disabled':'')+'>동기화</button>' : '')+'</div></div>';
    return '<div class="lab-board">'+authBar+'<div class="lab-intro"><div><span class="lab-overline">PERSONAL DEVELOPMENT LAB</span><h2>내가 만든 프로젝트를 한곳에.</h2><p>GitHub 저장소를 중심으로 로봇·기구설계·웹/AI·게임·가족/교육 프로젝트를 한곳에서 관리합니다.</p></div><button type="button" class="lab-add" data-project-action="add">+ 프로젝트 추가</button></div>'+
      '<div class="lab-stats"><span><b>'+items.length+'</b> 전체 프로젝트</span><span><b>'+items.filter(p=>p.links.some(l=>l.type==="github")).length+'</b> GitHub 연결</span><span><b>'+items.filter(p=>jump(p)).length+'</b> 실행 링크</span></div>'+
      '<div class="lab-chips" aria-label="프로젝트 분류">'+chips+'</div>'+
      '<div class="lab-grid">'+(display.map(card).join("") || '<p class="lab-empty">일치하는 프로젝트가 없습니다. 검색어 또는 분류를 변경해 보세요.</p>')+'</div>'+
      '<p class="lab-privacy">공개 프로젝트의 이름·설명·HTTPS 링크는 누구나 볼 수 있습니다. 작업 메모와 자산은 본인 계정에 보호됩니다. 로그인 세션과 비밀번호는 브라우저에 저장되지 않습니다.</p></div>';
  }
  const detailDialog = document.createElement("dialog"); detailDialog.id = "lab-detail"; detailDialog.className = "lab-dialog";
  const editDialog = document.createElement("dialog"); editDialog.id = "lab-editor"; editDialog.className = "lab-dialog";
  document.body.append(detailDialog,editDialog);
  function detail(id) {
    const p = byId(id); if (!p) return;
    selected = id; const live = jump(p);
    const list = p.links.map(l => '<div class="lab-resource"><span><strong>'+el(l.label)+'</strong><small>'+el(TYPE_NAMES[l.type])+'</small></span>'+anchor(l,"lab-resource-link","열기")+'</div>').join("");
    detailDialog.innerHTML = '<div class="lab-dialog-top"><span class="lab-overline">'+el(CATEGORY_NAMES[p.category])+' / PROJECT DETAIL</span><button type="button" class="lab-x" data-project-action="close-detail" aria-label="닫기">×</button></div>'+
      '<h2>'+el(p.name)+'</h2><p class="lab-desc">'+el(p.summary)+'</p>'+
      (live ? '<div class="lab-primary-row">'+anchor(live,"lab-launch","웹페이지 / 시뮬레이션 실행")+'</div>' : (hasSession()?'<div class="lab-primary-row"><button type="button" class="lab-launch missing" data-project-action="edit" data-project-id="'+el(p.id)+'">+ 웹페이지 / 시뮬레이션 링크 등록</button></div>':''))+
      '<h3>관련 자료</h3>'+(list || '<p class="lab-muted">등록한 자료 링크가 없습니다.</p>')+
      (hasSession()?'<h3>작업 메모</h3><p class="lab-notes">'+el(p.notes || "메모가 없습니다.")+'</p>':'')+
      '<div class="lab-dialog-actions"><button type="button" class="lab-secondary" data-project-action="close-detail">닫기</button>'+(hasSession()?'<button type="button" class="lab-add" data-project-action="edit" data-project-id="'+el(p.id)+'">프로젝트 수정</button>':'')+'</div>';
    if (!detailDialog.open) detailDialog.showModal();
  }
  function linkRow(l={type:"github",label:"",url:""}) {
    const opts = Object.entries(TYPE_NAMES).map(([type,name])=>'<option value="'+type+'"'+(l.type===type?" selected":"")+'>'+el(name)+'</option>').join("");
    return '<div class="lab-link-row"><select class="lab-type" aria-label="링크 유형">'+opts+'</select><input class="lab-label" maxlength="75" placeholder="버튼 이름" value="'+el(l.label)+'"><input class="lab-url" type="url" maxlength="1500" placeholder="https://..." value="'+el(l.url)+'"><button type="button" class="lab-remove" data-project-action="remove-link" aria-label="링크 삭제">×</button></div>';
  }
  function edit(id) {
    if (!hasSession()) {promptLogin();return;}
    editing = id || null; const p = byId(id) || {name:"",category:"mechanical",summary:"",notes:"",links:[],is_public:false};
    if (detailDialog.open) detailDialog.close();
    const categories=Object.entries(CATEGORY_NAMES).map(([key,name])=>'<option value="'+key+'"'+(key===p.category?" selected":"")+'>'+el(name)+'</option>').join("");
    editDialog.innerHTML = '<form id="lab-form"><div class="lab-dialog-top"><span class="lab-overline">PROJECT EDITOR</span><button type="button" class="lab-x" data-project-action="close-edit" aria-label="닫기">×</button></div>'+
      '<h2>'+(editing?"프로젝트 수정":"새 프로젝트")+'</h2>'+
      '<label>프로젝트 이름<input name="name" maxlength="80" required value="'+el(p.name)+'"></label>'+
      '<label>카테고리<select name="category">'+categories+'</select></label>'+
      '<label>프로젝트 설명<textarea name="summary" rows="2" maxlength="400">'+el(p.summary)+'</textarea></label>'+
      '<label>작업 메모<textarea name="notes" rows="4" maxlength="3000">'+el(p.notes)+'</textarea></label>'+
      '<label class="lab-visibility"><input type="checkbox" name="is_public" '+(p.is_public?'checked':'')+'> 로그인하지 않아도 프로젝트 표시</label>'+
      '<p class="lab-muted">공개하면 프로젝트 이름·설명·HTTPS 링크를 누구나 볼 수 있습니다. 작업 메모와 자산은 공개되지 않습니다. 회사 내부 자료는 공개하지 마세요.</p>'+
      '<div class="lab-link-title"><strong>관련 자료 및 실행 링크</strong><button type="button" class="lab-secondary" data-project-action="add-link">+ 링크 추가</button></div>'+
      '<p class="lab-muted">웹페이지 또는 시뮬레이션 유형을 선택하면 카드에 실행 버튼이 표시됩니다.</p>'+
      '<div id="lab-link-rows">'+(p.links.length?p.links.map(linkRow).join(""):linkRow({type:"web",label:"",url:""}))+'</div>'+
      '<p id="lab-form-error" role="alert" class="lab-error"></p>'+
      '<div class="lab-dialog-actions">'+(editing?'<button type="button" class="lab-delete" data-project-action="delete" data-project-id="'+el(editing)+'">삭제</button>':"")+
      '<button type="button" class="lab-secondary" data-project-action="close-edit">취소</button><button type="submit" class="lab-add">저장</button></div></form>';
    editDialog.showModal();
    editDialog.querySelector('[name="name"]').focus();
  }
  function closeEdit() { if(editDialog.open) editDialog.close(); }
  async function save(event) {
    event.preventDefault(); const form=event.target; if (form.id!=="lab-form") return;
    const name=form.elements.name.value.trim(), category=form.elements.category.value;
    if (!name) return;
    const links=[]; let error="";
    for (const row of form.querySelectorAll(".lab-link-row")) {
      const url=row.querySelector(".lab-url").value.trim(), label=row.querySelector(".lab-label").value.trim(), type=row.querySelector(".lab-type").value;
      if (!url && !label) continue;
      if (!url || !safe(url)) {error="올바른 HTTPS 링크를 입력하세요. 로컬 시뮬레이터에 한해 http://localhost 주소를 허용합니다.";break;}
      links.push({type,label:label||TYPE_NAMES[type],url});
    }
    if (links.length>20) error="자료 링크는 최대 20개까지 등록할 수 있습니다.";
    if (error) {form.querySelector("#lab-form-error").textContent=error;return;}
    if (!hasSession() || busy) {form.querySelector("#lab-form-error").textContent="로그인이 필요합니다.";return;}
    const id=editing || "project-"+Date.now()+"-"+Math.random().toString(36).slice(2,7);
    const record=clean({id,name,category,summary:form.elements.summary.value,notes:form.elements.notes.value,links,is_public:form.elements.is_public.checked});
    busy=true; const button=form.querySelector('[type="submit"]');button.disabled=true;
    try {
      await writeCloudProject(editing ? "update" : "create", record);
      items = (await cloud.list()).map(clean).filter(Boolean);
      await reloadPublic();closeEdit();selected=id;refresh();detail(id);
    } catch(e) {form.querySelector("#lab-form-error").textContent="저장 실패: "+e.message;}
    finally {busy=false;button.disabled=false;refresh();}
  }
  function refresh() { if(typeof window.mySpaceRerender==="function") window.mySpaceRerender(); }
  document.addEventListener("click",event=>{
    const btn=event.target.closest("[data-project-action]"); if (!btn) return;
    const action=btn.dataset.projectAction, id=btn.dataset.projectId;
    if (action==="filter") {filter=btn.dataset.projectFilter;refresh();}
    else if (action==="detail") detail(id);
    else if (action==="edit") edit(id);
    else if (action==="add") edit(null);
    else if (action==="close-auth") authDialog.close();
    else if (action==="refresh-cloud") void reloadCloud();
    else if (action==="sync-github") void syncGitHubProjects();
    else if (action==="close-detail") detailDialog.close();
    else if (action==="close-edit") closeEdit();
    else if (action==="add-link") {const rows=editDialog.querySelector("#lab-link-rows");if(rows.children.length<20)rows.insertAdjacentHTML("beforeend",linkRow({type:"web"}));}
    else if (action==="remove-link") btn.closest(".lab-link-row").remove();
    else if (action==="delete") {
      if (!hasSession()) {promptLogin();return;}
      if (window.confirm("Firebase의 프로젝트와 연결된 메모·링크를 삭제하시겠습니까?")) {
        void (async()=>{if(busy)return;busy=true;try {
          await cloud.remove(id);
          items=items.filter(p=>p.id!==id);await reloadPublic();closeEdit();refresh();
        }catch(e){editDialog.querySelector("#lab-form-error").textContent="삭제 실패: "+e.message;}
        finally{busy=false;refresh();}})();
      }
    }
  });
  editDialog.addEventListener("submit",save);
  authDialog.addEventListener("submit",event=>{if(event.target.id==="lab-login-form")void login(event);});
  window.ProjectHub={
    render,
    scheduleHTML:uploadScheduleHTML,
    count:()=>items.length,
    catalog:()=>GITHUB_PROJECTS(),
    syncGitHub:syncGitHubProjects,
    add:()=>edit(null),
    exportData:()=>items.map(clean),
    importData:async raw=>{
      if(!Array.isArray(raw))return;
      const incoming=raw.slice(0,100).map(clean).filter(x=>x&&x.name);
      if(!hasSession()) {
        // Legacy backup can be migrated at the next login, but not silently marked cloud-saved.
        localStorage.setItem(KEY,JSON.stringify(incoming));
        cloudMessage="프로젝트 백업을 이 브라우저에 임시로 보관했습니다. Firebase Google 로그인 후 동기화됩니다.";
        window.alert(cloudMessage);
        return;
      }
      if(busy)throw Error("동기화 중입니다.");
      busy=true;
      try {
        const currentIds=new Set(items.map(p=>p.id));
        for(const p of incoming) {
          const original=raw.find(x=>x&&x.id===p.id);
          const existing=items.find(x=>x.id===p.id);
          if(existing && !Object.hasOwn(original||{},'is_public'))p.is_public=existing.is_public;
          await writeCloudProject(currentIds.has(p.id)?"update":"create", p);
        }
        items=(await cloud.list()).map(clean).filter(Boolean);
        await reloadPublic();
        refresh();
      }finally{busy=false;}
    },
    reset:()=>{
      // Global link reset must never silently delete synchronized projects.
      localStorage.removeItem(KEY);
      if(!hasSession()){items=publicItems;refresh();}
    },
    signedIn:hasSession,
    openLogin:promptLogin,
    logout,
    assetClient:()=>hasSession()?cloud.client:null,
    onAuthChange:fn=>{authObservers.add(fn);return()=>authObservers.delete(fn);},
    personalSites:()=>hasSession()?personalSites:null,
    savePersonalSites:async rows=>{
      if(!hasSession()||busy)throw Error('먼저 본인 계정으로 로그인해 주세요.');
      const sanitized=cleanSites(rows);
      if(!sanitized||sanitized.length!==rows.length)throw Error('저장할 사이트 형식을 확인하세요.');
      await cloud.savePersonalSites(sanitized);
      personalSites=sanitized;
      refresh();
    },
    refreshPersonalSites:async()=>{
      if(!hasSession()||busy)throw Error('먼저 본인 계정으로 로그인해 주세요.');
      personalSites=cleanSites(await cloud.listPersonalSites());
      refresh();
    }
  };
  emitAuth();
  void reloadPublic();
  void restoreSession();
})();

