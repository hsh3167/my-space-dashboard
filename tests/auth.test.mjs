import test from 'node:test';
import assert from 'node:assert/strict';
import { AssetClient, validateConfig } from '../assets/client.mjs';
import { createMockFirebase, TEST_FIREBASE_CONFIG, OWNER_USER } from './firebase-mock.mjs';

test('validateConfig accepts valid Firebase public config and rejects secret keys or malformed values', () => {
  const valid = validateConfig(TEST_FIREBASE_CONFIG);
  assert.equal(valid.projectId, 'synthetic-test');
  assert.equal(valid.firestoreDatabaseId, 'my-space-dashboard-db');
  assert.throws(() => validateConfig({ ...TEST_FIREBASE_CONFIG, private_key: '-----BEGIN PRIVATE KEY-----' }), /비밀 키/);
  assert.throws(() => validateConfig({ ...TEST_FIREBASE_CONFIG, apiKey: 'sb_secret_1234567890' }), /API 키/);
  assert.throws(() => validateConfig({ ...TEST_FIREBASE_CONFIG, authDomain: 'https://bad/url' }), /authDomain/);
  assert.throws(() => validateConfig({ ...TEST_FIREBASE_CONFIG, projectId: 'Bad Project!' }), /projectId/);
  assert.throws(() => validateConfig({ ...TEST_FIREBASE_CONFIG, firestoreDatabaseId: 'bad/db' }), /firestoreDatabaseId/);
  assert.throws(() => validateConfig({ ...TEST_FIREBASE_CONFIG, ownerEmail: 'not-an-email' }), /이메일/);
});

test('no financial reads occur before owner Google Sign-In; non-owner or unverified accounts are rejected and signed out', async () => {
  const mock = createMockFirebase({
    initialData: {
      asset_accounts: {
        a1: { ownerId: OWNER_USER.uid, label: 'Private Bank', kind: 'bank', balance: 5000, debt: 0, valuation_date: '', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }
      }
    }
  });
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  await assert.rejects(client.loadData(), /로그인/);
  assert.equal(mock.calls.length, 0);

  // Non-owner account is rejected and signed out immediately
  mock.setPopupUser({ ...OWNER_USER, uid: 'intruder-1', email: 'intruder@example.test' });
  await assert.rejects(client.login(), /등록된 본인 Google 계정/);
  assert.equal(client.state, 'locked');
  assert.equal(mock.auth.currentUser, null);
  assert.ok(mock.calls.some(c => c.op === 'signOut'));

  // Unverified email is also rejected
  mock.setPopupUser({ ...OWNER_USER, emailVerified: false });
  await assert.rejects(client.login(), /등록된 본인 Google 계정/);
  assert.equal(client.state, 'locked');

  // Verified owner succeeds and loads financial records
  mock.setPopupUser(OWNER_USER);
  await client.login();
  assert.equal(client.state, 'authorized');
  const loaded = await client.loadData();
  assert.equal(loaded.accounts.length, 1);
  assert.equal(loaded.accounts[0].label, 'Private Bank');
  await client.logout();
  assert.equal(client.state, 'locked');
  await assert.rejects(client.loadData(), /로그인/);
});

test('popup blockers and unauthorized domains flag needsStandaloneTab for browser fallback', async () => {
  const err = Object.assign(new Error('Popup blocked'), { code: 'auth/popup-blocked' });
  const mock = createMockFirebase({ popupError: err });
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  await assert.rejects(client.login(), e => e.code === 'auth/popup-blocked' && e.needsStandaloneTab === true);
});

test('127.0.0.1 is normalized to localhost before signInWithPopup', async () => {
  const mock = createMockFirebase();
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  let redirected = null;
  const fakeWin = {
    location: {
      hostname: '127.0.0.1',
      href: 'http://127.0.0.1:8000/?view=assets',
      replace(url) { redirected = url; }
    }
  };
  await client.login(fakeWin);
  assert.equal(redirected, 'http://localhost:8000/?view=assets');
  assert.equal(mock.calls.length, 0);
});

test('Firestore permission-denied surfaces JSON FirestoreErrorInfo with auth context', async () => {
  const mock = createMockFirebase({ permissionDeniedCollections: new Set(['asset_accounts']) });
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  await client.login();
  await assert.rejects(client.loadData(), err => {
    const parsed = JSON.parse(err.message);
    assert.equal(parsed.operationType, 'list');
    assert.equal(parsed.path, 'asset_accounts');
    assert.equal(parsed.authInfo.userId, OWNER_USER.uid);
    assert.equal(parsed.authInfo.email, OWNER_USER.email);
    return true;
  });
});

test('logout during an in-flight load invalidates the response', async () => {
  const mock = createMockFirebase({ delayMs: 25 });
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  await client.login();
  const pending = client.loadData();
  await client.logout();
  await assert.rejects(pending, /취소/);
});
