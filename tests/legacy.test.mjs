import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

async function app(url = 'https://example.test/') {
  const dom = new JSDOM(await readFile(new URL('../index.html', import.meta.url), 'utf8'), { url, runScripts: 'outside-only' });
  dom.window.scrollTo = () => {};
  dom.window.confirm = () => true;
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  dom.window.eval(await readFile(new URL('../projects.js', import.meta.url), 'utf8'));
  dom.window.eval(await readFile(new URL('../app.js', import.meta.url), 'utf8'));
  return dom;
}
test('existing personal/work/project navigation, search and assets boundary', async () => {
  const dom = await app(); const { document: d, Event } = dom.window;
  try {
    assert.equal(d.querySelector('#link-counter').textContent, '20 LINKS');
    assert.ok(d.querySelector('a[href="https://muse.ai"]'));
    assert.ok(d.querySelector('a[href="https://bird.naver.com"]'));
    assert.ok(d.querySelector('a[href="https://www.instagram.com"]'));
    assert.ok(d.querySelector('a[href="https://www.threads.com"]'));
    assert.equal(d.querySelectorAll('#dashboard-grid .section-card').length, 6);
    const search = d.querySelector('#site-search'); search.value = 'ChatGPT'; search.dispatchEvent(new Event('input'));
    assert.equal(d.querySelectorAll('#dashboard-grid .site-link').length, 1);
    d.querySelector('[data-tab="work"]').click();
    assert.equal(d.querySelector('#link-counter').textContent, '6 LINKS');
    assert.equal(d.querySelectorAll('#dashboard-grid .section-card').length, 3);
    assert.deepEqual([...d.querySelectorAll('.side-nav [data-tab]')].map(b => b.dataset.tab), ['personal', 'work', 'projects', 'mechanomancer', 'assets', 'health']);
    d.querySelector('[data-tab="projects"]').click();
    assert.equal(d.querySelector('#grid-heading').textContent, '개인 프로젝트');
    assert.equal(d.querySelectorAll('#dashboard-grid .lab-card').length, 15);
    assert.equal(d.querySelectorAll('#dashboard-grid .lab-card .lab-github').length, 15);
    assert.ok(d.querySelector('a[href="https://hsh3167.github.io/my-space-dashboard/"]'));
    assert.ok(d.querySelector('a[href="https://github.com/hsh3167/AI-FITNESS"]'));
    assert.ok(d.querySelector('a[href="https://hsh3167.github.io/AI-FITNESS/"]'));
    assert.ok(d.querySelector('a[href="https://github.com/hsh3167/SEOJUN_EDU"]'));
    assert.ok(d.querySelector('a[href="https://seojun-edu.vercel.app/"]'));
    assert.ok(d.querySelector('a[href="https://github.com/hsh3167/webbook"]'));
    assert.ok(d.querySelector('a[href="https://hsh3167.github.io/webbook/"]'));
    assert.doesNotMatch(d.querySelector('#dashboard-grid').textContent, /리프팅 모듈|AMR 동역학 시뮬레이션/);
    d.querySelector('[data-project-filter="web"]').click();
    assert.equal(d.querySelectorAll('#dashboard-grid .lab-card').length, 4);
    d.querySelector('[data-project-filter="game"]').click();
    assert.equal(d.querySelectorAll('#dashboard-grid .lab-card').length, 2);
    d.querySelector('[data-project-filter="family"]').click();
    assert.equal(d.querySelectorAll('#dashboard-grid .lab-card').length, 3);
    d.querySelector('[data-project-filter="all"]').click();
    assert.equal(d.querySelectorAll('#dashboard-grid .lab-card').length, 15);
    d.querySelector('[data-tab="mechanomancer"]').click();
    assert.equal(d.querySelector('#grid-heading').textContent, 'Hoon series 관리');
    assert.match(d.querySelector('#dashboard-grid').textContent, /인스타 · 유튜브 업로드 일정/);
    assert.match(d.querySelector('#dashboard-grid').textContent, /RM10 레코드 플레이어/);
    assert.ok(d.querySelector('a[href="https://www.instagram.com/mechanomancer3d/"]'));
    assert.ok(d.querySelector('a[href="https://www.youtube.com/@Mechanomancer3D"]'));
    d.querySelector('[data-tab="assets"]').click();
    assert.equal(d.querySelector('#asset-workspace').hidden, false);
    assert.equal(d.querySelector('#breadcrumb-active').textContent, 'Assets');
    d.querySelector('[data-tab="personal"]').click();
    assert.equal(d.querySelector('#asset-workspace').hidden, true);
    assert.equal(d.querySelector('#link-counter').textContent, '20 LINKS');
  } finally { dom.window.close(); }
});
test('personal websites section is removed; shortcut editing stays local and project catalog is public', async () => {
  const dom = await app(); const { document:d, Event } = dom.window;
  try {
    assert.equal(d.querySelectorAll('#dashboard-grid .section-card.projects').length, 0);
    assert.doesNotMatch(d.querySelector('#dashboard-grid').textContent, /개인 제작 사이트/);
    assert.equal(d.querySelector('#add-site-global'), null);
    assert.doesNotMatch(d.querySelector('.sidebar').textContent, /QUICK ACTIONS/);
    d.querySelector('#hero-add').click();
    assert.equal(d.querySelector('#site-dialog').open,true);
    assert.equal(d.querySelector('#edit-category').value,'dev');
    assert.equal(d.querySelector('#lab-auth').open,false);
    d.querySelector('#edit-name').value='Synthetic tool';
    d.querySelector('#edit-url').value='https://example.com';
    d.querySelector('#site-form').dispatchEvent(new Event('submit',{cancelable:true}));
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.ok(d.querySelector('a[href="https://example.com"]'));
    const saved=JSON.parse(dom.window.localStorage.getItem('myspace.dashboard.v1'));
    assert.ok(saved.dev.some(x=>x.name==='Synthetic tool'));
    let backup;
    dom.window.Blob=class{constructor(parts){this.parts=parts;}};
    dom.window.URL.createObjectURL=blob=>{backup=JSON.parse(blob.parts[0]);return 'blob:synthetic';};
    dom.window.URL.revokeObjectURL=()=>{};
    dom.window.HTMLAnchorElement.prototype.click=()=>{};
    d.querySelector('#export-json-settings').click();
    assert.equal(backup.app,'myspace');
    assert.equal(backup.links.workapps.length,4);
    assert.equal(backup.projects.length,15);
    assert.equal(Object.keys(backup.links).includes('assets'),false);
  } finally { dom.window.close(); }
});
test('newly added default links (Muse, Naver Bird, Instagram, Threads) are seeded once into existing storage and respect deletion', async () => {
  const legacy = {
    ai: [{ id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com' }],
    social: [{ id: 'gmail-personal', name: 'Gmail', url: 'https://mail.google.com' }]
  };
  const loadWithStorage = async (storage) => {
    const dom = new JSDOM(await readFile(new URL('../index.html', import.meta.url), 'utf8'), { url: 'https://example.test/', runScripts: 'outside-only' });
    dom.window.scrollTo = () => {};
    dom.window.confirm = () => true;
    dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; };
    for (const [k, v] of Object.entries(storage)) dom.window.localStorage.setItem(k, v);
    dom.window.eval(await readFile(new URL('../projects.js', import.meta.url), 'utf8'));
    dom.window.eval(await readFile(new URL('../app.js', import.meta.url), 'utf8'));
    return dom;
  };
  const first = await loadWithStorage({ 'myspace.dashboard.v1': JSON.stringify(legacy) });
  let snapshot;
  try {
    assert.ok(first.window.document.querySelector('a[href="https://muse.ai"]'));
    assert.ok(first.window.document.querySelector('a[href="https://bird.naver.com"]'));
    assert.ok(first.window.document.querySelector('a[href="https://www.instagram.com"]'));
    assert.ok(first.window.document.querySelector('a[href="https://www.threads.com"]'));
    const afterSeed = JSON.parse(first.window.localStorage.getItem('myspace.dashboard.v1'));
    afterSeed.ai = afterSeed.ai.filter(x => x.id !== 'muse' && x.id !== 'naver-bird');
    afterSeed.social = afterSeed.social.filter(x => x.id !== 'instagram' && x.id !== 'threads');
    snapshot = {
      'myspace.dashboard.v1': JSON.stringify(afterSeed),
      'myspace.seeded.v1': first.window.localStorage.getItem('myspace.seeded.v1')
    };
  } finally { first.window.close(); }
  const second = await loadWithStorage(snapshot);
  try {
    assert.equal(second.window.document.querySelector('a[href="https://muse.ai"]'), null);
    assert.equal(second.window.document.querySelector('a[href="https://bird.naver.com"]'), null);
    assert.equal(second.window.document.querySelector('a[href="https://www.instagram.com"]'), null);
    assert.equal(second.window.document.querySelector('a[href="https://www.threads.com"]'), null);
  } finally { second.window.close(); }
});
test('asset deep link opens only its workspace, leaving default link tabs public', async () => {
  const dom = await app('https://example.test/?view=assets');
  try { assert.equal(dom.window.document.querySelector('#asset-workspace').hidden, false); }
  finally { dom.window.close(); }
});
