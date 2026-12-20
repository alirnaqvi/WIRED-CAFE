import assert from "node:assert/strict";
import test from "node:test";
import {
  EXTRA_SHOT_PAISA,
  defaultServe,
  parseServe,
  serveKey,
  serveLabel,
  serveUpcharge,
} from "./serve.ts";

test("hot coffee is 8 oz and iced coffee is 12 oz", () => {
  const hot = defaultServe();
  assert.equal(hot.temperature, "hot");
  assert.equal(hot.sizeOz, 8);
  assert.equal(serveLabel(hot), "8 oz · Hot");
  assert.equal(serveUpcharge(hot), 0);
  const iced = parseServe(
    { sizeOz: 8, temperature: "iced", ice: "cubed", sugar: "regular", extraShot: false },
    true,
  );
  assert.equal(iced!.sizeOz, 12);
  assert.equal(serveLabel(iced!), "12 oz · Iced · Cubed");
});

test("iced coffee must be cubed or blended, and sugar is written only when it changes", () => {
  const cubed = parseServe(
    { sizeOz: 12, temperature: "iced", ice: "cubed", sugar: "less", extraShot: false },
    true,
  );
  assert.equal(serveLabel(cubed!), "12 oz · Iced · Cubed · Less sugar");
  const blended = parseServe(
    { sizeOz: 8, temperature: "iced", ice: "blended", sugar: "none", extraShot: true },
    true,
  );
  assert.equal(serveLabel(blended!), "12 oz · Iced · Blended · No sugar · Extra shot");
  assert.throws(() => parseServe({ sizeOz: 12, temperature: "iced", sugar: "regular" }, true), /cubed or blended/);
});

test("hot ignores an ice style that was sent with it", () => {
  const serve = parseServe(
    { sizeOz: 8, temperature: "hot", ice: "blended", sugar: "regular", extraShot: false },
    true,
  );
  assert.equal(serve!.ice, null);
  assert.equal(serveLabel(serve!), "8 oz · Hot");
});

test("an extra shot adds the sample amount and the same serve merges", () => {
  const shot = parseServe(
    { temperature: "hot", sugar: "regular", extraShot: true },
    true,
  )!;
  assert.equal(shot.sizeOz, 8);
  assert.equal(serveUpcharge(shot), EXTRA_SHOT_PAISA);
  assert.equal(serveKey(shot), serveKey({ ...shot }));
  assert.notEqual(serveKey(shot), serveKey({ ...shot, extraShot: false }));
});

test("food sends no serve", () => {
  assert.equal(parseServe(null, false), null);
  assert.equal(parseServe(undefined, false), null);
});
