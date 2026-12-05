import {readWorkbook,parseInbody,parseCheckup,metrics} from './health-data.mjs';

const SCOPE='https://www.googleapis.com/auth/drive.readonly';
const CONFIG='myspace.health.oauth-client.v1';
// This is a public OAuth client ID, not a client secret. Restrict the default to the authorized production origin.
const DEFAULT_CLIENT_ID=globalThis.location?.origin==='https://hsh3167.github.io'?'43937090898-8f0ts0ct5adliv39pnfsslti4ao27pre.apps.googleusercontent.com':'';
const API='https://www.googleapis.com/drive/v3/';
const XLSX='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const FOLDER='application/vnd.google-apps.folder';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format=(value,dec=2)=>value==null?'—':Number(value).toLocaleString('ko-KR',{maximumFractionDigits:dec});
const delta=(value,previous)=>value==null||previous==null?'—':`${value-previous>0?'+':''}${format(value-previous,2)}`;
const driveLink=file=>file?.id&&/^[\w-]+$/.test(file.id)?'https://drive.google.com/open?id='+encodeURIComponent(file.id):'';
const fileLink=file=>driveLink(file)?`<a class="health-link" target="_blank" rel="noopener noreferrer" href="${driveLink(file)}">원본 열기 ↗</a>`:'';
const dateLabel=s=>s?new Date(s).toLocaleString('ko-KR',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const getStoredId=()=>{try{return localStorage.getItem(CONFIG)||DEFAULT_CLIENT_ID;}catch{return DEFAULT_CLIENT_ID;}};
const setStoredId=v=>{try{localStorage.setItem(CONFIG,v);}catch{}};
let gisPromise;
function loadGIS(){
  if(globalThis.google?.accounts?.oauth2)return Promise.resolve();
  if(!gisPromise)gisPromise=new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;
    s.onload=()=>globalThis.google?.accounts?.oauth2?resolve():reject(Error('Google 인증 모듈을 읽지 못했습니다.'));
    s.onerror=()=>reject(Error('Google 인증 모듈을 읽지 못했습니다.'));document.head.append(s);
  }).catch(e=>{gisPromise=null;throw e;});
  return gisPromise;
}

function chart(rows,key,label,unit){
  const data=rows.filter(r=>r[key]!=null);if(!data.length)return '';
  const w=420,h=150,left=45,right=18,top=20,bottom=33;
  const values=data.map(r=>r[key]),min=Math.min(...values),max=Math.max(...values),pad=Math.max((max-min)*0.22,Math.abs(max)*0.015,0.05),lo=min-pad,hi=max+pad;
  const time=data.map(r=>Date.parse(r.date)),t0=time[0],t1=time.at(-1), x=i=>left+(t1===t0?0.5:(time[i]-t0)/(t1-t0))*(w-left-right),y=v=>top+(hi-v)/(hi-lo)*(h-top-bottom);
  const points=data.map((r,i)=>`${x(i)},${y(r[key])}`).join(' '), ticks=[hi,(hi+lo)/2,lo];
  return `<article class="health-chart"><div class="health-chart-title"><strong>${esc(label)}</strong><span>${esc(unit)}</span></div><div class="health-chart-number">${format(values.at(-1))} <small>${esc(unit)}</small></div><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)} 변화 추이"><g class="health-gridlines">${ticks.map(t=>`<line x1="${left}" y1="${y(t)}" x2="${w-right}" y2="${y(t)}"/><text x="${left-7}" y="${y(t)+3}" text-anchor="end">${format(t,1)}</text>`).join('')}</g>${data.length>1?`<polyline points="${points}" class="health-trend"/>`:''}${data.map((r,i)=>`<circle cx="${x(i)}" cy="${y(r[key])}" r="4.3" class="health-point"><title>${esc(r.date)}: ${format(r[key])} ${esc(unit)}</title></circle>`).join('')}${data.map((r,i)=>data.length<=5||i===0||i===data.length-1?`<text class="health-axis" x="${x(i)}" y="${h-9}" text-anchor="${i===0&&data.length>1?'start':i===data.length-1&&data.length>1?'end':'middle'}">${esc(r.date.slice(5))}</text>`:'').join('')}</svg></article>`;
}

