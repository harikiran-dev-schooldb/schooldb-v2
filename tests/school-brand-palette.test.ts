import assert from "node:assert/strict";
import test from "node:test";
import {
  brandContrast,
  isSchoolBrandColor,
  schoolBrandPalette,
} from "../src/lib/school-brand-palette.ts";

test("logo palettes maintain readable labels for bright, dark, and neutral brands", () => {
  for (const color of [
    "#ffff00",
    "#ffffff",
    "#000000",
    "#123456",
    "#cc1122",
    "#00ff00",
    "#2345c8",
    "#ff8800",
  ]) {
    const palette = schoolBrandPalette(color);
    assert.ok(brandContrast(palette.light, "#ffffff") >= 7, `${color} light`);
    assert.ok(brandContrast(palette.dark, "#0b1220") >= 7, `${color} dark`);
  }
});

test("brand cache accepts only six-digit hex colors", () => {
  for (const invalid of [
    null,
    undefined,
    123,
    "red",
    "#fff",
    "#zz1122",
    "var(--primary)",
  ]) {
    assert.equal(isSchoolBrandColor(invalid), false);
  }
  assert.equal(isSchoolBrandColor("#Ab12EF"), true);
  assert.throws(() => schoolBrandPalette("invalid"));
});
