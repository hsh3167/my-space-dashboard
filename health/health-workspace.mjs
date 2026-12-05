import {readWorkbook,parseInbody,parseCheckup,metrics} from './health-data.mjs';

const SCOPE='https://www.googleapis.com/auth/drive.readonly';
const CONFIG='myspace.health.oauth-client.v1';
const API='https://www.googleapis.com/drive/v3/';
const XLSX='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const FOLDER='application/vnd.google-apps.folder';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format=(value,dec=2)=>value==null?'?':Number(value).toLocaleString('ko-KR',{maximumFractionDigits:dec});
const delta=(value,previous)=>value==null||previous==null?'?':`${value-previous>0?'+':''}${format(value-previous,2)}`;
const driveLink=file=>file?.id&&/^[\w-]+$/.test(file.id)?'https://drive.google.com/open?id='+encodeURIComponent(file.id):'';
const fileLink=file=>driveLink(file)?`<a class="health-link" target="_blank" rel="noopener noreferrer" href="${driveLink(file)}">���� ���� ��</a>`:'';
const dateLabel=s=>s?new Date(s).toLocaleString('ko-KR',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'?';
const getStoredId=()=>{try{return localStorage.getItem(CONFIG)||'';}catch{return '';}};
const setStoredId=v=>{try{localStorage.setItem(CONFIG,v);}catch{}};
let gisPromise;
function loadGIS(){
  if(globalThis.google?.accounts?.oauth2)return Promise.resolve();
  if(!gisPromise)gisPromise=new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;
    s.onload=()=>globalThis.google?.accounts?.oauth2?resolve():reject(Error('Google ���� ����� ���� ���߽��ϴ�.'));
    s.onerror=()=>reject(Error('Google ���� ����� ���� ���߽��ϴ�.'));document.head.append(s);
  }).catch(e=>{gisPromise=null;throw e;});
  return gisPromise;
}

function chart(rows,key,label,unit){
  const data=rows.filter(r=>r[key]!=null);if(!data.length)return '';
  const w=420,h=150,left=45,right=18,top=20,bottom=33;
  const values=data.map(r=>r[key]),min=Math.min(...values),max=Math.max(...values),pad=Math.max((max-min)*0.22,Math.abs(max)*0.015,0.05),lo=min-pad,hi=max+pad;
  const time=data.map(r=>Date.parse(r.date)),t0=time[0],t1=time.at(-1), x=i=>left+(t1===t0?0.5:(time[i]-t0)/(t1-t0))*(w-left-right),y=v=>top+(hi-v)/(hi-lo)*(h-top-bottom);
  const points=data.map((r,i)=>`${x(i)},${y(r[key])}`).join(' '), ticks=[hi,(hi+lo)/2,lo];
  return `<article class="health-chart"><div class="health-chart-title"><strong>${esc(label)}</strong><span>${esc(unit)}</span></div><div class="health-chart-number">${format(values.at(-1))} <small>${esc(unit)}</small></div><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)} ��ȭ ����"><g class="health-gridlines">${ticks.map(t=>`<line x1="${left}" y1="${y(t)}" x2="${w-right}" y2="${y(t)}"/><text x="${left-7}" y="${y(t)+3}" text-anchor="end">${format(t,1)}</text>`).join('')}</g>${data.length>1?`<polyline points="${points}" class="health-trend"/>`:''}${data.map((r,i)=>`<circle cx="${x(i)}" cy="${y(r[key])}" r="4.3" class="health-point"><title>${esc(r.date)}: ${format(r[key])} ${esc(unit)}</title></circle>`).join('')}${data.map((r,i)=>data.length<=5||i===0||i===data.length-1?`<text class="health-axis" x="${x(i)}" y="${h-9}" text-anchor="${i===0&&data.length>1?'start':i===data.length-1&&data.length>1?'end':'middle'}">${esc(r.date.slice(5))}</text>`:'').join('')}</svg></article>`;
}

