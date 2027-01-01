import test from 'node:test';
import assert from 'node:assert/strict';
import { AssetClient } from '../assets/client.mjs';
import { readBookmarks, writeBookmarks, mergeUsage, mergeFirstSync, decide } from '../assets/bookmark-cloud.mjs';
import { createMockFirebase, TEST_FIREBASE_CONFIG, OWNER_USER } from './firebase-mock.mjs';

test('bookmark cloud requires owner auth, creates once and then updates in Firestore', async () => {
  const mock = createMockFirebase();
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  await assert.rejects(readBookmarks(client), /로그인/);
  await client.login();
  assert.equal(await readBookmarks(client), null);
  const links = { dev: [{ id: 'gh', name: 'GitHub', url: 'https://github.com' }] };
  const row = await writeBookmarks(client, { links, usage: { gh: { n: 2, t: 5 } }, linksUpdatedAt: 1000 });
  assert.deepEqual(row.links, links);
  assert.equal(row.links_updated_at, new Date(1000).toISOString());
  const readBack = await readBookmarks(client);
  assert.deepEqual(readBack.links, links);
  assert.deepEqual(readBack.usage, { gh: { n: 2, t: 5 } });
  await writeBookmarks(client, { links: {}, usage: {}, linksUpdatedAt: 2000 });
  const stored = mock.collectionData('dashboard_bookmarks')[OWNER_USER.uid];
  assert.equal(stored.ownerId, OWNER_USER.uid);
  assert.deepEqual(stored.links, {});
});

test('sync direction: create, first-sync pull/merge, push, pull, same', () => {
  const remote = { links_updated_at: new Date(5000).toISOString() };
  assert.equal(decide({ modifiedAt: 0, lastSyncedAt: 0 }, null), 'create');
  assert.equal(decide({ modifiedAt: 0, lastSyncedAt: 0 }, remote), 'pull');
  assert.equal(decide({ modifiedAt: 9000, lastSyncedAt: 0 }, remote), 'merge');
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
  assert.notEqual(links.dev[1].id, 'a');
  assert.deepEqual(links.media.map(x => x.id), ['c']);
});

test('usage counts merge without losing clicks from either device', () => {
  assert.deepEqual(
    mergeUsage({ a: { n: 3, t: 10 }, b: { n: 1, t: 1 } }, { a: { n: 5, t: 4 }, c: { n: 2, t: 7 } }),
    { a: { n: 5, t: 10 }, b: { n: 1, t: 1 }, c: { n: 2, t: 7 } }
  );
});

test('permission-denied on dashboard_bookmarks surfaces structured FirestoreErrorInfo', async () => {
  const mock = createMockFirebase({ permissionDeniedCollections: new Set(['dashboard_bookmarks']) });
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  await client.login();
  await assert.rejects(readBookmarks(client), err => {
    const info = JSON.parse(err.message);
    assert.equal(info.operationType, 'get');
    assert.equal(info.path, `dashboard_bookmarks/${OWNER_USER.uid}`);
    return true;
  });
});
