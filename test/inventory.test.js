const assert = require('node:assert/strict');
const test = require('node:test');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function pendingOrder() {
  return {
    products: [{ id: 6, name: 'Ghee', stock: 4, reserved: 3 }],
    orders: [{ id: 1007, status: 'pending', items: [{ id: 6, qty: 2 }] }],
  };
}

test('CURRENT BEHAVIOUR: checking the last sellable unit fails', () => {
  const { products } = pendingOrder();
  assert.equal(inventory.check(products, [{ id: 6, qty: 1 }]).ok, false);
});

test('CURRENT BEHAVIOUR: cancelling a pending order leaves physical stock unchanged', () => {
  const db = pendingOrder();
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(db.products[0].stock, 4);
});

test('rejects unknown products and quantities above sellable stock', () => {
  const { products } = pendingOrder();
  assert.equal(inventory.check(products, [{ id: 9, qty: 1 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 6, qty: 2 }]).ok, false);
});
