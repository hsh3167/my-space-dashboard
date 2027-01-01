import { AssetClient, OperationType } from './client.mjs';

const INTERNAL_HOST_RE = /^https:\/\/(localhost|127[.]|10[.]|192[.]168[.]|172[.](1[6-9]|2[0-9]|3[01])[.])/i;

function sanitizePublicLinks(links) {
  if (!Array.isArray(links)) return [];
  const clean = [];
  for (const link of links.slice(0, 20)) {
    if (!link || typeof link !== 'object') continue;
    const url = String(link.url || '').trim();
    if (!/^https:\/\/[a-zA-Z0-9.-]+\//.test(url) || INTERNAL_HOST_RE.test(url)) continue;
    clean.push({
      type: String(link.type || 'other').slice(0, 24),
      label: String(link.label || '').slice(0, 75),
      url: url.slice(0, 1500)
    });
  }
  return clean;
}

function cmpAsc(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''));
}

// Shared Firebase Auth + Firestore session, with a one-hour maximum duration.
// Public project catalog is anonymous and read-only; editing and financial data require verified owner auth.
export class ProjectCloud {
  constructor(config, sdk = null) {
    this.client = new AssetClient(config, sdk);
  }
  subscribe(fn) { return this.client.subscribe(fn); }
  get state() { return this.client.state; }
  get session() { return this.client.session; }
  async initSession() { return await this.client.initSession(); }
  async login(win) { await this.client.login(win); }

  async list() {
    const rows = await this.client.listOwnerCollection('project_hub_projects');
    return rows
      .sort((a, b) => cmpAsc(a.created_at, b.created_at) || cmpAsc(a.id, b.id))
      .map(({ id, name, category, summary, notes, links, is_public }) => ({
        id,
        name,
        category,
        summary: summary || '',
        notes: notes || '',
        links: Array.isArray(links) ? links : [],
        is_public: Boolean(is_public)
      }));
  }

  async listPublic() {
    // Explicit anonymous read from the sanitized public catalog collection only (no notes, no ownerId).
    const rows = await this.client.listPublicCollection('project_hub_public');
    return rows
      .sort((a, b) => cmpAsc(a.created_at, b.created_at) || cmpAsc(a.id, b.id))
      .map(({ id, name, category, summary, links }) => ({
        id,
        name,
        category,
        summary: summary || '',
        links: Array.isArray(links) ? links : []
      }));
  }

  async _writeProject(record, isCreate) {
    const { uid, epoch } = this.client.requireAuthorized();
    const { sdk, db } = await this.client.ensureFirebase();
    const { id, name, category, summary = '', notes = '', links = [], is_public = false } = record;
    const now = new Date().toISOString();
    let created_at = now;
    if (!isCreate) {
      const existing = await this.client.getOwnerDoc('project_hub_projects', id);
      if (existing?.created_at) created_at = existing.created_at;
    }
    const privateRef = sdk.doc(db, 'project_hub_projects', id);
    const publicRef = sdk.doc(db, 'project_hub_public', id);
    const batch = sdk.writeBatch(db);
    const privatePayload = {
      ownerId: uid,
      id,
      name,
      category,
      summary,
      notes,
      links: Array.isArray(links) ? links.slice(0, 20) : [],
      is_public: Boolean(is_public),
      created_at,
      updated_at: now
    };
    batch.set(privateRef, privatePayload);
    if (is_public) {
      batch.set(publicRef, {
        id,
        name,
        category,
        summary,
        links: sanitizePublicLinks(links),
        created_at,
        updated_at: now
      });
    } else {
      batch.delete(publicRef);
    }
    await this.client.runGuarded(isCreate ? OperationType.CREATE : OperationType.UPDATE, `project_hub_projects/${id}`, () => batch.commit());
    if (epoch !== this.client.epoch) throw new Error('요청이 취소되었습니다.');
    return privatePayload;
  }

  async create(record) {
    return await this._writeProject(record, true);
  }

  async update(record) {
    return await this._writeProject(record, false);
  }

  async remove(id) {
    const { epoch } = this.client.requireAuthorized();
    const { sdk, db } = await this.client.ensureFirebase();
    const batch = sdk.writeBatch(db);
    batch.delete(sdk.doc(db, 'project_hub_projects', id));
    batch.delete(sdk.doc(db, 'project_hub_public', id));
    await this.client.runGuarded(OperationType.DELETE, `project_hub_projects/${id}`, () => batch.commit());
    if (epoch !== this.client.epoch) throw new Error('요청이 취소되었습니다.');
  }

  async listPersonalSites() {
    const doc = await this.client.getOwnerDoc('dashboard_personal_sites');
    return doc && Array.isArray(doc.sites) ? doc.sites : null;
  }

  async savePersonalSites(sites) {
    if (!Array.isArray(sites) || sites.length > 100) throw new Error('사이트는 최대 100개까지 등록할 수 있습니다.');
    const saved = await this.client.setOwnerDoc('dashboard_personal_sites', null, {
      sites,
      updated_at: new Date().toISOString()
    });
    return saved.sites;
  }

  lock() { this.client.lock(); }
  async logout() { return await this.client.logout(); }
}
