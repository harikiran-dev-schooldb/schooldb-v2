import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sidebar = readFileSync("src/components/layout/AppSidebar.tsx", "utf8");

test("all sidebar navigation variants share semantic selection colors", () => {
  assert.match(sidebar, /const ACTIVE_NAV_CLASS = "bg-sidebar-accent text-sidebar-accent-foreground"/);
  assert.equal([...sidebar.matchAll(/\? ACTIVE_NAV_CLASS/g)].length, 6);
  assert.doesNotMatch(sidebar, /bg-gradient-to-r from-indigo-600 to-violet-600/);
});

test("sidebar links expose the selected page and settings selection", () => {
  assert.equal([...sidebar.matchAll(/aria-current=\{active \? "page" : undefined\}/g)].length, 3);
  assert.match(sidebar, /aria-current=\{settingsActive \? "page" : undefined\}/);
});
