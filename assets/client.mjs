import { seoulDate } from './model.mjs';

const empty = () => ({ accounts: [], holdings: [], snapshots: [], payments: [] });
const ACCOUNT_KINDS = new Set(['bank', 'savings', 'brokerage', 'retirement', 'other']);
const MAX_AMOUNT = 999999999999999;
const MAX_QTY = 999999999999;
const SESSION_MS = 60 * 60 * 1000;

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
});

const round2 = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const round8 = value => Math.round((Number(value) + Number.EPSILON) * 1e8) / 1e8;

function isPermissionDenied(error) {
  const code = String(error?.code || '').toLowerCase();
  const message = String(error?.message || '').toLowerCase();
  return code === 'permission-denied' || code.endsWith('/permission-denied') || message.includes('missing or insufficient permissions');
}

export function handleFirestoreError(auth, error, operationType, path) {
  const u = auth?.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo: Array.isArray(u?.providerData)
        ? u.providerData.map(p => ({ providerId: p.providerId ?? null, email: p.email ?? null }))
        : []
    }
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  const wrapped = new Error(JSON.stringify(errInfo));
  wrapped.code = 'permission-denied';
  wrapped.firestoreErrorInfo = errInfo;
  throw wrapped;
}

export function validateConfig(config) {
  if (!config || typeof config !== 'object') throw new Error('Firebase 공개 연결 설정을 입력하세요.');
  for (const forbidden of ['private_key', 'privateKey', 'client_secret', 'serviceRoleKey', 'service_role']) {
    if (forbidden in config && config[forbidden]) {
      throw new Error('Firebase 공개 웹 설정만 사용할 수 있습니다. 비밀 키를 입력하지 마세요.');
    }
  }
  const apiKey = String(config.apiKey || '').trim();
  const authDomain = String(config.authDomain || '').trim();
  const projectId = String(config.projectId || '').trim();
  const appId = String(config.appId || '').trim();
  const firestoreDatabaseId = String(config.firestoreDatabaseId || '').trim();
  const ownerEmail = config.ownerEmail ? String(config.ownerEmail).trim().toLowerCase() : '';
  const storageBucket = config.storageBucket ? String(config.storageBucket).trim() : '';
  const messagingSenderId = config.messagingSenderId ? String(config.messagingSenderId).trim() : '';

  if (apiKey.length < 10 || apiKey.length > 200 || /\s/.test(apiKey) || apiKey.startsWith('sb_secret_')) {
    throw new Error('Firebase 공개 API 키 형식을 확인하세요.');
  }
  if (!/^[a-z0-9.-]+$/i.test(authDomain) || !authDomain.includes('.') || authDomain.length > 253) {
    throw new Error('Firebase Auth 도메인(authDomain)을 확인하세요.');
  }
  if (!/^[a-z0-9-]+$/.test(projectId) || projectId.length > 63) {
    throw new Error('Firebase 프로젝트 ID(projectId)를 확인하세요.');
  }
  if (!appId || appId.length > 200 || /\s/.test(appId)) {
    throw new Error('Firebase 웹 앱 ID(appId)를 확인하세요.');
  }
  if (!firestoreDatabaseId || firestoreDatabaseId.length > 128 || /\s|\//.test(firestoreDatabaseId)) {
    throw new Error('Firestore 데이터베이스 ID(firestoreDatabaseId)를 확인하세요.');
  }
  if (ownerEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(ownerEmail)) {
    throw new Error('허용된 본인 이메일 형식을 확인하세요.');
  }
  return Object.freeze({
    apiKey,
    authDomain,
    projectId,
    appId,
    firestoreDatabaseId,
    ...(storageBucket ? { storageBucket } : {}),
    ...(messagingSenderId ? { messagingSenderId } : {}),
    ...(ownerEmail ? { ownerEmail } : {})
  });
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

function cmpAsc(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''));
}

