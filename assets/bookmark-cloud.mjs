// Cloud storage + merge rules for the general bookmark library (collection: dashboard_bookmarks).
// `client` is the signed-in AssetClient exposed by ProjectHub. Firestore Security Rules limit docs to the verified owner.

const COLLECTION = 'dashboard_bookmarks';

export async function readBookmarks(client) {
  const doc = await client.getOwnerDoc(COLLECTION);
  if (!doc) return null;
  return {
    links: doc.links && typeof doc.links === 'object' ? doc.links : {},
    usage: doc.usage && typeof doc.usage === 'object' ? doc.usage : {},
    links_updated_at: doc.links_updated_at || doc.updated_at || new Date(0).toISOString(),
    updated_at: doc.updated_at || new Date(0).toISOString()
  };
}

export async function writeBookmarks(client, { links, usage, linksUpdatedAt }) {
  const owner = client.session?.userId;
  if (!owner) throw new Error('먼저 본인 계정으로 로그인해 주세요.');
  const now = new Date().toISOString();
  const body = {
    links,
    usage,
    links_updated_at: new Date(linksUpdatedAt || Date.now()).toISOString(),
    updated_at: now
  };
  return await client.setOwnerDoc(COLLECTION, owner, body);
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
