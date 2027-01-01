import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { database, asUser, OWNER } from './db-helper.mjs';
import { ProjectCloud } from '../assets/project-cloud.mjs';

test('PostgreSQL migration 007 expands categories, syncs 13 GitHub projects, preserves notes/extra links/private items, and retires empty placeholders', async () => {
  const db = await database(['001_assets.sql', '003_project_hub.sql', '005_public_project_catalog.sql']);
  try {
    await asUser(db, OWNER, 'authenticated');
    await db.query(
      `insert into public.project_hub_projects (id, name, category, summary, notes, links, is_public) values
       ('robot-arm', '로봇 암 설계(스칼라 로봇)', 'robotics', 'old', '비공개 메모 유지', '[{"type":"web","label":"old","url":"https://hsh3167.github.io/ROBOT-AMR-4-AXIS/sim/index.html"}]'::jsonb, true),
       ('cruze', 'Cruze Mechanical Lab', 'mechanical', 'old', '엔진 메모', '[{"type":"github","label":"GitHub","url":"https://github.com/hsh3167/cruze-mechanical-lab"},{"type":"drive","label":"CAD 드라이브","url":"https://drive.google.com/drive/folders/synthetic"}]'::jsonb, true),
       ('lifting', '리프팅 모듈', 'mechanical', 'empty repo', '', '[]'::jsonb, true),
       ('amr-sim', 'AMR 동역학 시뮬레이션', 'simulation', 'placeholder', '개인 메모가 있어 보존되어야 함', '[]'::jsonb, true),
       ('internal-tool', '회사 내부 도구', 'other', 'private', '내부 전용', '[{"type":"web","label":"내부","url":"https://10.0.0.5/app"}]'::jsonb, false)`
    );

    await db.exec('reset role;');
    await db.exec(await readFile(new URL('../supabase/migrations/007_github_projects_sync.sql', import.meta.url), 'utf8'));

    await asUser(db, OWNER, 'authenticated');
    const privateRows = (await db.query('select id, name, category, notes, links, is_public from public.project_hub_projects order by id')).rows;
    const byId = new Map(privateRows.map(r => [r.id, r]));

    // 13 GitHub projects + 1 private internal project + 1 noted amr-sim = 15 (empty-notes lifting removed)
    assert.equal(privateRows.length, 15);
    assert.equal(byId.has('lifting'), false);
    assert.equal(byId.has('amr-sim'), true);
    assert.equal(byId.get('internal-tool').is_public, false);
    assert.equal(byId.get('robot-arm').notes, '비공개 메모 유지');
    assert.equal(byId.get('project-1797431739294-sjeh7').category, 'game');
    assert.equal(byId.get('seojun-edu').category, 'family');
    assert.ok(byId.get('cruze').links.some(l => l.type === 'drive' && l.url === 'https://drive.google.com/drive/folders/synthetic'));
    assert.ok(byId.get('cruze').links.some(l => l.type === 'github' && l.url === 'https://github.com/hsh3167/cruze-mechanical-lab'));

    // Anonymous read of project_hub_public exposes the 13 GitHub projects + noted amr-sim, without private items or notes.
    await asUser(db, '', 'anon');
    const publicRows = (await db.query('select id, name, category, summary, links from public.project_hub_public order by id')).rows;
    const publicById = new Map(publicRows.map(r => [r.id, r]));
    assert.equal(publicRows.length, 14);
    assert.equal(publicById.has('internal-tool'), false);
    assert.equal(publicById.has('lifting'), false);
    assert.ok(publicById.get('seojun-edu').links.some(l => l.url === 'https://seojun-edu.vercel.app/'));
    assert.ok(publicById.get('hanseojun').links.some(l => l.url === 'https://github.com/hsh3167/hanseojun'));
  } finally {
    await db.close();
  }
});

test('AssetClient attaches PostgreSQL 23514 error code for legacy category constraint fallback', async () => {
  const cloud = new ProjectCloud(
    { url: 'https://synthetic.supabase.co', publishableKey: 'sb_publishable_synthetic_public_key' },
    async (url, opts) => {
      if (url.endsWith('/auth/v1/token?grant_type=password')) return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }), { status: 200 });
      if (url.endsWith('/auth/v1/user')) return new Response(JSON.stringify({ id: OWNER }), { status: 200 });
      if (url.endsWith('/rest/v1/rpc/asset_access_allowed')) return new Response('true', { status: 200 });
      if (opts.method === 'POST') return new Response(JSON.stringify({ code: '23514', message: 'violates check constraint' }), { status: 400 });
      return new Response('[]', { status: 200 });
    }
  );
  await cloud.login('owner@example.test', 'synthetic');
  await assert.rejects(
    cloud.create({ id: 'seojun-edu', name: 'Hero Academy', category: 'family', summary: '', notes: '', links: [], is_public: true }),
    err => err.code === '23514'
  );
});