function mapAuthError(error) {
  const code = String(error?.code || '');
  const err = new Error(
    code === 'auth/popup-blocked'
      ? '브라우저에서 로그인 팝업이 차단되었습니다. 팝업을 허용하거나 아래 링크로 새 탭에서 열어 로그인해 주세요.'
      : code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request'
        ? 'Google 로그인 창이 닫혔습니다. 다시 시도해 주세요.'
        : code === 'auth/unauthorized-domain'
          ? '현재 도메인이 Firebase Auth 승인 도메인에 등록되지 않았습니다. 배포된 주소 또는 localhost에서 열어 주세요.'
          : code === 'auth/network-request-failed'
            ? '네트워크 연결을 확인한 뒤 다시 로그인해 주세요.'
            : (error?.message || 'Google 로그인을 완료하지 못했습니다.')
  );
  err.code = code || 'auth/error';
  if (['auth/popup-blocked', 'auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/unauthorized-domain'].includes(code)) {
    err.needsStandaloneTab = true;
  }
  return err;
}

export class AssetClient {
  constructor(config, sdk = null) {
    this.config = validateConfig(config);
    this._sdk = sdk;
    this._sdkPromise = null;
    this._app = null;
    this._auth = null;
    this._db = null;
    this._authUnsub = null;
    this._initPromise = null;
    this.session = null;
    this.state = 'locked';
    this.epoch = 0;
    this.listeners = new Set();
    this.timer = null;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    for (const fn of this.listeners) fn(this.state);
  }

  async ensureFirebase() {
    if (this._db && this._auth && this._sdk) {
      return { sdk: this._sdk, auth: this._auth, db: this._db };
    }
    if (!this._sdk) {
      if (!this._sdkPromise) this._sdkPromise = import('./firebase-sdk.mjs');
      this._sdk = await this._sdkPromise;
    }
    const sdk = this._sdk;
    const appName = `myspace-${this.config.projectId}-${this.config.firestoreDatabaseId}`;
    const existing = typeof sdk.getApps === 'function' ? sdk.getApps().find(a => a.name === appName) : null;
    this._app = existing || sdk.initializeApp({
      apiKey: this.config.apiKey,
      authDomain: this.config.authDomain,
      projectId: this.config.projectId,
      storageBucket: this.config.storageBucket,
      messagingSenderId: this.config.messagingSenderId,
      appId: this.config.appId
    }, appName);
    this._auth = sdk.getAuth(this._app);
    if (typeof sdk.setPersistence === 'function' && sdk.browserSessionPersistence) {
      try { await sdk.setPersistence(this._auth, sdk.browserSessionPersistence); } catch { /* Persistence fallback allowed in restricted environments. */ }
    }
    this._db = sdk.getFirestore(this._app, this.config.firestoreDatabaseId);
    return { sdk: this._sdk, auth: this._auth, db: this._db };
  }

  isAllowedOwner(user) {
    if (!user || !user.uid || user.emailVerified !== true) return false;
    if (!this.config.ownerEmail) return true;
    return String(user.email || '').trim().toLowerCase() === this.config.ownerEmail;
  }

  _activateSession(user) {
    clearTimeout(this.timer);
    this.session = {
      userId: user.uid,
      email: user.email || '',
      displayName: user.displayName || '',
      expiresAt: Date.now() + SESSION_MS
    };
    this.state = 'authorized';
    this.timer = setTimeout(() => {
      void this.logout();
    }, SESSION_MS);
    this.timer.unref?.();
    this.emit();
  }

  lock() {
    this.epoch++;
    clearTimeout(this.timer);
    this.timer = null;
    this.session = null;
    this.state = 'locked';
    this.emit();
  }

  async initSession() {
    if (this._initPromise) return this._initPromise;
    this._initPromise = (async () => {
      const { sdk, auth } = await this.ensureFirebase();
      if (typeof sdk.onAuthStateChanged !== 'function') return this.state;
      return await new Promise(resolve => {
        let settled = false;
        this._authUnsub = sdk.onAuthStateChanged(auth, async user => {
          if (user && this.isAllowedOwner(user)) {
            if (this.state !== 'authorized' || this.session?.userId !== user.uid) {
              this._activateSession(user);
            }
          } else {
            if (user && !this.isAllowedOwner(user)) {
              try { await sdk.signOut(auth); } catch { /* ignore */ }
            }
            if (this.state !== 'locked' && this.state !== 'authenticating') {
              this.lock();
            }
          }
          if (!settled) {
            settled = true;
            resolve(this.state);
          }
        });
      });
    })().catch(err => {
      this._initPromise = null;
      throw err;
    });
    return this._initPromise;
  }

