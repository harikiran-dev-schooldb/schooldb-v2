import { createHash, timingSafeEqual } from "node:crypto";

export function isEasebuzzConfigured() {
  return Boolean(
    process.env.EASEBUZZ_KEY?.trim() && process.env.EASEBUZZ_SALT?.trim(),
  );
}

function sha512Hex(value: string): string {
  return createHash("sha512").update(value).digest("hex");
}

function safeEqualHex(expected: string, actual: string): boolean {
  const expectedBuf = Buffer.from(expected.trim().toLowerCase(), "utf8");
  const actualBuf = Buffer.from(actual.trim().toLowerCase(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

export function formatEasebuzzAmount(amount: number): string {
  return Number(amount).toFixed(2);
}

export function computeEasebuzzInitiateHash(input: {
  key: string;
  salt: string;
  txnid: string;
  amount: string;
  productinfo: string;
  firstname: string;
  email: string;
  udf1?: string;
  udf2?: string;
  udf3?: string;
  udf4?: string;
  udf5?: string;
  udf6?: string;
  udf7?: string;
  udf8?: string;
  udf9?: string;
  udf10?: string;
}): string {
  const parts = [
    input.key,
    input.txnid,
    input.amount,
    input.productinfo,
    input.firstname,
    input.email,
    input.udf1 ?? "",
    input.udf2 ?? "",
    input.udf3 ?? "",
    input.udf4 ?? "",
    input.udf5 ?? "",
    input.udf6 ?? "",
    input.udf7 ?? "",
    input.udf8 ?? "",
    input.udf9 ?? "",
    input.udf10 ?? "",
    input.salt,
  ];
  return sha512Hex(parts.join("|"));
}

export function computeEasebuzzReverseHash(
  payload: Record<string, string | undefined>,
  key: string,
  salt: string,
): string {
  const parts = [
    salt,
    payload.status ?? "",
    payload.udf10 ?? "",
    payload.udf9 ?? "",
    payload.udf8 ?? "",
    payload.udf7 ?? "",
    payload.udf6 ?? "",
    payload.udf5 ?? "",
    payload.udf4 ?? "",
    payload.udf3 ?? "",
    payload.udf2 ?? "",
    payload.udf1 ?? "",
    payload.email ?? "",
    payload.firstname ?? "",
    payload.productinfo ?? "",
    payload.amount ?? "",
    payload.txnid ?? "",
    key,
  ];
  return sha512Hex(parts.join("|"));
}

export function verifyEasebuzzReverseHashWithCredentials(
  payload: Record<string, string | undefined>,
  key: string,
  salt: string,
): boolean {
  if (!payload.hash) return false;
  if (payload.key && payload.key !== key) return false;
  const expected = computeEasebuzzReverseHash(payload, key, salt);
  return safeEqualHex(expected, payload.hash);
}

export function computeEasebuzzRetrieveHash(
  key: string,
  txnid: string,
  salt: string,
): string {
  return sha512Hex(`${key}|${txnid}|${salt}`);
}
