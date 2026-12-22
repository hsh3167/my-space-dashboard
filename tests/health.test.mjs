import { JSDOM } from 'jsdom';
import { workbook } from './xlsx-fixture.mjs';
import { readWorkbook } from '../health/health-data.mjs';
import assert from 'node:assert/strict';
import {parseInbody,parseCheckup} from '../health/health-data.mjs';
const sheets=[{name:'측정기록',rows:[['검사일','체중(kg)','골격근량(kg)','체지방량(kg)','체지방률(%)','InBody 점수','BMI'],['2025-01-01',70,32,12,17.14,85,25],['2025-03-04',71,33,12,16.9,86,25.1],['2025-02-03',70.5,32.4,12.1,17.16,85,25.05]]},{name:'부위별 분석',rows:[['부위별 근육(제지방) 변화'],['부위','2025-01-01','2025-02-03','2025-03-04','직전 대비(kg)'],['왼팔',3,3.1,3.2,0.1],['부위별 체지방량 변화'],['부위','2025-01-01','2025-02-03'],['왼팔',1,0.9]]}];
const body=parseInbody(sheets);
assert.equal(body.rows.length,3);assert.equal(body.rows.at(-1).date,'2025-03-04');assert.equal(body.rows.at(-1).muscle,33);assert.equal(body.rows.at(-1).score,86);assert.equal(body.segments.length,2);assert.equal(body.segments[0].values.at(-1).value,3.2);
const parsed=parseCheckup('# 검진\n- 검진일: 2025-04-01\n## 결과\n### 당뇨병 검사\n| 검사 항목 | 금회 결과 | 기준범위 | 과거 결과 |\n| --- | --- | --- | --- |\n| 혈당검사(정량)(식전) | 91 mg/dL | 70–99 mg/dL | 89 |\n### 추적검진\n- 검사기관 안내\n# 검토 요약\n1. 참고');
assert.equal(parsed.date,'2025-04-01');assert.equal(parsed.keyMetrics.length,1);assert.equal(parsed.keyMetrics[0].value,'91 mg/dL');assert.equal(parsed.followups.length,2);
assert.equal(parseInbody([{rows:[['검사일','체중(kg)','골격근량(kg)'],[45658,70,33]]}]).rows[0].date,'2025-01-01');
assert.equal(parseInbody([]).rows.length,0);
console.log('PASS: InBody rows, date sorting, Excel serial dates, segments, checkup sections and comparison entries.');

const prev=globalThis.DOMParser;globalThis.DOMParser=new JSDOM('').window.DOMParser;
try {
 const buf=workbook([['검사일','체중(kg)','골격근량(kg)','체지방률(%)','InBody 점수'],[45658,70,32,18,84],['2025-03-04',71,33,17,86]]);
 const data=parseInbody(await readWorkbook(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)));
 assert.equal(data.rows.length,2);assert.equal(data.rows[0].date,'2025-01-01');assert.equal(data.rows[1].score,86);
 console.log('PASS: synthetic XLSX compressed workbook parsed locally.');
}finally{globalThis.DOMParser=prev;}