  async login(win = globalThis.window) {
    if (win?.location?.hostname === '127.0.0.1') {
      const normalized = new URL(win.location.href);
      normalized.hostname = 'localhost';
      win.location.replace(normalized.toString());
      return;
    }
    this.lock();
    const epoch = this.epoch;
    this.state = 'authenticating';
    this.emit();
    try {
      const { sdk, auth } = await this.ensureFirebase();
      const provider = new sdk.GoogleAuthProvider();
      provider.setCustomParameters?.({ prompt: 'select_account' });
      const credential = await sdk.signInWithPopup(auth, provider);
      if (epoch !== this.epoch) {
        try { await sdk.signOut(auth); } catch { /* ignore */ }
        throw new Error('로그인이 취소되었습니다.');
      }
      const user = credential?.user;
      if (!this.isAllowedOwner(user)) {
        try { await sdk.signOut(auth); } catch { /* ignore */ }
        throw new Error('등록된 본인 Google 계정만 사용할 수 있습니다.');
      }
      this._activateSession(user);
    } catch (error) {
      if (epoch === this.epoch) this.lock();
      if (error?.message === '로그인이 취소되었습니다.' || error?.message === '등록된 본인 Google 계정만 사용할 수 있습니다.') {
        throw error;
      }
      throw mapAuthError(error);
    }
  }

  async logout() {
    this.lock();
    try {
      if (this._sdk && this._auth) {
        await this._sdk.signOut(this._auth);
      }
    } catch {
      /* Local state is already cleared, even if offline. */
    }
  }

  requireAuthorized() {
    if (this.state !== 'authorized' || !this.session || Date.now() >= this.session.expiresAt) {
      if (this.session) this.lock();
      throw new Error('먼저 본인 계정으로 로그인해 주세요.');
    }
    return { uid: this.session.userId, epoch: this.epoch };
  }

  async runGuarded(operationType, path, task) {
    const { auth } = await this.ensureFirebase();
    try {
      return await task();
    } catch (error) {
      if (isPermissionDenied(error)) handleFirestoreError(auth, error, operationType, path);
      throw error;
    }
  }

  async listOwnerCollection(collectionName) {
    const { uid, epoch } = this.requireAuthorized();
    const { sdk, db } = await this.ensureFirebase();
    const rows = await this.runGuarded(OperationType.LIST, collectionName, async () => {
      const q = sdk.query(sdk.collection(db, collectionName), sdk.where('ownerId', '==', uid));
      const snap = await sdk.getDocs(q);
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    });
    if (epoch !== this.epoch) throw new Error('요청이 취소되었습니다.');
    return rows;
  }

  async listPublicCollection(collectionName) {
    const { sdk, db } = await this.ensureFirebase();
    return await this.runGuarded(OperationType.LIST, collectionName, async () => {
      const snap = await sdk.getDocs(sdk.collection(db, collectionName));
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    });
  }

  async getOwnerDoc(collectionName, docId = null) {
    const { uid, epoch } = this.requireAuthorized();
    const targetId = docId || uid;
    const { sdk, db } = await this.ensureFirebase();
    const result = await this.runGuarded(OperationType.GET, `${collectionName}/${targetId}`, async () => {
      const snap = await sdk.getDoc(sdk.doc(db, collectionName, targetId));
      return snap.exists() ? { id: snap.id, ...snap.data() } : null;
    });
    if (epoch !== this.epoch) throw new Error('요청이 취소되었습니다.');
    return result;
  }

  async setOwnerDoc(collectionName, docId, data) {
    const { uid, epoch } = this.requireAuthorized();
    const targetId = docId || uid;
    const { sdk, db } = await this.ensureFirebase();
    const payload = { ...data, ownerId: uid };
    await this.runGuarded(OperationType.WRITE, `${collectionName}/${targetId}`, async () => {
      await sdk.setDoc(sdk.doc(db, collectionName, targetId), payload);
    });
    if (epoch !== this.epoch) throw new Error('요청이 취소되었습니다.');
    return { id: targetId, ...payload };
  }

