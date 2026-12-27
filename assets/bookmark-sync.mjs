// Keeps the general bookmark library + usage counts in sync across devices while signed in.
import { readBookmarks, writeBookmarks, mergeUsage, mergeFirstSync, decide } from './bookmark-cloud.mjs';

const SYNCED_KEY = 'myspace.bookmarks.syncedAt';
const Links = window.MySpaceLinks, Hub = window.ProjectHub;
const chip = document.getElementById('sync-chip');
let client = null, running = null, pushTimer = null, lastPull = 0, state = 'off', lastOk = 0, lastError = '';

const readSynced = () => { try { return Number(localStorage.getItem(SYNCED_KEY)) || 0; } catch { return 0; } };
const writeSynced = (ms) => { try { localStorage.setItem(SYNCED_KEY, String(ms)); } catch { /* storage unavailable */ } };
const defaultIds = () => new Set(Object.values(Links.clean({})).flat().map((x) => x.id));
const hhmm = (ms) => new Date(ms).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });

function show(next, detail = '') {
  state = next; lastError = next === 'error' ? detail : '';
  if (!chip) return;
  chip.dataset.state = next;
  const text = {
    off: '로그인하면 기기 간 동기화',
    syncing: '동기화 중…',
    ok: '동기화됨 · ' + hhmm(lastOk || Date.now()),
    error: '동기화 실패 · 다시 시도'
  }[next];
  chip.querySelector('span').textContent = text;
  chip.title = next === 'error'
    ? (detail || '동기화하지 못했습니다.') + ' Supabase에 006_dashboard_bookmarks.sql을 실행했는지 확인하세요.'
    : next === 'off' ? '로그인하면 즐겨찾기와 자주 쓰는 링크가 다른 PC와 동기화됩니다.' : '클릭하면 지금 동기화합니다.';
}

async function sync(mode = 'auto') {
  if (!client) return;
  if (running) return running;
  running = (async () => {
    show('syncing');
    try {
      const remote = await readBookmarks(client);
      const local = { modifiedAt: Links.modifiedAt(), lastSyncedAt: readSynced() };
      const direction = mode === 'push' && remote && local.lastSyncedAt ? 'push' : decide(local, remote);
      const usage = mergeUsage(Links.usage(), remote?.usage);
      let row;
      if (direction === 'create' || direction === 'push') {
        row = await writeBookmarks(client, { links: Links.snapshot(), usage, linksUpdatedAt: local.modifiedAt || Date.now() });
        Links.apply({ usage });
      } else if (direction === 'merge') {
        const ids = defaultIds();
        const mine = Object.fromEntries(Object.entries(Links.snapshot()).map(([k, list]) => [k, list.filter((x) => !ids.has(x.id))]));
        const { links, added } = mergeFirstSync(remote.links, mine);
        const clean = Links.clean(links), at = Date.now();
        row = await writeBookmarks(client, { links: clean, usage, linksUpdatedAt: at });
        Links.apply({ links: clean, usage, modifiedAt: at });
        if (added) notifyUser(`클라우드 즐겨찾기를 불러오고 이 PC의 링크 ${added}개를 추가했습니다.`);
      } else {
        // pull or same: take the cloud library, merge usage both ways
        const remoteAt = Date.parse(remote.links_updated_at) || 0;
        if (direction === 'pull') Links.apply({ links: remote.links, usage, modifiedAt: remoteAt });
        else Links.apply({ usage });
        const usageChanged = JSON.stringify(usage) !== JSON.stringify(remote.usage || {});
        row = usageChanged ? await writeBookmarks(client, { links: remote.links, usage, linksUpdatedAt: remoteAt }) : remote;
        if (direction === 'pull' && mode !== 'quiet') notifyUser('다른 기기에서 변경한 즐겨찾기를 불러왔습니다.');
      }
      writeSynced(Date.parse(row.links_updated_at) || Date.now());
      lastOk = Date.now(); lastPull = lastOk;
      show('ok');
    } catch (error) {
      const msg = error?.message || '동기화하지 못했습니다.';
      show('error', msg);
      if (mode === 'manual') notifyUser(`동기화 실패: ${msg} (006_dashboard_bookmarks.sql 확인)`);
    } finally {
      running = null;
    }
  })();
  return running;
}

function schedulePush(delay) {
  if (!client) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void sync('push'), delay);
}

function notifyUser(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message; toast.hidden = false;
  setTimeout(() => { toast.hidden = true; }, 3400);
}

window.addEventListener('myspace:links-saved', () => schedulePush(800));
window.addEventListener('myspace:usage-saved', () => schedulePush(5000));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && client && Date.now() - lastPull > 60_000) void sync('quiet');
});
chip?.addEventListener('click', () => {
  if (!client) { Hub?.openLogin?.(); return; }
  void sync('manual');
});

Hub?.onAuthChange?.((authorized, signedClient) => {
  client = authorized ? signedClient : null;
  clearTimeout(pushTimer);
  if (client) void sync('auto'); else show('off');
});
show(Hub?.signedIn?.() ? 'syncing' : 'off');

// For tests and debugging in the console.
window.MySpaceBookmarkSync = { sync, get state() { return state; }, get error() { return lastError; } };
