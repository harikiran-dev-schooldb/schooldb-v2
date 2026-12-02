import {
  canonicalPublicKeyJwk,
  VAULT_ALGORITHM,
  VAULT_FORMAT_VERSION,
  VAULT_RECOVERY_ITERATIONS,
  vaultAad,
  type ContactVaultPayload,
} from "./vault-contract.ts";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function bytesToBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

export function base64UrlToBytes(value: string) {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function sha256(value: Uint8Array) {
  return new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) as ArrayBuffer,
    ),
  );
}

export async function publicKeyFingerprint(jwk: JsonWebKey) {
  return bytesToBase64Url(await sha256(encoder.encode(canonicalPublicKeyJwk(jwk))));
}

export async function generateDeviceKeyPair() {
  return crypto.subtle.generateKey(
    { name: "RSA-OAEP", modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    false,
    ["encrypt", "decrypt"],
  ) as Promise<CryptoKeyPair>;
}

export async function generateContactVaultKey() {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

export async function wrapVaultKeyForDevice(vaultKey: CryptoKey, publicKey: CryptoKey) {
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", vaultKey));
  try {
    return bytesToBase64Url(new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, publicKey, raw)));
  } finally { raw.fill(0); }
}

export async function unwrapVaultKeyForDevice(wrappedKey: string, privateKey: CryptoKey, extractable = false) {
  const raw = new Uint8Array(await crypto.subtle.decrypt({ name: "RSA-OAEP" }, privateKey, base64UrlToBytes(wrappedKey)));
  try { return await crypto.subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, extractable, ["encrypt", "decrypt"]); }
  finally { raw.fill(0); }
}

export async function rewrapVaultKeyForDevice(wrappedKey: string, privateKey: CryptoKey, targetPublicKey: CryptoKey) {
  const raw = new Uint8Array(await crypto.subtle.decrypt({ name: "RSA-OAEP" }, privateKey, base64UrlToBytes(wrappedKey)));
  try {
    return bytesToBase64Url(new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, targetPublicKey, raw)));
  } finally { raw.fill(0); }
}

async function deriveRecoveryKey(code: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(code), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer,
      iterations: VAULT_RECOVERY_ITERATIONS,
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

type RecoveryProofContext = { label: string; ciphertext: string; nonce: string; salt: string; iterations: number };

// The recovery code has 256 bits of random entropy. Domain separation prevents
// the one-time verification proof from serving as an encryption key.
export async function recoveryEnvelopeProof(code: string, envelope: RecoveryProofContext) {
  const material = await crypto.subtle.importKey("raw", base64UrlToBytes(code), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const message = encoder.encode(JSON.stringify(["schooldb:recovery-proof:v1", envelope.label, envelope.ciphertext, envelope.nonce, envelope.salt, envelope.iterations]));
  return bytesToBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", material, message)));
}

export async function recoveryProofCommitment(proof: string) {
  return bytesToBase64Url(await sha256(encoder.encode(proof)));
}

export async function createRecoveryEnvelope(vaultKey: CryptoKey, label: string) {
  const codeBytes = crypto.getRandomValues(new Uint8Array(32));
  const code = bytesToBase64Url(codeBytes);
  codeBytes.fill(0);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const recoveryKey = await deriveRecoveryKey(code, salt);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", vaultKey));
  try {
    const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, additionalData: encoder.encode(`schooldb:recovery:v1:${label}`) }, recoveryKey, raw);
    const envelope = { label, ciphertext: bytesToBase64Url(new Uint8Array(ciphertext)), nonce: bytesToBase64Url(nonce), salt: bytesToBase64Url(salt), iterations: VAULT_RECOVERY_ITERATIONS };
    const proofCommitment = await recoveryProofCommitment(await recoveryEnvelopeProof(code, envelope));
    return { code, envelope: { ...envelope, proofCommitment } };
  } finally { raw.fill(0); }
}

export async function recoverVaultKey(code: string, envelope: { label: string; ciphertext: string; nonce: string; salt: string; iterations: number }) {
  if (envelope.iterations !== VAULT_RECOVERY_ITERATIONS) throw new Error("Unsupported recovery format.");
  const key = await deriveRecoveryKey(code, base64UrlToBytes(envelope.salt));
  const raw = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64UrlToBytes(envelope.nonce), additionalData: encoder.encode(`schooldb:recovery:v1:${envelope.label}`) }, key, base64UrlToBytes(envelope.ciphertext)));
  try { return await crypto.subtle.importKey("raw", raw, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]); }
  finally { raw.fill(0); }
}

export async function vaultKeyVerifier(vaultKey: CryptoKey) {
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", vaultKey));
  try {
    const hmacKey = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return bytesToBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", hmacKey, encoder.encode("schooldb-contact-vault-recovery-verifier-v1"))));
  } finally { raw.fill(0); }
}

export async function encryptContactPayload(input: { key: CryptoKey; schoolId: string; recordId: string; keyVersion: number; payload: ContactVaultPayload }) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const aad = vaultAad({ schoolId: input.schoolId, recordId: input.recordId, category: "CONTACT", keyVersion: input.keyVersion });
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, additionalData: encoder.encode(aad), tagLength: 128 }, input.key, encoder.encode(JSON.stringify(input.payload)));
  return { id: input.recordId, ciphertext: bytesToBase64Url(new Uint8Array(ciphertext)), nonce: bytesToBase64Url(nonce), algorithm: VAULT_ALGORITHM, formatVersion: VAULT_FORMAT_VERSION, keyVersion: input.keyVersion };
}

export async function decryptContactPayload(input: { key: CryptoKey; schoolId: string; recordId: string; keyVersion: number; ciphertext: string; nonce: string }) {
  const aad = vaultAad({ schoolId: input.schoolId, recordId: input.recordId, category: "CONTACT", keyVersion: input.keyVersion });
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64UrlToBytes(input.nonce), additionalData: encoder.encode(aad), tagLength: 128 }, input.key, base64UrlToBytes(input.ciphertext));
  return JSON.parse(decoder.decode(plaintext)) as ContactVaultPayload;
}