// Health requires only Google OAuth, not ProjectHub login; no data is requested without a token.
const { mountHealth }=await import('../health/health-workspace.mjs');
const dom=new JSDOM('<section id="health-workspace"></section>',{url:'https://synthetic.example.test/'});
let callback, requested, calls=0, revoked=false;
const globals={window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,location:dom.window.location,
 google:{accounts:{oauth2:{
   initTokenClient:config=>{assert.equal(config.scope,'https://www.googleapis.com/auth/drive.readonly');assert.equal(config.include_granted_scopes,false);callback=config.callback;return {requestAccessToken:options=>{requested=options;}};},
   hasGrantedAllScopes:()=>true,revoke:(token,fn)=>{assert.equal(token,'SYNTHETIC_TOKEN');revoked=true;fn();}
 }}},
 fetch:async(url,options)=>{
   calls++;assert.equal(options.headers.Authorization,'Bearer SYNTHETIC_TOKEN');assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');
   if(url.pathname.endsWith('/files')){
     const q=url.searchParams.get('q');
     const files=q.includes("name = '자기관리'")?[{id:'synthetic_folder',name:'자기관리',mimeType:'application/vnd.google-apps.folder'}]:[{id:'synthetic_report',name:'건강검진 결과.md',mimeType:'text/markdown',size:'100',capabilities:{canDownload:true}}];
     return new Response(JSON.stringify({files}),{status:200});
   }
   assert.match(url.pathname,/\/files\/synthetic_report$/);
   return new Response('# 합성 검진\n- 검진일: 2025-01-01\n## 합성 비공개 정보\n- SYNTHETIC_DRIVE_PRIVATE',{status:200});
 }
};
const descriptors=Object.fromEntries(Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
try {
 for(const [k,v] of Object.entries(globals))Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});
 localStorage.setItem('myspace.health.oauth-client.v1','synthetic.apps.googleusercontent.com');
 let signed=false,observer;
 dom.window.ProjectHub={signedIn:()=>signed,onAuthChange:fn=>{observer=fn;}};
 const root=document.querySelector('#health-workspace');mountHealth(root);
 await Promise.resolve();await Promise.resolve();
 assert.match(root.textContent,/My Space 로그인 없이/);
 assert.equal(calls,0);assert.doesNotMatch(root.textContent,/SYNTHETIC_DRIVE_PRIVATE/);
 assert.equal(root.querySelector('[data-health-action="connect"]').disabled,false);
 root.querySelector('[data-health-action="connect"]').click();
 assert.equal(requested.prompt,'');assert.equal(calls,0);
 callback({access_token:'SYNTHETIC_TOKEN',expires_in:3600});
 // Allow the mocked Drive listing/download promises to settle.
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(signed,false);assert.ok(calls>=3);assert.match(root.textContent,/SYNTHETIC_DRIVE_PRIVATE/);
 assert.match(root.textContent,/동기화가 완료되었습니다/);
 root.querySelector('[data-health-action="disconnect"]').click();
 assert.equal(revoked,true);assert.doesNotMatch(root.textContent,/SYNTHETIC_DRIVE_PRIVATE/);
 // Explicit browser file import still works without a site account or network.
 const before=calls,input=root.querySelector('[data-health-file="checkup"]');assert.ok(input);
 Object.defineProperty(input,'files',{value:[{name:'synthetic.md',size:100,text:async()=> '# 합성 검진\n- 검진일: 2025-01-01\n## 합성 비공개 정보\n- SYNTHETIC_HEALTH_PRIVATE'}]});
 input.dispatchEvent(new dom.window.Event('change',{bubbles:true}));await new Promise(resolve=>setImmediate(resolve));
 assert.match(root.textContent,/SYNTHETIC_HEALTH_PRIVATE/);assert.equal(calls,before);
 root.querySelector('[data-health-action="clear"]').click();assert.doesNotMatch(root.textContent,/SYNTHETIC_HEALTH_PRIVATE/);
 // A genuine site logout still clears any displayed records; initial logged-out state never blocks access.
 signed=true;observer(true);
 const second=root.querySelector('[data-health-file="checkup"]');
 Object.defineProperty(second,'files',{value:[{name:'synthetic.md',size:100,text:async()=> '# 합성 검진\n- 검진일: 2025-01-01\n## 합성 비공개 정보\n- SYNTHETIC_HEALTH_PRIVATE'}]});
 second.dispatchEvent(new dom.window.Event('change',{bubbles:true}));await new Promise(resolve=>setImmediate(resolve));
 assert.match(root.textContent,/SYNTHETIC_HEALTH_PRIVATE/);
 signed=false;observer(false);assert.doesNotMatch(root.textContent,/SYNTHETIC_HEALTH_PRIVATE/);assert.ok(root.querySelector('[data-health-action="connect"]'));
 console.log('PASS: Google-only OAuth, no anonymous Drive reads, local import, disconnect and logout clearing.');
}finally{dom.window.dispatchEvent(new dom.window.Event('pagehide'));dom.window.close();for(const [k,d] of Object.entries(descriptors))if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}