function inbodyHTML(data,file){
  if(!data)return '<section class="health-panel health-empty"><h3>�ιٵ� �ڷ� ��� ��</h3><p>Google Drive ���� �Ǵ� ���� ���� �ҷ����⸦ �����ϼ���.</p></section>';
  const {rows,segments}=data;if(!rows.length)return '<section class="health-panel health-empty"><h3>��������� ã�� ���߽��ϴ�</h3><p>�˻���, ü��(kg), ��ݱٷ�(kg)�� ���Ե� ǥ�� Ȯ���� �ּ���.</p></section>';
  const current=rows.at(-1),previous=rows.at(-2)||{},first=rows[0];
  const keyOrder=['score','muscle','fatPct','weight','fat','visceral','waistHip','bmr'];
  const cards=keyOrder.map(k=>metrics.find(m=>m[0]===k)).filter(m=>current[m[0]]!=null).map(([k,name,unit])=>`<article class="health-stat"><span>${esc(name)}</span><strong>${format(current[k])}<small>${esc(unit)}</small></strong><div>���� ��� <b>${delta(current[k],previous[k])}${k==='fatPct'?' %p':''}</b></div><small>���� ��� ${delta(current[k],first[k])}</small></article>`).join('');
  const segmentHTML=['muscle','fat'].map(kind=>{const list=segments.filter(s=>s.kind===kind&&s.values.length);if(!list.length)return '';return `<div class="health-segments"><h4>${kind==='muscle'?'������ �����淮':'������ ü���淮'}</h4>${list.map(s=>{const last=s.values.at(-1),prev=s.values.at(-2);return `<div class="health-segment"><span>${esc(s.part)}</span><span><strong>${format(last.value)} kg</strong><small>${esc(last.date)}</small></span><span class="health-muted">${delta(last.value,prev?.value)} kg</span></div>`;}).join('')}</div>`;}).join('');
  return `<section class="health-section"><header class="health-section-head"><div><span class="health-eyebrow">BODY COMPOSITION</span><h2>�ιٵ�</h2><p>�ֱ� �˻� ${esc(current.date)} �� �� ${rows.length}ȸ �� ���� ${esc(first.date)}</p></div>${fileLink(file)}</header><div class="health-stats">${cards}</div><div class="health-charts">${['muscle','fatPct','score','weight','fat','bmi'].map(k=>{const m=metrics.find(x=>x[0]===k);return chart(rows,k,m[1],m[2]);}).join('')}</div>${segmentHTML?`<div class="health-panel"><h3>������ ü����</h3><p class="health-muted">�� ������ �ֽ� �������� ���� �˻� ��� ��ȭ (kg)</p><div class="health-segment-grid">${segmentHTML}</div></div>`:''}<details class="health-panel"><summary>��ü ������� (${rows.length}ȸ)</summary><div class="health-table-wrap"><table><thead><tr><th>�˻���</th>${metrics.map(m=>`<th>${esc(m[1])}${m[2]?' ('+esc(m[2])+')':''}</th>`).join('')}</tr></thead><tbody>${[...rows].reverse().map(r=>`<tr><th>${esc(r.date)}</th>${metrics.map(m=>`<td>${format(r[m[0]])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details></section>`;
}

function reportHTML(d){
  if(!d)return '<section class="health-panel health-empty"><h3>�ǰ����� �ڷ� ��� ��</h3><p>���� ���� ����(.md �Ǵ� .txt)�� Drive���� �аų� ���� �ҷ�������.</p></section>';
  const {report,file}=d;
  const follow=report.followups.filter(s=>s.title!=='���� �ǵ� �޸�');
  const followHtml=follow.map(s=>`<article class="health-followup"><h4>${esc(s.title)}</h4><ul>${s.lines.map(l=>`<li>${esc(l)}</li>`).join('')}</ul></article>`).join('');
  const cards=report.keyMetrics.map(k=>`<article class="health-lab"><span>${esc(k.name)}</span><strong>${esc(k.value)}</strong><small>����: ${esc(k.previous||'?')}</small>${k.reference?`<div>������ ����: ${esc(k.reference)}</div>`:''}</article>`).join('');
  const sections=report.sections.map(s=>`<details class="health-report-section"><summary>${esc(s.title)}</summary>${s.lines.map(l=>`<p>${esc(l)}</p>`).join('')}${s.tables.map(t=>`<div class="health-table-wrap"><table><thead><tr>${t.header.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map((v,i)=>i===0?`<th>${esc(v)}</th>`:`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`).join('')}</details>`).join('');
  return `<section class="health-section"><header class="health-section-head"><div><span class="health-eyebrow">MEDICAL CHECKUP</span><h2>�ǰ�����</h2><p>${report.date?'������ '+esc(report.date):'�������� ���� ����'} �� �˻��� ���ذ� �Ұ� �״�� ǥ��</p></div>${fileLink(file)}</header>${followHtml?`<div class="health-panel health-followups"><h3>������ �Ұ� �� �����˻�</h3><p class="health-muted">���� ������ ���� �� ���� �׸��Դϴ�. �ڵ� ������ �ƴմϴ�.</p><div class="health-followup-grid">${followHtml}</div></div>`:''}${cards?`<div class="health-panel"><h3>�ֿ� ���� �׸�</h3><p class="health-muted">��ȸ ��� �� ���� ��� �� ������ ����� ����/����</p><div class="health-labs">${cards}</div></div>`:''}<div class="health-panel"><h3>�� ���� ���</h3><p class="health-muted">���װ˻�, �Һ��˻�, �������� ���, ����˻� �� ���� �׸��� ���� Ȯ���� �� �ֽ��ϴ�.</p>${sections}</div><p class="health-disclaimer">���� �ڷ��� ���� �� ��� �������̸� �����̳� ġ�� �ǰ��� �ƴմϴ�. ���� ���纻�� ��Ȯ���� ���� �����˻� ������ �˻����� ���� �� �Ƿ��� �ȳ��� Ȯ���ϼ���.</p></section>`;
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
    const header=`<header class="health-heading"><div><span class="health-eyebrow">PRIVATE HEALTH WORKSPACE</span><h1>���� �ǰ���, <em>�Ѵ���.</em></h1><p>ü������ ��ȭ�� �ǰ����� ����� �� �������� �����մϴ�.</p></div><span class="health-badge">${signed?'�� ���� ����':'?? �α��� �ʿ�'}</span></header>`;
    if(!signed){root.innerHTML=header+`<section class="health-panel health-lock"><span class="health-lock-icon">��</span><h2>���� �ǰ����� ��ȣ</h2><p>�ιٵ� �� ���� ����� ���� ���� �α��� �Ŀ��� �� �� �ֽ��ϴ�.</p><button class="primary-button" type="button" data-health-action="login">�α���</button></section>`;return;}
    const details=`<details class="health-setup" ${!clientId?'open':''}><summary>Google Drive ���� ����</summary><p>Google Cloud���� Drive API�� Ȱ��ȭ�ϰ� �� ���ø����̼� OAuth Ŭ���̾�Ʈ�� ���� ��, �Ʒ��� Ŭ���̾�Ʈ ID�� �Է��ϼ���. Ŭ���̾�Ʈ ����� �ʿ����� �ʽ��ϴ�.</p><ol><li><a class="health-link" href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener noreferrer">Google Drive API Ȱ��ȭ ��</a></li><li><a class="health-link" href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener noreferrer">OAuth Ŭ���̾�Ʈ ���� ��</a> �� �� ���ø����̼� �� �׽�Ʈ ����ڿ� ���� Google ���� �߰�</li><li>���ε� JavaScript ����: <code>${esc(location.origin)}</code></li></ol><form data-health-form="config" class="health-config"><label>OAuth Ŭ���̾�Ʈ ID<input name="clientId" value="${esc(clientId)}" required placeholder="��apps.googleusercontent.com" autocomplete="off" spellcheck="false"></label><label>�ڱ���� ���� ��ũ �Ǵ� ID (����)<input name="folderId" value="${esc(folderId)}" placeholder="�ڵ� Ž��: �ڱ����" autocomplete="off"></label><button type="submit" class="primary-button">���� ����</button></form><p class="health-muted">������ �� �������� Ŭ���̾�Ʈ ID�� ���˴ϴ�. Google ���� �� Drive �б� ���� ������ ��û�ϸ�, ���� ������ �ڱ���� ������ �ιٵ� ������ �ǰ����� ���� ���ϸ� ��ȸ�մϴ�.</p></details>`;
    const controls=`<section class="health-panel health-connection"><div class="health-connection-top"><div><strong>Google Drive <span class="health-status ${connected()?'is-connected':''}">${connected()?'�����':'���� �� ��'}</span></strong><p>${lastSync?'�ֱ� ����ȭ '+esc(dateLabel(lastSync))+' �� '+esc(source):'���� ������ �ݿ��Ϸ��� ���� �� ����ȭ�ϼ���.'}</p></div><div class="health-actions">${connected()?`<button class="primary-button" data-health-action="sync" ${busy?'disabled':''}>${busy?'����ȭ �ߡ�':'���� ����ȭ'}</button><button class="ghost-button" data-health-action="disconnect">���� ����</button>`:`<button class="primary-button" data-health-action="connect" ${busy||connecting||!oauthReady||!clientId?'disabled':''}>${connecting?'Google ���� �ߡ�':!oauthReady?'���� ��� �غ� �ߡ�':'Google Drive ����'}</button>`}</div></div>${message?`<p class="health-message" role="status">${esc(message)}</p>`:''}${details}<details class="health-setup"><summary>���� ���� �ҷ����� (����)</summary><p>Google API ���� ������ ���� ������ ���������� �ٷ� �� �� �ֽ��ϴ�. ������ ���ε���� ������ ���ΰ�ħ���α׾ƿ��ϸ� �������ϴ�.</p><div class="health-import"><label>�ιٵ� ���� (.xlsx)<input type="file" data-health-file="inbody" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ${busy?'disabled':''}></label><label>�ǰ����� ���� ���� (.md / .txt)<input type="file" data-health-file="checkup" accept=".md,.txt,text/plain,text/markdown" multiple ${busy?'disabled':''}></label></div></details></section>`;
    const reportSelect=reports.length>1?`<div class="health-report-select"><label>���� ��� <select data-health-report>${reports.map((r,i)=>`<option value="${i}" ${i===reportIndex?'selected':''}>${esc(r.report.date||r.file.name)}</option>`).join('')}</select></label></div>`:'';
    root.innerHTML=header+controls+inbodyHTML(inbody,inbodyFile)+reportSelect+reportHTML(reports[reportIndex])+`<footer class="health-disclaimer">�������� ��ȣ: �ǰ������� Google ���� ��ū�� ���� ������ �޸𸮿��� ���˴ϴ�. �α׾ƿ� �Ǵ� ���� ���� �� ǥ�ÿ� ���� �����͸� �����մϴ�. GitHub�� ��ġ, ���� ID �Ǵ� ���� ��ū�� �������� �ʽ��ϴ�.</footer>`;
  }
  async function request(path,params={},signal){
    if(!authorized()||!connected())throw Error('Google Drive�� �ٽ� ������ �ּ���.');
    const url=new URL(path,API);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
    const res=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',signal});
    if(res.status===401){token='';expires=0;clearData();throw Error('Google ������ ����Ǿ����ϴ�. �ٽ� �����ϼ���.');}
    if(res.status===403)throw Error('Drive API �Ǵ� �б� ������ Ȯ���� �ּ���.');
    if(!res.ok)throw Error(`Drive ��û ���� (${res.status})`);return res;
  }
  async function list(q,signal){
    let files=[],pageToken='';do{const obj=await (await request('files',{q:'trashed = false and ('+q+')',fields:'nextPageToken,files(id,name,mimeType,modifiedTime,size,capabilities(canDownload))',orderBy:'modifiedTime desc',pageSize:'100',...(pageToken?{pageToken}:{})},signal)).json();files.push(...(obj.files||[]));pageToken=obj.nextPageToken||'';}while(pageToken&&files.length<1000);return files;
  }
  async function download(f,kind,signal){
    if(f.capabilities?.canDownload===false||Number(f.size)>16*1024*1024)throw Error('�ٿ�ε� ���� �Ǵ� ���� ũ�⸦ Ȯ���� �ּ���.');
    const id=encodeURIComponent(f.id),native=f.mimeType.startsWith('application/vnd.google-apps.'),res=await request(native?'files/'+id+'/export':'files/'+id,native?{mimeType:kind==='inbody'?XLSX:'text/plain'}:{alt:'media'},signal);
    if(kind==='inbody')return parseInbody(await readWorkbook(await res.arrayBuffer()));
    const raw=await res.text();if(raw.length>2000000)throw Error('���� ������ �ʹ� Ů�ϴ�.');return parseCheckup(raw);
  }
  async function sync(){
    if(!active||!authorized()||!connected()||busy)return;
    const rev=++revision;busy=true;message='';controller?.abort();controller=new AbortController();const {signal}=controller;render();
    const valid=()=>rev===revision&&active&&authorized()&&connected();
    try{
      let parent=folderId;
      if(!parent){const roots=await list(`name = '�ڱ����' and mimeType = '${FOLDER}' and 'me' in owners`,signal);if(roots.length!==1)throw Error(roots.length?'�ڱ���� ������ ���� ���Դϴ�. ���� ������ ���� ��ũ�� �Է��ϼ���.':'�ڱ���� ������ ã�� ���߽��ϴ�. ���� ������ ���� ��ũ�� �Է��ϼ���.');parent=roots[0].id;}
      if(!/^[\w-]+$/.test(parent))throw Error('���� ID�� �ùٸ��� �ʽ��ϴ�.');
      const children=await list(`'${parent}' in parents`,signal);
      const bodyFile=children.find(f=>/�ιٵ�|inbody/i.test(f.name)&&(f.mimeType===XLSX||f.mimeType==='application/vnd.google-apps.spreadsheet'||/\.xlsx$/i.test(f.name)));
      const folders=children.filter(f=>f.mimeType===FOLDER&&/�ǰ�����/.test(f.name));
      const nested=await Promise.all(folders.map(f=>list(`'${f.id}' in parents`,signal)));
      const reportFiles=[...children,...nested.flat()].filter(f=>/�ǰ�����|����.*���/i.test(f.name)&&(/\.(md|txt)$/i.test(f.name)||f.mimeType==='text/markdown'||f.mimeType==='application/vnd.google-apps.document')).slice(0,30);
      if(!bodyFile&&!reportFiles.length)throw Error('��� ���� �Ǵ� �ǰ����� ���� ������ ã�� ���߽��ϴ�.');
      const outcomes=await Promise.allSettled([bodyFile?download(bodyFile,'inbody',signal):Promise.resolve(null),...reportFiles.map(async f=>({file:f,report:await download(f,'checkup',signal)}))]);
      if(!valid())return;
      const failures=outcomes.filter(x=>x.status==='rejected').length;
      if(outcomes[0].status==='fulfilled'&&outcomes[0].value){inbody=outcomes[0].value;inbodyFile=bodyFile;}
      if(!bodyFile){inbody=null;inbodyFile=null;}
      const loaded=outcomes.slice(1).filter(x=>x.status==='fulfilled').map(x=>x.value).sort((a,b)=>(b.report.date||'').localeCompare(a.report.date||''));
      if(loaded.length||!reportFiles.length){reports=loaded;reportIndex=0;}
      lastSync=new Date().toISOString();source='Google Drive';message=failures?`${failures}�� ������ ���� ���߽��ϴ�. ������ �ڷḸ �����߽��ϴ�.`:'����ȭ�� �Ϸ�Ǿ����ϴ�.';
    }catch(e){if(rev===revision&&active&&authorized()&&e.name!=='AbortError')message=e.message||'Drive ����ȭ ����';}
    finally{if(rev===revision){busy=false;controller=null;render();}}
  }
  function connect(){
    if(!active||!authorized()||!clientId||!oauthReady||connecting)return;
    connecting=true;message='';render();const rev=revision;
    const fail=()=>{if(rev===revision&&active&&authorized()){connecting=false;message='Google ������ �Ϸ���� �ʾҽ��ϴ�. ������ OAuth ������ Ȯ���ϼ���.';render();}};
    try{
      const client=globalThis.google.accounts.oauth2.initTokenClient({client_id:clientId,scope:SCOPE,include_granted_scopes:false,callback:resp=>{
        if(rev!==revision||!active||!authorized())return;
        if(resp.error||!resp.access_token||!globalThis.google.accounts.oauth2.hasGrantedAllScopes(resp,SCOPE)){fail();return;}
        token=resp.access_token;expires=Date.now()+Math.max(0,Number(resp.expires_in||3600)-20)*1000;connecting=false;clearTimeout(expiryTimer);
        expiryTimer=setTimeout(()=>{cancelWork();token='';expires=0;clearData();message='Google ���� �ð��� ����Ǿ����ϴ�.';render();},Math.max(0,expires-Date.now()));void sync();
      },error_callback:fail});
      client.requestAccessToken({prompt:'select_account'});
    }catch{fail();}
  }
  function disconnect(){const old=token;lock();if(old)try{globalThis.google?.accounts?.oauth2?.revoke(old,()=>{});}catch{}message='Google ������ �����߽��ϴ�.';render();}
  root.addEventListener('click',event=>{const action=event.target.closest('[data-health-action]')?.dataset.healthAction;if(action==='login'){hub?.openLogin();return;}if(!authorized())return;if(action==='connect')connect();if(action==='sync')void sync();if(action==='disconnect')disconnect();});
  root.addEventListener('submit',event=>{if(event.target.dataset.healthForm!=='config')return;event.preventDefault();if(!authorized())return;const data=new FormData(event.target),id=String(data.get('clientId')||'').trim(),raw=String(data.get('folderId')||'').trim(),folder=raw.match(/\/folders\/([\w-]+)/)?.[1]||raw;if(!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(id)||(folder&&!/^[\w-]+$/.test(folder))){message='OAuth Ŭ���̾�Ʈ ID�� ���� ��ũ�� Ȯ���ϼ���.';render();return;}lock();clientId=id;folderId=folder;setStoredId(id);message='���� ������ �����߽��ϴ�. Google Drive ������ ���� �ּ���.';render();});
  root.addEventListener('change',async event=>{
    if(!authorized())return;
    if(event.target.matches('[data-health-report]')){reportIndex=Number(event.target.value)||0;render();return;}
    const kind=event.target.dataset.healthFile,files=Array.from(event.target.files||[]);if(!kind||!files.length||busy)return;
    const rev=++revision;busy=true;render();try{if(files.some(f=>f.size>16*1024*1024))throw Error('16 MB ���� ���ϸ� �� �� �ֽ��ϴ�.');if(kind==='inbody'){const next=parseInbody(await readWorkbook(await files[0].arrayBuffer()));if(!next.rows.length)throw Error('������� ǥ�� ã�� ���߽��ϴ�.');if(rev!==revision||!authorized())return;inbody=next;inbodyFile={name:files[0].name};}else{const next=await Promise.all(files.slice(0,30).map(async f=>({file:{name:f.name},report:parseCheckup(await f.text())})));if(rev!==revision||!authorized())return;reports=next.sort((a,b)=>(b.report.date||'').localeCompare(a.report.date||''));reportIndex=0;}
      lastSync=new Date().toISOString();source='���� �ҷ�����';message='������ �о����ϴ�. ���� ���ǿ��� ǥ�õ˴ϴ�.';
    }catch(e){if(rev===revision)message=e.message||'���� �б� ����';}finally{if(rev===revision){busy=false;render();}}
  });
  function prepare(){if(active&&authorized()){void loadGIS().then(()=>{oauthReady=true;if(active&&authorized())render();}).catch(()=>{message='Google ���� ����� �ҷ����� ���߽��ϴ�. ���� ���� �ҷ������ �̿��� �� �ֽ��ϴ�.';render();});if(connected())void sync();}}
  hub?.onAuthChange(signed=>{if(!signed)lock();else if(active){render();prepare();}});
  window.addEventListener('myspace:workspace',e=>{const next=e.detail.tab==='health';if(next===active)return;active=next;if(!active){cancelWork();root.replaceChildren();}else{render();prepare();}});
  timer=setInterval(()=>{if(active&&authorized()&&connected()&&!busy&&source!=='���� �ҷ�����')void sync();},5*60*1000);
  window.addEventListener('pagehide',()=>{clearInterval(timer);lock();});
  render();prepare();
}

if(typeof document!=='undefined'){
  const root=document.querySelector('#health-workspace');if(root)mountHealth(root);
}
