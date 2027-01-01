import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountImporter } from '../assets/import-ui.mjs';
import { AssetClient } from '../assets/client.mjs';
const accountId = '30000000-0000-4000-8000-000000000003';
async function tick() { for (let i = 0; i < 10; i++) await new Promise(resolve => setImmediate(resolve)); }

test('CSV preview never saves without explicit confirmation and never displays raw metadata', async () => {
  const dom = new JSDOM('<section></section>'); const root = dom.window.document.querySelector('section'); let payload, saved = false;
  const client = { state: 'authorized', async importHoldings(value) { payload = value; } };
  const uploader = mountImporter(root, { client, accounts: [{ id: accountId, label: '합성 일반', kind: 'brokerage' }], onSaved: async () => { saved = true; }, win: dom.window });
  try {
    const csv = '고객명,PRIVATE-METADATA-DO-NOT-STORE\n계좌번호,000-000000-00\n종목명,수량,평가금액,매입금액\n합성 ETF,1,120,100';
    const input = root.querySelector('[data-upload="file"]'); const bytes = new TextEncoder().encode(csv);
    Object.defineProperty(input, 'files', { value: [{ name: 'synthetic.csv', size: bytes.length, arrayBuffer: async () => bytes.buffer }] });
    input.dispatchEvent(new dom.window.Event('change', { bubbles: true })); await tick();
    assert.ok(!root.textContent.includes('PRIVATE-METADATA')); assert.ok(!root.textContent.includes('000-000000-00')); assert.equal(payload, undefined);
    const set = (name, value) => { const field = root.querySelector(`[data-upload="${name}"]`); if (name === 'confirm') field.checked = value; else field.value = value; field.dispatchEvent(new dom.window.Event('change', { bubbles: true })); };
    assert.equal(root.querySelector('[type="submit"]').disabled, true);
    set('account', accountId); set('cash', '0'); set('confirm', true);
    assert.equal(root.querySelector('[type="submit"]').disabled, false);
    root.querySelector('[data-upload-form]').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); await tick();
    assert.equal(saved, true); assert.deepEqual(payload.positions, [{ name: '합성 ETF', symbol: '', quantity: 1, market_value: 120, cost_basis: 100 }]);
    assert.ok(!JSON.stringify(payload).includes('PRIVATE-METADATA'));
  } finally { uploader.destroy(); dom.window.close(); }
});
test('client writes only whitelisted fields to Firestore, never raw File or account metadata', async () => {
  const { createMockFirebase, TEST_FIREBASE_CONFIG, OWNER_USER } = await import('./firebase-mock.mjs');
  const mock = createMockFirebase({
    initialData: {
      asset_accounts: {
        [accountId]: { ownerId: OWNER_USER.uid, label: '합성 일반', kind: 'brokerage', balance: 0, debt: 0, valuation_date: '', created_at: '2020-01-01T00:00:00Z', updated_at: '2020-01-01T00:00:00Z' }
      }
    }
  });
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  await client.login();
  await client.importHoldings({ accountId, asOf: '2020-01-01', cash: 0, filename: 'discard-me.csv', positions: [{ name: '합성', symbol: '', quantity: 1, market_value: 2, cost_basis: 1, account_number: 'discard-me', customer: 'discard-me' }] });
  const holdings = Object.values(mock.collectionData('asset_holdings'));
  const imports = Object.values(mock.collectionData('asset_imports'));
  assert.equal(holdings.length, 1);
  assert.equal(imports.length, 1);
  assert.deepEqual(Object.keys(holdings[0]).sort(), ['account_id', 'cost_basis', 'market_value', 'name', 'ownerId', 'quantity', 'symbol', 'updated_at']);
  assert.ok(!JSON.stringify({ holdings, imports }).includes('discard-me'));
  client.lock();
});
