import assert from "node:assert/strict";
import test from "node:test";
import { customerWindowFeatures, customerWindowTarget, type ScreenBox } from "./customer-window.ts";

const touch: ScreenBox = { left: 0, top: 0, width: 1024, height: 768, current: true, primary: true };
const hdmi: ScreenBox = {
  left: 1024,
  top: 0,
  width: 1366,
  height: 768,
  current: false,
  primary: false,
  label: "HDMI",
};
const displayTwo: ScreenBox = {
  left: 1024,
  top: 0,
  width: 1920,
  height: 1080,
  current: false,
  primary: false,
  label: "Display 2",
};

test("the customer window opens on the screen the cashier is not using", () => {
  const target = customerWindowTarget([touch, hdmi]);
  assert.equal(target, hdmi);
  assert.match(customerWindowFeatures(target), /left=1024,top=0,width=1366,height=768/);
});

test("the customer window prefers the HDMI screen, then screen 2", () => {
  const other: ScreenBox = { left: -1280, top: 0, width: 1280, height: 800, current: false, primary: false, label: "Side panel" };
  assert.equal(customerWindowTarget([touch, other, hdmi]), hdmi);
  assert.equal(customerWindowTarget([touch, other, displayTwo]), displayTwo);
});

test("one screen has no second display to fill", () => {
  assert.equal(customerWindowTarget([touch]), null);
  assert.equal(customerWindowFeatures(null), "popup,width=1280,height=800");
});
