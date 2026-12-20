import assert from "node:assert/strict";
import test from "node:test";
import {
  allocateAmount,
  formatPkr,
  parsePercentToBp,
  parseRupees,
  previewTender,
  priceCart,
  dealBp,
  splitShares,
  type CartInputLine,
} from "./money.ts";

function line(overrides: Partial<CartInputLine> & Pick<CartInputLine, "menuItemId" | "kind" | "unitPricePaisa" | "qty">): CartInputLine {
  return {
    name: overrides.menuItemId,
    categoryName: overrides.kind === "coffee" ? "Coffee" : "Food",
    vendorName: overrides.kind === "coffee" ? "Coffee vendor" : "Food vendor",
    vendorBp: overrides.kind === "coffee" ? 7000 : 6000,
    ownerBp: overrides.kind === "coffee" ? 3000 : 4000,
    ...overrides,
  };
}

test("percent discount lands on coffee lines only", () => {
  const priced = priceCart(
    [
      line({ menuItemId: "latte", kind: "coffee", unitPricePaisa: 70000, qty: 1 }),
      line({ menuItemId: "brownie", kind: "food", unitPricePaisa: 45000, qty: 1, vendorBp: 6000, ownerBp: 4000 }),
    ],
    { mode: "percent", percentBp: 1000, amountPaisa: null },
    null,
  );
  assert.equal(priced.coffeeDiscountPaisa, 7000);
  assert.equal(priced.foodDiscountPaisa, 0);
  assert.equal(priced.totalPaisa, 108000);
  const latte = priced.lines[0];
  assert.equal(latte.lineNetPaisa, 63000);
  assert.equal(latte.vendorSharePaisa + latte.ownerSharePaisa, latte.lineNetPaisa);
  assert.equal(latte.vendorSharePaisa, 44100);
  assert.equal(latte.ownerSharePaisa, 18900);
});

test("food and coffee discounts stack on a mixed ticket", () => {
  const priced = priceCart(
    [
      line({ menuItemId: "latte", kind: "coffee", unitPricePaisa: 70000, qty: 2 }),
      line({ menuItemId: "brownie", kind: "food", unitPricePaisa: 45000, qty: 1, vendorBp: 6000, ownerBp: 4000 }),
    ],
    { mode: "percent", percentBp: 1000, amountPaisa: null },
    { mode: "fixed", percentBp: null, amountPaisa: 5000 },
  );
  assert.equal(priced.coffeeDiscountPaisa, 14000);
  assert.equal(priced.foodDiscountPaisa, 5000);
  assert.equal(priced.subtotalPaisa, 185000);
  assert.equal(priced.totalPaisa, 166000);
  assert.equal(
    priced.lines.reduce((sum, entry) => sum + entry.vendorSharePaisa + entry.ownerSharePaisa, 0),
    priced.totalPaisa,
  );
});

test("fixed discount never exceeds the group and never goes negative", () => {
  const parts = allocateAmount([1, 1, 1], 2);
  assert.deepEqual(parts.reduce((sum, part) => sum + part, 0), 2);
  assert.ok(parts.every((part, index) => part <= [1, 1, 1][index]));
  const priced = priceCart(
    [line({ menuItemId: "cake", kind: "food", unitPricePaisa: 45000, qty: 1, vendorBp: 5500, ownerBp: 4500 })],
    null,
    { mode: "fixed", percentBp: null, amountPaisa: 999999 },
  );
  assert.equal(priced.totalPaisa, 0);
  assert.equal(priced.lines[0].vendorSharePaisa, 0);
  assert.equal(priced.lines[0].ownerSharePaisa, 0);
});

test("purchase price is the vendor share, and a discount scales it", () => {
  assert.equal(dealBp(0, 64000, 7000), 7000);
  const full = priceCart(
    [line({ menuItemId: "mille", kind: "food", unitPricePaisa: 64000, qty: 1, purchaseUnitPaisa: 45000 })],
    null,
    null,
  );
  assert.equal(full.lines[0].vendorSharePaisa, 45000);
  assert.equal(full.lines[0].ownerSharePaisa, 19000);
  const discounted = priceCart(
    [line({ menuItemId: "mille", kind: "food", unitPricePaisa: 64000, qty: 2, purchaseUnitPaisa: 45000 })],
    null,
    { mode: "percent", percentBp: 1000, amountPaisa: null },
  );
  assert.equal(discounted.lines[0].vendorSharePaisa, 81000);
  assert.equal(discounted.lines[0].ownerSharePaisa, 34200);
});

test("a complimentary vendor item still pays the purchase price", () => {
  const priced = priceCart(
    [line({ menuItemId: "brownie", kind: "food", unitPricePaisa: 45000, qty: 2, purchaseUnitPaisa: 28000 })],
    null,
    { mode: "percent", percentBp: 10000, amountPaisa: null },
  );
  assert.equal(priced.totalPaisa, 0);
  assert.equal(priced.lines[0].vendorSharePaisa, 56000);
  assert.equal(priced.lines[0].ownerSharePaisa, -56000);
});

test("owner receives the paisa left after the vendor share is rounded", () => {
  const shares = splitShares(45500, 7000);
  assert.equal(shares.vendor + shares.owner, 45500);
});

test("rupee and percent parsing", () => {
  assert.equal(parseRupees("1,200"), 120000);
  assert.equal(parseRupees("650.50"), 65050);
  assert.equal(parsePercentToBp("62.5"), 6250);
  assert.equal(parsePercentToBp("70"), 7000);
  assert.equal(formatPkr(120000), "Rs 1,200");
  assert.equal(formatPkr(65050), "Rs 650.50");
  assert.throws(() => parseRupees("-5"));
  assert.throws(() => parsePercentToBp("101"));
});

test("cash received previews the change while it is being typed", () => {
  assert.equal(previewTender(""), null);
  assert.equal(previewTender("1,000"), 100000);
  assert.equal(previewTender("1000."), 100000);
  assert.equal(previewTender("abc"), null);
  const due = 70000;
  const received = previewTender("1000")!;
  assert.equal(received - due, 30000);
  assert.equal(Math.max(0, previewTender("500")! - due), 0);
});