test('PostgreSQL migration 008 adds WebBook under family, exposes it publicly, and preserves custom notes/extra links on re-run', async () => {
  const db = await database(['001_assets.sql', '003_project_hub.sql', '005_public_project_catalog.sql']);
  try {
    await db.exec(await readFile(new URL('../supabase/migrations/007_github_projects_sync.sql', import.meta.url), 'utf8'));
    const mig008 = await readFile(new URL('../supabase/migrations/008_add_webbook_project.sql', import.meta.url), 'utf8');
    await db.exec(mig008);

    await asUser(db, '', 'anon');
    const pub = (await db.query("select id, name, category, links from public.project_hub_public where id = 'webbook'")).rows;
    assert.equal(pub.length, 1);
    assert.equal(pub[0].category, 'family');
    assert.ok(pub[0].links.some(l => l.url === 'https://hsh3167.github.io/webbook/'));
    assert.ok(pub[0].links.some(l => l.url === 'https://github.com/hsh3167/webbook'));

    // Owner adds a private note and a custom Drive link, then migration 008 is re-run.
    await asUser(db, OWNER, 'authenticated');
    await db.query(
      `update public.project_hub_projects
       set notes = '서준이 영어 독서 메모',
           links = links || '[{"type":"drive","label":"참고 자료","url":"https://drive.google.com/drive/folders/webbook-ref"}]'::jsonb
       where id = 'webbook'`
    );
    await db.exec('reset role;');
    await db.exec(mig008);

    await asUser(db, OWNER, 'authenticated');
    const row = (await db.query("select notes, links from public.project_hub_projects where id = 'webbook'")).rows[0];
    assert.equal(row.notes, '서준이 영어 독서 메모');
    assert.ok(row.links.some(l => l.type === 'drive' && l.url === 'https://drive.google.com/drive/folders/webbook-ref'));
    assert.ok(row.links.some(l => l.url === 'https://hsh3167.github.io/webbook/'));
  } finally {
    await db.close();
  }
});

test('PostgreSQL migration 009 adds Formfit (AI-FITNESS) under web, exposes it publicly, and preserves custom notes/extra links on re-run', async () => {
  const db = await database(['001_assets.sql', '003_project_hub.sql', '005_public_project_catalog.sql']);
  try {
    await db.exec(await readFile(new URL('../supabase/migrations/007_github_projects_sync.sql', import.meta.url), 'utf8'));
    await db.exec(await readFile(new URL('../supabase/migrations/008_add_webbook_project.sql', import.meta.url), 'utf8'));
    const mig009 = await readFile(new URL('../supabase/migrations/009_add_ai_fitness_project.sql', import.meta.url), 'utf8');
    await db.exec(mig009);

    await asUser(db, '', 'anon');
    const pub = (await db.query("select id, name, category, links from public.project_hub_public where id = 'ai-fitness'")).rows;
    assert.equal(pub.length, 1);
    assert.equal(pub[0].category, 'web');
    assert.ok(pub[0].links.some(l => l.url === 'https://hsh3167.github.io/AI-FITNESS/'));
    assert.ok(pub[0].links.some(l => l.url === 'https://github.com/hsh3167/AI-FITNESS'));

    // Owner adds a private note and a custom Drive link, then migration 009 is re-run.
    await asUser(db, OWNER, 'authenticated');
    await db.query(
      `update public.project_hub_projects
       set notes = '스쿼트 각도 튜닝 메모',
           links = links || '[{"type":"drive","label":"운동 영상 샘플","url":"https://drive.google.com/drive/folders/ai-fitness-ref"}]'::jsonb
       where id = 'ai-fitness'`
    );
    await db.exec('reset role;');
    await db.exec(mig009);

    await asUser(db, OWNER, 'authenticated');
    const row = (await db.query("select notes, links from public.project_hub_projects where id = 'ai-fitness'")).rows[0];
    assert.equal(row.notes, '스쿼트 각도 튜닝 메모');
    assert.ok(row.links.some(l => l.type === 'drive' && l.url === 'https://drive.google.com/drive/folders/ai-fitness-ref'));
    assert.ok(row.links.some(l => l.url === 'https://hsh3167.github.io/AI-FITNESS/'));
  } finally {
    await db.close();
  }
});
