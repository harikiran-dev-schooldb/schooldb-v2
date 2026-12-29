import assert from "node:assert/strict";
import test from "node:test";
import { applySchoolLogoBrandColor, clearSchoolLogoBrandColor } from "../src/lib/logo-brand-color.ts";
import { readSchoolBrandColors, schoolBrandPalette } from "../src/lib/school-brand-palette.ts";

test("public branding exposes validated colors without private school configuration", () => {
  assert.deepEqual(readSchoolBrandColors({ primaryColor: "#112233", accentColor: "#abcdef", billingEmail: "private@example.com", securityNotes: "private" }), { primaryColor: "#112233", accentColor: "#abcdef" });
  assert.deepEqual(readSchoolBrandColors({ primaryColor: "invalid", accentColor: 123 }), { primaryColor: null, accentColor: null });
  assert.deepEqual(readSchoolBrandColors(null), { primaryColor: null, accentColor: null });
});

test("saved school colors override logo cache, reset independently, and clear across schools", async (t) => {
  const values = new Map<string, string>();
  const dataset: Record<string, string> = {};
  const descriptors = new Map(["window", "document"].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  t.after(() => {
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: { dataset, style: { setProperty: (key: string, value: string) => values.set(key, value), removeProperty: (key: string) => values.delete(key) } } } });
  Object.defineProperty(globalThis, "window", { configurable: true, value: { sessionStorage: { getItem: () => JSON.stringify({ logoUrl: "/logo", color: "#ff0000" }) } } });

  await applySchoolLogoBrandColor("school-a", "/logo", undefined, { primaryColor: "#005522", accentColor: "#992244" });
  assert.equal(values.get("--school-brand-light"), schoolBrandPalette("#005522").light);
  assert.equal(values.get("--school-accent-light"), schoolBrandPalette("#992244").light);
  assert.equal(dataset.schoolBrand, "true");

  await applySchoolLogoBrandColor("school-a", "/logo", undefined, { primaryColor: null, accentColor: "#0000ff" });
  assert.equal(values.get("--school-brand-light"), schoolBrandPalette("#ff0000").light);
  assert.equal(values.get("--school-accent-light"), schoolBrandPalette("#0000ff").light);

  await applySchoolLogoBrandColor("school-b", null, undefined, { primaryColor: null, accentColor: null });
  assert.equal(values.get("--school-brand-light"), "#2345c8");
  assert.equal(values.get("--school-accent-light"), "#2345c8");

  const before = [...values];
  const controller = new AbortController();
  controller.abort();
  await applySchoolLogoBrandColor("school-c", null, controller.signal, { primaryColor: "#112233", accentColor: "#998877" });
  assert.deepEqual([...values], before);

  clearSchoolLogoBrandColor();
  assert.equal(values.size, 0);
  assert.equal(dataset.schoolBrand, undefined);
});

test("a late logo response cannot overwrite the next school's colors", async (t) => {
  const values = new Map<string, string>();
  const descriptors = new Map(["window", "document", "Image"].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  t.after(() => {
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  const images: FakeImage[] = [];
  class FakeImage {
    onload: (() => void) | null = null;
    constructor() { images.push(this); }
  }
  Object.defineProperty(globalThis, "Image", { configurable: true, value: FakeImage });
  Object.defineProperty(globalThis, "window", { configurable: true, value: { sessionStorage: { getItem: () => null, setItem: () => undefined } } });
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    documentElement: { dataset: {}, style: { setProperty: (key: string, value: string) => values.set(key, value), removeProperty: (key: string) => values.delete(key) } },
    createElement: () => ({ getContext: () => ({ drawImage: () => undefined, getImageData: () => ({ data: new Uint8ClampedArray([255, 0, 0, 255]) }) }) }),
  } });
  const controller = new AbortController();
  const pending = applySchoolLogoBrandColor("old-school", "/old-logo", controller.signal);
  controller.abort();
  await applySchoolLogoBrandColor("new-school", null, undefined, { primaryColor: "#005522", accentColor: "#7030a0" });
  const expected = [...values];
  images[0].onload?.();
  await pending;
  assert.deepEqual([...values], expected);
});
