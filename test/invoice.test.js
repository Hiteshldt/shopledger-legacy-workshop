const assert = require('node:assert/strict');
const test = require('node:test');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

function item(hsn, price, qty = 1) {
  return { name: 'Shop item', hsn, price, qty };
}

// Recreate the ticket's orders in memory, with totals recorded by checkout.
const orders = [
  { id: 1001, items: [item('0902', 140, 2), item('0713', 165, 2)], coupon: '', subtotal: 610, discount: 0, tax: 66.9, total: 676.9 },
  { id: 1002, items: [item('1006', 640), item('1512', 190, 2)], coupon: 'SAVE10', subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
  { id: 1004, items: [item('1508', 1120, 2)], coupon: 'SAVE10', subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
  { id: 1007, items: [item('0405', 450, 2), item('1512', 190, 2)], coupon: '', subtotal: 1280, discount: 0, tax: 127, total: 1407 },
  { id: 1008, items: [item('0902', 140), item('2106', 180, 2)], coupon: '', subtotal: 500, discount: 0, tax: 90, total: 590 },
];

const [mixedRates, discounted, capped, pending, highRate] = orders;

test('checkout applies SAVE10 before GST and respects the discount cap', () => {
  for (const order of [discounted, capped]) {
    const totals = pricing.computeTotals(order.items, order.coupon);
    for (const field of ['subtotal', 'discount', 'tax', 'total']) {
      assert.equal(totals[field], order[field]);
    }
  }
});

test('CURRENT BEHAVIOUR: invoice #1002 discounts after tax and uses the fallback slab', () => {
  const figures = invoice.computeInvoiceFigures(discounted);
  assert.equal(figures.tax, 183.6);
  assert.equal(figures.discount, 120.36);
  assert.equal(figures.total, 1083.24);
});

test('CURRENT BEHAVIOUR: invoice #1004 ignores the SAVE10 cap', () => {
  assert.equal(invoice.computeInvoiceFigures(capped).discount, 264.32);
});

test('CURRENT BEHAVIOUR: mixed HSN invoices use 18 percent and only #1008 reconciles', () => {
  for (const order of [mixedRates, pending]) {
    assert.deepEqual(invoice.computeInvoiceFigures(order).rows.map(row => row.gstPercent), [18, 18]);
  }
  const result = reports.getGstReconciliation({ orders });
  assert.deepEqual(result.rows.filter(row => row.matched).map(row => row.orderId), [1008]);
});

test('#1008 reconciles when every line uses the 18 percent slab', () => {
  const figures = invoice.computeInvoiceFigures(highRate);
  assert.equal(figures.tax, 90);
  assert.equal(figures.total, 590);
});
