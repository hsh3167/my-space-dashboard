// Cloud storage + merge rules for the general bookmark library (table: dashboard_bookmarks).
// `client` is the signed-in AssetClient exposed by ProjectHub. All requests carry the owner's token; RLS limits rows to the owner.

const TABLE = 'dashboard_bookmarks';

export async function readBookmarks(client) {
  const rows = await client.request(TABLE + '?select=links,usage,links_updated_at,updated_at');
  if (!Array.isArray(rows)) throw new Error('즐겨찾기 동기화 응답을 확인할 수 없습니다.');
  return rows[0] || null;
}

export async function writeBookmarks(client, { links, usage, linksUpdatedAt }) {
  const owner = client.session?.userId;
  if (!owner) throw new Error('먼저 본인 계정으로 로그인해 주세요.');
  const body = {
    links, usage,
    links_updated_at: new Date(linksUpdatedAt || Date.now()).toISOString(),
    updated_at: new Date().toISOString()
  };
  const existing = await client.request(TABLE + '?select=owner_id');
  if (!Array.isArray(existing)) throw new Error('즐겨찾기 동기화 응답을 확인할 수 없습니다.');
  const rows = existing.length
    ? await client.request(TABLE + '?owner_id=eq.' + encodeURIComponent(owner), { method: 'PATCH', body })
    : await client.request(TABLE, { method: 'POST', body });
  if (!Array.isArray(rows) || rows.length !== 1) throw new Error('클라우드 저장을 확인하지 못했습니다.');
  return rows[0];
}

/** Usage counts merge without conflicts: keep the larger count and the latest time per link. */
export function mergeUsage(a = {}, b = {}) {
  const out = { ...a };
  for (const [id, v] of Object.entries(b || {})) {
    const cur = out[id];
    out[id] = cur ? { n: Math.max(cur.n || 0, v.n || 0), t: Math.max(cur.t || 0, v.t || 0) } : { n: v.n || 0, t: v.t || 0 };
  }
  return out;
}

/** First sync on a browser: keep everything in the cloud and add links that exist only here (matched by URL). */
export function mergeFirstSync(remoteLinks = {}, localLinks = {}) {
  const merged = {};
  const urls = new Set();
  const ids = new Set();
  for (const [cat, list] of Object.entries(remoteLinks)) {
    merged[cat] = Array.isArray(list) ? [...list] : [];
    for (const item of merged[cat]) { if (item.url) urls.add(item.url); ids.add(item.id); }
  }
  let added = 0;
  for (const [cat, list] of Object.entries(localLinks)) {
    if (!Array.isArray(list)) continue;
    merged[cat] ||= [];
    for (const item of list) {
      if (!item?.url || urls.has(item.url) || merged[cat].length >= 100) continue;
      const copy = { ...item };
      if (ids.has(copy.id)) copy.id = ('sync-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)).slice(0, 80);
      merged[cat].push(copy); urls.add(copy.url); ids.add(copy.id); added++;
    }
  }
  return { links: merged, added };
}

/**
 * Decide the direction of a sync.
 * local: { modifiedAt, lastSyncedAt } (ms); remote: row or null.
 * - 'create'  : nothing in the cloud yet → upload this browser's library
 * - 'merge'   : this browser never synced but was customised → cloud wins, links added here are kept
 * - 'push'    : local edits are newer than the cloud copy
 * - 'pull'    : the cloud copy is newer (edited on another device)
 * - 'same'    : already in sync (usage may still be merged)
 */
export function decide(local, remote) {
  if (!remote) return 'create';
  const remoteAt = Date.parse(remote.links_updated_at) || 0;
  if (!local.lastSyncedAt) return local.modifiedAt ? 'merge' : 'pull';
  if ((local.modifiedAt || 0) > remoteAt) return 'push';
  if (remoteAt > (local.modifiedAt || 0)) return 'pull';
  return 'same';
}
