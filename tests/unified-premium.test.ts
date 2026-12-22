import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=(path:string)=>readFileSync(path,"utf8");
test("web and both native apps use the same core palette",()=>{
  const css=read("src/app/globals.css").toUpperCase();
  const main=read("android/support-workspace/src/main/java/com/schooldb/mobile/ui/theme/Theme.kt");
  const support=read("school-support-android/app/src/main/java/com/schooldb/support/SupportDesign.kt");
  for(const hex of ["2345C8","E5EAF2","0B1220","DCE6FF","070B14","0F1726","7FA2FF","EBF0F9","2B3952"]){
    assert.ok(css.includes("#"+hex),hex);
    assert.ok(main.includes("0xFF"+hex),hex);

  }
  assert.match(support,/com\.schooldb\.mobile\.ui\.theme\.SchoolDbTheme\(/);
  assert.match(support,/com\.schooldb\.mobile\.ui\.WorkspaceNavigation\(/);
});
test("shared tables keep sticky data grid header and mobile form touch sizing",()=>{
  assert.match(read("src/components/datagrid/DataGrid.tsx"),/sticky top-0/);
  assert.match(read("src/components/ui/input.tsx"),/h-11/);
  assert.match(read("src/components/ui/select-styles.ts"),/h-11/);
  assert.match(read("src/components/ui/button.tsx"),/h-11/);
});
