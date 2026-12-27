import test from 'node:test';
import assert from 'node:assert/strict';
import { AssetClient } from '../assets/client.mjs';
import { readBookmarks, writeBookmarks, mergeUsage, mergeFirstSync, decide } from '../assets/bookmark-cloud.mjs';
import { database, asUser, OTHER } from './db-helper.mjs';

const config = { url: 'https://synthetic.supabase.co', publishableKey: 'sb_publishable_synthetic_test_key' };
const result = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });

function fakeService() {
  const calls = []; let stored = null;
  const fetcher = async (url, options) => {
    const parsed = new URL(url), path = parsed.pathname + parsed.search;
    calls.push({ path, method: options.method, auth: options.headers.Authorization });
    if (path.includes('/token?')) return result({ access_token: 'test-access', expires_in: 3600 });
    if (path === '/auth/v1/user') return result({ id: 'synthetic-owner' });
    if (path.endsWith('/asset_access_allowed')) return result(true);
    if (path.includes('dashboard_bookmarks')) {
      if (options.method === 'GET' && path.includes('select=owner_id')) return result(stored ? [{ owner_id: 'synthetic-owner' }] : []);
      if (options.method === 'GET') return result(stored ? [stored] : []);
      stored = { ...(stored || {}), ...JSON.parse(options.body) };
      return result([stored]);
    }
    return result([]);
  };
  return { calls, fetcher };
}

test('bookmark cloud requires owner auth, creates once and then updates', async () => {
  const { calls, fetcher } = fakeService();
  const client = new AssetClient(config, fetcher);
  await assert.rejects(readBookmarks(client), /로그인/);
  await client.login('owner@example.test', 'password-for-test');
  assert.equal(await readBookmarks(client), null);
  const links = { dev: [{ id: 'gh', name: 'GitHub', url: 'https://github.com' }] };
  const row = await writeBookmarks(client, { links, usage: { gh: { n: 2, t: 5 } }, linksUpdatedAt: 1000 });
  assert.deepEqual(row.links, links);
  assert.equal(row.links_updated_at, new Date(1000).toISOString());
  await writeBookmarks(client, { links: {}, usage: {}, linksUpdatedAt: 2000 });
  assert.ok(calls.some(c => c.method === 'POST' && c.path.includes('dashboard_bookmarks')));
  assert.ok(calls.some(c => c.method === 'PATCH' && c.path.includes('owner_id=eq.synthetic-owner')));
  assert.ok(calls.filter(c => c.path.includes('dashboard_bookmarks')).every(c => c.auth === 'Bearer test-access'));
});

test('sync direction: create, first-sync pull/merge, push, pull, same', () => {
  const remote = { links_updated_at: new Date(5000).toISOString() };
  assert.equal(decide({ modifiedAt: 0, lastSyncedAt: 0 }, null), 'create');
  assert.equal(decide({ modifiedAt: 0, lastSyncedAt: 0 }, remote), 'pull');      // fresh browser takes the cloud copy
  assert.equal(decide({ modifiedAt: 9000, lastSyncedAt: 0 }, remote), 'merge');  // customised browser, first sync
  assert.equal(decide({ modifiedAt: 9000, lastSyncedAt: 5000 }, remote), 'push');
  assert.equal(decide({ modifiedAt: 1000, lastSyncedAt: 1000 }, remote), 'pull');
  assert.equal(decide({ modifiedAt: 5000, lastSyncedAt: 5000 }, remote), 'same');
});

test('first sync keeps cloud links and adds only links unique to this browser', () => {
  const remote = { dev: [{ id: 'a', url: 'https://a.com' }], media: [] };
  const local = { dev: [{ id: 'a', url: 'https://other.com' }, { id: 'b', url: 'https://a.com' }], media: [{ id: 'c', url: 'https://c.com' }, { id: 'e', url: '' }] };
  const { links, added } = mergeFirstSync(remote, local);
  assert.equal(added, 2);
  assert.deepEqual(links.dev.map(x => x.url), ['https://a.com', 'https://other.com']);
  assert.notEqual(links.dev[1].id, 'a'); // id collision renamed
  assert.deepEqual(links.media.map(x => x.id), ['c']);
});

test('usage counts merge without losing clicks from either device', () => {
  assert.deepEqual(mergeUsage({ a: { n: 3, t: 10 }, b: { n: 1, t: 1 } }, { a: { n: 5, t: 4 }, c: { n: 2, t: 7 } }),
    { a: { n: 5, t: 10 }, b: { n: 1, t: 1 }, c: { n: 2, t: 7 } });
});

test('missing dashboard_bookmarks table (PGRST205) surfaces a migration error message', async () => {
  const fetcher = async (url) => {
    const path = new URL(url).pathname;
    if (path.includes('/token')) return result({ access_token: 'test-access', expires_in: 3600 });
    if (path === '/auth/v1/user') return result({ id: 'synthetic-owner' });
    if (path.endsWith('/asset_access_allowed')) return result(true);
    return result({ code: 'PGRST205', message: "Could not find the table 'public.dashboard_bookmarks' in the schema cache" }, 404);
  };
  const client = new AssetClient(config, fetcher);
  await client.login('owner@example.test', 'password-for-test');
  await assert.rejects(readBookmarks(client), /마이그레이션 SQL/);
});

test('PostgreSQL RLS: dashboard_bookmarks is private to the registered owner', async () => {
  const db = await database(['001_assets.sql', '006_dashboard_bookmarks.sql']);
  try {
    await asUser(db);
    await db.query(`insert into dashboard_bookmarks(links,usage) values ('{"dev":[]}','{}')`);
    assert.equal((await db.query('select * from dashboard_bookmarks')).rows.length, 1);
    await assert.rejects(db.query(`insert into dashboard_bookmarks(links) values ('[]')`)); // must be an object (and one row per owner)
    await asUser(db, OTHER);
    assert.equal((await db.query('select * from dashboard_bookmarks')).rows.length, 0);
    assert.equal((await db.query(`update dashboard_bookmarks set links='{}' returning owner_id`)).rows.length, 0);
    await assert.rejects(db.query(`insert into dashboard_bookmarks(links) values ('{}')`), /row-level security/);
    await asUser(db, OTHER, 'anon');
    await assert.rejects(db.query('select * from dashboard_bookmarks'), /permission denied/);
  } finally { await db.close(); }
});
