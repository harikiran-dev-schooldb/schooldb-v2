import 'dotenv/config';
import fs from 'node:fs/promises';
import {PrismaClient} from '../src/generated/prisma/client.ts';
import {PrismaPg} from '@prisma/adapter-pg';
import {prepareServerContactMigration,migrateServerContactBatch,verifyServerContactMigration,enforceServerContactStorage,SERVER_CONTACT_MODELS} from '../src/features/privacy/server-contact-migration.ts';

// This tool never generates keys and never prints contact values or raw errors.
const operation=process.argv[2];
if(!['prepare','migrate','verify','enforce'].includes(operation))throw new Error('Usage: node --experimental-strip-types scripts/migrate-server-contacts.mjs prepare|migrate|verify|enforce [verification-file]');
const connection=process.env.DIRECT_DATABASE_URL||process.env.DATABASE_URL;
const url=new URL(connection||'postgresql://invalid');
const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
if(!local&&process.env.SCHOOLDB_SERVER_CONTACT_MIGRATION_APPROVED!=='true')throw new Error('Remote contact migration requires an explicitly reviewed maintenance approval. Production has not been changed.');
if(!local&&process.env.SCHOOLDB_SERVER_CONTACT_MIGRATION_TARGET!==url.hostname+url.pathname)throw new Error('The approved contact migration target must exactly match this database host/name. No changes made.');
const db=new PrismaClient({adapter:new PrismaPg({connectionString:connection})});
try{
  if(operation==='prepare')console.log(JSON.stringify(await prepareServerContactMigration(db)));
  if(operation==='migrate')for(const model of SERVER_CONTACT_MODELS){let after='';do{const batch=await migrateServerContactBatch(db,model,after);console.log(JSON.stringify(batch));after=batch.nextCursor||'';}while(after);}
  if(operation==='verify')console.log(JSON.stringify(await verifyServerContactMigration(db),null,2));
  if(operation==='enforce'){
    if(!process.argv[3])throw new Error('Provide a reviewed verification/evidence JSON file.');
    const input=JSON.parse(await fs.readFile(process.argv[3],'utf8'));
    console.log(JSON.stringify(await enforceServerContactStorage(db,input.manifest,input.evidence),null,2));
  }
}catch{console.error('Contact migration stopped. Values/keys were not logged. Retain all keys and backups, keep the contact-write fence, and resolve the failed preflight or verification before resuming.');process.exitCode=1;}
finally{await db.$disconnect();}
