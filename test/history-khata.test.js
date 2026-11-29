const assert = require('node:assert/strict');
const test = require('node:test');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

const history = {
  orders: [
    { id: 1, date: '30/01/2022', status: 'completed' },
    { id: 2, date: '28/12/2021', status: 'completed' },
    { id: 3, date: '15/03/2022', status: 'pending' },
    { id: 4, date: '01/02/2022', status: 'completed' },
  ],
};

function account() {
  return {
    customers: [{ id: 1, name: 'Customer', openingBalance: 500, totalBilled: 1932.01, totalSettled: 1200 }],
    nextSettlementId: 1,
  };
}

test('numeric settlements keep their normal result', () => {
  const result = ledger.recordSettlement(account(), 1, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('history sorts newest first and includes both bounds across months', () => {
  assert.deepEqual(orders.list(history).map(order => order.id), [3, 4, 1, 2]);
  assert.deepEqual(
    orders.list(history, { from: '2022-01-30', to: '15/03/2022' }).map(order => order.id),
    [3, 4, 1]
  );
  assert.deepEqual(orders.list(history, { to: '2022-01-01' }).map(order => order.id), [2]);
});

test('a settlement from the browser updates totals and balance numerically', () => {
  const result = ledger.recordSettlement(account(), 1, '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('invalid stored dates sort last and are excluded by a date filter', () => {
  const db = {
    orders: [
      { id: 1, date: '29/02/2024' },
      { id: 2, date: '31/02/2024' },
      { id: 3, date: '2024-02-29' },
    ],
  };
  assert.deepEqual(orders.list(db).map(order => order.id), [3, 1, 2]);
  assert.deepEqual(orders.list(db, { to: '29/02/2024' }).map(order => order.id), [3, 1]);
});

test('settlement accepts an existing numeric string balance and keeps cent precision', () => {
  const db = account();
  db.customers[0].totalSettled = '1200.01';
  const result = ledger.recordSettlement(db, 1, '500.02');
  assert.equal(result.customer.totalSettled, 1700.03);
  assert.equal(result.customer.balance, 731.98);
});

test('invalid payments leave the account and settlement history intact', () => {
  for (const amount of ['', 'bad', 'Infinity', 0, -500, true, [500]]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});
