import { test } from "node:test";
import assert from "node:assert/strict";
import { interventionSignal, MIN_ATTENDANCE_SESSIONS } from "../src/features/strategic-workflows/intervention-signal.ts";

test("missing, insufficient or invalid attendance does not create a risk", () => {
  assert.equal(interventionSignal(0), null);
  assert.equal(interventionSignal(0, { percentage: 0, sessions: 0, threshold: 75 }), null);
  assert.equal(interventionSignal(0, { percentage: 40, sessions: MIN_ATTENDANCE_SESSIONS - 1, threshold: 75 }), null);
  assert.equal(interventionSignal(0, { percentage: NaN, sessions: 30, threshold: 75 }), null);
});

test("attendance threshold is strict and evidence is explained", () => {
  assert.equal(interventionSignal(0, { percentage: 75, sessions: 20, threshold: 75 }), null);
  const signal = interventionSignal(0, { percentage: 74.9, sessions: 20, threshold: 75 });
  assert.equal(signal?.priority, "NORMAL");
  assert.equal(signal?.lowAttendance, true);
  assert.match(signal?.reasons.join(" ") ?? "", /20 marked sessions/);
});

test("multiple observed signals elevate review priority, not a prediction", () => {
  assert.equal(interventionSignal(1)?.priority, "NORMAL");
  assert.equal(interventionSignal(3)?.priority, "HIGH");
  assert.equal(interventionSignal(1, { percentage: 60, sessions: 30, threshold: 75 })?.priority, "HIGH");
  assert.equal(interventionSignal(1, { percentage: 60, sessions: 2, threshold: 75 })?.priority, "NORMAL");
});
