export const VAULT_FORMAT_VERSION = 1;
export const VAULT_ALGORITHM = "AES-256-GCM";
export const VAULT_WRAPPING_ALGORITHM = "RSA-OAEP-256";
export const VAULT_RECOVERY_ITERATIONS = 310_000;

export type ContactVaultPayload = {
  phone?: string;
  alternatePhone?: string;
  email?: string;
  address?: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
  country?: string;
  fatherPhone?: string;
  fatherEmail?: string;
  motherPhone?: string;
  motherEmail?: string;
  guardianPhone?: string;
  doctorPhone?: string;
};

export function vaultAad(input: {
  schoolId: string;
  recordId: string;
  category: "CONTACT";
  keyVersion: number;
}) {
  return `schooldb:v${VAULT_FORMAT_VERSION}:${input.schoolId}:${input.recordId}:${input.category}:${input.keyVersion}`;
}

export function canonicalPublicKeyJwk(jwk: JsonWebKey) {
  if (jwk.kty !== "RSA" || !jwk.n || !jwk.e) throw new Error("An RSA public key is required.");
  return JSON.stringify({ e: jwk.e, kty: "RSA", n: jwk.n });
}
