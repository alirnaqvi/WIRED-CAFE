import assert from "node:assert/strict";
import test from "node:test";
import { idleCustomerDisplay, isCustomerDisplayLive, type CustomerDisplay } from "./customer-display.ts";

test("a customer screen stays up only while the counter is publishing", () => {
  const now = 10_000;
  assert.equal(isCustomerDisplayLive(null, now), false);
  const idle = idleCustomerDisplay();
  idle.at = now;
  assert.equal(isCustomerDisplayLive(idle, now), false);
  const live: CustomerDisplay = { ...idle, open: true, at: now - 1000 };
  assert.equal(isCustomerDisplayLive(live, now), true);
  assert.equal(isCustomerDisplayLive({ ...live, at: now - 5000 }, now), true);
  assert.equal(isCustomerDisplayLive({ ...live, at: now - 9000 }, now), false);
});
