-- Add Formfit (AI-FITNESS exercise pose analyzer) to the owner's public personal project catalog.
-- Preserves existing private notes, manually attached Drive/ChatGPT/other links, and visibility overrides.
begin;

do $$
declare
  v_owner uuid;
  v_item jsonb := $item${
    "id": "ai-fitness",
    "name": "Formfit (AI 운동 자세 분석)",
    "category": "web",
    "summary": "TensorFlow.js MoveNet 기반으로 32종 운동 영상의 반복 횟수·관절 각도·근육 지도·운동역학을 브라우저에서 분석하는 웹앱",
    "links": [
      {"type": "web", "label": "운동 자세 분석 열기", "url": "https://hsh3167.github.io/AI-FITNESS/"},
      {"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/AI-FITNESS"}
    ]
  }$item$::jsonb;
  v_extra_links jsonb;
  v_merged_links jsonb;
begin
  select user_id into v_owner from private.asset_owner limit 1;
  if v_owner is null then
    return;
  end if;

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
end $$;

notify pgrst, 'reload schema';
commit;