const waitFor = async (predicate, timeout = 5000) => {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeout) throw new Error('Timed out waiting for async UI update');
    await new Promise(resolve => setTimeout(resolve, 10));
  }
};

// Synthetic .xlsm workbook hardening: macro binary ignored, uppercase target path, missing cell refs, rPh ignored, and sheet richness tie-break.
const { zipSync, strToU8 } = await import('fflate');
function syntheticXlsm() {
  const entries = {
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="합성기록" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="xl/worksheets/Sheet1.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>검사일</t><rPh sb="0" eb="1"><t>IGNORED</t></rPh></si><si><t>체중(kg)</t></si><si><t>골격근량(kg)</t></si><si><t>체지방률(%)</t></si></sst>',
    'xl/worksheets/Sheet1.xml': '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c t="s"><v>0</v></c><c t="s"><v>1</v></c><c t="s"><v>2</v></c><c t="s"><v>3</v></c></row><row r="2"><c><v>45657.9999999</v></c><c><v>70</v></c><c><v>32</v></c><c><v>18</v></c></row></sheetData></worksheet>',
    'xl/vbaProject.bin': 'SYNTHETIC-IGNORED-MACRO-PAYLOAD'
  };
  return zipSync(Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, strToU8(v)])));
}
const xlsmBytes = syntheticXlsm();
const xlsmAb = xlsmBytes.buffer.slice(xlsmBytes.byteOffset, xlsmBytes.byteOffset + xlsmBytes.byteLength);

const prevParser = globalThis.DOMParser;
globalThis.DOMParser = new JSDOM('').window.DOMParser;
try {
  const parsedXlsm = parseInbody(await readWorkbook(xlsmAb));
  assert.equal(parsedXlsm.rows.length, 1);
  assert.equal(parsedXlsm.rows[0].date, '2025-01-01');
  assert.equal(parsedXlsm.rows[0].weight, 70);
  assert.equal(parsedXlsm.rows[0].muscle, 32);
  assert.equal(parsedXlsm.rows[0].fatPct, 18);

  // Tie-break on equal row counts must choose the richer measurement table over an earlier summary sheet.
  const tied = parseInbody([
    { name: '대시보드', rows: [['검사일', '체중(kg)', '골격근량(kg)'], ['2025-01-01', 70, 32], ['2025-02-01', 71, 33]] },
    { name: '측정기록', rows: [['검사일', '체중(kg)', '골격근량(kg)', '체지방량(kg)', '체지방률(%)', 'InBody 점수'], ['2025-01-01', 70, 32, 12, 17, 84], ['2025-02-01', 71, 33, 12, 16.9, 85]] }
  ]);
  assert.equal(tied.rows.length, 2);
  assert.equal(tied.rows[1].score, 85);
  assert.equal(tied.rows[1].fat, 12);
  console.log('PASS: synthetic .xlsm workbook hardening and richer-sheet tie-break.');
} finally { globalThis.DOMParser = prevParser; }

