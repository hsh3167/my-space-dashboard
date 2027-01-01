// Lightweight in-memory Firebase Auth + Firestore SDK mock for unit/DOM tests.
export const TEST_FIREBASE_CONFIG = Object.freeze({
  apiKey: 'AIzaSySyntheticTestApiKey1234567890',
  authDomain: 'synthetic-test.firebaseapp.com',
  projectId: 'synthetic-test',
  appId: '1:1234567890:web:abcdef123456',
  firestoreDatabaseId: 'my-space-dashboard-db',
  ownerEmail: 'owner@example.test'
});

export const OWNER_USER = Object.freeze({
  uid: 'owner-uid-1',
  email: 'owner@example.test',
  emailVerified: true,
  displayName: 'Test Owner',
  isAnonymous: false,
  tenantId: null,
  providerData: [{ providerId: 'google.com', email: 'owner@example.test' }]
});

export function createMockFirebase({
  initialData = {},
  popupUser = OWNER_USER,
  popupError = null,
  permissionDeniedCollections = new Set(),
  delayMs = 0
} = {}) {
  const store = new Map();
  for (const [colName, docs] of Object.entries(initialData)) {
    const map = new Map();
    for (const [id, data] of Object.entries(docs)) map.set(id, structuredClone(data));
    store.set(colName, map);
  }
  const getCol = name => {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name);
  };
  let seq = 1;
  const calls = [];
  const authListeners = new Set();
  const auth = { currentUser: null };
  const db = { __mockDb: true };
  let nextPopupUser = popupUser;
  let nextPopupError = popupError;

  const wait = () => (delayMs ? new Promise(r => setTimeout(r, delayMs)) : Promise.resolve());
  const checkPerm = colName => {
    if (permissionDeniedCollections.has(colName)) {
      const err = new Error('Missing or insufficient permissions.');
      err.code = 'permission-denied';
      throw err;
    }
  };

  class GoogleAuthProvider {
    setCustomParameters(params) { this.params = params; }
  }

  const sdk = {
    GoogleAuthProvider,
    browserSessionPersistence: { type: 'SESSION' },
    getApps: () => [],
    initializeApp: (cfg, name) => ({ name, options: cfg }),
    getAuth: () => auth,
    getFirestore: () => db,
    setPersistence: async () => {},
    onAuthStateChanged: (_auth, cb) => {
      authListeners.add(cb);
      queueMicrotask(() => cb(auth.currentUser));
      return () => authListeners.delete(cb);
    },
    signInWithPopup: async () => {
      calls.push({ op: 'signInWithPopup' });
      await wait();
      if (nextPopupError) throw nextPopupError;
      auth.currentUser = nextPopupUser ? { ...nextPopupUser } : null;
      return { user: auth.currentUser };
    },
    signOut: async () => {
      calls.push({ op: 'signOut' });
      auth.currentUser = null;
      for (const cb of authListeners) cb(null);
    },
    collection: (_db, name) => ({ type: 'collection', name }),
    doc: (parent, a, b) => {
      if (parent?.type === 'collection') return { type: 'doc', collection: parent.name, id: `auto-${seq++}` };
      return { type: 'doc', collection: a, id: b };
    },
    where: (field, op, value) => ({ type: 'where', field, op, value }),
    query: (colRef, ...constraints) => ({ type: 'query', name: colRef.name, constraints }),
    getDoc: async ref => {
      calls.push({ op: 'getDoc', collection: ref.collection, id: ref.id });
      await wait();
      checkPerm(ref.collection);
      const data = getCol(ref.collection).get(ref.id);
      return { id: ref.id, exists: () => data !== undefined, data: () => structuredClone(data) };
    },
    getDocs: async target => {
      const colName = target.name;
      calls.push({ op: 'getDocs', collection: colName, constraints: target.constraints || [] });
      await wait();
      checkPerm(colName);
      const entries = [...getCol(colName).entries()].filter(([, val]) => {
        for (const c of target.constraints || []) {
          if (c.type === 'where' && c.op === '==' && val[c.field] !== c.value) return false;
        }
        return true;
      });
      return { docs: entries.map(([id, val]) => ({ id, data: () => structuredClone(val) })) };
    },
    setDoc: async (ref, data) => {
      calls.push({ op: 'setDoc', collection: ref.collection, id: ref.id });
      await wait();
      checkPerm(ref.collection);
      getCol(ref.collection).set(ref.id, structuredClone(data));
    },
    addDoc: async (colRef, data) => {
      const id = `auto-${seq++}`;
      calls.push({ op: 'addDoc', collection: colRef.name, id });
      await wait();
      checkPerm(colRef.name);
      getCol(colRef.name).set(id, structuredClone(data));
      return { id };
    },
    updateDoc: async (ref, patch) => {
      calls.push({ op: 'updateDoc', collection: ref.collection, id: ref.id });
      await wait();
      checkPerm(ref.collection);
      const cur = getCol(ref.collection).get(ref.id);
      if (!cur) throw new Error('Document not found');
      getCol(ref.collection).set(ref.id, { ...cur, ...structuredClone(patch) });
    },
    deleteDoc: async ref => {
      calls.push({ op: 'deleteDoc', collection: ref.collection, id: ref.id });
      await wait();
      checkPerm(ref.collection);
      getCol(ref.collection).delete(ref.id);
    },
    runTransaction: async (_db, fn) => {
      const ops = [];
      const tx = {
        get: async ref => sdk.getDoc(ref),
        set: (ref, data) => ops.push({ type: 'set', ref, data: structuredClone(data) }),
        update: (ref, patch) => ops.push({ type: 'update', ref, patch: structuredClone(patch) }),
        delete: ref => ops.push({ type: 'delete', ref })
      };
      const result = await fn(tx);
      for (const op of ops) {
        if (op.type === 'set') await sdk.setDoc(op.ref, op.data);
        else if (op.type === 'update') await sdk.updateDoc(op.ref, op.patch);
        else if (op.type === 'delete') await sdk.deleteDoc(op.ref);
      }
      return result;
    },
    writeBatch: () => {
      const ops = [];
      return {
        set: (ref, data) => ops.push({ type: 'set', ref, data: structuredClone(data) }),
        update: (ref, patch) => ops.push({ type: 'update', ref, patch: structuredClone(patch) }),
        delete: ref => ops.push({ type: 'delete', ref }),
        commit: async () => {
          for (const op of ops) {
            if (op.type === 'set') await sdk.setDoc(op.ref, op.data);
            else if (op.type === 'update') await sdk.updateDoc(op.ref, op.patch);
            else if (op.type === 'delete') await sdk.deleteDoc(op.ref);
          }
        }
      };
    }
  };

  return {
    sdk,
    auth,
    store,
    calls,
    setPopupUser: u => { nextPopupUser = u; },
    setPopupError: e => { nextPopupError = e; },
    collectionData: name => Object.fromEntries(getCol(name).entries())
  };
}
