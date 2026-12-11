import { base64UrlToBytes, bytesToBase64Url } from "../privacy/vault-crypto.ts";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type ContactChangeBinding = {
  requestId: string;
  schoolId: string;
  studentId: string;
  field: string;
  operation: "ADD" | "CORRECT" | "REPLACE" | "REMOVE";
  expectedRecordUpdatedAt: string;
  deviceId: string;
};

export function contactChangeAad(binding: ContactChangeBinding) {
  return JSON.stringify(["schooldb:contact-change:v1", binding.requestId, binding.schoolId, binding.studentId, binding.field, binding.operation, binding.expectedRecordUpdatedAt, binding.deviceId]);
}

export function normalizeProposedContact(operation: ContactChangeBinding["operation"], value: string) {
  if (operation === "REMOVE") return null;
  const normalized = value.trim().replace(/[\s()-]/g, "");
  if (!/^\+?[0-9]{6,15}$/.test(normalized) || /^[*•xX_-]+$/.test(value.trim())) throw new Error("Enter a complete contact number, not a blank or masked value.");
  return normalized;
}

export function contactChangeReviewDeadline() { return Date.now() + 30_000; }
export function contactChangeReviewActive(deadline: number) { return Date.now() < deadline; }

async function digest(value: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function encryptContactChange(input: { publicKeyJwk: JsonWebKey; binding: ContactChangeBinding; value: string | null }) {
  const publicKey = await crypto.subtle.importKey("jwk", input.publicKeyJwk, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const aad = contactChangeAad(input.binding);
  try {
    const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, additionalData: encoder.encode(aad), tagLength: 128 }, key, encoder.encode(JSON.stringify({ binding: input.binding, value: input.value })));
    const wrappedKey = await crypto.subtle.encrypt({ name: "RSA-OAEP" }, publicKey, raw);
    return { wrappedKey: bytesToBase64Url(new Uint8Array(wrappedKey)), ciphertext: bytesToBase64Url(new Uint8Array(ciphertext)), nonce: bytesToBase64Url(nonce), bindingDigest: await digest(aad) };
  } finally { raw.fill(0); }
}

export async function decryptContactChange(input: { privateKey: CryptoKey; binding: ContactChangeBinding; wrappedKey: string; ciphertext: string; nonce: string; bindingDigest: string }) {
  const aad = contactChangeAad(input.binding);
  if (await digest(aad) !== input.bindingDigest) throw new Error("Contact change binding mismatch.");
  const raw = new Uint8Array(await crypto.subtle.decrypt({ name: "RSA-OAEP" }, input.privateKey, base64UrlToBytes(input.wrappedKey)));
  try {
    const key = await crypto.subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64UrlToBytes(input.nonce), additionalData: encoder.encode(aad), tagLength: 128 }, key, base64UrlToBytes(input.ciphertext));
    const parsed = JSON.parse(decoder.decode(plaintext)) as { binding?: ContactChangeBinding; value?: unknown };
    if (JSON.stringify(parsed.binding) !== JSON.stringify(input.binding) || (parsed.value !== null && typeof parsed.value !== "string")) throw new Error("Contact change binding mismatch.");
    return parsed.value as string | null;
  } finally { raw.fill(0); }
}
