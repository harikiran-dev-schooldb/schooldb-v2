// Application-level authenticated encryption using Node's established crypto API.
// No keys or plaintext are stored in PostgreSQL by this module. Key custody is
// server-managed, not the school-held Contact Vault protocol.
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { SERVER_CONTACT_PREFIX, contactLookupValue } from "./server-contact-contract.ts";

export class ContactEncryptionError extends Error {
  constructor() { super("Contact encryption is unavailable. Check key configuration and migration readiness."); this.name = "ContactEncryptionError"; }
}
type Keyring = { active: string; keys: Map<string, Buffer>; lookup: Buffer };
function secret(value: string | undefined) {
  if (!value || !/^[A-Za-z0-9+/]{43}=$/.test(value)) throw new ContactEncryptionError();
  const key = Buffer.from(value, "base64");
  if (key.length !== 32 || key.toString("base64") !== value) throw new ContactEncryptionError();
  return key;
}
export function contactKeyring(env: Record<string, string | undefined> = process.env): Keyring {
  try {
    const active = env.SCHOOLDB_SERVER_CONTACT_ACTIVE_KEY ?? "";
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(active)) throw new ContactEncryptionError();
    const values: unknown = JSON.parse(env.SCHOOLDB_SERVER_CONTACT_KEYS ?? "{}");
    if (!values || typeof values !== "object" || Array.isArray(values)) throw new ContactEncryptionError();
    const keys = new Map(Object.entries(values).map(([id, value]) => {
      if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id) || typeof value !== "string") throw new ContactEncryptionError();
      return [id, secret(value)] as const;
    }));
    if (!keys.has(active)) throw new ContactEncryptionError();
    const lookup = secret(env.SCHOOLDB_SERVER_CONTACT_LOOKUP_KEY);
    if ([...keys.values()].some(key => key.equals(lookup))) throw new ContactEncryptionError();
    return { active, keys, lookup };
  } catch { throw new ContactEncryptionError(); }
}
export function contactLookupToken(model: string, field: string, value: string, env: Record<string, string | undefined> = process.env) {
  return createHmac("sha256", contactKeyring(env).lookup).update(JSON.stringify(["schooldb:contact-lookup:v1", model, field, contactLookupValue(field, value)])).digest("hex");
}
export function contactLookupPrefixes(model: string, field: string, value: string, env: Record<string, string | undefined> = process.env) {
  const token = contactLookupToken(model, field, value, env);
  return [...contactKeyring(env).keys.keys()].map(id => `${SERVER_CONTACT_PREFIX}${id}:${token}:`);
}
export function encryptServerContact(model: string, field: string, plaintext: string, env: Record<string, string | undefined> = process.env) {
  const ring = contactKeyring(env);
  // Reject submitted ciphertext, rather than accepting an attacker-supplied
  // envelope as a contact or silently double-encrypting it.
  if (plaintext.startsWith(SERVER_CONTACT_PREFIX)) throw new ContactEncryptionError();
  const token = contactLookupToken(model, field, plaintext, env);
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", ring.keys.get(ring.active)!, nonce);
  cipher.setAAD(Buffer.from(JSON.stringify(["schooldb:server-contact:v1", model, field, ring.active, token])));
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return `${SERVER_CONTACT_PREFIX}${ring.active}:${token}:${nonce.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${encrypted.toString("base64url")}`;
}
export function decryptServerContact(model: string, field: string, ciphertext: string, env: Record<string, string | undefined> = process.env) {
  try {
    const [prefix, version, token, iv, tag, data, ...extra] = ciphertext.split(":");
    if (prefix !== "sdbc1" || extra.length || !version || !/^[a-f0-9]{64}$/.test(token ?? "") || !/^[A-Za-z0-9_-]{16}$/.test(iv ?? "") || !/^[A-Za-z0-9_-]{22}$/.test(tag ?? "") || !/^[A-Za-z0-9_-]*$/.test(data ?? "")) throw new ContactEncryptionError();
    const key = contactKeyring(env).keys.get(version);
    if (!key) throw new ContactEncryptionError();
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAAD(Buffer.from(JSON.stringify(["schooldb:server-contact:v1", model, field, version, token])));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    const plaintext = Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
    if (contactLookupToken(model, field, plaintext, env) !== token) throw new ContactEncryptionError();
    return plaintext;
  } catch { throw new ContactEncryptionError(); }
}
