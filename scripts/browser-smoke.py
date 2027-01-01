"""Chromium/Playwright smoke tests. Only synthetic data; Firebase SDK is mocked.

Run a static server, then: python3 scripts/browser-smoke.py [http://localhost:8000]
Requires Python Playwright and Chromium (CHROMIUM_EXECUTABLE may override its path).
This verifies the real browser/worker, not a hosted Firebase deployment.
"""
import asyncio
import copy
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000").rstrip("/")
OWNER_EMAIL = "owner@example.test"
OWNER_UID = "synthetic-owner-uid"
FIREBASE_CONFIG = {
    "apiKey": "AIzaSyBrowserSmokeSyntheticKey123456",
    "authDomain": "browser-smoke.firebaseapp.com",
    "projectId": "browser-smoke",
    "appId": "1:999999999:web:smoke123456",
    "firestoreDatabaseId": "my-space-dashboard-db",
    "ownerEmail": OWNER_EMAIL,
}


MOCK_FIREBASE_SDK_JS = r"""
const seed = window.__MYSPACE_MOCK_SEED__ || {};
const state = window.__MYSPACE_MOCK_STATE__ || (window.__MYSPACE_MOCK_STATE__ = {
  allowed: false,
  financialCalls: 0,
  imports: 0,
  delayAccounts: false,
  delayResolver: null,
  currentUser: null,
  seq: 1,
  store: structuredClone(seed)
});
const authListeners = new Set();
const auth = { get currentUser() { return state.currentUser; } };
const db = { __mock: true };
const getCol = name => (state.store[name] ||= {});

export class GoogleAuthProvider {
  setCustomParameters(params) { this.params = params; }
}
export const browserSessionPersistence = { type: 'SESSION' };
export const getApps = () => [];
export const initializeApp = (cfg, name) => ({ name, options: cfg });
export const getAuth = () => auth;
export const getFirestore = () => db;
export const setPersistence = async () => {};
export const onAuthStateChanged = (_auth, cb) => {
  authListeners.add(cb);
  queueMicrotask(() => cb(state.currentUser));
  return () => authListeners.delete(cb);
};
export const signInWithPopup = async () => {
  state.currentUser = state.allowed
    ? { uid: 'synthetic-owner-uid', email: 'owner@example.test', emailVerified: true, displayName: 'Smoke Owner', isAnonymous: false, providerData: [{ providerId: 'google.com', email: 'owner@example.test' }] }
    : { uid: 'other-uid', email: 'other@example.test', emailVerified: true, displayName: 'Other User', isAnonymous: false, providerData: [{ providerId: 'google.com', email: 'other@example.test' }] };
  return { user: state.currentUser };
};
export const signOut = async () => {
  state.currentUser = null;
  for (const cb of authListeners) cb(null);
};
export const collection = (_db, name) => ({ type: 'collection', name });
export const doc = (parent, a, b) => {
  if (parent?.type === 'collection') return { type: 'doc', collection: parent.name, id: 'auto-' + (state.seq++) };
  return { type: 'doc', collection: a, id: b };
};
export const where = (field, op, value) => ({ type: 'where', field, op, value });
export const query = (colRef, ...constraints) => ({ type: 'query', name: colRef.name, constraints });
export const getDoc = async ref => {
  const data = getCol(ref.collection)[ref.id];
  return { id: ref.id, exists: () => data !== undefined, data: () => structuredClone(data) };
};
export const getDocs = async target => {
  const colName = target.name;
  if (colName.startsWith('asset_')) {
    if (!state.currentUser || state.currentUser.email !== 'owner@example.test') throw new Error('Unauthorized financial read');
    state.financialCalls++;
    if (colName === 'asset_accounts' && state.delayAccounts) {
      await new Promise(resolve => { state.delayResolver = resolve; });
    }
  }
  const entries = Object.entries(getCol(colName)).filter(([, val]) => {
    for (const c of target.constraints || []) {
      if (c.type === 'where' && c.op === '==' && val[c.field] !== c.value) return false;
    }
    return true;
  });
  return { docs: entries.map(([id, val]) => ({ id, data: () => structuredClone(val) })) };
};
export const setDoc = async (ref, data) => {
  if (ref.collection === 'asset_imports') state.imports++;
  getCol(ref.collection)[ref.id] = structuredClone(data);
};
export const addDoc = async (colRef, data) => {
  const id = 'auto-' + (state.seq++);
  getCol(colRef.name)[id] = structuredClone(data);
  return { id };
};
export const updateDoc = async (ref, patch) => {
  const cur = getCol(ref.collection)[ref.id];
  if (!cur) throw new Error('Not found');
  getCol(ref.collection)[ref.id] = { ...cur, ...structuredClone(patch) };
};
export const deleteDoc = async ref => {
  delete getCol(ref.collection)[ref.id];
};
export const runTransaction = async (_db, fn) => {
  const ops = [];
  const tx = {
    get: async ref => getDoc(ref),
    set: (ref, data) => ops.push({ type: 'set', ref, data: structuredClone(data) }),
    update: (ref, patch) => ops.push({ type: 'update', ref, patch: structuredClone(patch) }),
    delete: ref => ops.push({ type: 'delete', ref })
  };
  const result = await fn(tx);
  for (const op of ops) {
    if (op.type === 'set') await setDoc(op.ref, op.data);
    else if (op.type === 'update') await updateDoc(op.ref, op.patch);
    else if (op.type === 'delete') await deleteDoc(op.ref);
  }
  return result;
};
export const writeBatch = () => {
  const ops = [];
  return {
    set: (ref, data) => ops.push({ type: 'set', ref, data: structuredClone(data) }),
    update: (ref, patch) => ops.push({ type: 'update', ref, patch: structuredClone(patch) }),
    delete: ref => ops.push({ type: 'delete', ref }),
    commit: async () => {
      for (const op of ops) {
        if (op.type === 'set') await setDoc(op.ref, op.data);
        else if (op.type === 'update') await updateDoc(op.ref, op.patch);
        else if (op.type === 'delete') await deleteDoc(op.ref);
      }
    }
  };
};
"""


