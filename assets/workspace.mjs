import { sampleData } from './sample.mjs';
import { dashboardHTML } from './dashboard.mjs';
import { ACCOUNT_KINDS, escapeHTML as e } from './model.mjs';
import { AssetClient, validateConfig } from './client.mjs';
import defaultConfig from './public-config.mjs';
import { mountImporter } from './import-ui.mjs';

const CONFIG_KEY = 'myspace.firebase.public-config.v1';
const options = Object.entries(ACCOUNT_KINDS).map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
const numberField = (name, label) => `<label>${label}<input name="${name}" type="number" min="0" max="999999999999999" step="0.01" value="0" required></label>`;

function standaloneSignInUrl(win) {
  try {
    const url = new URL(win?.location?.href || 'http://localhost/');
    if (url.hostname === '127.0.0.1') url.hostname = 'localhost';
    return url.toString();
  } catch {
    return './';
  }
}

function privateControls() {
  return `<div class="asset-tools"><details><summary>계좌 추가</summary><form data-asset-form="account" class="asset-form"><label>계좌 별칭<input name="label" maxlength="60" placeholder="예: 삼성 일반 (계좌번호 제외)" required></label><label>계좌 구분<select name="kind">${options}</select></label>${numberField('balance', '현재 총잔액 (보유종목 포함)')}${numberField('debt', '관련 부채')}<button class="primary-button" type="submit">계좌 저장</button></form></details><details><summary>주택자금 일정 추가</summary><form data-asset-form="payment" class="asset-form"><label>일정 이름<input name="label" maxlength="80" placeholder="예: 1차 중도금" required></label><label>납부일<input name="due_date" type="date" required></label>${numberField('amount', '납부금액')}<button class="primary-button" type="submit">일정 저장</button></form></details></div><div id="asset-import"></div>`;
}

