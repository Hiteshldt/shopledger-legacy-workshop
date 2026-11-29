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

test('#1008 reconciles when every line uses the 18 percent slab', () => {
  const figures = invoice.computeInvoiceFigures(highRate);
  assert.equal(figures.tax, 90);
  assert.equal(figures.total, 590);
});

test('invoice #1002 reports the discounted GST and amount billed', () => {
  const figures = invoice.computeInvoiceFigures(discounted);
  assert.deepEqual(
    [figures.subtotal, figures.discount, figures.tax, figures.cgst, figures.sgst, figures.total],
    [1020, 102, 45.9, 22.95, 22.95, 963.9]
  );
  assert.deepEqual(figures.rows.map(row => row.lineTax), [28.8, 17.1]);
});

test('invoice #1004 caps SAVE10 at ₹150 before calculating GST', () => {
  const figures = invoice.computeInvoiceFigures(capped);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 104.5);
  assert.equal(figures.total, 2194.5);
});

test('invoices use the correct slabs and reconcile all ticket orders', () => {
  assert.deepEqual(invoice.computeInvoiceFigures(mixedRates).rows.map(row => row.gstPercent), [18, 5]);
  assert.deepEqual(invoice.computeInvoiceFigures(pending).rows.map(row => row.gstPercent), [12, 5]);
  const result = reports.getGstReconciliation({ orders });
  assert.equal(result.totalChecked, orders.length);
  assert.equal(result.mismatchCount, 0);
});

test('unknown HSN falls back while explicit zero percent GST is preserved', () => {
  const figures = invoice.computeInvoiceFigures({
    items: [item('unknown', 100), { ...item('1006', 100), gstRate: 0 }],
    coupon: 'DIWALI20',
  });
  assert.deepEqual(figures.rows.map(row => row.gstPercent), [18, 0]);
  assert.equal(figures.tax, 18);
  assert.equal(figures.discount, 0);
  assert.equal(figures.total, 218);
});

test('an order without items has zero amounts', () => {
  assert.deepEqual(invoice.computeInvoiceFigures({ coupon: 'SAVE10' }), {
    subtotal: 0, discount: 0, tax: 0, cgst: 0, sgst: 0, total: 0, rows: [],
  });
});

test('the audit still flags a real difference from stored ledger amounts', () => {
  const result = reports.getGstReconciliation({
    orders: [{ ...discounted, total: discounted.total + 1 }],
  });
  assert.equal(result.mismatchCount, 1);
  assert.equal(result.rows[0].delta, -1);
});
