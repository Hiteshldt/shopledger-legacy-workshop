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

test('rejects unknown products and quantities above sellable stock', () => {
  const { products } = pendingOrder();
  assert.equal(inventory.check(products, [{ id: 9, qty: 1 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 6, qty: 2 }]).ok, false);
});

test('allows the last sellable unit but rejects split lines above available stock', () => {
  const { products } = pendingOrder();
  const item = { id: 6, qty: 1 };
  assert.equal(inventory.check(products, [item]).ok, true);
  assert.equal(inventory.check(products, [item, { ...item, id: '6' }]).ok, false);
  inventory.reserve(products, [item]);
  assert.equal(products[0].stock, 3);
  assert.equal(inventory.getSellableStock(products[0]), 0);
});

test('cancellation restores physical stock once without changing reserved stock', () => {
  const db = pendingOrder();
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(db.products[0].stock, 6);
  assert.equal(db.products[0].reserved, 3);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.equal(db.products[0].stock, 6);
});

test('release also restores stock for an older productId line', () => {
  const { products } = pendingOrder();
  inventory.release(products, [{ productId: 6, qty: 2 }]);
  assert.equal(products[0].stock, 6);
  assert.equal(products[0].reserved, 3);
});
