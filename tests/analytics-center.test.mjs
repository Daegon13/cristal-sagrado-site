import assert from "node:assert/strict";
import test from "node:test";
import { snapshotState } from "../admin/analytics-center.js";

test("estado de revisión distingue ausencia, frescura y antigüedad sin inferir datos", () => {
  const now = Date.parse("2026-12-07T15:00:00.000Z");
  assert.equal(snapshotState(null, now), "unconfigured");
  assert.equal(snapshotState({ schemaVersion: 1, status: "available", lastSuccessAt: "2026-12-07T14:00:00.000Z" }, now), "available");
  assert.equal(snapshotState({ schemaVersion: 1, status: "available", lastSuccessAt: "2026-12-07T11:00:00.000Z" }, now), "stale");
  assert.equal(snapshotState({ schemaVersion: 1, status: "available", lastSuccessAt: "2026-12-07T11:00:00.000Z" }, now, 300), "available");
  assert.equal(snapshotState({ schemaVersion: 2, status: "available", lastSuccessAt: "2026-12-07T14:00:00.000Z" }, now), "invalid");
});
