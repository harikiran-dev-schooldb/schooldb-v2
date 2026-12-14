import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync("src/components/pwa/PwaRegistration.tsx", "utf8");
const dialog = source.slice(source.indexOf("<Dialog open={pushDialogOpen}"));

test("notification prompt retains accessible dialog structure and theme-aware surfaces", () => {
  assert.match(dialog, /<DialogTitle[^>]*>\s*Stay updated by your school/);
  assert.match(dialog, /<DialogDescription/);
  assert.match(dialog, /<DialogClose asChild>/);
  assert.match(dialog, /aria-label="Close"/);
  assert.match(dialog, /showCloseButton=\{false\}/);
  assert.match(dialog, /bg-card/);
  assert.match(dialog, /text-foreground/);
  assert.match(dialog, /max-w-\[640px\]/);
  assert.match(dialog, /sm:flex-wrap/);
});

test("notification choices still use the existing consent, settings and snooze paths", () => {
  assert.match(dialog, /onClick=\{snoozeNotifications\}/);
  assert.match(dialog, /href=\{\x60\/\$\{schoolSlug\}\/pwa\x60\}/);
  assert.match(dialog, /onClick=\{\(\) => void enableNotifications\(\)\}/);
  assert.match(dialog, /disabled=\{pushBusy \|\| pushState !== "available"\}/);
  assert.match(dialog, /aria-busy=\{pushBusy\}/);
  assert.match(source, /await enableBrowserPush\(schoolSlug\)/);
  assert.match(source, /3 \* 24 \* 60 \* 60 \* 1_000/);
});

test("dialog backdrop customization is opt-in", () => {
  const shared = readFileSync("src/components/ui/dialog.tsx", "utf8");
  assert.match(shared, /overlayClassName\?: string/);
  assert.match(shared, /<DialogOverlay className=\{overlayClassName\} \/>/);
});
