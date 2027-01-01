'use strict';
// MY SPACE • v1.0.0 — GitHub Pages-ready, no build step or API keys.
const STORAGE_KEY = 'myspace.dashboard.v1';
const LINKS_MODIFIED_KEY = 'myspace.dashboard.modifiedAt';
const SEEDED_KEY = 'myspace.seeded.v1';
const USAGE_KEY = 'myspace.usage.v1';
const FAVICON_KEY = 'myspace.favicons';
const ADDED_DEFAULTS = [['ai','muse'],['ai','naver-bird'],['social','instagram'],['social','threads']];
const TAB_ORDER = ['personal','work','projects','mechanomancer','assets','health'];
const IS_MAC = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
const ICON_PATHS = {
 heart:'<path d="M3.5 7a5 5 0 0 1 8.5-1 5 5 0 0 1 8.5 1c3 5-3 9-8.5 14C6.5 16 0.5 12 3.5 7z"/><path d="M5 12h4l2-3 2 6 2-3h4"/>',
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
 upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 17v4h16v-4"/>',
 settings:'<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 8l-1 4 1 4 3 1 1 3 4 1 4-1 1-3 3-1 1-4-1-4-3-1-1-3-4-1-4 1-1 3z"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',
 external:'<path d="M14 4h6v6M20 4l-9 9"/><path d="M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',
 sparkles:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
 code:'<path d="m8 8-4 4 4 4m8-8 4 4-4 4M14 4l-4 16"/>',
 layers:'<path d="m12 2 9 5-9 5-9-5zM3 12l9 5 9-5M3 17l9 5 9-5"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-3c0-4 12-4 12 0v3M16 6a3 3 0 0 1 0 6M17 15c3 0 4 2 4 4v1"/>',
 play:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 6 4-6 4z"/>',
 cloud:'<path d="M7 19a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8z"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/>',
 message:'<path d="M21 11a8 8 0 0 1-8 8H6l-4 3V11a9 9 0 1 1 19 0z"/>',
 wallet:'<path d="M19 7V5a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6"/><path d="M16 13.5h2"/>',
 flame:'<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-6 6-6 9-1-1-2-2-2-4-2 2-1 5-1 7 0 4 3 7 7 7z"/>'
};
function icon(name) {return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]||ICON_PATHS.globe}</svg>`;}
function esc(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
function site(id,name,url,initial,color,bg){return {id,name,url,initial,color,bg};}
const CATEGORY_META = {
 office:{label:'AI 사무실 링크',sub:'AI 사무실에서 사용할 도구와 프로젝트',icon:'sparkles',accent:'purple'},
 portal:{label:'포털 사이트',sub:'빠른 검색과 웹 탐색',icon:'globe',accent:'blue'},
 ai:{label:'AI 도구',sub:'나의 AI 어시스턴트',icon:'sparkles',accent:'purple'},
 dev:{label:'개발 도구',sub:'Build, ship and scale',icon:'code',accent:'teal'},
 projects:{label:'개인 제작 사이트',sub:'나만의 프로젝트 바로가기',icon:'layers',accent:'purple'},
 social:{label:'소셜 & 커뮤니케이션',sub:'연결하고 소통하기',icon:'users',accent:'rose'},
 media:{label:'미디어',sub:'좋아하는 콘텐츠 즐기기',icon:'play',accent:'amber'},
 storage:{label:'클라우드 저장소',sub:'언제 어디서든 파일에 접근',icon:'cloud',accent:'blue'},
 workapps:{label:'업무 핵심 도구',sub:'메신저, 일정, 메일과 문서',icon:'briefcase',accent:'purple'},
 workparts:{label:'부품 구매 사이트',sub:'부품 검색 및 가공품 견적',icon:'grid',accent:'teal'},
 worksystems:{label:'회사 시스템 사이트',sub:'필요한 사내 시스템을 직접 등록하세요',icon:'layers',accent:'blue'}
};
const PERSONAL_IDS=['portal','ai','dev','social','media','storage'];
const WORK_IDS=['workapps','workparts','worksystems'];
function defaults(){return {
 office:[],
 portal:[site('naver','네이버','https://www.naver.com','N','#4cdb96','#203d34'),site('google','Google','https://www.google.com','G','#8ebeff','#263752')],
 ai:[site('chatgpt','ChatGPT','https://chatgpt.com','✳','#75dbc4','#1b3d3a'),site('claude','Claude','https://claude.ai','✺','#dda587','#402e2b'),site('gemini','Gemini','https://gemini.google.com','✦','#b6a5ff','#302949'),site('muse','Muse','https://muse.ai','M','#8cc8ff','#24354d'),site('naver-bird','네이버 버드','https://bird.naver.com','B','#4cdb96','#203d34')],
 dev:[site('github','GitHub','https://github.com','⌘','#eaedfa','#303541'),site('firebase','Firebase','https://console.firebase.google.com/','F','#ffca28','#3f2d14'),site('vercel','Vercel','https://vercel.com/dashboard','▲','#f2f2f7','#303542')],
 projects:Array.from({length:5},(_,i)=>site(`slot-${i+1}`,`사이트 ${String(i+1).padStart(2,'0')}`,'','+','#a7a6cb','#252b3a')),
 social:[site('gmail-personal','Gmail','https://mail.google.com','M','#e78a8a','#442b37'),site('linkedin','LinkedIn','https://www.linkedin.com','in','#7db9ef','#233a50'),site('navercafe','네이버 카페','https://cafe.naver.com','C','#75daa7','#234133'),site('instagram','Instagram','https://www.instagram.com','IG','#f090b8','#47283b'),site('threads','Threads','https://www.threads.com','@','#e6e8f2','#2d303c')],
 media:[site('netflix','Netflix','https://www.netflix.com','N','#f17580','#48252e'),site('coupang','쿠팡플레이','https://www.coupangplay.com','C','#90a8ef','#293451'),site('youtube','YouTube','https://www.youtube.com','▶','#f38d89','#4b2c34')],
 storage:[site('gdrive-personal','Google Drive','https://drive.google.com','▲','#9bd3a5','#294035'),site('mybox','네이버 MYBOX','https://mybox.naver.com','☁','#8bc4ef','#293c4a')],
 workapps:[site('slack','Slack','https://app.slack.com/client','S','#cfacff','#392d4b'),site('gcal','Google Calendar','https://calendar.google.com','31','#91b8ff','#263855'),site('gmail-work','Gmail','https://mail.google.com','M','#e78a8a','#442b37'),site('gdrive-work','Google Drive','https://drive.google.com','▲','#9bd3a5','#294035')],
 workparts:[site('misumi','MISUMI','https://www.misumi.co.kr/','M','#9ec6ff','#273b54'),site('meviy','meviy','https://meviy.misumi-ec.com/ko-kr/','m','#98e0c4','#1f423d')],
 worksystems:[]
};}
function readSeeded(){try{const raw=JSON.parse(localStorage.getItem(SEEDED_KEY)||'[]');return new Set(Array.isArray(raw)?raw:[]);}catch{return new Set();}}
function markAllSeeded(){try{const s=readSeeded();ADDED_DEFAULTS.forEach(([,id])=>s.add(id));localStorage.setItem(SEEDED_KEY,JSON.stringify([...s]));}catch{}}
function loadData(){try{const stored=JSON.parse(localStorage.getItem(STORAGE_KEY));if(stored && typeof stored==='object' && !Array.isArray(stored)){const fresh=defaults(),base=defaults();Object.keys(base).forEach(k=>{if(Array.isArray(stored[k]))base[k]=stored[k].filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string').map(x=>({id:x.id.slice(0,80),name:x.name.slice(0,45),url:typeof x.url==='string'?x.url.slice(0,500):'',initial:typeof x.initial==='string'?x.initial.slice(0,3):'↗',color:typeof x.color==='string'&&/^#[0-9a-f]{6}$/i.test(x.color)?x.color:'#b7baff',bg:typeof x.bg==='string'&&/^#[0-9a-f]{6}$/i.test(x.bg)?x.bg:'#2b2e41'})).slice(0,100);});const seeded=readSeeded();let added=false;for(const [cat,id] of ADDED_DEFAULTS){if(seeded.has(id))continue;const def=fresh[cat]?.find(x=>x.id===id);const host=def?domain(def.url).toLowerCase():'';const exists=Object.values(base).flat().some(x=>x.id===id||(host&&domain(x.url).toLowerCase()===host));if(def&&!exists&&base[cat].length<100){base[cat].push(def);added=true;}seeded.add(id);}localStorage.setItem(SEEDED_KEY,JSON.stringify([...seeded]));if(added){localStorage.setItem(STORAGE_KEY,JSON.stringify(base));localStorage.setItem(LINKS_MODIFIED_KEY,String(Date.now()));}return base;}}catch(e){console.warn('Local data could not be loaded',e);}return defaults();}
const requestedView=new URLSearchParams(location.search).get('view');
let data=loadData(),currentTab=requestedView==='office'?'projects':(['work','projects','mechanomancer','assets','health'].includes(requestedView)?requestedView:'personal'),query='',editing=null,toastTimer;
function save(silent=false){try{const snapshot={...data};if(window.ProjectHub?.signedIn())delete snapshot.projects;localStorage.setItem(STORAGE_KEY,JSON.stringify(snapshot));markAllSeeded();if(!silent){localStorage.setItem(LINKS_MODIFIED_KEY,String(Date.now()));window.dispatchEvent(new CustomEvent('myspace:links-saved'));}return true;}catch(err){notify('이 브라우저에서는 저장할 수 없습니다. JSON으로 백업해 주세요.');return false;}}
const $=s=>document.querySelector(s);
function isSafeUrl(url){try{let u=new URL(url);return ['https:','http:'].includes(u.protocol);}catch{return false;}}
function domain(url){if(!url)return '주소를 등록하세요';try{let d=new URL(url).hostname;return d.replace(/^www\./,'');}catch{return '주소를 확인하세요';}}
function faviconsOn(){try{return localStorage.getItem(FAVICON_KEY)!=='off';}catch{return true;}}
// Only public hostnames are sent to the favicon service; company systems and private/internal hosts never are.
function publicHost(url){try{const h=new URL(url).hostname.toLowerCase();if(!h.includes('.')||/^[\d.]+$/.test(h)||h.includes(':')||/\.(local|internal|intranet|lan|corp|home|test|localhost|invalid)$/.test(h))return '';return h;}catch{return '';}}
function iconLogo(item,category){const c=/^#[0-9a-f]{6}$/i.test(item.color)?item.color:'#c1c5e1',b=/^#[0-9a-f]{6}$/i.test(item.bg)?item.bg:'#2e3042';const host=category!=='worksystems'&&faviconsOn()&&isSafeUrl(item.url)?publicHost(item.url):'';const fav=host?`<img class="site-fav" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&amp;sz=64" alt="" width="20" height="20" decoding="async" referrerpolicy="no-referrer">`:'';return `<span class="site-logo${host?' has-fav':''}" style="--logo-bg:${b};--logo-fg:${c}">${fav}<span class="site-initial">${esc(item.initial||item.name[0]||'↗')}</span></span>`;}
function siteRow(item,category){const url=isSafeUrl(item.url)?item.url:'';return `<div class="site-row"><a class="site-link" href="${esc(url||'#')}" ${url?'target="_blank" rel="noopener noreferrer"':'data-empty="true"'} data-id="${esc(item.id)}" data-cat="${category}" title="${esc(item.name)}">${iconLogo(item,category)}<span class="site-labels"><strong>${esc(item.name)}</strong><small>${esc(domain(item.url))}</small></span></a><span class="external">${icon('external')}</span><button class="site-edit" title="수정" aria-label="${esc(item.name)} 수정" data-action="edit" data-id="${esc(item.id)}" data-cat="${category}">···</button></div>`;}
function itemsFor(category){if(category==='projects'&&window.ProjectHub?.signedIn()){const remote=window.ProjectHub.personalSites();if(Array.isArray(remote))return remote;}return data[category]||[];}
function filteredItems(category){const list=itemsFor(category);if(!query)return list;const m=CATEGORY_META[category];if((m.label+' '+m.sub).toLocaleLowerCase().includes(query))return list;return list.filter(x=>(x.name+' '+x.url).toLocaleLowerCase().includes(query));}
function cardHeader(category,count){let m=CATEGORY_META[category];return `<div class="card-heading"><span class="section-icon ${m.accent}">${icon(m.icon)}</span><span class="card-title"><h3>${esc(m.label)}</h3><p>${esc(m.sub)}</p></span><button class="section-add" type="button" data-action="add" data-cat="${category}" aria-label="${esc(m.label)} 링크 추가" title="링크 추가">+</button></div>`;}
function projectItem(item){const url=isSafeUrl(item.url)?item.url:null;if(!url)return `<button type="button" class="project-slot" data-action="edit" data-id="${esc(item.id)}" data-cat="projects" title="클릭해서 사이트 등록"><span class="project-icon">+</span><strong>${esc(item.name)}</strong><small>사이트 등록</small></button>`;return `<div class="project-slot filled" style="position:relative"><a href="${esc(url)}" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;flex-direction:column;gap:9px;max-width:100%" title="${esc(item.name)} 열기"><span class="project-icon">↗</span><strong>${esc(item.name)}</strong><small>사이트 열기</small></a><button type="button" data-action="edit" data-id="${esc(item.id)}" data-cat="projects" style="position:absolute;right:3px;top:3px;border:0;background:transparent;color:#a9a9bc" aria-label="${esc(item.name)} 수정">···</button></div>`;}
function card(category){let items=filteredItems(category);if(query && items.length===0)return '';
const type=category==='projects'?' projects':'';
let body=category==='projects'?`<div class="projects-list">${items.map(projectItem).join('')}</div>`:`<div class="site-list">${items.map(x=>siteRow(x,category)).join('')}</div>`;
if(!query && WORK_IDS.includes(category) && items.length===0)body=`<div class="work-empty"><p>아직 등록된 사이트가 없습니다.</p><button type="button" data-action="add" data-cat="${category}">+ 사이트 추가하기</button></div>`;
const sync=category==='projects' ? '<div class="sites-sync"><span>'+ (window.ProjectHub?.signedIn() ? '● Firebase에 저장됨 · 다른 PC와 동기화' : '○ 우측 상단 로그인 후 기기 간 동기화')+'</span>'+(window.ProjectHub?.signedIn()?'<button type="button" data-action="sync-refresh">동기화</button>':'')+'</div>' : '';
return `<section class="section-card${type}${WORK_IDS.includes(category)?' work-category':''}">${cardHeader(category,items.length)}${sync}${body}</section>`;}
let usage=loadUsage();
function loadUsage(){try{const raw=JSON.parse(localStorage.getItem(USAGE_KEY));return cleanUsage(raw);}catch{return {};}}
function cleanUsage(raw){const out={};if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const [id,v] of Object.entries(raw).slice(0,500)){if(typeof id==='string'&&id.length<=80&&v&&Number.isFinite(v.n)&&v.n>0)out[id]={n:Math.min(Math.floor(v.n),1e6),t:Number.isFinite(v.t)?v.t:0};}return out;}
function saveUsage(silent=false){try{localStorage.setItem(USAGE_KEY,JSON.stringify(usage));}catch{}if(!silent)window.dispatchEvent(new CustomEvent('myspace:usage-saved'));}
function recordUse(id){if(!id)return;const u=usage[id]||{n:0,t:0};usage[id]={n:u.n+1,t:Date.now()};saveUsage();clearTimeout(recordUse.timer);recordUse.timer=setTimeout(renderFrequent,350);}
function renderFrequent(){const box=$('#frequent');if(!box)return;const show=['personal','work'].includes(currentTab)&&!query;box.hidden=!show;if(!show)return;
 const cats=currentTab==='work'?WORK_IDS:PERSONAL_IDS;const seen=new Set();
 const list=cats.flatMap(cat=>itemsFor(cat).map(item=>({item,cat}))).filter(({item})=>isSafeUrl(item.url)&&usage[item.id]&&!seen.has(item.id)&&seen.add(item.id))
  .sort((a,b)=>usage[b.item.id].n-usage[a.item.id].n||usage[b.item.id].t-usage[a.item.id].t).slice(0,8);
 const head=`<div class="frequent-head"><span class="frequent-title">${icon('flame')}자주 쓰는 링크</span>${list.length?'<button type="button" class="frequent-clear" data-freq="clear">기록 지우기</button>':''}</div>`;
 box.innerHTML=head+(list.length?`<div class="frequent-list">${list.map(({item,cat})=>`<a class="freq-chip" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" data-id="${esc(item.id)}" title="${esc(item.name)} · ${usage[item.id].n}회">${iconLogo(item,cat)}<span>${esc(item.name)}</span><small>${usage[item.id].n}</small></a>`).join('')}</div>`:'<p class="frequent-empty">링크를 열면 사용 횟수 순으로 이곳에 자동으로 모입니다.</p>');}
let previousSiteLogin=false;
function render(){document.body.dataset.view=currentTab;renderFrequent();const signed=window.ProjectHub?.signedIn()===true;if(previousSiteLogin&&!signed)data.projects=defaults().projects;previousSiteLogin=signed;const isAssets=currentTab==='assets',isHealth=currentTab==='health';document.body.classList.toggle('asset-active',isAssets);document.body.classList.toggle('health-active',isHealth);$('#asset-workspace').hidden=!isAssets;$('#health-workspace').hidden=!isHealth;window.dispatchEvent(new CustomEvent('myspace:workspace',{detail:{tab:currentTab}}));if(isAssets||isHealth){document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===currentTab);b.setAttribute('aria-pressed',String(b.dataset.tab===currentTab));});$('#breadcrumb-active').textContent=isHealth?'Health':'Assets';return;}const isWork=currentTab==='work',isProjects=currentTab==='projects',isMechanomancer=currentTab==='mechanomancer';document.querySelector('.hero').hidden=isWork;document.querySelector('.bear-banner').hidden=!isWork;document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===currentTab);b.setAttribute('aria-pressed',String(b.dataset.tab===currentTab));});$('#breadcrumb-active').textContent=isWork?'Work':'Personal';$('#hero-view').textContent=isWork?'WORK':'PERSONAL';$('#hero-title').innerHTML=isWork?'오늘의 업무를, <em>더 간결하게.</em>':'설계하고, 만들고,<br><em>움직이게.</em>';$('#hero-subtitle').innerHTML=isWork?'Slack부터 일정과 파일까지.<br class="desktop-break"> 업무에 필요한 도구에 바로 접근하세요.':'로봇의 구조를 설계하고, 코드로 움직임을 더하는<br class="desktop-break"> 기구설계 엔지니어의 작업 공간.';$('#grid-heading').textContent=isWork?'업무용 워크스페이스':'즐겨찾기 라이브러리';$('#grid-subheading').textContent=isWork?'핵심 도구, 부품 구매, 회사 시스템을 한 곳에서 관리하세요.':'필요한 도구를 카테고리별로 정리했습니다.';
if(isMechanomancer){
  $('#breadcrumb-active').textContent='Hoon Series';$('#hero-view').textContent='HOON SERIES';
  $('#hero-title').innerHTML='기계의 원리를,<br><em>매일 한 편씩.</em>';
  $('#hero-subtitle').textContent='인스타그램 쇼츠와 유튜브 롱폼 업로드 일정을 한곳에서 확인하세요.';
  $('#grid-heading').textContent='Hoon series 관리';$('#grid-subheading').textContent='Mechanomancer 인스타그램·유튜브 채널 운영 일정입니다.';
  $('#link-counter').textContent='2 CHANNELS';
  $('#dashboard-grid').classList.remove('work-grid');
  $('#dashboard-grid').innerHTML='<div class="lab-board">'+window.ProjectHub.scheduleHTML()+'</div>';
  $('#clear-search').classList.toggle('hidden',!query);
  return;
}
if(isProjects){
  $('#breadcrumb-active').textContent='Project Lab';$('#hero-view').textContent='PROJECT LAB';
  $('#hero-title').innerHTML='설계부터 코드까지,<br><em>프로젝트 랩.</em>';
  $('#hero-subtitle').textContent='설계, 시뮬레이션, 웹 개발을 프로젝트별로 관리하고 바로 실행하세요.';
  $('#grid-heading').textContent='개인 프로젝트';$('#grid-subheading').textContent='프로젝트를 클릭하면 관련 자료와 실행 링크를 확인할 수 있습니다.';
  $('#link-counter').textContent=window.ProjectHub.count()+' PROJECTS';
  $('#dashboard-grid').classList.remove('work-grid');
  $('#dashboard-grid').innerHTML=window.ProjectHub.render(query);
  $('#clear-search').classList.toggle('hidden',!query);
  return;
}
const categories=isWork?WORK_IDS:PERSONAL_IDS;let allItems=categories.flatMap(cat=>itemsFor(cat)),activeItems=allItems.filter(x=>isSafeUrl(x.url));$('#link-counter').textContent=`${activeItems.length} LINKS`;
let html=categories.map(card).join('');
if(!query&&!isWork)html+=`<section class="section-card nudge"><div class="nudge-icon">✧</div><h3>당신만의 공간으로<br>채워 보세요.</h3><p>사이트를 추가하거나 원하는 이름과<br>주소로 변경할 수 있습니다.</p><button type="button" data-action="add" data-cat="dev">개인 링크 추가하기 →</button></section>`;
$('#dashboard-grid').classList.toggle('work-grid',isWork);$('#dashboard-grid').innerHTML=html||`<div class="empty-search"><h3>검색 결과가 없습니다.</h3><p>다른 검색어를 입력하거나 검색어를 지워보세요.</p></div>`;
$('#clear-search').classList.toggle('hidden',!query);}
function switchTab(tab){if(!['personal','work','projects','mechanomancer','assets','health'].includes(tab))return;currentTab=tab;query='';$('#site-search').value='';render();window.scrollTo({top:0,behavior:'smooth'});}
function openEdit(category,id){if(!CATEGORY_META[category])return;if(category==='projects'&&!window.ProjectHub?.signedIn()){notify('개인 제작 사이트는 Firebase 로그인 후 저장할 수 있습니다.');window.ProjectHub.openLogin();return;}editing={category,id};const item=itemsFor(category).find(i=>i.id===id);$('#dialog-title').textContent=item?'링크 편집':'새 링크 추가';$('#edit-name').value=item?.name||'';$('#edit-url').value=item?.url||'';$('#edit-category').innerHTML=(currentTab==='work'?WORK_IDS:PERSONAL_IDS).map(k=>`<option value="${k}" ${k===category?'selected':''}>${CATEGORY_META[k].label}</option>`).join('');$('#delete-site').classList.toggle('hidden',!item);$('#site-dialog').showModal();$('#edit-name').focus();}
function closeEdit(){$('#site-dialog').close();editing=null;}
function notify(message){const toast=$('#toast');toast.textContent=message;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,3400);}
let siteSaving=false;
async function submitEdit(ev){
 ev.preventDefault();if(!editing||siteSaving)return;
 const name=$('#edit-name').value.trim(),rawUrl=$('#edit-url').value.trim(),category=$('#edit-category').value;
 if(!name)return;let url=rawUrl;if(url&&!/^https?:\/\//i.test(url))url='https://'+url;
 if(url&&!isSafeUrl(url)){notify('올바른 http 또는 https 주소를 입력하세요.');return;}
 const touchesCloud=editing.category==='projects'||category==='projects';
 if(touchesCloud&&!window.ProjectHub?.signedIn()){notify('개인 제작 사이트는 로그인 후 수정할 수 있습니다.');closeEdit();window.ProjectHub.openLogin();return;}
 const source=itemsFor(editing.category),old=source.find(s=>s.id===editing.id);
 const next={id:old?.id||('site-'+Date.now()+'-'+Math.random().toString(36).slice(2,6)),name:name.slice(0,45),url,initial:old?.initial||name.slice(0,2).toUpperCase(),color:old?.color||'#b7baff',bg:old?.bg||'#293247'};
 const from=source.filter(s=>s.id!==old?.id),to=editing.category===category?from:[...itemsFor(category)];to.push(next);
 const btn=$('#site-form [type="submit"]');siteSaving=true;btn.disabled=true;
 try{
   if(touchesCloud)await window.ProjectHub.savePersonalSites(category==='projects'?to:from);
   if(editing.category!=='projects')data[editing.category]=from;
   if(category!=='projects')data[category]=to;
   if(touchesCloud)data.projects=defaults().projects;
   if(!save())throw Error('로컬 링크 저장에 실패했습니다.');
   closeEdit();render();notify(touchesCloud||window.ProjectHub?.signedIn()?'사이트가 저장되었습니다 · 클라우드 동기화':'사이트가 이 브라우저에 저장되었습니다. 로그인하면 클라우드와 동기화됩니다.');
 }catch(err){notify('저장 실패: '+err.message);}
 finally{siteSaving=false;btn.disabled=false;}
}
async function deleteEdit(){
 if(!editing?.id||siteSaving)return;
 if(!confirm('이 사이트를 삭제할까요?'))return;
 const remaining=itemsFor(editing.category).filter(s=>s.id!==editing.id);
 siteSaving=true;
 try{
   if(editing.category==='projects'){
     if(!window.ProjectHub?.signedIn())throw Error('로그인이 필요합니다.');
     await window.ProjectHub.savePersonalSites(remaining);data.projects=defaults().projects;
   }else data[editing.category]=remaining;
   if(!save())throw Error('로컬 저장에 실패했습니다.');
   closeEdit();render();notify('사이트가 삭제되었습니다.');
 }catch(err){notify('삭제 실패: '+err.message);}
 finally{siteSaving=false;}
}
function exportData(){const blob=new Blob([JSON.stringify({app:'myspace',version:1,exportedAt:new Date().toISOString(),links:{...data,projects:itemsFor('projects')},projects:window.ProjectHub.exportData()},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='myspace-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('JSON 백업을 내보냈습니다.');}
async function importData(file){
 if(!file)return;
 try{
   if(file.size>1_000_000)throw Error('파일 용량이 너무 큽니다.');
   const doc=JSON.parse(await file.text());
   if(doc.app!=='myspace'||doc.version!==1||!doc.links||typeof doc.links!=='object')throw Error('My Space 백업 형식이 아닙니다.');
   const clean=loadDataFromObject(Object.assign(defaults(),doc.links));
   const synced=window.ProjectHub?.signedIn();
   if(synced&&Array.isArray(doc.links.projects))await window.ProjectHub.savePersonalSites(clean.projects);
   data=clean;
   if(synced)data.projects=defaults().projects;
   if(!save())throw Error('브라우저 저장소에 기록할 수 없습니다.');
   if(Array.isArray(doc.projects))await window.ProjectHub.importData(doc.projects);
   render();notify(synced?'백업과 클라우드 링크를 복원했습니다.':'백업을 가져왔습니다. 개인 제작 사이트는 Firebase 로그인 후 동기화됩니다.');
 }catch(e){notify('가져오기 실패: '+e.message);}
 finally{$('#import-file').value='';}
}
function loadDataFromObject(input){const base=defaults();Object.keys(base).forEach(k=>{if(Array.isArray(input[k]))base[k]=input[k].filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string').slice(0,100).map(x=>({id:x.id.slice(0,80),name:x.name.slice(0,45),url:typeof x.url==='string'&&(!x.url||isSafeUrl(x.url))?x.url.slice(0,500):'',initial:typeof x.initial==='string'?x.initial.slice(0,3):'↗',color:typeof x.color==='string'&&/^#[0-9a-f]{6}$/i.test(x.color)?x.color:'#b7baff',bg:typeof x.bg==='string'&&/^#[0-9a-f]{6}$/i.test(x.bg)?x.bg:'#293247'}));});return base;}
function setDate(){const now=new Date();$('#header-date').textContent=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'long'}).format(now);$('#live-clock').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false}).format(now);}
function typingTarget(el){return el&&(el.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));}
function events(){document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));if(IS_MAC)document.querySelectorAll('.search-hint,[data-kbd="search"]').forEach(el=>el.textContent='⌘ K');
document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.repeat||typingTarget(document.activeElement)||document.querySelector('dialog[open]'))return;const n=Number(e.key);if(n>=1&&n<=TAB_ORDER.length){e.preventDefault();switchTab(TAB_ORDER[n-1]);}});
const trackUse=e=>{if(e.type==='auxclick'&&e.button!==1)return;const a=e.target.closest('a.site-link[target="_blank"],a.freq-chip');if(a)recordUse(a.dataset.id);};document.addEventListener('click',trackUse);document.addEventListener('auxclick',trackUse);
document.addEventListener('load',e=>{const img=e.target;if(img.classList?.contains('site-fav')){if(img.naturalWidth>16)img.parentElement.classList.add('fav-ready');else img.remove();}},true);
document.addEventListener('error',e=>{if(e.target.classList?.contains('site-fav'))e.target.remove();},true);
$('#frequent').addEventListener('click',e=>{if(e.target.closest('[data-freq="clear"]')){if(!confirm('자주 쓰는 링크 기록을 지울까요?'))return;usage={};saveUsage();renderFrequent();notify('사용 기록을 지웠습니다.');}});
$('#toggle-favicons').checked=faviconsOn();$('#toggle-favicons').addEventListener('change',e=>{try{localStorage.setItem(FAVICON_KEY,e.target.checked?'on':'off');}catch{}render();notify(e.target.checked?'사이트 아이콘을 표시합니다.':'사이트 아이콘을 끄고 글자 아이콘을 사용합니다.');});
$('#clear-usage').addEventListener('click',()=>{if(!confirm('자주 쓰는 링크 기록을 지울까요?'))return;usage={};saveUsage();renderFrequent();notify('사용 기록을 지웠습니다.');});document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
$('#site-search').addEventListener('input',e=>{query=e.target.value.trim().toLocaleLowerCase();render();});$('#clear-search').addEventListener('click',()=>{$('#site-search').value='';query='';render();$('#site-search').focus();});
$('#dashboard-grid').addEventListener('click',e=>{const btn=e.target.closest('[data-action]');if(btn){e.preventDefault();if(btn.dataset.action==='sync-login'){window.ProjectHub.openLogin();return;}if(btn.dataset.action==='sync-refresh'){void window.ProjectHub.refreshPersonalSites().then(()=>notify('클라우드에서 최신 사이트를 불러왔습니다.')).catch(err=>notify('동기화 실패: '+err.message));return;}openEdit(btn.dataset.cat,btn.dataset.action==='edit'?btn.dataset.id:null);return;}const empty=e.target.closest('[data-empty="true"]');if(empty){e.preventDefault();openEdit(empty.dataset.cat,empty.dataset.id);}});
$('#site-form').addEventListener('submit',submitEdit);$('#close-dialog').addEventListener('click',closeEdit);$('#cancel-dialog').addEventListener('click',closeEdit);$('#delete-site').addEventListener('click',deleteEdit);
$('#hero-add').addEventListener('click',()=>{if(currentTab==='projects')window.ProjectHub.add();else if(currentTab==='mechanomancer')notify('Hoon series 일정은 계획표 기준으로 업데이트됩니다.');else openEdit(currentTab==='work'?'workapps':'dev',null);});
$('#export-json-settings').addEventListener('click',exportData);$('#import-json-trigger').addEventListener('click',()=>$('#import-file').click());$('#import-file').addEventListener('change',e=>importData(e.target.files[0]));
$('#open-settings').addEventListener('click',()=>$('#settings-dialog').showModal());$('#close-settings').addEventListener('click',()=>$('#settings-dialog').close());$('#reset-data').addEventListener('click',async()=>{if(!confirm('일반 즐겨찾기 링크를 초기화합니다. Firebase의 개인 프로젝트는 유지됩니다. 계속할까요?'))return;try{data=defaults();if(!save())return;window.ProjectHub.reset();render();$('#settings-dialog').close();notify('기본 링크가 복원되었습니다.');}catch(err){notify('초기화 실패: '+err.message);}});
document.addEventListener('keydown',e=>{if(!['assets','health'].includes(currentTab)&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#site-search').focus();$('#site-search').select();}if(e.key==='Escape'&&!$('#site-dialog').open&&!$('#settings-dialog').open&&query){query='';$('#site-search').value='';render();}});
}

// Work workspace banner, using official Bear Robotics assets.
// Styles live in banner.css.
const bearBanner=document.createElement('section');
bearBanner.className='bear-banner';bearBanner.hidden=true;
bearBanner.setAttribute('aria-label','Bear Robotics 업무용 배너');
bearBanner.innerHTML="<div class=\"bear-intro\"><a class=\"bear-logo-link\" href=\"https://kr.bearrobotics.ai/\" target=\"_blank\" rel=\"noopener noreferrer\" aria-label=\"Bear Robotics 공식 홈페이지\"><img src=\"https://images.squarespace-cdn.com/content/v1/652cbb3fb1f91809d4610dc0/0430026a-b4e4-46ba-9167-44fb3e8f348c/bear-robotics-logo-header-120w.png?format=300w\" alt=\"Bear Robotics\" width=\"120\" height=\"42\"></a><span class=\"bear-kicker\">MY WORKSPACE / ROBOTICS</span><h2>BEAR<span>ROBOTICS</span></h2><p>로봇을 만드는 일,<br>오늘도 한 걸음 앞으로.</p></div><div class=\"bear-lineup\" aria-label=\"Bear Robotics 제품 라인업\"><a class=\"bear-model\" href=\"https://kr.bearrobotics.ai/servi-q\" target=\"_blank\" rel=\"noopener noreferrer\"><span class=\"bear-model-image\"><img src=\"https://images.squarespace-cdn.com/content/v1/652cbb3fb1f91809d4610dc0/f43229ed-f474-4977-b4c6-af02bb4a4c0c/Servi-q-landing.webp?format=600w\" alt=\"Servi Q\" width=\"300\" height=\"225\" decoding=\"async\"></span><span>Servi Q</span></a><a class=\"bear-model\" href=\"https://kr.bearrobotics.ai/servi-plus\" target=\"_blank\" rel=\"noopener noreferrer\"><span class=\"bear-model-image\"><img src=\"https://images.squarespace-cdn.com/content/v1/652cbb3fb1f91809d4610dc0/51bcfe26-df4f-4a76-a176-9622651ceb4d/High-capacity-restaurant-robot.webp?format=600w\" alt=\"Servi Plus\" width=\"300\" height=\"225\" decoding=\"async\"></span><span>Servi Plus</span></a><a class=\"bear-model\" href=\"https://kr.bearrobotics.ai/carti100\" target=\"_blank\" rel=\"noopener noreferrer\"><span class=\"bear-model-image\"><img src=\"https://images.squarespace-cdn.com/content/v1/652cbb3fb1f91809d4610dc0/ee797190-157c-4530-b6bb-b07f8647372f/AMR-warehouse-robot-features.webp?format=600w\" alt=\"Carti 100\" width=\"300\" height=\"225\" decoding=\"async\"></span><span>Carti 100</span></a><a class=\"bear-model\" href=\"https://kr.bearrobotics.ai/carti-low-profile\" target=\"_blank\" rel=\"noopener noreferrer\"><span class=\"bear-model-image\"><img src=\"https://images.squarespace-cdn.com/content/v1/652cbb3fb1f91809d4610dc0/a082d3ef-c9f0-496a-a15e-2c2f0af79382/high-capacity-amr-automation-image.webp?format=600w\" alt=\"Carti Low-Profile\" width=\"300\" height=\"225\" decoding=\"async\"></span><span>Carti Low-Profile</span></a></div>";
bearBanner.addEventListener('error',e=>{const img=e.target;if(img.tagName!=='IMG')return;if(img.closest('.bear-logo-link')){img.replaceWith(Object.assign(document.createElement('strong'),{textContent:'Bear Robotics',className:'bear-logo-text'}));return;}const box=img.closest('.bear-model-image');if(box){box.classList.add('img-missing');box.textContent=img.alt;}},true);
document.querySelector('.hero').after(bearBanner);

// Add the workspace before binding navigation events (fallback if missing from HTML).
if(!document.querySelector('[data-tab="projects"]')){const projectTab=document.createElement('button');projectTab.className='nav-item';projectTab.type='button';projectTab.dataset.tab='projects';projectTab.innerHTML='<span class="nav-icon" data-icon="layers"></span><span>개인 프로젝트</span><span class="nav-shortcut">03</span>';document.querySelector('[data-tab="work"]').after(projectTab);}
window.mySpaceRerender=render;
// Bookmark sync API (assets/bookmark-sync.mjs). The 'projects' slot list is synced separately by ProjectHub.
window.MySpaceLinks={
 keys:()=>Object.keys(defaults()).filter(k=>k!=='projects'),
 snapshot:()=>{const links={};for(const k of Object.keys(defaults()))if(k!=='projects')links[k]=data[k]||[];return links;},
 usage:()=>({...usage}),
 modifiedAt:()=>{try{return Number(localStorage.getItem(LINKS_MODIFIED_KEY))||0;}catch{return 0;}},
 apply:({links,usage:remoteUsage,modifiedAt})=>{
   if(links){const projects=data.projects;data=loadDataFromObject(Object.assign(defaults(),links));data.projects=projects;save(true);try{localStorage.setItem(LINKS_MODIFIED_KEY,String(modifiedAt||0));}catch{}}
   if(remoteUsage){usage=cleanUsage(remoteUsage);saveUsage(true);}
   render();
 },
 clean:(links)=>{const c=loadDataFromObject(Object.assign(defaults(),links||{}));delete c.projects;return c;}
};
events();render();setDate();setInterval(setDate,30_000);
