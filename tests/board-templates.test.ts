import assert from "node:assert/strict";
import test from "node:test";

import {
  BOARD_STARTER_TEMPLATES,
  getBoardStarterTemplate,
} from "../src/features/school-setup/board-templates.ts";

test("provides CBSE, ICSE, and State Board starter templates", () => {
  assert.deepEqual(
    BOARD_STARTER_TEMPLATES.map((t) => t.key),
    ["CBSE", "ICSE", "STATE_BOARD"],
  );
  assert.equal(getBoardStarterTemplate("CBSE")?.name, "CBSE");
  assert.equal(getBoardStarterTemplate("ICSE")?.code, "ICSE");
  assert.equal(getBoardStarterTemplate("STATE_BOARD")?.code, "STATE");
  assert.equal(getBoardStarterTemplate("UNKNOWN"), undefined);
});

test("every board template has valid branch references and unique names", () => {
  for (const template of BOARD_STARTER_TEMPLATES) {
    const branchCodes = new Set(template.branches.map((b) => b.code));
    assert.ok(branchCodes.size === template.branches.length);

    for (const cls of template.classes) {
      assert.ok(
        branchCodes.has(cls.branchCode),
        `${template.key}: class ${cls.name} references unknown branch ${cls.branchCode}`,
      );
    }

    assert.equal(new Set(template.subjects.map((s) => s.name)).size, template.subjects.length);
    assert.equal(new Set(template.periods.map((p) => p.name)).size, template.periods.length);
    assert.equal(
      new Set(template.feeCategories.map((c) => c.name)).size,
      template.feeCategories.length,
    );
    assert.ok(template.sections.length >= 2);
  }
});