// Drive sync skips temp lock files, reads .xlsm, supports local .xlsm import, and surfaces download/parse failure reasons.
const xlsmDom = new JSDOM('<section id="health-workspace"></section>', { url: 'https://synthetic.example.test/' });
let xlsmCallback, failDownload = false;
const downloadedIds = [];
const xlsmGlobals = {
  window: xlsmDom.window, document: xlsmDom.window.document, localStorage: xlsmDom.window.localStorage, location: xlsmDom.window.location, DOMParser: xlsmDom.window.DOMParser,
  google: { accounts: { oauth2: {
    initTokenClient: config => { xlsmCallback = config.callback; return { requestAccessToken: () => {} }; },
    hasGrantedAllScopes: () => true,
    revoke: (_token, fn) => fn()
  } } },
  fetch: async (url) => {
    if (url.pathname.endsWith('/files')) {
      const q = url.searchParams.get('q');
      const files = q.includes("name = '자기관리'")
        ? [{ id: 'synthetic_folder', name: '자기관리', mimeType: 'application/vnd.google-apps.folder' }]
        : [
            { id: 'synthetic_lock', name: '~$합성_인바디.xlsm', mimeType: 'application/vnd.ms-excel.sheet.macroenabled.12', size: '100', capabilities: { canDownload: true } },
            { id: 'synthetic_xlsm', name: '합성_인바디.xlsm', mimeType: 'application/vnd.ms-excel.sheet.macroenabled.12', size: String(xlsmAb.byteLength), capabilities: { canDownload: true } }
          ];
      return new Response(JSON.stringify({ files }), { status: 200 });
    }
    const id = url.pathname.split('/').pop();
    downloadedIds.push(id);
    assert.equal(url.searchParams.get('alt'), 'media');
    if (failDownload) return new Response('forbidden', { status: 403 });
    return new Response(xlsmAb.slice(0), { status: 200 });
  }
};
const xlsmDescriptors = Object.fromEntries(Object.keys(xlsmGlobals).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
try {
  for (const [k, v] of Object.entries(xlsmGlobals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  localStorage.setItem('myspace.health.oauth-client.v1', 'synthetic.apps.googleusercontent.com');
  const root = document.querySelector('#health-workspace');
  mountHealth(root);
  await Promise.resolve(); await Promise.resolve();
  const inbodyInput = root.querySelector('[data-health-file="inbody"]');
  assert.match(inbodyInput.getAttribute('accept'), /\.xlsm/);
  root.querySelector('[data-health-action="connect"]').click();
  xlsmCallback({ access_token: 'SYNTHETIC_XLSM_TOKEN', expires_in: 3600 });
  await waitFor(() => /동기화가 완료되었습니다/.test(root.textContent));
  assert.deepEqual(downloadedIds, ['synthetic_xlsm']);
  assert.match(root.textContent, /최근 검사 2025-01-01/);
  assert.match(root.textContent, /동기화가 완료되었습니다/);

  // Local .xlsm import works without network.
  root.querySelector('[data-health-action="disconnect"]').click();
  const localInput = root.querySelector('[data-health-file="inbody"]');
  Object.defineProperty(localInput, 'files', { value: [{ name: 'local_synthetic.xlsm', size: xlsmAb.byteLength, arrayBuffer: async () => xlsmAb.slice(0) }] });
  localInput.dispatchEvent(new xlsmDom.window.Event('change', { bubbles: true }));
  await waitFor(() => /파일을 읽었습니다/.test(root.textContent));
  assert.match(root.textContent, /최근 검사 2025-01-01/);
  assert.match(root.textContent, /파일을 읽었습니다/);

  // Failure reason is surfaced in status message.
  failDownload = true;
  root.querySelector('[data-health-action="connect"]').click();
  xlsmCallback({ access_token: 'SYNTHETIC_XLSM_TOKEN', expires_in: 3600 });
  await waitFor(() => /1개 파일을 읽지 못했습니다/.test(root.textContent));
  assert.match(root.textContent, /1개 파일을 읽지 못했습니다 \(Drive API 또는 읽기 권한을 확인해 주세요\.\)/);
  console.log('PASS: Drive .xlsm sync skips lock files, local .xlsm import works, and failure reason is shown.');
} finally { xlsmDom.window.dispatchEvent(new xlsmDom.window.Event('pagehide')); xlsmDom.window.close(); for (const [k, d] of Object.entries(xlsmDescriptors)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }

// Synthetic chart layout, integer score ticks, fatPct %p formatting, stale BMR fallback, InBody control columns, and checkup metrics.
const { chart } = await import('../health/health-workspace.mjs');
function axisBoxes(svgMarkup, multiYear = false) {
  const lw = multiYear ? 58 : 40;
  const d = new JSDOM(svgMarkup);
  const labels = [...d.window.document.querySelectorAll('.health-axis')].map(el => {
    const x = Number(el.getAttribute('x'));
    const anchor = el.getAttribute('text-anchor');
    const left = anchor === 'start' ? x : anchor === 'end' ? x - lw : x - lw / 2;
    return { text: el.textContent, left, right: left + lw };
  });
  const ticks = [...d.window.document.querySelectorAll('.health-gridlines text')].map(el => el.textContent);
  d.window.close();
  return { labels, ticks };
}
function assertNoOverlap(labels, minGap = 8) {
  for (let i = 1; i < labels.length; i++) {
    assert.ok(labels[i].left - labels[i - 1].right >= minGap, `Overlap between ${labels[i - 1].text} and ${labels[i].text}: ${labels[i].left - labels[i - 1].right}`);
  }
}

const closeRows = [
  { date: '2025-07-10', weight: 70, score: 82 },
  { date: '2025-09-04', weight: 69.5, score: 86 },
  { date: '2025-11-30', weight: 71, score: 89 },
  { date: '2025-12-21', weight: 70.2, score: 89 }
];
const closeBox = axisBoxes(chart(closeRows, 'weight', '체중', 'kg'));
assert.deepEqual(closeBox.labels.map(l => l.text), ['07-10', '09-04', '11-30', '12-21']);
assertNoOverlap(closeBox.labels, 8);

const scoreBox = axisBoxes(chart(closeRows, 'score', 'InBody 점수', '점'));
assert.ok(scoreBox.ticks.length === 3 && scoreBox.ticks.every(t => /^-?\d+$/.test(t)), `Expected integer score ticks, got ${scoreBox.ticks.join(',')}`);

const denseRows = Array.from({ length: 12 }, (_, i) => ({
  date: new Date(Date.UTC(2025, 0, 1 + i * 7)).toISOString().slice(0, 10),
  weight: 70 + i * 0.1
}));
const denseBox = axisBoxes(chart(denseRows, 'weight', '체중', 'kg'));
assert.equal(denseBox.labels[0].text, denseRows[0].date.slice(5));
assert.equal(denseBox.labels.at(-1).text, denseRows.at(-1).date.slice(5));
assertNoOverlap(denseBox.labels, 8);

const multiYearRows = [
  { date: '2025-11-30', weight: 70 },
  { date: '2026-01-15', weight: 69.5 }
];
const multiBox = axisBoxes(chart(multiYearRows, 'weight', '체중', 'kg'), true);
assert.deepEqual(multiBox.labels.map(l => l.text), ['25.11.30', '26.01.15']);
assertNoOverlap(multiBox.labels, 8);

const controlBody = parseInbody([{
  name: '측정기록',
  rows: [
    ['검사일', '체중(kg)', '골격근량(kg)', '체지방률(%)', '기초대사량(kcal)', '적정체중(kg)', '체중조절(kg)', '지방조절(kg)', '근육조절(kg)'],
    ['2025-01-01', 70, 32, 18.5, 1650, 68, -2, -3, 1],
    ['2025-02-01', 69, 32.5, 17.2, '', 68, -1, -2, 1]
  ]
}]);
assert.equal(controlBody.rows[0].targetWeight, 68);
assert.equal(controlBody.rows[0].weightControl, -2);
assert.equal(controlBody.rows[0].fatControl, -3);
assert.equal(controlBody.rows[0].muscleControl, 1);

const extraCheckup = parseCheckup([
  '# 합성 검진',
  '### 간기능',
  '| 검사 항목 | 금회 결과 | 기준범위 | 과거 결과 |',
  '| --- | --- | --- | --- |',
  '| γ-GTP | 25 U/L | 10-71 | 28 |',
  '### 혈액',
  '| 검사 항목 | 금회 결과 | 기준범위 | 과거 결과 |',
  '| --- | --- | --- | --- |',
  '| 혈색소 | 14.5 g/dL | 13-17 | 14.2 |',
  '### 심혈관',
  '| 검사 항목 | 금회 결과 | 기준범위 | 과거 결과 |',
  '| --- | --- | --- | --- |',
  '| 고감도 C-반응성단백(hs-CRP) | 0.1 mg/dL | <0.5 | 0.1 |'
].join('\n'));
assert.deepEqual(extraCheckup.keyMetrics.map(m => m.name), ['γ-GTP', '혈색소', 'hs-CRP']);

// Verify stat card %p formatting (no "— %p" on single row, "%p" on both deltas on multi-row) and stale BMR fallback card.
function buildSyntheticXlsx(rows) {
  const escXml = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
    const ref = String.fromCharCode(65 + ci) + (ri + 1);
    return typeof v === 'number' ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t>${escXml(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const entries = {
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="측정기록" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`
  };
  const z = zipSync(Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, strToU8(v)])));
  return z.buffer.slice(z.byteOffset, z.byteOffset + z.byteLength);
}
const cardDom = new JSDOM('<section id="health-workspace"></section>', { url: 'https://synthetic.example.test/' });
const cardGlobals = { window: cardDom.window, document: cardDom.window.document, localStorage: cardDom.window.localStorage, location: cardDom.window.location, DOMParser: cardDom.window.DOMParser };
const cardDescriptors = Object.fromEntries(Object.keys(cardGlobals).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
try {
  for (const [k, v] of Object.entries(cardGlobals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  const root = document.querySelector('#health-workspace');
  mountHealth(root);
  const singleBuf = buildSyntheticXlsx([
    ['검사일', '체중(kg)', '골격근량(kg)', '체지방률(%)'],
    ['2025-01-01', 70, 32, 18.5]
  ]);
  let fileInput = root.querySelector('[data-health-file="inbody"]');
  Object.defineProperty(fileInput, 'files', { value: [{ name: 'single.xlsx', size: singleBuf.byteLength, arrayBuffer: async () => singleBuf.slice(0) }] });
  fileInput.dispatchEvent(new cardDom.window.Event('change', { bubbles: true }));
  await waitFor(() => /총 1회/.test(root.textContent));
  assert.doesNotMatch(root.textContent, /—\s*%p/);

  const multiBuf = buildSyntheticXlsx([
    ['검사일', '체중(kg)', '골격근량(kg)', '체지방률(%)', '기초대사량(kcal)'],
    ['2025-01-01', 70, 32, 18.5, 1650],
    ['2025-02-01', 69, 32.5, 17.2, '']
  ]);
  fileInput = root.querySelector('[data-health-file="inbody"]');
  Object.defineProperty(fileInput, 'files', { value: [{ name: 'multi.xlsx', size: multiBuf.byteLength, arrayBuffer: async () => multiBuf.slice(0) }] });
  fileInput.dispatchEvent(new cardDom.window.Event('change', { bubbles: true }));
  await waitFor(() => /총 2회/.test(root.textContent));
  const stats = [...root.querySelectorAll('.health-stat')];
  const fatCard = stats.find(el => el.querySelector('span')?.textContent === '체지방률');
  assert.match(fatCard.querySelector('div').textContent, /%p/);
  assert.match(fatCard.querySelector(':scope > small').textContent, /%p/);
  const bmrCard = stats.find(el => el.querySelector('span')?.textContent === '기초대사량');
  assert.ok(bmrCard, 'BMR stat card should stay visible when latest scan omits BMR');
  assert.match(bmrCard.textContent, /01-01 기준 · 최근 미기입/);
  console.log('PASS: chart non-overlapping labels, integer score ticks, fatPct %p deltas, stale BMR card, control columns, and checkup metrics.');
} finally {
  cardDom.window.dispatchEvent(new cardDom.window.Event('pagehide'));
  cardDom.window.close();
  for (const [k, d] of Object.entries(cardDescriptors)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
}

// Synthetic 원본정보 sheet: Excel time fraction, safe Drive URL vs unsafe javascript: URL, attached to row.source.
const srcBody = parseInbody([
  {
    name: '측정기록',
    rows: [
      ['검사일', '체중(kg)', '골격근량(kg)'],
      ['2025-01-01', 70, 32],
      ['2025-02-01', 69.5, 32.5]
    ]
  },
  {
    name: '원본정보',
    rows: [
      ['원본 파일', 'InBody 검사일', '검사시간', 'Google Drive 원본', '비고'],
      ['scan1.webp', '2025-01-01', 0.5263888888888889, 'https://drive.google.com/file/d/SYNTHETIC/view', '합성 메모 1'],
      ['scan2.jpg', '2025-02-01', '09:15', 'javascript:alert(1)', '합성 메모 2']
    ]
  }
]);
assert.equal(srcBody.sources.length, 2);
assert.equal(srcBody.rows[0].source.time, '12:38');
assert.equal(srcBody.rows[0].source.url, 'https://drive.google.com/file/d/SYNTHETIC/view');
assert.equal(srcBody.rows[0].source.note, '합성 메모 1');
assert.equal(srcBody.rows[1].source.url, '');
assert.equal(srcBody.rows[1].source.time, '09:15');

// Synthetic checkup hierarchy (H2 group on H3 sections) and unit inference on summary cards only (raw table cells untouched).
const hierarchyCheckup = parseCheckup([
  '# 합성 검진',
  '## 12쪽 — 간기능 검사',
  '### 세부 간기능',
  '| 검사 항목 | 금회 결과 | 기준범위 | 과거 결과 |',
  '| --- | --- | --- | --- |',
  '| AST(SGOT) | 22 | 0-40 IU/L | 20 |',
  '| 공복혈당 | 90 mg/dL | 70-99 | 88 |',
  '## 15쪽 — 영상검사',
  '### 복부 초음파',
  '- 합성 소견 내용'
].join('\n'));
const detailLiver = hierarchyCheckup.sections.find(s => s.title === '세부 간기능');
assert.equal(detailLiver.group, '12쪽 — 간기능 검사');
assert.equal(detailLiver.tables[0].rows[0][1], '22');
const astCard = hierarchyCheckup.keyMetrics.find(m => m.name === 'AST');
assert.equal(astCard.value, '22 IU/L');
assert.equal(astCard.previous, '20 IU/L');
const glucoseCard = hierarchyCheckup.keyMetrics.find(m => m.name === '공복혈당');
assert.equal(glucoseCard.value, '90 mg/dL');
assert.equal(glucoseCard.previous, '88 mg/dL');

// Interactive chart tooltip, checkup search/expand/collapse, 바이오검사 archive, and disconnect clearing.
const fullDom = new JSDOM('<section id="health-workspace"></section>', { url: 'https://synthetic.example.test/' });
let fullCallback;
const fullGlobals = {
  window: fullDom.window, document: fullDom.window.document, localStorage: fullDom.window.localStorage, location: fullDom.window.location, DOMParser: fullDom.window.DOMParser,
  google: { accounts: { oauth2: {
    initTokenClient: config => { fullCallback = config.callback; return { requestAccessToken: () => {} }; },
    hasGrantedAllScopes: () => true,
    revoke: (_token, fn) => fn()
  } } },
  fetch: async (url) => {
    if (url.pathname.endsWith('/files')) {
      const q = url.searchParams.get('q');
      if (q.includes("name = '자기관리'")) return new Response(JSON.stringify({ files: [{ id: 'syn_root', name: '자기관리', mimeType: 'application/vnd.google-apps.folder' }] }), { status: 200 });
      if (q.includes("'syn_root'")) return new Response(JSON.stringify({ files: [
        { id: 'syn_xlsm', name: '합성_인바디.xlsm', mimeType: 'application/vnd.ms-excel.sheet.macroenabled.12', size: String(xlsmAb.byteLength), capabilities: { canDownload: true } },
        { id: 'syn_checkup_dir', name: '건강검진', mimeType: 'application/vnd.google-apps.folder' },
        { id: 'syn_bio_dir', name: '바이오검사', mimeType: 'application/vnd.google-apps.folder' }
      ] }), { status: 200 });
      if (q.includes("'syn_checkup_dir'")) return new Response(JSON.stringify({ files: [
        { id: 'syn_md', name: '건강검진 결과.md', mimeType: 'text/markdown', size: '500', capabilities: { canDownload: true } }
      ] }), { status: 200 });
      if (q.includes("'syn_bio_dir'")) return new Response(JSON.stringify({ files: [
        { id: 'syn_bio_img1', name: 'synthetic_bio_1.jpg', mimeType: 'image/jpeg', size: '100', capabilities: { canDownload: true } },
        { id: 'syn_bio_img2', name: 'synthetic_bio_2.jpg', mimeType: 'image/jpeg', size: '100', capabilities: { canDownload: true } }
      ] }), { status: 200 });
    }
    if (url.pathname.endsWith('/syn_xlsm')) return new Response(xlsmAb.slice(0), { status: 200 });
    return new Response('# 합성 검진\n## 1쪽 — 개요\n### 간기능\n- AST 정상\n## 2쪽 — 영상\n### 복부 초음파\n- 특이 소견 없음', { status: 200 });
  }
};
const fullDescriptors = Object.fromEntries(Object.keys(fullGlobals).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
try {
  for (const [k, v] of Object.entries(fullGlobals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  localStorage.setItem('myspace.health.oauth-client.v1', 'synthetic.apps.googleusercontent.com');
  const root = document.querySelector('#health-workspace');
  mountHealth(root);
  await Promise.resolve(); await Promise.resolve();
  root.querySelector('[data-health-action="connect"]').click();
  fullCallback({ access_token: 'SYNTHETIC_FULL_TOKEN', expires_in: 3600 });
  await waitFor(() => /동기화가 완료되었습니다/.test(root.textContent));

  // Tooltip interaction: focusin & click reveal, outside click hides.
  const hit = root.querySelector('.health-hit');
  const stage = hit.closest('.health-chart-stage');
  const tip = stage.querySelector('.health-tooltip');
  hit.dispatchEvent(new fullDom.window.FocusEvent('focusin', { bubbles: true }));
  assert.equal(tip.hidden, false);
  assert.match(tip.textContent, /2025-01-01/);
  assert.ok(stage.querySelector('.health-point.is-active'));
  hit.dispatchEvent(new fullDom.window.MouseEvent('click', { bubbles: true }));
  assert.equal(tip.hidden, false);
  root.querySelector('.health-heading').dispatchEvent(new fullDom.window.MouseEvent('click', { bubbles: true }));
  assert.equal(tip.hidden, true);
  assert.equal(stage.querySelector('.health-point.is-active'), null);

  // Checkup search & expand-all / collapse-all do not touch archive 바이오검사 details.
  const bioDetails = [...root.querySelectorAll('details')].find(el => el.querySelector('summary')?.textContent.includes('바이오검사 파일 목록'));
  assert.ok(bioDetails);
  assert.match(bioDetails.textContent, /2개/);
  const search = root.querySelector('[data-health-checkup-search]');
  search.value = '초음파';
  search.dispatchEvent(new fullDom.window.Event('input', { bubbles: true }));
  assert.match(root.querySelector('[data-health-checkup-count]').textContent, /1\/2개 일치/);
  assert.equal(bioDetails.hidden, false);
  const checkupItems = [...root.querySelectorAll('[data-health-checkup-list] .health-report-section')];
  assert.equal(checkupItems.filter(el => !el.hidden && el.open).length, 1);
  search.value = '';
  search.dispatchEvent(new fullDom.window.Event('input', { bubbles: true }));
  root.querySelector('[data-health-action="expand-all"]').click();
  assert.ok(checkupItems.every(el => el.open));
  assert.equal(bioDetails.open, false);
  root.querySelector('[data-health-action="collapse-all"]').click();
  assert.ok(checkupItems.every(el => !el.open));

  // Archive links appear and clear completely on disconnect.
  assert.match(root.textContent, /synthetic_bio_1\.jpg/);
  root.querySelector('[data-health-action="disconnect"]').click();
  assert.doesNotMatch(root.textContent, /synthetic_bio_1\.jpg/);
  assert.doesNotMatch(root.textContent, /원본 보관함/);
  console.log('PASS: 원본정보 parsing, H2 group & card unit inference, tooltips, checkup search/expand, and 바이오검사 archive clearing.');
} finally {
  fullDom.window.dispatchEvent(new fullDom.window.Event('pagehide'));
  fullDom.window.close();
  for (const [k, d] of Object.entries(fullDescriptors)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
}
