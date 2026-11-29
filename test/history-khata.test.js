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

test('CURRENT BEHAVIOUR: date history sorts by day and misses cross-month matches', () => {
  assert.deepEqual(orders.list(history).map(order => order.id), [1, 2, 3, 4]);
  assert.deepEqual(orders.list(history, { from: '2022-01-30', to: '2022-03-15' }), []);
});

test('CURRENT BEHAVIOUR: string settlement amount concatenates', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.customer.totalSettled, '1200500');
  assert.equal(result.customer.balance, -1198067.99);
});

test('numeric settlements keep their normal result', () => {
  const result = ledger.recordSettlement(account(), 1, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