function inbodyHTML(data,file){
  if(!data)return '<section class="health-panel health-empty"><h3>인바디 자료 대기 중</h3><p>Google Drive 연결 또는 엑셀 파일 불러오기를 진행하세요.</p></section>';
  const {rows,segments}=data;if(!rows.length)return '<section class="health-panel health-empty"><h3>측정기록을 찾지 못했습니다</h3><p>검사일, 체중(kg), 골격근량(kg)이 포함된 표를 확인해 주세요.</p></section>';
  const current=rows.at(-1),previous=rows.at(-2)||{},first=rows[0];
  const keyOrder=['score','muscle','fatPct','weight','fat','visceral','waistHip','bmr'];
  const cards=keyOrder.map(k=>metrics.find(m=>m[0]===k)).filter(m=>current[m[0]]!=null).map(([k,name,unit])=>`<article class="health-stat"><span>${esc(name)}</span><strong>${format(current[k])}<small>${esc(unit)}</small></strong><div>직전 대비 <b>${delta(current[k],previous[k])}${k==='fatPct'?' %p':''}</b></div><small>최초 대비 ${delta(current[k],first[k])}</small></article>`).join('');
  const segmentHTML=['muscle','fat'].map(kind=>{const list=segments.filter(s=>s.kind===kind&&s.values.length);if(!list.length)return '';return `<div class="health-segments"><h4>${kind==='muscle'?'부위별 제지방량':'부위별 체지방량'}</h4>${list.map(s=>{const last=s.values.at(-1),prev=s.values.at(-2);return `<div class="health-segment"><span>${esc(s.part)}</span><span><strong>${format(last.value)} kg</strong><small>${esc(last.date)}</small></span><span class="health-muted">${delta(last.value,prev?.value)} kg</span></div>`;}).join('')}</div>`;}).join('');
  return `<section class="health-section"><header class="health-section-head"><div><span class="health-eyebrow">BODY COMPOSITION</span><h2>인바디</h2><p>최근 검사 ${esc(current.date)} · 총 ${rows.length}회 · 최초 ${esc(first.date)}</p></div>${fileLink(file)}</header><div class="health-stats">${cards}</div><div class="health-charts">${['muscle','fatPct','score','weight','fat','bmi'].map(k=>{const m=metrics.find(x=>x[0]===k);return chart(rows,k,m[1],m[2]);}).join('')}</div>${segmentHTML?`<div class="health-panel"><h3>부위별 체성분</h3><p class="health-muted">각 부위의 최신 측정값과 직전 검사 대비 변화 (kg)</p><div class="health-segment-grid">${segmentHTML}</div></div>`:''}<details class="health-panel"><summary>전체 측정기록 (${rows.length}회)</summary><div class="health-table-wrap"><table><thead><tr><th>검사일</th>${metrics.map(m=>`<th>${esc(m[1])}${m[2]?' ('+esc(m[2])+')':''}</th>`).join('')}</tr></thead><tbody>${[...rows].reverse().map(r=>`<tr><th>${esc(r.date)}</th>${metrics.map(m=>`<td>${format(r[m[0]])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details></section>`;
}

function reportHTML(d){
  if(!d)return '<section class="health-panel health-empty"><h3>건강검진 자료 대기 중</h3><p>검진 정리 문서(.md 또는 .txt)를 Drive에서 읽거나 직접 불러오세요.</p></section>';
  const {report,file}=d;
  const follow=report.followups.filter(s=>s.title!=='전사 판독 메모');
  const followHtml=follow.map(s=>`<article class="health-followup"><h4>${esc(s.title)}</h4><ul>${s.lines.map(l=>`<li>${esc(l)}</li>`).join('')}</ul></article>`).join('');
  const cards=report.keyMetrics.map(k=>`<article class="health-lab"><span>${esc(k.name)}</span><strong>${esc(k.value)}</strong><small>과거: ${esc(k.previous||'—')}</small>${k.reference?`<div>보고서 기준: ${esc(k.reference)}</div>`:''}</article>`).join('');
  const sections=report.sections.map(s=>`<details class="health-report-section"><summary>${esc(s.title)}</summary>${s.lines.map(l=>`<p>${esc(l)}</p>`).join('')}${s.tables.map(t=>`<div class="health-table-wrap"><table><thead><tr>${t.header.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map((v,i)=>i===0?`<th>${esc(v)}</th>`:`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`).join('')}</details>`).join('');
  return `<section class="health-section"><header class="health-section-head"><div><span class="health-eyebrow">MEDICAL CHECKUP</span><h2>건강검진</h2><p>${report.date?'검진일 '+esc(report.date):'검진일은 원문 참조'} · 검사기관 기준과 소견 그대로 표시</p></div>${fileLink(file)}</header>${followHtml?`<div class="health-panel health-followups"><h3>보고서 소견 · 추적검사</h3><p class="health-muted">원본 문서의 추적 및 관리 항목입니다. 자동 진단이 아닙니다.</p><div class="health-followup-grid">${followHtml}</div></div>`:''}${cards?`<div class="health-panel"><h3>주요 검진 항목</h3><p class="health-muted">금회 결과 · 과거 결과 · 문서에 기재된 기준/판정</p><div class="health-labs">${cards}</div></div>`:''}<div class="health-panel"><h3>상세 검진 기록</h3><p class="health-muted">혈액검사, 소변검사, 간·신장 기능, 영상검사 등 원문 항목을 펼쳐 확인할 수 있습니다.</p>${sections}</div><p class="health-disclaimer">검진 자료의 전사 및 기록 관리용이며 진단이나 치료 권고가 아닙니다. 사진 전사본의 불확실한 값과 추적검사 일정은 검사기관의 원본 및 의료진 안내를 확인하세요.</p></section>`;
}

export function mountHealth(root){
  const hub=window.ProjectHub;
  let active=!root.hidden, token='',expires=0, revision=0, controller=null, timer=null, expiryTimer=null, busy=false, oauthReady=false, connecting=false, message='', inbody=null, inbodyFile=null, reports=[],reportIndex=0,lastSync=null, source='';
  let clientId=getStoredId(),folderId='';
  const authorized=()=>hub?.signedIn()===true;
  const connected=()=>!!token&&Date.now()<expires;
  const clearData=()=>{inbody=null;inbodyFile=null;reports=[];reportIndex=0;lastSync=null;source='';};
  const cancelWork=()=>{revision++;controller?.abort();controller=null;busy=false;connecting=false;};
  function lock(){cancelWork();token='';expires=0;clearTimeout(expiryTimer);clearData();message='';folderId='';render();}
  function render(){
    if(!active){root.replaceChildren();return;}
    const signed=authorized();
    const header=`<header class="health-heading"><div><span class="health-eyebrow">PRIVATE HEALTH WORKSPACE</span><h1>나의 건강을, <em>한눈에.</em></h1><p>체성분의 변화와 건강검진 기록을 한 공간에서 관리합니다.</p></div><span class="health-badge">${signed?'● 본인 전용':'🔒 로그인 필요'}</span></header>`;
    if(!signed){root.innerHTML=header+`<section class="health-panel health-lock"><span class="health-lock-icon">◇</span><h2>개인 건강정보 보호</h2><p>인바디 및 검진 기록은 본인 계정 로그인 후에만 열 수 있습니다.</p><button class="primary-button" type="button" data-health-action="login">로그인</button></section>`;return;}
    const details=`<details class="health-setup" ${!clientId?'open':''}><summary>Google Drive 연결 설정</summary><p>운영 웹페이지에는 기본 OAuth 클라이언트가 설정되어 있습니다. 별도 클라이언트를 사용한다면 아래 ID를 변경하세요. 클라이언트 비밀은 필요하지 않습니다.</p><ol><li><a class="health-link" href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener noreferrer">Google Drive API 활성화 ↗</a></li><li><a class="health-link" href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener noreferrer">OAuth 클라이언트 생성 ↗</a> · 웹 애플리케이션 · 테스트 사용자에 본인 Google 계정 추가</li><li>승인된 JavaScript 원본: <code>${esc(location.origin)}</code></li></ol><form data-health-form="config" class="health-config"><label>OAuth 클라이언트 ID<input name="clientId" value="${esc(clientId)}" required placeholder="…apps.googleusercontent.com" autocomplete="off" spellcheck="false"></label><label>자기관리 폴더 링크 또는 ID (선택)<input name="folderId" value="${esc(folderId)}" placeholder="자동 탐색: 자기관리" autocomplete="off"></label><button type="submit" class="primary-button">설정 저장</button></form><p class="health-muted">설정은 이 브라우저에 클라이언트 ID만 기억됩니다. Google 연결 시 Drive 읽기 전용 권한을 요청하며, 앱은 지정한 자기관리 폴더의 인바디 엑셀과 건강검진 정리 파일만 조회합니다.</p></details>`;
    const controls=`<section class="health-panel health-connection"><div class="health-connection-top"><div><strong>Google Drive <span class="health-status ${connected()?'is-connected':''}">${connected()?'연결됨':'연결 안 됨'}</span></strong><p>${lastSync?'최근 동기화 '+esc(dateLabel(lastSync))+' · '+esc(source):'원본 변경을 반영하려면 연결 후 동기화하세요.'}</p></div><div class="health-actions">${connected()?`<button class="primary-button" data-health-action="sync" ${busy?'disabled':''}>${busy?'동기화 중…':'지금 동기화'}</button><button class="ghost-button" data-health-action="disconnect">연결 해제</button>`:`<button class="primary-button" data-health-action="connect" ${busy||connecting||!oauthReady||!clientId?'disabled':''}>${connecting?'Google 인증 중…':!oauthReady?'인증 모듈 준비 중…':'Google Drive 연결'}</button>`}</div></div>${message?`<p class="health-message" role="status">${esc(message)}</p>`:''}${details}<details class="health-setup"><summary>직접 파일 불러오기 (선택)</summary><p>Google API 설정 전에도 원본 파일을 브라우저에서 바로 열 수 있습니다. 서버로 업로드되지 않으며 새로고침·로그아웃하면 지워집니다.</p><div class="health-import"><label>인바디 엑셀 (.xlsx)<input type="file" data-health-file="inbody" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ${busy?'disabled':''}></label><label>건강검진 정리 파일 (.md / .txt)<input type="file" data-health-file="checkup" accept=".md,.txt,text/plain,text/markdown" multiple ${busy?'disabled':''}></label></div></details></section>`;
    const reportSelect=reports.length>1?`<div class="health-report-select"><label>검진 기록 <select data-health-report>${reports.map((r,i)=>`<option value="${i}" ${i===reportIndex?'selected':''}>${esc(r.report.date||r.file.name)}</option>`).join('')}</select></label></div>`:'';
    root.innerHTML=header+controls+inbodyHTML(inbody,inbodyFile)+reportSelect+reportHTML(reports[reportIndex])+`<footer class="health-disclaimer">개인정보 보호: 건강정보와 Google 접근 토큰은 현재 브라우저 메모리에만 사용됩니다. 로그아웃 또는 세션 만료 시 표시와 저장 데이터를 제거합니다. GitHub에 수치, 파일 ID 또는 접근 토큰을 저장하지 않습니다.</footer>`;
  }
  async function request(path,params={},signal){
    if(!authorized()||!connected())throw Error('Google Drive를 다시 연결해 주세요.');
    const url=new URL(path,API);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
    const res=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',signal});
    if(res.status===401){token='';expires=0;clearData();throw Error('Google 인증이 만료되었습니다. 다시 연결하세요.');}
    if(res.status===403)throw Error('Drive API 또는 읽기 권한을 확인해 주세요.');
    if(!res.ok)throw Error(`Drive 요청 실패 (${res.status})`);return res;
  }
  async function list(q,signal){
    let files=[],pageToken='';do{const obj=await (await request('files',{q:'trashed = false and ('+q+')',fields:'nextPageToken,files(id,name,mimeType,modifiedTime,size,capabilities(canDownload))',orderBy:'modifiedTime desc',pageSize:'100',...(pageToken?{pageToken}:{})},signal)).json();files.push(...(obj.files||[]));pageToken=obj.nextPageToken||'';}while(pageToken&&files.length<1000);return files;
  }
  async function download(f,kind,signal){
    if(f.capabilities?.canDownload===false||Number(f.size)>16*1024*1024)throw Error('다운로드 권한 또는 파일 크기를 확인해 주세요.');
    const id=encodeURIComponent(f.id),native=f.mimeType.startsWith('application/vnd.google-apps.'),res=await request(native?'files/'+id+'/export':'files/'+id,native?{mimeType:kind==='inbody'?XLSX:'text/plain'}:{alt:'media'},signal);
    if(kind==='inbody')return parseInbody(await readWorkbook(await res.arrayBuffer()));
    const raw=await res.text();if(raw.length>2000000)throw Error('검진 문서가 너무 큽니다.');return parseCheckup(raw);
  }
  async function sync(){
    if(!active||!authorized()||!connected()||busy)return;
    const rev=++revision;busy=true;message='';controller?.abort();controller=new AbortController();const {signal}=controller;render();
    const valid=()=>rev===revision&&active&&authorized()&&connected();
    try{
      let parent=folderId;
      if(!parent){const roots=await list(`name = '자기관리' and mimeType = '${FOLDER}' and 'me' in owners`,signal);if(roots.length!==1)throw Error(roots.length?'자기관리 폴더가 여러 개입니다. 연결 설정에 폴더 링크를 입력하세요.':'자기관리 폴더를 찾지 못했습니다. 연결 설정에 폴더 링크를 입력하세요.');parent=roots[0].id;}
      if(!/^[\w-]+$/.test(parent))throw Error('폴더 ID가 올바르지 않습니다.');
      const children=await list(`'${parent}' in parents`,signal);
      const bodyFile=children.find(f=>/인바디|inbody/i.test(f.name)&&(f.mimeType===XLSX||f.mimeType==='application/vnd.google-apps.spreadsheet'||/\.xlsx$/i.test(f.name)));
      const folders=children.filter(f=>f.mimeType===FOLDER&&/건강검진/.test(f.name));
      const nested=await Promise.all(folders.map(f=>list(`'${f.id}' in parents`,signal)));
      const reportFiles=[...children,...nested.flat()].filter(f=>/건강검진|검진.*결과/i.test(f.name)&&(/\.(md|txt)$/i.test(f.name)||f.mimeType==='text/markdown'||f.mimeType==='application/vnd.google-apps.document')).slice(0,30);
      if(!bodyFile&&!reportFiles.length)throw Error('대상 엑셀 또는 건강검진 정리 문서를 찾지 못했습니다.');
      const outcomes=await Promise.allSettled([bodyFile?download(bodyFile,'inbody',signal):Promise.resolve(null),...reportFiles.map(async f=>({file:f,report:await download(f,'checkup',signal)}))]);
      if(!valid())return;
      const failures=outcomes.filter(x=>x.status==='rejected').length;
      if(outcomes[0].status==='fulfilled'&&outcomes[0].value){inbody=outcomes[0].value;inbodyFile=bodyFile;}
      if(!bodyFile){inbody=null;inbodyFile=null;}
      const loaded=outcomes.slice(1).filter(x=>x.status==='fulfilled').map(x=>x.value).sort((a,b)=>(b.report.date||'').localeCompare(a.report.date||''));
      if(loaded.length||!reportFiles.length){reports=loaded;reportIndex=0;}
      lastSync=new Date().toISOString();source='Google Drive';message=failures?`${failures}개 파일을 읽지 못했습니다. 성공한 자료만 갱신했습니다.`:'동기화가 완료되었습니다.';
    }catch(e){if(rev===revision&&active&&authorized()&&e.name!=='AbortError')message=e.message||'Drive 동기화 실패';}
    finally{if(rev===revision){busy=false;controller=null;render();}}
  }
  function connect(){
    if(!active||!authorized()||!clientId||!oauthReady||connecting)return;
    connecting=true;message='';render();const rev=revision;
    const fail=()=>{if(rev===revision&&active&&authorized()){connecting=false;message='Google 인증이 완료되지 않았습니다. 계정과 OAuth 설정을 확인하세요.';render();}};
    try{
      const client=globalThis.google.accounts.oauth2.initTokenClient({client_id:clientId,scope:SCOPE,include_granted_scopes:false,callback:resp=>{
        if(rev!==revision||!active||!authorized())return;
        if(resp.error||!resp.access_token||!globalThis.google.accounts.oauth2.hasGrantedAllScopes(resp,SCOPE)){fail();return;}
        token=resp.access_token;expires=Date.now()+Math.max(0,Number(resp.expires_in||3600)-20)*1000;connecting=false;clearTimeout(expiryTimer);
        expiryTimer=setTimeout(()=>{cancelWork();token='';expires=0;clearData();message='Google 인증 시간이 만료되었습니다.';render();},Math.max(0,expires-Date.now()));void sync();
      },error_callback:fail});
      client.requestAccessToken({prompt:'select_account'});
    }catch{fail();}
  }
  function disconnect(){const old=token;lock();if(old)try{globalThis.google?.accounts?.oauth2?.revoke(old,()=>{});}catch{}message='Google 연결을 해제했습니다.';render();}
  root.addEventListener('click',event=>{const action=event.target.closest('[data-health-action]')?.dataset.healthAction;if(action==='login'){hub?.openLogin();return;}if(!authorized())return;if(action==='connect')connect();if(action==='sync')void sync();if(action==='disconnect')disconnect();});
  root.addEventListener('submit',event=>{if(event.target.dataset.healthForm!=='config')return;event.preventDefault();if(!authorized())return;const data=new FormData(event.target),id=String(data.get('clientId')||'').trim(),raw=String(data.get('folderId')||'').trim(),folder=raw.match(/\/folders\/([\w-]+)/)?.[1]||raw;if(!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(id)||(folder&&!/^[\w-]+$/.test(folder))){message='OAuth 클라이언트 ID와 폴더 링크를 확인하세요.';render();return;}lock();clientId=id;folderId=folder;setStoredId(id);message='연결 설정을 저장했습니다. Google Drive 연결을 눌러 주세요.';render();});
  root.addEventListener('change',async event=>{
    if(!authorized())return;
    if(event.target.matches('[data-health-report]')){reportIndex=Number(event.target.value)||0;render();return;}
    const kind=event.target.dataset.healthFile,files=Array.from(event.target.files||[]);if(!kind||!files.length||busy)return;
    const rev=++revision;busy=true;render();try{if(files.some(f=>f.size>16*1024*1024))throw Error('16 MB 이하 파일만 열 수 있습니다.');if(kind==='inbody'){const next=parseInbody(await readWorkbook(await files[0].arrayBuffer()));if(!next.rows.length)throw Error('측정기록 표를 찾지 못했습니다.');if(rev!==revision||!authorized())return;inbody=next;inbodyFile={name:files[0].name};}else{const next=await Promise.all(files.slice(0,30).map(async f=>({file:{name:f.name},report:parseCheckup(await f.text())})));if(rev!==revision||!authorized())return;reports=next.sort((a,b)=>(b.report.date||'').localeCompare(a.report.date||''));reportIndex=0;}
      lastSync=new Date().toISOString();source='직접 불러오기';message='파일을 읽었습니다. 현재 세션에만 표시됩니다.';
    }catch(e){if(rev===revision)message=e.message||'파일 읽기 실패';}finally{if(rev===revision){busy=false;render();}}
  });
  function prepare(){if(active&&authorized()){void loadGIS().then(()=>{oauthReady=true;if(active&&authorized())render();}).catch(()=>{message='Google 인증 모듈을 불러오지 못했습니다. 직접 파일 불러오기는 이용할 수 있습니다.';render();});if(connected())void sync();}}
  hub?.onAuthChange(signed=>{if(!signed)lock();else if(active){render();prepare();}});
  window.addEventListener('myspace:workspace',e=>{const next=e.detail.tab==='health';if(next===active)return;active=next;if(!active){cancelWork();root.replaceChildren();}else{render();prepare();}});
  timer=setInterval(()=>{if(active&&authorized()&&connected()&&!busy&&source!=='직접 불러오기')void sync();},5*60*1000);
  window.addEventListener('pagehide',()=>{clearInterval(timer);lock();});
  render();prepare();
}

if(typeof document!=='undefined'){
  const root=document.querySelector('#health-workspace');if(root)mountHealth(root);
}
