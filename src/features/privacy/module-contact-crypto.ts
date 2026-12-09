import { moduleContactAad, type ModuleContactType } from "./module-contact-core.ts";
import { bytesToBase64Url, base64UrlToBytes } from "./vault-crypto.ts";

type Scope = { schoolId: string; type: ModuleContactType; sourceId: string; recordId: string; keyVersion: number };
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export async function encryptModuleContact(key: CryptoKey, scope: Scope, payload: Record<string, string>) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, additionalData: encoder.encode(moduleContactAad(scope)), tagLength: 128 }, key, encoder.encode(JSON.stringify(payload)));
  return { ciphertext: bytesToBase64Url(new Uint8Array(ciphertext)), nonce: bytesToBase64Url(nonce), formatVersion: 1 as const };
}
export async function decryptModuleContact(key: CryptoKey, scope: Scope, encrypted: { ciphertext: string; nonce: string }) {
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64UrlToBytes(encrypted.nonce), additionalData: encoder.encode(moduleContactAad(scope)), tagLength: 128 }, key, base64UrlToBytes(encrypted.ciphertext));
  return JSON.parse(decoder.decode(plaintext)) as unknown;
}
