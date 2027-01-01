import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes, createHmac} from 'node:crypto';
import {execFileSync, spawnSync} from 'node:child_process';
import pg from 'pg';
import {PrismaClient} from '../src/generated/prisma/client.ts';
import {PrismaPg} from '@prisma/adapter-pg';
import {SERVER_CONTACT_FIELDS, SERVER_CONTACT_JSON_FIELDS} from '../src/features/privacy/server-contact-contract.ts';
import {decryptServerContact} from '../src/features/privacy/server-contact-crypto.ts';
import {prepareServerContactMigration, migrateServerContactBatch, verifyServerContactMigration, SERVER_CONTACT_MODELS} from '../src/features/privacy/server-contact-migration.ts';

// Read the isolated provider copy only. All conversion and restore operations
// target new disposable localhost databases. No dotenv, app workers or delivery.
const directory = process.argv[2];
const local = new URL(process.env.REHEARSAL_LOCAL_DATABASE_URL || 'invalid:');
if (!directory || !['localhost','127.0.0.1'].includes(local.hostname)) throw Error('Private directory and disposable localhost PostgreSQL required.');
// Vercel CLI injects the existing URL in the process environment. Substitute
// only the explicitly identified isolated branch host; never write credentials.
const fixtureSource = process.env.REHEARSAL_LOCAL_SOURCE_URL;
const source = new URL(fixtureSource || process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL || 'invalid:');
if (fixtureSource) {
  if (process.env.CI !== 'true' || !['localhost','127.0.0.1'].includes(source.hostname)) throw Error('Disposable local fixture required.');
} else {
  if (!process.env.REHEARSAL_ISOLATED_SOURCE_HOST?.endsWith('.neon.tech')) throw Error('Isolated Neon source host required.');
  source.hostname = process.env.REHEARSAL_ISOLATED_SOURCE_HOST;
  if (source.hostname + source.pathname !== process.env.REHEARSAL_ISOLATED_SOURCE_TARGET) throw Error('Explicit isolated source required.');
}
const names = ['migration','restore'].map(label => 'contact_rehearsal_' + label + '_' + randomBytes(6).toString('hex'));
const targets = names.map(name => { const value = new URL(local); value.pathname = '/' + name; return value; });
process.env.DATABASE_URL = targets[0].toString();
process.env.DIRECT_DATABASE_URL = targets[0].toString();
const secrets = ['SCHOOLDB_SERVER_CONTACT_ACTIVE_KEY','SCHOOLDB_SERVER_CONTACT_KEYS','SCHOOLDB_SERVER_CONTACT_LOOKUP_KEY'];
process.env.SCHOOLDB_SERVER_CONTACT_ACTIVE_KEY = 'isolated_rehearsal';
process.env.SCHOOLDB_SERVER_CONTACT_KEYS = JSON.stringify({isolated_rehearsal:randomBytes(32).toString('base64')});
process.env.SCHOOLDB_SERVER_CONTACT_LOOKUP_KEY = randomBytes(32).toString('base64');
process.env.SCHOOLDB_SERVER_CONTACT_ENCRYPTION_ENABLED = 'false';
process.env.SCHOOLDB_SERVER_CONTACT_ENCRYPTION_STRICT = 'false';
const comparisonKey = randomBytes(32);
const admin = new pg.Client({connectionString:local.toString()});
let raw, migrated, restored;
const created = [];
const started = Date.now();
let stage = 'create disposable databases';
const quote = name => '"' + name.replaceAll('"','""') + '"';
const canonical = value => JSON.stringify(value, (_, item) => item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.keys(item).sort().map(key => [key,item[key]])) : item);
async function snapshot(client, encrypted) {
  const {rows:tables} = await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename<>'ServerContactEncryptionState' ORDER BY tablename");
  const result = {};
  for (const {tablename:table} of tables) {
    const fields = [...(SERVER_CONTACT_FIELDS[table] || []), ...(SERVER_CONTACT_JSON_FIELDS[table] || [])];
    // Preserve exact PostgreSQL JSON text for all non-contact data, including
    // large integer columns that must not round through JavaScript Number.
    const {rows} = await client.query(`SELECT (to_jsonb(t) - $1::text[])::text AS base, to_jsonb(t) AS row FROM ${quote(table)} t`, [fields]);
    const values = rows.map(({row,base}) => {
      if (encrypted) {
        for (const field of SERVER_CONTACT_FIELDS[table] || []) if (row[field] !== null) row[field] = decryptServerContact(table,field,row[field]);
        for (const field of SERVER_CONTACT_JSON_FIELDS[table] || []) if (row[field] !== null) row[field] = JSON.parse(decryptServerContact(table,field,row[field]._sdbc));
      }
      return canonical([base,Object.fromEntries(fields.map(field => [field,row[field]]))]);
    }).sort();
    const digest = createHmac('sha256',comparisonKey);
    for (const value of values) digest.update(JSON.stringify(value));
    result[table] = {records:rows.length,digest:digest.digest('hex')};
  }
  return result;
}
function sameSnapshot(actual,expected) {
  const changed=Object.keys(expected).filter(table => canonical(actual[table])!==canonical(expected[table]));
  if(changed.length) console.error('Preservation mismatch in table names only: '+changed.join(', '));
  assert.deepEqual(actual,expected,'Exact full-table preservation failed.');
}
function dump(url) {
  return execFileSync(process.env.PG_DUMP_BIN || 'pg_dump',['--host',url.hostname,'--port',url.port || '5432','--username',decodeURIComponent(url.username),'--format=custom','--no-owner','--no-privileges','--dbname',decodeURIComponent(url.pathname.slice(1))],{env:{...process.env,PGPASSWORD:decodeURIComponent(url.password),PGSSLMODE:url.hostname==='127.0.0.1'?'disable':'require'},stdio:'pipe',maxBuffer:256*1024*1024});
}
function restore(url,buffer) {
  execFileSync(process.env.PG_RESTORE_BIN || 'pg_restore',['--host',url.hostname,'--port',url.port || '5432','--username',decodeURIComponent(url.username),'--exit-on-error','--no-owner','--no-privileges','--dbname',decodeURIComponent(url.pathname.slice(1))],{env:{...process.env,PGPASSWORD:decodeURIComponent(url.password)},input:buffer,stdio:'pipe',maxBuffer:8*1024*1024});
}
try {
  await admin.connect();
  for (const name of names) { await admin.query('CREATE DATABASE '+quote(name)); created.push(name); }
  // The initial source dump remains in process memory, never an unencrypted file.
  stage = 'read isolated source and restore local copy';
  restore(targets[0],dump(source));
  migrated = new pg.Client({connectionString:targets[0].toString()}); await migrated.connect();
  raw = new PrismaClient({adapter:new PrismaPg({connectionString:targets[0].toString()})});
  assert.equal(await raw.serverContactEncryptionState.count(),0);
  const before = await snapshot(migrated,false);
  stage = 'prepare and migrate local contacts';
  await prepareServerContactMigration(raw);
  // Interrupt one batch, resume and verify idempotent completion.
  await migrateServerContactBatch(raw,'Student','',13);
  for (const model of SERVER_CONTACT_MODELS) {
    let cursor = '';
    do { const batch = await migrateServerContactBatch(raw,model,cursor,100); cursor = batch.nextCursor || ''; } while(cursor);
  }
  const report = await verifyServerContactMigration(raw);
  stage = 'verify exact full-table preservation';
  sameSnapshot(await snapshot(migrated,true),before);
  for (const model of SERVER_CONTACT_MODELS) assert.equal((await migrateServerContactBatch(raw,model)).changedFields,0);
  assert.equal((await verifyServerContactMigration(raw)).manifest,report.manifest);
  await fs.writeFile(path.join(directory,'manifest.json'),JSON.stringify({manifest:report.manifest}),{mode:0o600,flag:'wx'});
  const keyFile = path.join(directory,'rehearsal-recovered.env');
  await fs.writeFile(keyFile,secrets.map(key => `${key}='${process.env[key]}'`).join('\n'),{mode:0o600,flag:'wx'});
  stage = 'encrypted backup and independent restore';
  restore(targets[1],dump(targets[0]));
  restored = new pg.Client({connectionString:targets[1].toString()}); await restored.connect();
  const env = {...process.env,DATABASE_URL:targets[0].toString(),DIRECT_DATABASE_URL:targets[0].toString(),RESTORE_VERIFY_DATABASE_URL:targets[1].toString()};
  for (const key of secrets) delete env[key];
  const run = (overrides={},recover=true) => spawnSync(process.execPath,[...(recover?['--env-file='+keyFile]:[]),'--experimental-strip-types','scripts/verify-server-contact-recovery.mjs',path.join(directory,'manifest.json')],{env:{...env,...overrides},encoding:'utf8'});
  assert.notEqual(run({},false).status,0);
  stage = 'fresh-process key recovery';
  const recovered = run(); assert.equal(recovered.status,0,'Fresh-process recovered-key verification failed.');
  assert.equal(JSON.parse(recovered.stdout.trim()).manifest,report.manifest);
  assert.notEqual(run({SCHOOLDB_SERVER_CONTACT_KEYS:JSON.stringify({isolated_rehearsal:randomBytes(32).toString('base64')})}).status,0);
  assert.notEqual(run({SCHOOLDB_SERVER_CONTACT_LOOKUP_KEY:randomBytes(32).toString('base64')}).status,0);
  assert.notEqual(run({RESTORE_VERIFY_DATABASE_URL:targets[0].toString()}).status,0);
  stage = 'verify restored full-table preservation';
  sameSnapshot(await snapshot(restored,true),before);
  assert.equal((await restored.query('SELECT phase FROM "ServerContactEncryptionState"')).rows[0].phase,'MIGRATING');
  const result = {completedAt:new Date().toISOString(),elapsedSeconds:Math.round((Date.now()-started)/1000),models:report.models,tables:Object.fromEntries(Object.entries(before).map(([table,value])=>[table,value.records])),exactPreservation:true,encryptedDumpRestore:true,freshProcessRecoveredKeys:true,missingWrongKeysRejected:true,sourceTargetReuseRejected:true,phase:'MIGRATING',productionKeysUsed:false,productionMutated:false,externalSecurityApproval:false};
  await fs.writeFile(path.join(directory,'result.json'),JSON.stringify(result,null,2),{mode:0o600});
  console.log(JSON.stringify(result));
} catch {
  console.error('Isolated rehearsal stopped at '+stage+'; raw records, credentials and errors suppressed. Production was not a mutation target.');
  process.exitCode=1;
} finally {
  await raw?.$disconnect(); await migrated?.end(); await restored?.end();
  for (const name of created) await admin.query('DROP DATABASE '+quote(name)+' WITH (FORCE)');
  await admin.end();
  await fs.rm(path.join(directory,'rehearsal-recovered.env'),{force:true});
}
