import { base64UrlToBytes, bytesToBase64Url, publicKeyFingerprint } from "../privacy/vault-crypto.ts";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type ContactDeliveryBinding = {
  requestId: string;
  recipientMembershipId: string;
  recipientSessionFingerprint: string;
  schoolId: string;
  studentId: string;
  field: string;
  keyVersion: number;
  expiresAt: string;
};

export function contactDeliveryAad(binding: ContactDeliveryBinding) {
  return JSON.stringify(["schooldb:contact-delivery:v1", binding.schoolId, binding.studentId, binding.field, binding.keyVersion, binding.recipientMembershipId, binding.recipientSessionFingerprint, binding.requestId, binding.expiresAt]);
}

export function contactDeliveryExpiry(lifetimeMs = 25_000, deadline = Number.POSITIVE_INFINITY) {
  const now = Date.now();
  const expiresAt = Math.min(now + lifetimeMs, deadline);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) throw new Error("This request expired. Refresh the inbox.");
  return new Date(expiresAt).toISOString();
}

export async function contactDeliveryBindingDigest(binding: ContactDeliveryBinding) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(contactDeliveryAad(binding)));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function generateContactRecipientKeyPair() {
  return crypto.subtle.generateKey({ name: "RSA-OAEP", modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, false, ["encrypt", "decrypt"]) as Promise<CryptoKeyPair>;
}

export async function exportContactRecipientPublicKey(publicKey: CryptoKey) {
  const jwk = await crypto.subtle.exportKey("jwk", publicKey);
  return { jwk, fingerprint: await publicKeyFingerprint(jwk) };
}

export async function encryptContactDelivery(input: { publicKeyJwk: JsonWebKey; binding: ContactDeliveryBinding; value: string }) {
  const publicKey = await crypto.subtle.importKey("jwk", input.publicKeyJwk, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  const deliveryKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", deliveryKey));
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  try {
    const plaintext = encoder.encode(JSON.stringify({ binding: input.binding, value: input.value }));
    const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, additionalData: encoder.encode(contactDeliveryAad(input.binding)), tagLength: 128 }, deliveryKey, plaintext);
    const wrappedKey = await crypto.subtle.encrypt({ name: "RSA-OAEP" }, publicKey, rawKey);
    return { wrappedKey: bytesToBase64Url(new Uint8Array(wrappedKey)), ciphertext: bytesToBase64Url(new Uint8Array(ciphertext)), nonce: bytesToBase64Url(nonce), bindingDigest: await contactDeliveryBindingDigest(input.binding) };
  } finally { rawKey.fill(0); }
}

export async function decryptContactDelivery(input: { privateKey: CryptoKey; binding: ContactDeliveryBinding; wrappedKey: string; ciphertext: string; nonce: string }) {
  const rawKey = new Uint8Array(await crypto.subtle.decrypt({ name: "RSA-OAEP" }, input.privateKey, base64UrlToBytes(input.wrappedKey)));
  try {
    const key = await crypto.subtle.importKey("raw", rawKey, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64UrlToBytes(input.nonce), additionalData: encoder.encode(contactDeliveryAad(input.binding)), tagLength: 128 }, key, base64UrlToBytes(input.ciphertext));
    const parsed = JSON.parse(decoder.decode(plaintext)) as { binding?: ContactDeliveryBinding; value?: unknown };
    if (JSON.stringify(parsed.binding) !== JSON.stringify(input.binding) || typeof parsed.value !== "string") throw new Error("Contact delivery binding mismatch.");
    return parsed.value;
  } finally { rawKey.fill(0); }
}
