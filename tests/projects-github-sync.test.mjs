import test from 'node:test';
import assert from 'node:assert/strict';
import { ProjectCloud } from '../assets/project-cloud.mjs';
import { createMockFirebase, TEST_FIREBASE_CONFIG } from './firebase-mock.mjs';

test('ProjectCloud syncs public projects to project_hub_public without notes, ownerId, or internal links', async () => {
  const mock = createMockFirebase();
  const cloud = new ProjectCloud(TEST_FIREBASE_CONFIG, mock.sdk);
  await cloud.login();

  await cloud.create({
    id: 'ai-fitness',
    name: 'Formfit (AI 운동 자세 분석)',
    category: 'web',
    summary: 'AI pose feedback',
    notes: '비공개 스쿼트 각도 튜닝 메모',
    is_public: true,
    links: [
      { type: 'web', label: '웹페이지', url: 'https://hsh3167.github.io/AI-FITNESS/' },
      { type: 'github', label: 'GitHub', url: 'https://github.com/hsh3167/AI-FITNESS' },
      { type: 'other', label: '로컬', url: 'https://localhost:3000/secret' },
      { type: 'other', label: '사내망', url: 'https://192.168.0.10/admin' }
    ]
  });

  await cloud.create({
    id: 'internal-tool',
    name: '회사 내부 도구',
    category: 'other',
    summary: 'private',
    notes: '내부 전용 메모',
    is_public: false,
    links: [{ type: 'web', label: '내부', url: 'https://10.0.0.5/app' }]
  });

  // Private list returns both records with notes intact
  const priv = await cloud.list();
  assert.equal(priv.length, 2);
  assert.equal(priv.find(p => p.id === 'ai-fitness').notes, '비공개 스쿼트 각도 튜닝 메모');

  // Anonymous public catalog exposes only ai-fitness, with no notes/ownerId and only safe HTTPS links
  await cloud.logout();
  const pub = await cloud.listPublic();
  assert.equal(pub.length, 1);
  assert.equal(pub[0].id, 'ai-fitness');
  assert.equal('notes' in pub[0], false);
  assert.equal('ownerId' in pub[0], false);
  assert.deepEqual(pub[0].links.map(l => l.url), [
    'https://hsh3167.github.io/AI-FITNESS/',
    'https://github.com/hsh3167/AI-FITNESS'
  ]);

  // Unpublishing or deleting removes from project_hub_public
  await cloud.login();
  await cloud.update({
    id: 'ai-fitness',
    name: 'Formfit (AI 운동 자세 분석)',
    category: 'web',
    summary: 'AI pose feedback',
    notes: '메모 유지',
    is_public: false,
    links: [{ type: 'github', label: 'GitHub', url: 'https://github.com/hsh3167/AI-FITNESS' }]
  });
  assert.equal((await cloud.listPublic()).length, 0);

  await cloud.create({
    id: 'webbook',
    name: 'WebBook',
    category: 'family',
    summary: '영어 그림책',
    notes: '서준이 독서 메모',
    is_public: true,
    links: [{ type: 'web', label: '열기', url: 'https://hsh3167.github.io/webbook/' }]
  });
  assert.equal((await cloud.listPublic()).length, 1);
  await cloud.remove('webbook');
  assert.equal((await cloud.listPublic()).length, 0);
});