async def main():
    sample = json.loads(subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import {sampleData} from './assets/sample.mjs'; process.stdout.write(JSON.stringify(sampleData()));"
    ], cwd=ROOT))
    data = copy.deepcopy(sample)
    ids = {a["id"]: f"acct-{i+1}" for i, a in enumerate(data["accounts"])}
    seed = {
        "asset_accounts": {},
        "asset_holdings": {},
        "asset_snapshots": {},
        "asset_payments": {},
        "asset_imports": {},
        "project_hub_projects": {},
        "project_hub_public": {},
        "dashboard_personal_sites": {},
        "dashboard_bookmarks": {},
    }
    for a in data["accounts"]:
        aid = ids[a["id"]]
        seed["asset_accounts"][aid] = {
            "ownerId": OWNER_UID,
            "label": "합성 비공개 " + a["label"],
            "kind": a["kind"],
            "balance": a["balance"],
            "debt": a["debt"],
            "valuation_date": "",
            "created_at": "2026-01-01T00:00:00Z",
            "updated_at": "2026-01-01T00:00:00Z",
        }
    for i, h in enumerate(data["holdings"]):
        seed["asset_holdings"][f"hold-{i+1}"] = {
            "ownerId": OWNER_UID,
            "account_id": ids[h["account_id"]],
            "name": h["name"],
            "symbol": h.get("symbol", ""),
            "quantity": h["quantity"],
            "market_value": h["market_value"],
            "cost_basis": h["cost_basis"],
            "updated_at": "2026-01-01T00:00:00Z",
        }
    for s in data["snapshots"]:
        seed["asset_snapshots"][s["snapshot_date"]] = {
            "ownerId": OWNER_UID,
            "snapshot_date": s["snapshot_date"],
            "total_assets": s["total_assets"],
            "total_liabilities": s["total_liabilities"],
            "updated_at": "2026-01-01T00:00:00Z",
        }
    for i, payment in enumerate(data["payments"]):
        seed["asset_payments"][f"pay-{i+1}"] = {
            "ownerId": OWNER_UID,
            "label": payment["label"],
            "due_date": payment["due_date"],
            "amount": payment["amount"],
            "status": payment["status"],
            "created_at": "2026-01-01T00:00:00Z",
            "updated_at": "2026-01-01T00:00:00Z",
        }
    for ident, name, category, links in [
        ("f1", "F1 Dashboard", "web", [{"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/f1-dashboard"}]),
        ("lifting", "리프팅 모듈", "mechanical", [{"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/lifting-module-new-carti-"}]),
        ("cruze", "Cruze Mechanical Lab", "mechanical", [{"type": "github", "label": "GitHub 저장소", "url": "https://github.com/hsh3167/cruze-mechanical-lab"}]),
        ("myspace", "My Space 대시보드", "web", [{"type": "web", "label": "배포된 웹페이지", "url": "https://hsh3167.github.io/my-space-dashboard/"}]),
        ("robot-arm", "로봇 암 설계", "robotics", []),
        ("amr-sim", "AMR 동역학 시뮬레이션", "simulation", []),
    ]:
        seed["project_hub_projects"][ident] = {
            "ownerId": OWNER_UID, "id": ident, "name": name, "category": category,
            "summary": "", "notes": "PRIVATE-ONLY-NOTES", "links": links, "is_public": True,
            "created_at": "2026-01-01T00:00:00Z", "updated_at": "2026-01-01T00:00:00Z",
        }
        seed["project_hub_public"][ident] = {
            "id": ident, "name": name, "category": category,
            "summary": "", "links": links,
            "created_at": "2026-01-01T00:00:00Z", "updated_at": "2026-01-01T00:00:00Z",
        }

    screenshots = Path(tempfile.mkdtemp(prefix="myspace-browser-"))
    xlsx = subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import {workbook} from './tests/xlsx-fixture.mjs'; process.stdout.write(workbook([['퇴직연금 합성 보유현황'],['종목명','수량','평가금액','매입금액'],['브라우저 합성 연금 ETF',2,24000,20000]]));"
    ], cwd=ROOT)
    page_errors = []
    checks = []

    def passed(name):
        checks.append(name)
        print("PASS", name, flush=True)

    async with async_playwright() as p:
        executable = os.environ.get("CHROMIUM_EXECUTABLE")
        if not executable and Path('/usr/bin/chromium').exists():
            executable = '/usr/bin/chromium'
        browser = await p.chromium.launch(headless=True, **({"executable_path": executable} if executable else {}))
        context = await browser.new_context(viewport={"width": 1440, "height": 1000}, accept_downloads=True)
        await context.add_init_script(f"window.__MYSPACE_MOCK_SEED__ = {json.dumps(seed)};")
        page = await context.new_page()
        page.on("pageerror", lambda error: page_errors.append(str(error)))

        async def config_route(route):
            await route.fulfill(content_type="text/javascript", body="export default Object.freeze(" + json.dumps(FIREBASE_CONFIG) + ");")

        async def sdk_route(route):
            await route.fulfill(content_type="text/javascript", body=MOCK_FIREBASE_SDK_JS)

        await page.route("**/assets/public-config.mjs*", config_route)
        await page.route("**/assets/firebase-sdk.mjs*", sdk_route)
        await page.goto(BASE, wait_until="domcontentloaded")
        await expect(page.locator("#link-counter")).to_have_text("20 LINKS")
        await expect(page.locator("#dashboard-grid .section-card")).to_have_count(6)
        await page.locator("#site-search").fill("ChatGPT")
        await expect(page.locator("#dashboard-grid .site-link")).to_have_count(1)
        await page.locator("#clear-search").click()
        await page.locator('[data-tab="work"]').click()
        await expect(page.locator("#link-counter")).to_have_text("6 LINKS")
        await page.locator('[data-tab="projects"]').click()
        await expect(page.locator("#grid-heading")).to_have_text("개인 프로젝트")
        await expect(page.locator(".lab-card")).to_have_count(6)
        assert "PRIVATE-ONLY-NOTES" not in await page.locator("#dashboard-grid").inner_text()
        await expect(page.locator('.lab-card a[href="https://hsh3167.github.io/my-space-dashboard/"]')).to_have_count(1)
        passed("existing navigation, search, and anonymous public project catalog")

        await page.evaluate("window.__MYSPACE_MOCK_STATE__.allowed = false;")
        await page.locator("#header-auth-button").click()
        await expect(page.locator("#lab-auth")).to_be_visible()
        await page.locator('#lab-login-form [type="submit"]').click()
        await expect(page.locator("#lab-auth-error")).to_contain_text("등록된 본인 Google 계정만")
        assert await page.evaluate("window.__MYSPACE_MOCK_STATE__.financialCalls") == 0
        passed("unapproved Google account blocked before any financial reads")

        await page.evaluate("window.__MYSPACE_MOCK_STATE__.allowed = true;")
        await page.locator('#lab-login-form [type="submit"]').click()
        await expect(page.locator(".lab-sync strong")).to_contain_text("편집 가능")
        await expect(page.locator("#header-auth-button")).to_have_text("로그아웃")

        await page.locator('#dashboard-grid [data-project-action="add"]').click()
        await page.locator('#lab-form [name="name"]').fill("브라우저 합성 프로젝트")
        await page.locator('#lab-form [name="category"]').select_option("simulation")
        await page.locator('#lab-form .lab-label').fill("테스트 시뮬레이션")
        await page.locator('#lab-form .lab-url').fill("https://example.test/sim")
        await page.locator('#lab-form [name="is_public"]').check()
        await page.locator('#lab-form [type="submit"]').click()
        await expect(page.locator(".lab-card")).to_have_count(7)
        await page.locator('#lab-detail [data-project-action="close-detail"]').first.click()
        await expect(page.locator('.lab-card a[href="https://example.test/sim"]')).to_have_count(1)
        passed("owner Google login enables project creation and public catalog sync")

        await page.locator('[data-tab="personal"]').click()
        await page.locator("#hero-add").click()
        await expect(page.locator("#site-dialog")).to_be_visible()
        await page.locator("#edit-name").fill("브라우저 도구")
        await page.locator("#edit-url").fill("https://example.test/tool")
        await page.locator('#site-form [type="submit"]').click()
        await expect(page.locator('a[href="https://example.test/tool"]')).to_have_count(1)
        passed("bookmark editing and link counter update")

        await page.locator('[data-tab="assets"]').click()
        await expect(page.locator("#asset-dashboard")).to_contain_text("합성 비공개")
        stored = await page.evaluate("JSON.stringify(localStorage)")
        assert "합성 비공개" not in stored
        passed("one top-right Google login unlocks private assets; financial data absent from localStorage")

        await page.locator(".asset-tools details").nth(0).locator("summary").click()
        form = page.locator('[data-asset-form="account"]')
        await form.locator('[name="label"]').fill("브라우저 합성 은행")
        await form.locator('[name="balance"]').fill("10000")
        await form.locator('[type="submit"]').click()
        await expect(page.locator("#asset-dashboard")).to_contain_text("브라우저 합성 은행")
        await page.locator(".asset-tools details").nth(1).locator("summary").click()
        form = page.locator('[data-asset-form="payment"]')
        await form.locator('[name="label"]').fill("브라우저 합성 납부")
        await form.locator('[name="due_date"]').fill("2027-06-01")
        await form.locator('[name="amount"]').fill("1000")
        await form.locator('[type="submit"]').click()
        payment = page.locator(".asset-payment").filter(has_text="브라우저 합성 납부")
        await payment.locator("button").click()
        await expect(payment.locator(".asset-payment-status")).to_have_text("납부 완료")
        passed("account and housing-payment creation and paid status")

        csv = "고객명,DO-NOT-STORE\n계좌번호,000-000000-00\n종목명,수량,평가금액,매입금액\n브라우저 합성 ETF,10,12000,10000"
        async def select_file(contents, name, account_id, cash):
            await page.locator('[data-upload="file"]').set_input_files({"name": name, "mimeType": "text/csv" if name.endswith("csv") else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "buffer": contents})
            await expect(page.locator(".asset-upload-preview")).to_be_visible()
            await page.locator('[data-upload="account"]').select_option(account_id)
            await page.locator('[data-upload="cash"]').fill(str(cash))
            await page.locator('[data-upload="confirm"]').check()
            await expect(page.locator('[data-upload-form] [type="submit"]')).to_be_enabled()

        await select_file(csv.encode(), "synthetic.csv", ids["sample-broker"], 0)
        assert "DO-NOT-STORE" not in await page.locator("#asset-import").inner_text()
        await page.locator('[data-upload-form] [type="submit"]').click()
        await expect(page.locator("#asset-dashboard")).to_contain_text("브라우저 합성 ETF")
        assert await page.evaluate("window.__MYSPACE_MOCK_STATE__.imports") == 1
        await select_file(csv.encode(), "renamed.csv", ids["sample-broker"], 0)
        await page.locator('[data-upload-form] [type="submit"]').click()
        await expect(page.locator("#asset-import .asset-message")).to_contain_text("이미 등록된 데이터")
        assert await page.evaluate("window.__MYSPACE_MOCK_STATE__.imports") == 1
        passed("CSV preview/privacy, save and duplicate fingerprint block")

        await page.locator('[data-upload-clear]').click()
        await select_file(xlsx, "synthetic.xlsx", ids["sample-pension"], 100)
        await expect(page.locator('[data-upload="kind"]')).to_have_value("retirement")
        await page.locator('[data-upload-form] [type="submit"]').click()
        await expect(page.locator("#asset-dashboard")).to_contain_text("브라우저 합성 연금 ETF")
        assert await page.evaluate("window.__MYSPACE_MOCK_STATE__.imports") == 2
        passed("actual XLSX Web Worker, retirement inference, preview, save and dashboard update")

        invalid = "종목명,수량,평가금액,매입금액\n합성 오류,1,-10,10"
        await page.locator('[data-upload="file"]').set_input_files({"name": "synthetic-invalid.csv", "mimeType": "text/csv", "buffer": invalid.encode()})
        await expect(page.locator(".asset-validation")).to_be_visible()
        await expect(page.locator('[data-upload-form] [type="submit"]')).to_be_disabled()
        passed("invalid import is blocked")

        await page.evaluate("window.__MYSPACE_MOCK_STATE__.delayAccounts = true;")
        await page.locator('[data-asset-action="reload"]').click()
        await page.locator("#header-auth-button").click()
        await page.evaluate("window.__MYSPACE_MOCK_STATE__.delayResolver?.();")
        await expect(page.locator("#asset-dashboard")).to_be_empty()
        await expect(page.locator("#asset-import")).to_have_count(0)
        assert "합성 비공개" not in await page.locator("#asset-workspace").inner_text()
        passed("logout clears financial/upload UI during in-flight Firestore read")

        await page.locator('[data-asset-action="demo"]').click()
        await expect(page.locator(".asset-stats .asset-stat").nth(0)).to_contain_text("95,000,000원")
        await expect(page.locator(".asset-mode-badge")).to_have_text("샘플 데이터")
        for width in [360, 390, 768, 1440]:
            await page.set_viewport_size({"width": width, "height": 844})
            for tab in ["personal", "work", "projects", "assets"]:
                await page.locator(f'[data-tab="{tab}"]').click()
                assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"Overflow: {width}px {tab}"
        passed("sample totals and all workspaces at 360/390/768/1440px without page overflow")

        assert not page_errors, page_errors
        await context.close()
        await browser.close()
    print(f"{len(checks)} browser scenario groups passed. Synthetic/mock Firebase only.", flush=True)
    print("Screenshots:", screenshots, flush=True)


if __name__ == "__main__":
    asyncio.run(main())
