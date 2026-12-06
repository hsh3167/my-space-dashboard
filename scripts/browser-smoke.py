"""Chromium/Playwright smoke tests. Only synthetic data; Supabase HTTP is mocked.

Run a static server, then: python3 scripts/browser-smoke.py [http://127.0.0.1:8000]
Requires Python Playwright and Chromium (CHROMIUM_EXECUTABLE may override its path).
This verifies the real browser/worker, not a hosted Supabase deployment.
"""
import asyncio
import copy
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

from playwright.async_api import async_playwright, expect, Error as PlaywrightError

ROOT = Path(__file__).resolve().parents[1]
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
PROJECT = "https://browser-smoke.supabase.co"
PUBLIC_KEY = "sb_publishable_browser_smoke_synthetic_key"
TOKEN = "synthetic-access-token"


async def main():
    sample = json.loads(subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import {sampleData} from './assets/sample.mjs'; process.stdout.write(JSON.stringify(sampleData()));"
    ], cwd=ROOT))
    data = copy.deepcopy(sample)
    ids = {a["id"]: f"30000000-0000-4000-8000-{i+1:012d}" for i, a in enumerate(data["accounts"])}
    for a in data["accounts"]:
        a["id"] = ids[a["id"]]
        a["label"] = "합성 비공개 " + a["label"]
    for h in data["holdings"]:
        h["account_id"] = ids[h["account_id"]]
    for i, payment in enumerate(data["payments"]):
        payment["id"] = f"40000000-0000-4000-8000-{i+1:012d}"
    screenshots = Path(tempfile.mkdtemp(prefix="myspace-browser-"))
    xlsx = subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import {workbook} from './tests/xlsx-fixture.mjs'; process.stdout.write(workbook([['퇴직연금 합성 보유현황'],['종목명','수량','평가금액','매입금액'],['브라우저 합성 연금 ETF',2,24000,20000]]));"
    ], cwd=ROOT)
    projects = [
        {"id": ident, "name": name, "category": category, "summary": "", "notes": "PRIVATE-ONLY-NOTES", "links": links, "is_public": True}
        for ident,name,category,links in [
            ("f1","F1 Dashboard","web",[{"type":"github","label":"GitHub 저장소","url":"https://github.com/hsh3167/f1-dashboard"}]),
            ("lifting","리프팅 모듈","mechanical",[{"type":"github","label":"GitHub 저장소","url":"https://github.com/hsh3167/lifting-module-new-carti-"}]),
            ("cruze","Cruze Mechanical Lab","mechanical",[{"type":"github","label":"GitHub 저장소","url":"https://github.com/hsh3167/cruze-mechanical-lab"}]),
            ("myspace","My Space 대시보드","web",[{"type":"web","label":"배포된 웹페이지","url":"https://hsh3167.github.io/my-space-dashboard/"}]),
            ("robot-arm","로봇 암 설계","robotics",[]),
            ("amr-sim","AMR 동역학 시뮬레이션","simulation",[])
        ]
    ]
    state = {"allowed": False, "verified": False, "financial": 0, "personal_sites": None, "bookmarks": None, "imports": [], "fingerprints": set(), "delay": False}
    release = asyncio.Event()
    page_errors = []
    checks = []

    def passed(name):
        checks.append(name)
        print("PASS", name, flush=True)

    async def backend(route):
        request = route.request
        headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS", "Content-Type": "application/json"}
        if request.method == "OPTIONS":
            await route.fulfill(status=204, headers=headers)
            return
        path = request.url.removeprefix(PROJECT)
        body = request.post_data_json if request.post_data else {}
        result, status = None, 200
        if path.startswith("/auth/v1/token?"):
            state["verified"] = False
            result = {"access_token": TOKEN, "refresh_token": "synthetic-unused-refresh", "expires_in": 3600}
        elif path == "/auth/v1/user":
            result = {"id": "10000000-0000-4000-8000-000000000001"}
        elif path == "/rest/v1/rpc/asset_access_allowed":
            state["verified"] = state["allowed"]
            result = state["allowed"]
        elif path == "/auth/v1/logout":
            state["verified"] = False
            result = {}
        elif path.startswith("/rest/v1/project_hub_public?"):
            assert not request.headers.get("authorization"), "Public project reads must not send an owner token"
            assert request.method == "GET"
            result = [{key: copy.deepcopy(p[key]) for key in ("id","name","category","summary","links")}
                      for p in projects if p.get("is_public")]
        else:
            assert state["verified"], "Financial request before owner authorization"
            assert request.headers.get("authorization") == f"Bearer {TOKEN}"
            if not path.startswith(("/rest/v1/project_hub_projects", "/rest/v1/dashboard_personal_sites", "/rest/v1/dashboard_bookmarks")):
                state["financial"] += 1
            if path.startswith("/rest/v1/project_hub_projects"):
                ident = None
                if "?id=eq." in path:
                    ident = path.split("?id=eq.")[1]
                if request.method == "GET":
                    result = copy.deepcopy(projects)
                elif request.method == "POST":
                    assert body.get("name") and body.get("links") is not None
                    projects.append(copy.deepcopy(body))
                    result = [body]
                elif request.method == "PATCH":
                    for record in projects:
                        if record["id"] == ident:
                            record.update(body)
                    result = []
                elif request.method == "DELETE":
                    projects[:] = [record for record in projects if record["id"] != ident]
                    result = []
            elif path.startswith("/rest/v1/dashboard_personal_sites"):
                if request.method == "GET":
                    if "select=owner_id" in path:
                        result = [] if state["personal_sites"] is None else [{"owner_id": "10000000-0000-4000-8000-000000000001"}]
                    else:
                        result = [] if state["personal_sites"] is None else [{"sites": copy.deepcopy(state["personal_sites"])}]
                elif request.method in ("POST", "PATCH"):
                    assert isinstance(body.get("sites"), list)
                    state["personal_sites"] = copy.deepcopy(body["sites"])
                    result = [{"sites": copy.deepcopy(state["personal_sites"])}]
            elif path.startswith("/rest/v1/dashboard_bookmarks"):
                if request.method == "GET":
                    if "select=owner_id" in path:
                        result = [] if state["bookmarks"] is None else [{"owner_id": "10000000-0000-4000-8000-000000000001"}]
                    else:
                        result = [] if state["bookmarks"] is None else [copy.deepcopy(state["bookmarks"])]
                elif request.method in ("POST", "PATCH"):
                    assert isinstance(body.get("links"), dict) and isinstance(body.get("usage"), dict)
                    assert "projects" not in body["links"], "Project slots sync separately"
                    state["bookmarks"] = {**(state["bookmarks"] or {}), **copy.deepcopy(body)}
                    result = [copy.deepcopy(state["bookmarks"])]
            elif path.startswith("/rest/v1/asset_") and request.method == "GET":
                table = path.split("?", 1)[0].split("_")[-1]
                result = copy.deepcopy(data[table])
                if table == "accounts" and state["delay"]:
                    await release.wait()
            elif path == "/rest/v1/rpc/save_asset_account":
                account_id = "30000000-0000-4000-8000-000000000099"
                data["accounts"].append({"id": account_id, "label": body["p_label"], "kind": body["p_kind"], "balance": body["p_balance"], "debt": body["p_debt"]})
                result = account_id
            elif path == "/rest/v1/asset_payments" and request.method == "POST":
                payment = {**body, "id": "40000000-0000-4000-8000-000000000099", "status": "scheduled"}
                data["payments"].append(payment)
                result = [payment]
            elif path.startswith("/rest/v1/asset_payments?id=eq.") and request.method == "PATCH":
                for payment in data["payments"]:
                    if payment["id"] == path.split("eq.")[1]:
                        payment.update(body)
                result = []
            elif path == "/rest/v1/rpc/import_asset_holdings":
                assert set(body) == {"p_account_id", "p_as_of", "p_positions", "p_cash"}
                for row in body["p_positions"]:
                    assert set(row) == {"name", "symbol", "quantity", "market_value", "cost_basis"}
                assert "DO-NOT-STORE" not in json.dumps(body)
                fingerprint = hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()
                if fingerprint in state["fingerprints"]:
                    status, result = 409, {"code": "23505"}
                else:
                    state["fingerprints"].add(fingerprint)
                    state["imports"].append(body)
                    data["holdings"] = [h for h in data["holdings"] if h["account_id"] != body["p_account_id"]]
                    data["holdings"].extend({**row, "account_id": body["p_account_id"]} for row in body["p_positions"])
                    for account in data["accounts"]:
                        if account["id"] == body["p_account_id"]:
                            account["balance"] = sum(p["market_value"] for p in body["p_positions"]) + body["p_cash"]
                    result = {"imported": len(body["p_positions"])}
            else:
                raise AssertionError(f"Unexpected endpoint: {path}")
        try:
            await route.fulfill(status=status, headers=headers, body=json.dumps(result))
        except PlaywrightError:
            if not state["delay"]:
                raise

    async with async_playwright() as p:
        executable = os.environ.get("CHROMIUM_EXECUTABLE")
        if not executable and Path('/usr/bin/chromium').exists():
            executable = '/usr/bin/chromium'
        browser = await p.chromium.launch(headless=True, **({"executable_path": executable} if executable else {}))
        context = await browser.new_context(viewport={"width": 1440, "height": 1000}, accept_downloads=True)
        page = await context.new_page()
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        async def config_route(route):
            await route.fulfill(content_type="text/javascript", body="export default "+json.dumps({"url":PROJECT,"publishableKey":PUBLIC_KEY})+";")
        await page.route("**/assets/public-config.mjs", config_route)
        await page.route(PROJECT + "/**", backend)
        await page.goto(BASE, wait_until="domcontentloaded")
        await expect(page.locator("#link-counter")).to_have_text("16 LINKS")
        await expect(page.locator("#dashboard-grid .section-card")).to_have_count(7)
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
        await page.locator('.lab-card').filter(has_text="리프팅 모듈").locator('[data-project-action="detail"]').click()
        await expect(page.locator("#lab-detail")).to_contain_text("리프팅 모듈")
        await page.locator('#lab-detail [data-project-action="close-detail"]').first.click()
        # The header is the single login entry for projects, personal sites and assets.
        await page.evaluate("(cfg) => localStorage.setItem('myspace.assets.public-config.v1', JSON.stringify(cfg))", {"url": PROJECT, "publishableKey": PUBLIC_KEY})
        await page.locator("#header-auth-button").click()
        await expect(page.locator("#lab-auth")).to_be_visible()
        state["allowed"] = True
        await page.locator('#lab-login-form [name="email"]').fill("synthetic@example.test")
        await page.locator('#lab-login-form [name="password"]').fill("synthetic-password")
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
        assert any(item["name"] == "브라우저 합성 프로젝트" for item in projects)
        assert await page.evaluate("localStorage.getItem('myspace.project-lab.v1')") is None
        await page.reload(wait_until="domcontentloaded")
        await page.locator('[data-tab="projects"]').click()
        await expect(page.locator('.lab-card a[href="https://example.test/sim"]')).to_have_count(1)
        assert "PRIVATE-ONLY-NOTES" not in await page.locator("#dashboard-grid").inner_text()
        await page.locator("#header-auth-button").click()
        await page.locator('#lab-login-form [name="email"]').fill("synthetic@example.test")
        await page.locator('#lab-login-form [name="password"]').fill("synthetic-password")
        await page.locator('#lab-login-form [type="submit"]').click()
        await expect(page.locator('.lab-card a[href="https://example.test/sim"]')).to_have_count(1)
        await page.locator("#header-auth-button").click()
        await expect(page.locator('.lab-card a[href="https://example.test/sim"]')).to_have_count(1)
        state["allowed"] = False
        passed("public projects survive reload and logout; private notes and credentials stay protected")
        passed("existing navigation and search")

        await page.locator('[data-tab="personal"]').click()
        assert await page.locator("#dashboard-grid .section-card.projects").count() == 0
        assert "개인 제작 사이트" not in await page.locator("#dashboard-grid").inner_text()
        await page.locator("#add-site-global").click()
        await expect(page.locator("#site-dialog")).to_be_visible()
        await expect(page.locator("#edit-category")).to_have_value("dev")
        await page.locator("#edit-name").fill("브라우저 도구")
        await page.locator("#edit-url").fill("https://example.test/tool")
        await page.locator('#site-form [type="submit"]').click()
        await expect(page.locator('a[href="https://example.test/tool"]')).to_have_count(1)
        assert state["personal_sites"] is None
        passed("redundant personal websites removed; ordinary shortcuts still editable")

        # Return to the common owner login for the asset-security scenarios.
        await page.locator("#header-auth-button").click()
        await expect(page.locator("#lab-auth")).to_be_visible()
        state["allowed"] = True
        await page.locator('#lab-login-form [name="email"]').fill("synthetic@example.test")
        await page.locator('#lab-login-form [name="password"]').fill("synthetic-password")
        await page.locator('#lab-login-form [type="submit"]').click()
        await expect(page.locator("#header-auth-button")).to_have_text("로그아웃")
        # The same top-right login must unlock real assets with no second sign-in.
        await page.locator('[data-tab="assets"]').click()
        await expect(page.locator("#asset-dashboard")).to_contain_text("합성 비공개")
        assert await page.locator('[data-asset-form="login"]').count() == 0
        await page.locator("#header-auth-button").click()
        await expect(page.locator("#asset-dashboard")).to_be_empty()
        await page.locator('[data-asset-action="demo"]').click()
        state["allowed"] = False
        financial_before_denied = state["financial"]
        passed("one top-right login unlocks assets, and global logout immediately hides private data")
        await expect(page.locator(".asset-stats .asset-stat").nth(0)).to_contain_text("95,000,000원")
        await expect(page.locator(".asset-stats .asset-stat").nth(1)).to_contain_text("85,000,000원")
        await expect(page.locator(".asset-mode-badge")).to_have_text("샘플 데이터")
        assert state["financial"] == financial_before_denied
        await page.screenshot(path=str(screenshots / "assets-desktop.png"), full_page=True)
        for width in [360, 390, 768, 1440]:
            await page.set_viewport_size({"width": width, "height": 844})
            for tab in ["personal", "work", "projects", "assets"]:
                await page.locator(f'[data-tab="{tab}"]').click()
                assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"Overflow: {width}px {tab}"
            if width == 390:
                await page.screenshot(path=str(screenshots / "assets-mobile.png"), full_page=True)
        await page.set_viewport_size({"width": 1440, "height": 1000})
        passed("sample totals and all workspaces at 360/390/768/1440px without page overflow")

        await page.locator('[data-asset-action="private"]').click()
        await expect(page.locator("#asset-dashboard")).to_be_empty()
        await expect(page.locator("#lab-auth")).to_be_visible()
        assert await page.locator('[data-asset-form="login"]').count() == 0
        assert state["financial"] == financial_before_denied

        async def login():
            await page.locator('#lab-login-form [name="email"]').fill("synthetic@example.test")
            await page.locator('#lab-login-form [name="password"]').fill("synthetic-password")
            await page.locator('#lab-login-form [type="submit"]').click()

        await login()
        await expect(page.locator("#lab-auth-error")).to_contain_text("등록된 본인 계정만")
        assert state["financial"] == financial_before_denied
        passed("no financial requests before login/owner approval; unapproved user blocked")
        state["allowed"] = True
        await login()
        await expect(page.locator("#header-auth-button")).to_have_text("로그아웃")
        await expect(page.locator("#asset-dashboard")).to_contain_text("합성 비공개")
        stored = await page.evaluate("JSON.stringify(localStorage)")
        assert TOKEN not in stored and "synthetic-password" not in stored and "합성 비공개" not in stored
        passed("owner-authenticated dashboard; token/password/financial data absent from localStorage")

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
        assert len(state["imports"]) == 1
        await select_file(csv.encode(), "renamed.csv", ids["sample-broker"], 0)
        await page.locator('[data-upload-form] [type="submit"]').click()
        await expect(page.locator("#asset-import .asset-message")).to_contain_text("이미 등록된 데이터")
        assert len(state["imports"]) == 1
        passed("CSV preview/privacy, save and duplicate response")

        await page.locator('[data-upload-clear]').click()
        await select_file(xlsx, "synthetic.xlsx", ids["sample-pension"], 100)
        await expect(page.locator('[data-upload="kind"]')).to_have_value("retirement")
        await page.locator('[data-upload-form] [type="submit"]').click()
        await expect(page.locator("#asset-dashboard")).to_contain_text("브라우저 합성 연금 ETF")
        assert len(state["imports"]) == 2
        passed("actual XLSX Web Worker, retirement inference, preview, save and dashboard update")

        invalid = "종목명,수량,평가금액,매입금액\n합성 오류,1,-10,10"
        await page.locator('[data-upload="file"]').set_input_files({"name": "synthetic-invalid.csv", "mimeType": "text/csv", "buffer": invalid.encode()})
        await expect(page.locator(".asset-validation")).to_be_visible()
        await expect(page.locator('[data-upload-form] [type="submit"]')).to_be_disabled()
        passed("invalid import is blocked")

        state["delay"] = True
        await page.locator('[data-asset-action="reload"]').click()
        await page.locator("#header-auth-button").click()
        release.set()
        await expect(page.locator("#asset-dashboard")).to_be_empty()
        await expect(page.locator("#asset-import")).to_have_count(0)
        assert "합성 비공개" not in await page.locator("#asset-workspace").inner_text()
        await page.locator('[data-tab="personal"]').click()
        await expect(page.locator("#link-counter")).to_have_text("17 LINKS")
        passed("logout clears financial/upload UI during in-flight data read; legacy tabs remain public")

        await page.goto(BASE + "/?view=assets", wait_until="domcontentloaded")
        await expect(page.locator(".asset-mode-badge")).to_have_text("샘플 데이터")
        await expect(page.locator("#asset-workspace")).to_be_visible()
        assert not page_errors, page_errors
        passed("asset deep link/reload returns to sample mode; no uncaught JavaScript errors")

        recovery_context = await browser.new_context(viewport={"width": 390, "height": 844})
        recovery_page = await recovery_context.new_page()
        recovery_page.on("pageerror", lambda error: page_errors.append(str(error)))
        recovery_calls = []
        async def recovery_config(route):
            await route.fulfill(content_type="text/javascript", body="export default " + json.dumps({"url": PROJECT, "publishableKey": PUBLIC_KEY}) + ";")
        async def recovery_backend(route):
            request = route.request
            headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS", "Content-Type": "application/json"}
            if request.method == "OPTIONS":
                await route.fulfill(status=204, headers=headers)
                return
            path = request.url.removeprefix(PROJECT)
            recovery_calls.append((path, request.method, request.post_data_json if request.post_data else None))
            assert not any(table in path for table in ["asset_accounts", "asset_holdings", "asset_payments", "asset_snapshots", "asset_imports"])
            if path == "/auth/v1/user":
                result = {"id": "synthetic-owner"}
            elif path == "/rest/v1/rpc/asset_access_allowed":
                result = True
            elif path.startswith("/auth/v1/recover?") or path == "/auth/v1/logout":
                result = {}
            else:
                raise AssertionError("Unexpected password setup request")
            await route.fulfill(headers=headers, body=json.dumps(result))
        await recovery_page.route("**/assets/public-config.mjs", recovery_config)
        await recovery_page.route(PROJECT + "/**", recovery_backend)
        recovery_url = BASE + "/assets/password.html"
        await recovery_page.goto(recovery_url, wait_until="domcontentloaded")
        await expect(recovery_page.locator('[name="email"]')).to_be_visible()
        assert not recovery_calls
        await recovery_page.locator('[name="email"]').fill("synthetic@example.test")
        await recovery_page.locator('button[type="submit"]').click()
        await expect(recovery_page.locator("#password-setup")).to_contain_text("등록된 이메일이면")
        assert len(recovery_calls) == 1 and "redirect_to=" in recovery_calls[0][0]
        await recovery_page.goto(recovery_url + "#error=access_denied&error_code=otp_expired", wait_until="domcontentloaded")
        await expect(recovery_page.locator("#password-setup")).to_contain_text("유효하지 않거나 만료")
        assert recovery_page.url == recovery_url and len(recovery_calls) == 1
        await recovery_page.goto(recovery_url + "#access_token=synthetic-recovery&refresh_token=synthetic-do-not-store&type=recovery&expires_in=900", wait_until="domcontentloaded")
        await expect(recovery_page.locator('[name="password"]')).to_be_visible()
        assert recovery_page.url == recovery_url
        await recovery_page.locator('[name="password"]').fill("synthetic-new-password")
        await recovery_page.locator('[name="confirmation"]').fill("synthetic-wrong-password")
        await recovery_page.locator('button[type="submit"]').click()
        await expect(recovery_page.locator("#password-setup")).to_contain_text("일치하지")
        assert not any(call[1] == "PUT" for call in recovery_calls)
        await recovery_page.locator('[name="password"]').fill("synthetic-new-password")
        await recovery_page.locator('[name="confirmation"]').fill("synthetic-new-password")
        await recovery_page.locator('button[type="submit"]').click()
        await expect(recovery_page.locator("#password-setup")).to_contain_text("비밀번호를 저장했습니다")
        assert [call[2] for call in recovery_calls if call[1] == "PUT"] == [{"password": "synthetic-new-password"}]
        assert await recovery_page.evaluate("localStorage.length + sessionStorage.length") == 0
        assert await recovery_page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        await recovery_page.screenshot(path=str(screenshots / "password-setup-mobile.png"), full_page=True)
        assert not page_errors, page_errors
        passed("password setup email, expired link, owner verification, mismatch and save; URL/storage privacy and mobile layout")
        await recovery_context.close()
        await context.close()
        await browser.close()
    print(f"{len(checks)} browser scenario groups passed. Synthetic/mock Supabase only.", flush=True)
    print("Screenshots:", screenshots, flush=True)


if __name__ == "__main__":
    asyncio.run(main())
