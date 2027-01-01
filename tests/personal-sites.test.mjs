import test from 'node:test';
import assert from 'node:assert/strict';
import { ProjectCloud } from '../assets/project-cloud.mjs';
import { createMockFirebase, TEST_FIREBASE_CONFIG, OWNER_USER } from './firebase-mock.mjs';

test('personal websites require owner auth for reads and writes and support repeat updates in Firestore', async () => {
  const mock = createMockFirebase();
  const cloud = new ProjectCloud(TEST_FIREBASE_CONFIG, mock.sdk);
  await assert.rejects(cloud.listPersonalSites(), /로그인/);
  await assert.rejects(cloud.savePersonalSites([]), /로그인/);
  await cloud.login();
  assert.equal(await cloud.listPersonalSites(), null);
  const list = [{ id: 'slot-1', name: 'My Lab', url: 'https://example.com', initial: 'ML', color: '#ffffff', bg: '#333333' }];
  assert.deepEqual(await cloud.savePersonalSites(list), list);
  assert.deepEqual(await cloud.listPersonalSites(), list);
  const next = [...list, { ...list[0], id: 'slot-2', name: 'Robot Lab' }];
  await cloud.savePersonalSites(next);
  assert.deepEqual(await cloud.listPersonalSites(), next);
  assert.equal(mock.collectionData('dashboard_personal_sites')[OWNER_USER.uid].ownerId, OWNER_USER.uid);
  await cloud.logout();
  await assert.rejects(cloud.listPersonalSites(), /로그인/);
});
