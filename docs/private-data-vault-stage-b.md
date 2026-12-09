# SchoolDB Private Data Vault — Stage B

**Your School. Your Data. Your Key.**

## Scope

Stage B introduces the Contact Vault MVP for student contact information. It adds school-owned key setup, a first authorized Principal device, two independently held recovery arrangements, client-side contact encryption/decryption, ciphertext-only storage, and tenant-bound access controls.

Identity, Medical, Family, and Document vaults, additional-device approval, key rotation, Android interoperability, bulk import/export, existing-data migration, and independently maintained clients remain later stages.

## Security boundary

The browser creates the 256-bit Contact Vault key. SchoolDB receives only:

- an RSA-OAEP public device key and its SHA-256 fingerprint;
- an RSA-OAEP-wrapped copy of the Contact Vault key;
- two PBKDF2-SHA-256/AES-GCM recovery envelopes;
- a one-way HMAC verifier used to confirm recovery readiness; and
- AES-256-GCM ciphertext, nonce, format version, and key version for contacts.

The raw Contact Vault key, device private key, recovery codes, and decrypted contacts are not sent to SchoolDB. The browser stores the non-exportable device private key in IndexedDB. The unlocked Contact Vault key is held in memory and is cleared on manual lock, component removal, sign-out/account switch through session destruction, or the inactivity timeout.

## Ciphertext format

- Data encryption: AES-256-GCM with a fresh random 96-bit nonce and 128-bit tag.
- Device wrapping: RSA-OAEP, 3072-bit modulus, SHA-256.
- Recovery wrapping: PBKDF2-SHA-256 with 310,000 iterations and a random 128-bit salt, followed by AES-256-GCM.
- Additional authenticated data: `schooldb:v1:<schoolId>:<recordId>:CONTACT:<keyVersion>`.
- Current format and key version: 1.

The AAD prevents a valid ciphertext from being moved to another school, record, category, or key version without authentication failure. The server also scopes every device, student, envelope, and encrypted record query by school.

## Activation and recovery

1. A recently authenticated Principal opens Privacy & Security.
2. The trusted browser generates the school Contact Vault key and its device key pair.
3. The key is wrapped to the device and to two separately labelled recovery codes.
4. The Principal records each recovery code in a separate school-controlled location.
5. The client proves that both envelopes can be decrypted and the server marks recovery ready.
6. The vault becomes active. School-encrypted mode remains blocked until plaintext-contact migration is verified.

SchoolDB support and normal Super Admin access do not receive a private device key or recovery code and therefore cannot decrypt vault records. Recovery cannot bypass the school's recovery material.

## Operational rules

- Do not photograph, email together, or store both recovery codes in the same account or device.
- Keep at least one recovery arrangement offline and test both after staff or Principal changes.
- Revoking future API access cannot erase plaintext or keys previously copied by an authorized user.
- A lost browser profile loses that device's non-exportable private key. Recovery is then required.
- Existing plaintext is not deleted by Stage B. Schools with existing contact values remain in Standard mode until the controlled Stage D migration completes.
- No protected plaintext should be included in logs, analytics, notification payloads, or server-generated exports.

## Threat model and limitations

Stage B provides **Level 1 database privacy** against database-only compromise, ordinary backend access, and support users who do not control an authorized client or recovery material.

It does not yet provide **Level 2 independently controlled privacy**. SchoolDB distributes the website, so a malicious or compromised web release, browser extension, endpoint, operating system, or authorized user could capture plaintext or keys while the vault is unlocked. Do not describe this implementation as absolute zero-access encryption. A separately maintained, signed, school-approved client with controlled updates is required for the stronger assurance level.

Availability is also school-controlled: losing every authorized device and both recovery codes can make the data permanently unreadable. Server backups can retain historical plaintext according to backup retention policy even after a later migration; migration documentation must not claim immediate backup erasure.

## Deployment gate

Before enabling this feature for production schools:

1. Apply the additive Prisma migration on an isolated Neon branch and run migration verification.
2. Complete an end-to-end activation, browser restart, unlock, encrypt, decrypt, recovery, and tenant-isolation test.
3. Complete device approval/revocation and Android interoperability work from Stage C.
4. Complete the resumable plaintext migration and rollback runbook from Stage D.
5. Keep the encrypted privacy mode unavailable for schools that have not met the server-enforced prerequisites.
