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
