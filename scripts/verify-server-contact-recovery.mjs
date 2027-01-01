import fs from 'node:fs/promises';
import {PrismaClient} from '../src/generated/prisma/client.ts';
import {PrismaPg} from '@prisma/adapter-pg';
import {verifyServerContactRecovery} from '../src/features/privacy/server-contact-migration.ts';

// No dotenv auto-load: the restored database and recovered keys must be
// supplied explicitly. Never mutate a live database to make recovery pass.
let db;
try {
  if (!process.argv[2]) throw new Error('Backup manifest required.');
  const restored = new URL(process.env.RESTORE_VERIFY_DATABASE_URL || 'invalid:');
  if (!['postgres:', 'postgresql:'].includes(restored.protocol) || !restored.hostname || restored.pathname === '/') throw new Error('Restored database required.');
  const identity = value => { const url = new URL(value); return [url.hostname.toLowerCase().replace(/-pooler(?=\.)/, ''), url.port || '5432', decodeURIComponent(url.pathname)].join(':'); };
  for (const source of [process.env.DATABASE_URL, process.env.DIRECT_DATABASE_URL].filter(Boolean)) {
    if (identity(source) === identity(restored)) throw new Error('Recovery requires a separate database.');
  }
  if (!['localhost','127.0.0.1','[::1]'].includes(restored.hostname) && process.env.SCHOOLDB_CONTACT_RECOVERY_TARGET !== restored.hostname + restored.pathname) throw new Error('Explicit restored target required.');
  const expected = JSON.parse(await fs.readFile(process.argv[2], 'utf8'));
  db = new PrismaClient({adapter: new PrismaPg({connectionString: restored.toString()})});
  const report = await verifyServerContactRecovery(db, expected.manifest);
  console.log(JSON.stringify(report));
} catch {
  console.error('Contact recovery verification failed. Check the isolated restore target, matching backup manifest and recovered key versions. No contacts or keys were logged and no storage phase was changed.');
  process.exitCode = 1;
} finally { await db?.$disconnect(); }
