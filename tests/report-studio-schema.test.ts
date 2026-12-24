import assert from "node:assert/strict";
import test from "node:test";
import { readStudioSchemaReady, type StudioSchemaQuery } from "../src/features/reports/studio-schema.ts";

test("report reviews require both the enum value and saved-report table", async () => {
  for (const enumReady of [false, true]) for (const tableReady of [false, true]) {
    const query: StudioSchemaQuery = async <T>() => [{ enumReady, tableReady }] as T;
    assert.equal(await readStudioSchemaReady(query), enumReady && tableReady);
  }
});
test("empty catalog results do not enable unmigrated features", async () => {
  const query: StudioSchemaQuery = async <T>() => [] as T;
  assert.equal(await readStudioSchemaReady(query), false);
});
test("database outages propagate rather than being reported as zero reviews", async () => {
  const query: StudioSchemaQuery = async () => { throw new Error("Connection unavailable"); };
  await assert.rejects(readStudioSchemaReady(query), /Connection unavailable/);
});
