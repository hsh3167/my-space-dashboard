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
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.deepEqual(downloadedIds, ['synthetic_xlsm']);
  assert.match(root.textContent, /최근 검사 2025-01-01/);
  assert.match(root.textContent, /동기화가 완료되었습니다/);

  // Local .xlsm import works without network.
  root.querySelector('[data-health-action="disconnect"]').click();
  const localInput = root.querySelector('[data-health-file="inbody"]');
  Object.defineProperty(localInput, 'files', { value: [{ name: 'local_synthetic.xlsm', size: xlsmAb.byteLength, arrayBuffer: async () => xlsmAb.slice(0) }] });
  localInput.dispatchEvent(new xlsmDom.window.Event('change', { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.match(root.textContent, /최근 검사 2025-01-01/);
  assert.match(root.textContent, /파일을 읽었습니다/);

  // Failure reason is surfaced in status message.
  failDownload = true;
  root.querySelector('[data-health-action="connect"]').click();
  xlsmCallback({ access_token: 'SYNTHETIC_XLSM_TOKEN', expires_in: 3600 });
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.match(root.textContent, /1개 파일을 읽지 못했습니다 \(Drive API 또는 읽기 권한을 확인해 주세요\.\)/);
  console.log('PASS: Drive .xlsm sync skips lock files, local .xlsm import works, and failure reason is shown.');
} finally { xlsmDom.window.dispatchEvent(new xlsmDom.window.Event('pagehide')); xlsmDom.window.close(); for (const [k, d] of Object.entries(xlsmDescriptors)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