  async loadData() {
    const { epoch } = this.requireAuthorized();
    const [accounts, holdings, snapshots, payments] = await Promise.all([
      this.listOwnerCollection('asset_accounts'),
      this.listOwnerCollection('asset_holdings'),
      this.listOwnerCollection('asset_snapshots'),
      this.listOwnerCollection('asset_payments')
    ]);
    if (epoch !== this.epoch) throw new Error('요청이 취소되었습니다.');
    const data = empty();
    data.accounts = accounts
      .map(a => ({ id: a.id, label: a.label, kind: a.kind, balance: Number(a.balance || 0), debt: Number(a.debt || 0), valuation_date: a.valuation_date || null, created_at: a.created_at || '' }))
      .sort((a, b) => cmpAsc(a.created_at, b.created_at) || cmpAsc(a.id, b.id));
    data.holdings = holdings
      .map(h => ({ id: h.id, account_id: h.account_id, name: h.name, symbol: h.symbol || '', quantity: Number(h.quantity || 0), market_value: Number(h.market_value || 0), cost_basis: Number(h.cost_basis || 0) }))
      .sort((a, b) => cmpAsc(a.name, b.name) || cmpAsc(a.id, b.id));
    data.snapshots = snapshots
      .map(s => ({ snapshot_date: s.snapshot_date || s.id, total_assets: Number(s.total_assets || 0), total_liabilities: Number(s.total_liabilities || 0) }))
      .sort((a, b) => cmpAsc(b.snapshot_date, a.snapshot_date))
      .slice(0, 366);
    data.payments = payments
      .map(p => ({ id: p.id, label: p.label, due_date: p.due_date, amount: Number(p.amount || 0), status: p.status }))
      .sort((a, b) => cmpAsc(a.due_date, b.due_date) || cmpAsc(a.id, b.id));
    return data;
  }

