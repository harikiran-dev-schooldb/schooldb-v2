import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import {
  computeEasebuzzInitiateHash,
  computeEasebuzzRetrieveHash,
  computeEasebuzzReverseHash,
  formatEasebuzzAmount,
  isEasebuzzConfigured,
  verifyEasebuzzReverseHashWithCredentials,
} from "../src/features/online-payments/easebuzz-signature.ts";

test("formats Easebuzz amounts with two decimal places", () => {
  assert.equal(formatEasebuzzAmount(500), "500.00");
  assert.equal(formatEasebuzzAmount(1234.5), "1234.50");
});

test("computes Easebuzz initiateLink SHA-512 hash in exact pipe order", () => {
  const hash = computeEasebuzzInitiateHash({
    key: "TESTKEY",
    salt: "TESTSALT",
    txnid: "SDB-EB-1",
    amount: "100.00",
    productinfo: "School Fee",
    firstname: "Asha",
    email: "asha@example.com",
    udf1: "tok123",
  });

  const expected = createHash("sha512")
    .update("TESTKEY|SDB-EB-1|100.00|School Fee|Asha|asha@example.com|tok123||||||||||TESTSALT")
    .digest("hex");

  assert.equal(hash, expected);
});

test("computes Easebuzz retrieve v2 SHA-512 hash", () => {
  const hash = computeEasebuzzRetrieveHash("TESTKEY", "SDB-EB-1", "TESTSALT");
  const expected = createHash("sha512").update("TESTKEY|SDB-EB-1|TESTSALT").digest("hex");
  assert.equal(hash, expected);
});

test("verifies valid Easebuzz reverse hash and rejects tampered payloads", () => {
  const prevKey = process.env.EASEBUZZ_KEY;
  const prevSalt = process.env.EASEBUZZ_SALT;
  process.env.EASEBUZZ_KEY = "TESTKEY";
  process.env.EASEBUZZ_SALT = "TESTSALT";

  try {
    assert.equal(isEasebuzzConfigured(), true);

    const payload: Record<string, string> = {
      key: "TESTKEY",
      txnid: "SDB-EB-99",
      amount: "2500.00",
      productinfo: "School Fee",
      firstname: "Rohan",
      email: "rohan@example.com",
      status: "success",
      udf1: "tok99",
    };
    payload.hash = computeEasebuzzReverseHash(payload, "TESTKEY", "TESTSALT");

    assert.equal(
      verifyEasebuzzReverseHashWithCredentials(payload, "TESTKEY", "TESTSALT"),
      true,
    );
    assert.equal(
      verifyEasebuzzReverseHashWithCredentials(
        { ...payload, amount: "1.00" },
        "TESTKEY",
        "TESTSALT",
      ),
      false,
    );
    assert.equal(
      verifyEasebuzzReverseHashWithCredentials(
        { ...payload, status: "failure" },
        "TESTKEY",
        "TESTSALT",
      ),
      false,
    );
    assert.equal(
      verifyEasebuzzReverseHashWithCredentials(
        { ...payload, key: "OTHERKEY" },
        "TESTKEY",
        "TESTSALT",
      ),
      false,
    );
  } finally {
    if (prevKey === undefined) delete process.env.EASEBUZZ_KEY;
    else process.env.EASEBUZZ_KEY = prevKey;
    if (prevSalt === undefined) delete process.env.EASEBUZZ_SALT;
    else process.env.EASEBUZZ_SALT = prevSalt;
  }
});
