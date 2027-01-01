import test from 'node:test';
import assert from 'node:assert/strict';
import { AssetClient } from '../assets/client.mjs';
import { createMockFirebase, TEST_FIREBASE_CONFIG } from './firebase-mock.mjs';

test('saveAccount rejects account numbers/duplicates and updates daily snapshot', async () => {
  const mock = createMockFirebase();
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  await client.login();

  await assert.rejects(client.saveAccount({ label: '110-123-456789', kind: 'bank', balance: 1000, debt: 0 }), /계좌 별칭/);
  const id = await client.saveAccount({ label: '삼성 일반', kind: 'brokerage', balance: 1000000, debt: 200000 });
  assert.ok(id);
  await assert.rejects(client.saveAccount({ label: '삼성 일반', kind: 'brokerage', balance: 500, debt: 0 }), /이미 등록된 데이터/);

  const data = await client.loadData();
  assert.equal(data.accounts.length, 1);
  assert.equal(data.snapshots.length, 1);
  assert.equal(data.snapshots[0].total_assets, 1000000);
  assert.equal(data.snapshots[0].total_liabilities, 200000);
});

test('importHoldings atomically updates balance/holdings/snapshot, blocks duplicates and stale dates, and strips sensitive fields', async () => {
  const mock = createMockFirebase();
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  await client.login();

  const bankId = await client.saveAccount({ label: '예금 계좌', kind: 'bank', balance: 500000, debt: 0 });
  const brokerId = await client.saveAccount({ label: '삼성 위탁', kind: 'brokerage', balance: 0, debt: 0 });

  const positions = [
    { name: 'KODEX 200', symbol: '069500', quantity: 10, market_value: 400000, cost_basis: 350000 },
    { name: 'TIGER 미국S&P500', symbol: '360750', quantity: 5, market_value: 100000, cost_basis: 90000 }
  ];

  // Non-brokerage account rejected
  await assert.rejects(client.importHoldings({ accountId: bankId, asOf: '2026-12-20', positions, cash: 50000 }), /기준일/);

  // Sensitive formula/pattern rejected
  await assert.rejects(
    client.importHoldings({ accountId: brokerId, asOf: '2026-12-20', positions: [{ ...positions[0], name: '=HYPERLINK("x")' }], cash: 0 }),
    /유효하지 않거나 민감한/
  );

  // Valid import succeeds
  const res = await client.importHoldings({ accountId: brokerId, asOf: '2026-12-20', positions, cash: 50000 });
  assert.equal(res.imported, 2);

  // Exact duplicate upload rejected
  await assert.rejects(client.importHoldings({ accountId: brokerId, asOf: '2026-12-20', positions, cash: 50000 }), /이미 등록된 데이터/);

  // Stale valuation date rejected
  await assert.rejects(
    client.importHoldings({ accountId: brokerId, asOf: '2026-12-10', positions: [{ ...positions[0], market_value: 300000 }], cash: 0 }),
    /기준일/
  );

  // Newer valuation date replaces holdings and recalculates balance & snapshot
  await client.importHoldings({
    accountId: brokerId,
    asOf: '2026-12-25',
    positions: [{ name: 'KODEX 200', symbol: '069500', quantity: 12, market_value: 520000, cost_basis: 420000 }],
    cash: 30000
  });
  const data = await client.loadData();
  const broker = data.accounts.find(a => a.id === brokerId);
  assert.equal(broker.balance, 550000);
  assert.equal(broker.valuation_date, '2026-12-25');
  assert.equal(data.holdings.length, 1);
  assert.equal(data.holdings[0].quantity, 12);
  assert.equal(data.snapshots[0].total_assets, 1050000); // 500,000 bank + 550,000 brokerage
});