  async _recordSnapshot(uid) {
    const { sdk, db } = await this.ensureFirebase();
    const accounts = await this.listOwnerCollection('asset_accounts');
    const total_assets = round2(accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0));
    const total_liabilities = round2(accounts.reduce((sum, a) => sum + Number(a.debt || 0), 0));
    const snapshot_date = seoulDate();
    const now = new Date().toISOString();
    await this.runGuarded(OperationType.WRITE, `asset_snapshots/${snapshot_date}`, async () => {
      await sdk.setDoc(sdk.doc(db, 'asset_snapshots', snapshot_date), {
        ownerId: uid,
        snapshot_date,
        total_assets,
        total_liabilities,
        updated_at: now
      });
    });
  }

  async saveAccount(account) {
    const { uid, epoch } = this.requireAuthorized();
    const label = String(account?.label || '').trim();
    const kind = String(account?.kind || '');
    const balance = round2(account?.balance ?? 0);
    const debt = round2(account?.debt ?? 0);
    if (!label || label.length > 60 || /[\r\n]/.test(label) || /[0-9][0-9 -]{5,}[0-9]/.test(label)) {
      throw new Error('계좌 별칭을 확인하세요. 계좌번호 등 긴 숫자는 입력할 수 없습니다.');
    }
    if (!ACCOUNT_KINDS.has(kind)) throw new Error('계좌 구분을 확인하세요.');
    if (!Number.isFinite(balance) || balance < 0 || balance > MAX_AMOUNT || !Number.isFinite(debt) || debt < 0 || debt > MAX_AMOUNT) {
      throw new Error('계좌 잔액과 부채 금액을 확인하세요.');
    }
    const existing = await this.listOwnerCollection('asset_accounts');
    if (existing.some(a => a.label === label && a.kind === kind)) {
      throw new Error('이미 등록된 데이터입니다. 중복 업로드 또는 계좌 별칭을 확인하세요.');
    }
    const { sdk, db } = await this.ensureFirebase();
    const now = new Date().toISOString();
    const docRef = await this.runGuarded(OperationType.CREATE, 'asset_accounts', async () => {
      return await sdk.addDoc(sdk.collection(db, 'asset_accounts'), {
        ownerId: uid,
        label,
        kind,
        balance,
        debt,
        valuation_date: '',
        created_at: now,
        updated_at: now
      });
    });
    await this._recordSnapshot(uid);
    if (epoch !== this.epoch) throw new Error('요청이 취소되었습니다.');
    return docRef.id;
  }

  async savePayment(payment) {
    const { uid, epoch } = this.requireAuthorized();
    const label = String(payment?.label || '').trim();
    const due_date = String(payment?.due_date || '').trim();
    const amount = round2(payment?.amount ?? 0);
    if (!label || label.length > 80 || /[\r\n]/.test(label) || /[0-9][0-9 -]{7,}[0-9]/.test(label)) {
      throw new Error('납부 일정 이름을 확인하세요.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due_date)) throw new Error('납부일 형식을 확인하세요.');
    if (!Number.isFinite(amount) || amount < 0 || amount > MAX_AMOUNT) throw new Error('납부 금액을 확인하세요.');
    const { sdk, db } = await this.ensureFirebase();
    const now = new Date().toISOString();
    const docRef = await this.runGuarded(OperationType.CREATE, 'asset_payments', async () => {
      return await sdk.addDoc(sdk.collection(db, 'asset_payments'), {
        ownerId: uid,
        label,
        due_date,
        amount,
        status: 'scheduled',
        created_at: now,
        updated_at: now
      });
    });
    if (epoch !== this.epoch) throw new Error('요청이 취소되었습니다.');
    return docRef.id;
  }

  async markPayment(id, status) {
    const { epoch } = this.requireAuthorized();
    if (typeof id !== 'string' || !id || id.length > 128 || id.includes('/') || !['paid', 'scheduled'].includes(status)) {
      throw new Error('납부 일정을 확인하세요.');
    }
    const { sdk, db } = await this.ensureFirebase();
    await this.runGuarded(OperationType.UPDATE, `asset_payments/${id}`, async () => {
      await sdk.updateDoc(sdk.doc(db, 'asset_payments', id), {
        status,
        updated_at: new Date().toISOString()
      });
    });
    if (epoch !== this.epoch) throw new Error('요청이 취소되었습니다.');
    return { id, status };
  }

  async importHoldings({ accountId, asOf, positions, cash = 0 }) {
    const { uid, epoch } = this.requireAuthorized();
    if (typeof accountId !== 'string' || !accountId || accountId.length > 128 || accountId.includes('/')) {
      throw new Error('저장할 계좌를 확인하세요.');
    }
    if (!Array.isArray(positions) || positions.length < 1 || positions.length > 5000) {
      throw new Error('보유종목 목록을 확인하세요. (1~5,000건)');
    }
    const cashVal = round2(cash);
    const today = seoulDate();
    if (!Number.isFinite(cashVal) || cashVal < 0 || cashVal > MAX_AMOUNT || !/^\d{4}-\d{2}-\d{2}$/.test(String(asOf || '')) || asOf < '2000-01-01' || asOf > today) {
      throw new Error('입력 데이터 또는 기준일을 확인하세요. 이전 기준일로 현재 잔액을 덮어쓸 수 없습니다.');
    }

    // Explicit projection ensures no filename, raw cell, metadata, account number or File can leave the browser.
    const seen = new Set();
    const canonical = [];
    for (const raw of positions) {
      if (!raw || typeof raw !== 'object') throw new Error('보유종목 항목 형식이 올바르지 않습니다.');
      const name = String(raw.name ?? '').trim();
      const symbol = String(raw.symbol ?? '').trim();
      const quantity = round8(raw.quantity);
      const market_value = round2(raw.market_value);
      const cost_basis = round2(raw.cost_basis);
      if (
        !name || name.length > 120 || /[\r\n]/.test(name) ||
        /[0-9][0-9 -]{7,}[0-9]|[\u0000-\u001F\u007F]|@|계좌번호|주민번호|주민등록/.test(name) ||
        /^[=+@-]/.test(name) ||
        symbol.length > 24 || !/^[A-Za-z0-9._-]*$/.test(symbol) || /[0-9][0-9 -]{5,}[0-9]/.test(symbol) ||
        !Number.isFinite(quantity) || quantity < 0 || quantity > MAX_QTY ||
        !Number.isFinite(market_value) || market_value < 0 || market_value > MAX_AMOUNT ||
        !Number.isFinite(cost_basis) || cost_basis < 0 || cost_basis > MAX_AMOUNT
      ) {
        throw new Error('보유종목 데이터에 유효하지 않거나 민감한 값이 포함되어 있습니다.');
      }
      const key = `${name}\u0000${symbol}`;
      if (seen.has(key)) throw new Error('파일 내에 중복된 종목이 있습니다.');
      seen.add(key);
      canonical.push({ name, symbol, quantity, market_value, cost_basis });
    }
    canonical.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.symbol < b.symbol ? -1 : a.symbol > b.symbol ? 1 : 0));

    const fingerprint = await sha256Hex(JSON.stringify({ positions: canonical, cash: cashVal }));
    const importId = `${accountId}_${asOf}_${fingerprint}`;
    const totalMarket = round2(canonical.reduce((sum, p) => sum + p.market_value, 0));
    const newBalance = round2(cashVal + totalMarket);
    if (newBalance > MAX_AMOUNT) throw new Error('총 평가금액이 허용 범위를 초과했습니다.');

    const { sdk, db } = await this.ensureFirebase();
    const now = new Date().toISOString();

    await this.runGuarded(OperationType.WRITE, `asset_imports/${importId}`, async () => {
      await sdk.runTransaction(db, async tx => {
        const accountRef = sdk.doc(db, 'asset_accounts', accountId);
        const importRef = sdk.doc(db, 'asset_imports', importId);
        const [accountSnap, importSnap] = await Promise.all([tx.get(accountRef), tx.get(importRef)]);
        if (!accountSnap.exists() || accountSnap.data().ownerId !== uid) {
          throw new Error('접근 권한이 없습니다. 본인 계좌를 확인하세요.');
        }
        const acct = accountSnap.data();
        if (!['brokerage', 'retirement'].includes(acct.kind) || (acct.valuation_date && asOf < acct.valuation_date)) {
          throw new Error('입력 데이터 또는 기준일을 확인하세요. 이전 기준일로 현재 잔액을 덮어쓸 수 없습니다.');
        }
        if (importSnap.exists()) {
          throw new Error('이미 등록된 데이터입니다. 중복 업로드 또는 계좌 별칭을 확인하세요.');
        }
        tx.set(importRef, {
          ownerId: uid,
          account_id: accountId,
          valuation_date: asOf,
          fingerprint,
          row_count: canonical.length,
          created_at: now
        });
        tx.update(accountRef, {
          balance: newBalance,
          valuation_date: asOf,
          updated_at: now
        });
      });
    });

    // Replace holdings for this account in batched writes (Firestore batch cap is 500 ops).
    const existingHoldings = (await this.listOwnerCollection('asset_holdings')).filter(h => h.account_id === accountId);
    const ops = [
      ...existingHoldings.map(h => ({ type: 'delete', ref: sdk.doc(db, 'asset_holdings', h.id) })),
      ...canonical.map(p => ({
        type: 'set',
        ref: sdk.doc(sdk.collection(db, 'asset_holdings')),
        data: {
          ownerId: uid,
          account_id: accountId,
          name: p.name,
          symbol: p.symbol,
          quantity: p.quantity,
          market_value: p.market_value,
          cost_basis: p.cost_basis,
          updated_at: now
        }
      }))
    ];
    for (let i = 0; i < ops.length; i += 400) {
      const batch = sdk.writeBatch(db);
      for (const op of ops.slice(i, i + 400)) {
        if (op.type === 'delete') batch.delete(op.ref);
        else batch.set(op.ref, op.data);
      }
      await this.runGuarded(OperationType.WRITE, 'asset_holdings', () => batch.commit());
    }

    await this._recordSnapshot(uid);
    if (epoch !== this.epoch) throw new Error('요청이 취소되었습니다.');
    return { imported: canonical.length, account_id: accountId, valuation_date: asOf };
  }
}