export function mountWorkspace(root, { config = defaultConfig, storage = globalThis.localStorage, win = globalThis.window, clientFactory = c => new AssetClient(c) } = {}) {
  let client = null, mode = 'demo', data = null, message = '', busy = false, revision = 0, active = !root.hidden, showStandaloneLink = false;
  const sharedAuth = win?.ProjectHub && typeof win.ProjectHub.onAuthChange === 'function' ? win.ProjectHub : null;
  let unsubscribe, unsubscribeAuth, importer;
  if (sharedAuth) client = sharedAuth.assetClient();
  else {
    try { const saved = storage?.getItem(CONFIG_KEY); if (saved) config = JSON.parse(saved); validateConfig(config); client = clientFactory(config); } catch { /* An unconfigured project defaults to a public sample. */ }
  }
  function bindClient() { unsubscribe?.(); unsubscribe = client?.subscribe(state => {
    if (state === 'locked') { revision++; data = null; busy = false; }
    render();
  }); }
  bindClient();
  if (sharedAuth) unsubscribeAuth = sharedAuth.onAuthChange((authorized, sharedClient) => {
    revision++; data = null; busy = false; message = ''; showStandaloneLink = false;
    client = authorized ? sharedClient : null;
    bindClient();
    if (authorized) mode = 'private';
    render();
    if (authorized && active) void load();
  });
  function isEmbedded() {
    try { return Boolean(win && win.self !== win.top); } catch { return true; }
  }
  function render() {
    importer?.destroy(); importer = null;
    const authorized = client?.state === 'authorized';
    let auth = '';
    if (mode === 'private') {
      const needsTabLink = showStandaloneLink || isEmbedded();
      const tabLink = needsTabLink ? `<p><a href="${e(standaloneSignInUrl(win))}" target="_blank" rel="noopener noreferrer">새 탭에서 열어 Google 로그인</a></p>` : '';
      auth = authorized
        ? `<div class="asset-session"><span>공통 Google 계정으로 연결됨 · 우측 상단에서 로그아웃할 수 있습니다.</span><button type="button" class="ghost-button" data-asset-action="reload">새로고침</button>${sharedAuth ? '' : '<button type="button" class="ghost-button" data-asset-action="logout">로그아웃</button>'}</div>`
        : sharedAuth
          ? `<section class="asset-panel asset-login"><h3>로그인이 필요합니다</h3><p>우측 상단의 <strong>로그인</strong> 버튼으로 본인 Google 계정에 로그인하면 자산이 표시됩니다.</p><button type="button" class="primary-button" data-asset-action="open-shared-login">Google 계정으로 로그인</button>${tabLink}</section>`
          : `<section class="asset-panel asset-login"><h3>내 자산 로그인</h3><p>등록된 본인 Google 계정으로 로그인하세요.</p>${client ? `<div class="asset-form"><button class="primary-button" type="button" data-asset-action="google-login" ${busy || client.state === 'authenticating' ? 'disabled' : ''}>Google 계정으로 로그인</button></div>${tabLink}` : '<p>Firebase 공개 연결 설정을 먼저 완료해 주세요.</p>'}
          <details><summary>Firebase 공개 연결 설정</summary><form data-asset-form="config" class="asset-form"><label>API Key<input name="apiKey" required></label><label>Auth Domain<input name="authDomain" required></label><label>Project ID<input name="projectId" required></label><label>App ID<input name="appId" required></label><label>Firestore Database ID<input name="firestoreDatabaseId" required></label><label>허용된 본인 이메일<input name="ownerEmail" type="email"></label><p>공개 웹 설정만 입력하세요. 비밀 키는 저장하지 마세요.</p><button class="ghost-button" type="submit">연결 설정 저장</button></form></details></section>`;
    }
    root.innerHTML = `<header class="asset-heading"><div><span class="asset-eyebrow">YOUR FINANCIAL WORKSPACE</span><h1>내 자산을, <em>한눈에.</em></h1><p>오늘의 자산부터 내일의 납부 일정까지.</p></div><span class="asset-mode-badge">${mode === 'demo' ? '샘플 데이터' : authorized ? '내 자산' : '로그인 필요'}</span></header>
      <div class="asset-mode-actions"><button type="button" class="${mode === 'demo' ? 'primary-button' : 'ghost-button'}" data-asset-action="demo" aria-pressed="${mode === 'demo'}">샘플 보기</button><button type="button" class="${mode === 'private' ? 'primary-button' : 'ghost-button'}" data-asset-action="private" aria-pressed="${mode === 'private'}">내 자산 보기</button></div>
      <p class="asset-notice">${mode === 'demo' ? '데모 화면입니다. 표시된 계좌·금액·종목은 모두 가상 데이터이며 실제 금융정보가 아닙니다.' : '금융정보는 Google 로그인과 본인 확인 후에만 요청합니다. 공유 기기에서는 사용 후 로그아웃하세요.'}</p>
      <p id="asset-message" class="asset-message" role="status" aria-live="polite">${e(message || (busy ? '처리 중입니다…' : ''))}</p>
      <div id="asset-auth">${auth}</div><div id="asset-controls">${active && mode === 'private' && authorized ? privateControls() : ''}</div>
      <div id="asset-dashboard" aria-busy="${busy}">${active && mode === 'demo' ? dashboardHTML(sampleData()) : active && authorized && data ? dashboardHTML(data) : ''}</div>`;
    if (active && mode === 'private' && authorized && data && !busy) importer = mountImporter(root.querySelector('#asset-import'), { client, accounts: data.accounts, onSaved: load, win });
  }
  async function load() {
    if (!active || mode !== 'private' || client?.state !== 'authorized') return;
    const current = ++revision; busy = true; message = ''; data = null; render();
    try { const loaded = await client.loadData(); if (current === revision && active && mode === 'private') data = loaded; }
    catch (error) { if (current === revision) message = error.name === 'AbortError' ? '' : error.message; }
    finally { if (current === revision) { busy = false; render(); } }
  }
  async function act(task, reload = false) {
    if (busy) return;
    busy = true; message = ''; render();
    try { await task(); if (reload) { busy = false; await load(); return; } }
    catch (error) {
      message = error.message;
      if (error?.needsStandaloneTab) showStandaloneLink = true;
    }
    finally { busy = false; render(); }
  }
  root.addEventListener('click', event => {
    const action = event.target.closest('[data-asset-action]')?.dataset.assetAction;
    if (action === 'demo' || action === 'private') {
      mode = action; revision++; data = null; message = ''; busy = false; render();
      if (action === 'private') {
        if (sharedAuth && !sharedAuth.signedIn()) sharedAuth.openLogin();
        else void load();
      }
    }
    if (action === 'open-shared-login') sharedAuth?.openLogin?.();
    if (action === 'google-login' && client) void act(() => client.login(win), true);
    if (action === 'logout') { data = null; message = ''; busy = false; if (sharedAuth) sharedAuth.logout(); else void client?.logout(); }
    if (action === 'reload') void load();
    const payment = event.target.closest('[data-payment-id]');
    if (payment && mode === 'private' && client?.state === 'authorized') void act(() => client.markPayment(payment.dataset.paymentId, payment.dataset.status), true);
  });
  root.addEventListener('submit', event => {
    const form = event.target;
    if (!form.matches('[data-asset-form]')) return;
    event.preventDefault();
    const values = Object.fromEntries(new win.FormData(form));
    const type = form.dataset.assetForm;
    if (type === 'config') {
      try {
        const safe = validateConfig(values); client?.lock(); unsubscribe?.(); client = clientFactory(safe); config = safe; bindClient();
        try { storage?.setItem(CONFIG_KEY, JSON.stringify(safe)); message = '공개 연결 설정을 저장했습니다.'; } catch { message = '연결했습니다. 이 브라우저에서는 설정 저장이 불가능하여 새로고침하면 다시 설정해야 합니다.'; }
      } catch (error) { message = error.message; }
      render();
    } else if (mode === 'private' && client?.state === 'authorized' && (type === 'account' || type === 'payment')) {
      if (/[0-9][0-9 -]{5,}[0-9]/.test(values.label)) { message = '이름에 계좌번호 등 긴 숫자를 포함하지 마세요.'; render(); return; }
      for (const key of ['balance', 'debt', 'amount']) if (key in values) values[key] = Number(values[key]);
      void act(() => type === 'account' ? client.saveAccount(values) : client.savePayment(values), true);
    }
  });
  const onWorkspace = event => {
    const nextActive = event.detail.tab === 'assets';
    if (nextActive === active) return;
    active = nextActive; revision++; data = null; busy = false;
    if (!active) { message = ''; render(); }
    else {
      if (sharedAuth?.signedIn()) mode = 'private';
      render(); if (mode === 'private') void load();
    }
  };
  win.addEventListener('myspace:workspace', onWorkspace);
  render();
  return { destroy() { importer?.destroy(); unsubscribe?.(); unsubscribeAuth?.(); if (!sharedAuth) client?.lock(); win.removeEventListener('myspace:workspace', onWorkspace); root.replaceChildren(); } };
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('#asset-workspace');
  if (root) mountWorkspace(root);
}
