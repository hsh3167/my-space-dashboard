-- Expand project categories (adding 'game' and 'family') and sync the curated
-- GitHub-centered project catalog into the registered owner's workspace.
-- Preserves existing private notes, custom Drive/ChatGPT links, visibility overrides,
-- and any unrelated private projects.
begin;

alter table public.project_hub_projects
  drop constraint if exists project_hub_projects_category_check;

alter table public.project_hub_projects
  add constraint project_hub_projects_category_check
  check (category in ('robotics','mechanical','simulation','web','game','family','other'));

do $$
declare
  v_owner uuid;
  v_item jsonb;
  v_items jsonb := $catalog$[
    {
      "id": "robot-arm",
      "name": "SCARA 5절 링크 로봇 암",
      "category": "robotics",
      "summary": "회사 재고 부품 기반 5절 링크 SCARA 로봇 암 설계 및 V5.9 Astra 카메라 장착 3D 시뮬레이션",
      "links": [
        {"type": "simulation", "label": "SCARA V5.9 시뮬레이션", "url": "https://hsh3167.github.io/ROBOT-AMR-4-AXIS/sim/v59.html#camera"},
        {"type": "web", "label": "프로젝트 페이지", "url": "https://hsh3167.github.io/ROBOT-AMR-4-AXIS/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/ROBOT-AMR-4-AXIS"}
      ]
    },
    {
      "id": "project-1794929106616-1h7qd",
      "name": "대학생 AMR 프로젝트 (Pro · Eco)",
      "category": "robotics",
      "summary": "대학생 팀과 진행하는 build123d 기반 6륜 보기 링크 Pro·3030 프로파일 Eco 모델 및 주행 동역학 시뮬레이션",
      "links": [
        {"type": "simulation", "label": "3D 뷰어 · 동역학 시뮬", "url": "https://hsh3167.github.io/amr_project/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/amr_project"}
      ]
    },
    {
      "id": "rover-x-amr",
      "name": "ROVER-X 탑재형 AMR 컨셉 설계",
      "category": "robotics",
      "summary": "ROVER-X 하부 위에 수직 리프트·360° 회전 모듈·작업 모듈·RGB-D 카메라를 결합한 공장용·식당용 AMR 컨셉 설계",
      "links": [
        {"type": "simulation", "label": "컨셉 뷰어", "url": "https://hsh3167.github.io/amr_project_lifting_rotating_conveyor/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/amr_project_lifting_rotating_conveyor"}
      ]
    },
    {
      "id": "cruze",
      "name": "Cruze Mechanical Lab",
      "category": "mechanical",
      "summary": "크루즈 1.4T 전체 차량 R4/R10 모델과 V2 엔진 내부 기계 부품·구동계 동작을 탐구하는 3D 웹 플랫폼",
      "links": [
        {"type": "simulation", "label": "3D 차량 · 엔진 뷰어", "url": "https://hsh3167.github.io/cruze-mechanical-lab/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/cruze-mechanical-lab"}
      ]
    },
    {
      "id": "friday-workbench",
      "name": "FRIDAY 역설계 워크벤치",
      "category": "mechanical",
      "summary": "공개 자료와 사진을 바탕으로 유압·전동 복합 로봇 손의 구조와 치수를 추정·계산하는 독립 역설계 워크벤치",
      "links": [
        {"type": "simulation", "label": "역설계 워크벤치", "url": "https://hsh3167.github.io/holiday/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/holiday"}
      ]
    },
    {
      "id": "3d-model-showcase",
      "name": "3D 모델링 아카이브 & 쇼케이스",
      "category": "mechanical",
      "summary": "GitHub 및 Google Drive 기반 3D 모델링 아카이브와 Three.js 인터랙티브 웹 쇼케이스",
      "links": [
        {"type": "web", "label": "3D 쇼케이스", "url": "https://hsh3167.github.io/3d-model-showcase/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/3d-model-showcase"}
      ]
    },
    {
      "id": "f1",
      "name": "F1 2026 패독 대시보드",
      "category": "web",
      "summary": "2026 F1 드라이버·컨스트럭터 순위, 서킷 도면, 머신 기술 정보와 최신 뉴스를 매일 자동 갱신하는 대시보드",
      "links": [
        {"type": "web", "label": "대시보드 열기", "url": "https://hsh3167.github.io/f1-dashboard/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/f1-dashboard"}
      ]
    },
    {
      "id": "myspace",
      "name": "My Space 대시보드",
      "category": "web",
      "summary": "개인·업무 링크, 프로젝트 허브, 자산관리, 건강관리를 하나로 통합한 다크 테마 개인 대시보드",
      "links": [
        {"type": "web", "label": "배포된 웹페이지", "url": "https://hsh3167.github.io/my-space-dashboard/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/my-space-dashboard"}
      ]
    },
    {
      "id": "mechanomancer-ai-studio",
      "name": "AI Collab Studio (Mechanomancer)",
      "category": "web",
      "summary": "구독형 AI(ChatGPT·Gemini·Meta Muse) 단체톡방 토론, Mechanomancer 쇼츠 업무 분담 및 토큰 모니터링 로컬 스튜디오",
      "links": [
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/mechanomancer-ai-studio"}
      ]
    },
    {
      "id": "project-1797431739294-sjeh7",
      "name": "APEX FORMULA · MONZA 2026",
      "category": "game",
      "summary": "11개 팀과 드라이버를 선택해 몬자 서킷을 달리는 WebGL 2 기반 3D F1 레이싱 게임",
      "links": [
        {"type": "web", "label": "바로 플레이", "url": "https://hsh3167.github.io/f1_racing_game-3d-/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/f1_racing_game-3d-"}
      ]
    },
    {
      "id": "project-1794929938135-ccvxh",
      "name": "Super Kart Grand Prix V5.0",
      "category": "game",
      "summary": "PBR 텍스처, 9코스 챔피언십 컵, 고스트 타임어택 및 아케이드/시뮬레이션 모드를 지원하는 3D 카트 레이싱 게임",
      "links": [
        {"type": "web", "label": "게임 실행", "url": "https://hsh3167.github.io/CART_RACING/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/CART_RACING"}
      ]
    },
    {
      "id": "seojun-edu",
      "name": "Hero Academy (서준 초등 교육)",
      "category": "family",
      "summary": "초등 2학년 수학 12단원과 통합교과 4권을 태블릿 터치 미니게임으로 학습하는 서준이 전용 교육 PWA 웹앱",
      "links": [
        {"type": "web", "label": "웹앱 열기 (Vercel)", "url": "https://seojun-edu.vercel.app/"},
        {"type": "web", "label": "GitHub Pages", "url": "https://hsh3167.github.io/SEOJUN_EDU/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/SEOJUN_EDU"}
      ]
    },
    {
      "id": "hanseojun",
      "name": "서준이의 세계 · SEOJUN WORLD",
      "category": "family",
      "summary": "배움·추억·게임·작품 네 행성으로 구성된 서준이 개인 홈페이지 및 가족 아카이브",
      "links": [
        {"type": "web", "label": "홈페이지 열기", "url": "https://hsh3167.github.io/hanseojun/"},
        {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/hanseojun"}
      ]
    }
  ]$catalog$::jsonb;
  v_extra_links jsonb;
  v_merged_links jsonb;
begin
  select user_id into v_owner from private.asset_owner limit 1;
  if v_owner is null then
    return;
  end if;

  for v_item in select * from jsonb_array_elements(v_items)
  loop
    -- Preserve any manually attached Google Drive, ChatGPT, or other links on existing rows.
    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    into v_extra_links
    from public.project_hub_projects p,
         lateral jsonb_array_elements(p.links) as elem
    where p.owner_id = v_owner
      and p.id = v_item->>'id'
      and elem->>'type' in ('drive', 'chatgpt', 'other')
      and not exists (
        select 1
        from jsonb_array_elements(v_item->'links') as c
        where c->>'url' = elem->>'url'
      );

    select coalesce(jsonb_agg(elem), '[]'::jsonb)
    into v_merged_links
    from (
      select elem from jsonb_array_elements((v_item->'links') || coalesce(v_extra_links, '[]'::jsonb)) as elem
      limit 20
    ) sub;

    insert into public.project_hub_projects (owner_id, id, name, category, summary, notes, links, is_public)
    values (
      v_owner,
      v_item->>'id',
      v_item->>'name',
      v_item->>'category',
      v_item->>'summary',
      '',
      v_merged_links,
      true
    )
    on conflict (owner_id, id) do update set
      name = excluded.name,
      category = excluded.category,
      summary = excluded.summary,
      links = excluded.links,
      updated_at = now();
  end loop;

  -- Remove retired placeholder entries only when they have no private notes.
  delete from public.project_hub_projects
  where owner_id = v_owner
    and id in ('lifting', 'amr-sim')
    and btrim(coalesce(notes, '')) = '';
end $$;

notify pgrst, 'reload schema';
commit;
