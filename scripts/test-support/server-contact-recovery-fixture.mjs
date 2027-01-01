import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import pg from 'pg';

// Test-only PostgreSQL backup/restore with ephemeral keys. Never production
// custody evidence. The parent fixture already restricts the source to local CI.
export async function verifySyntheticContactRecovery({admin,target,report,root}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(),'schooldb-contact-recovery-'));
  const name = 'schooldb_contact_restore_'+randomBytes(6).toString('hex');
  const restored = new URL(target); restored.pathname='/'+name;
  let restoredClient,created=false;
  const secretNames=['SCHOOLDB_SERVER_CONTACT_ACTIVE_KEY','SCHOOLDB_SERVER_CONTACT_KEYS','SCHOOLDB_SERVER_CONTACT_LOOKUP_KEY'];
  const cleanEnv={...process.env,RESTORE_VERIFY_DATABASE_URL:restored.toString()};
  for(const key of secretNames)delete cleanEnv[key];
  const manifestFile=path.join(directory,'manifest.json'),keyFile=path.join(directory,'synthetic-recovered.env');
  const cli=path.join(root,'scripts/verify-server-contact-recovery.mjs');
  const run=(environment,args=[])=>spawnSync(process.execPath,[...args,'--experimental-strip-types',cli,manifestFile],{env:environment,encoding:'utf8',stdio:'pipe'});
  try {
    await fs.writeFile(manifestFile,JSON.stringify({manifest:report.manifest}),{mode:0o600,flag:'wx'});
    await fs.writeFile(keyFile,secretNames.map(key=>`${key}='${process.env[key]}'`).join('\n')+'\n',{mode:0o600,flag:'wx'});
    const source=new URL(target),container=process.env.POSTGRES_CONTAINER;
    const postgresEnv={...process.env,PGPASSWORD:decodeURIComponent(source.password)};
    const connectionArgs=['--host','127.0.0.1','--port',container?'5432':source.port||'5432','--username',decodeURIComponent(source.username)];
    const dumpArgs=[...connectionArgs,'--format=custom','--dbname',decodeURIComponent(source.pathname.slice(1))];
    const dump=container?execFileSync('docker',['exec','-e','PGPASSWORD',container,'pg_dump',...dumpArgs],{env:postgresEnv,stdio:'pipe',maxBuffer:128*1024*1024}):execFileSync(process.env.PG_DUMP_BIN||'pg_dump',dumpArgs,{env:postgresEnv,stdio:'pipe',maxBuffer:128*1024*1024});
    const backup=path.join(directory,'encrypted.dump');await fs.writeFile(backup,dump,{mode:0o600,flag:'wx'});
    await admin.query('CREATE DATABASE "'+name+'"');created=true;
    const restoreArgs=[...connectionArgs,'--exit-on-error','--dbname',name];
    if(container)execFileSync('docker',['exec','-i','-e','PGPASSWORD',container,'pg_restore',...restoreArgs],{env:postgresEnv,input:await fs.readFile(backup),stdio:'pipe'});
    else execFileSync(process.env.PG_RESTORE_BIN||'pg_restore',restoreArgs,{env:postgresEnv,input:await fs.readFile(backup),stdio:'pipe'});
    // New Node processes have no inherited data/lookup keys. Only the backup
    // key file recovers the encrypted records; source process memory is unused.
    assert.notEqual(run(cleanEnv).status,0);
    const recovered=run(cleanEnv,['--env-file='+keyFile]);
    assert.equal(recovered.status,0,'Fresh-process recovery must verify the encrypted dump with the recovered keys.');
    const verified=JSON.parse(recovered.stdout.trim());
    assert.equal(verified.manifest,report.manifest);assert.deepEqual(verified.models,report.models);
    assert.equal(verified.recoveryVerified,true);
    const wrongLookup={...cleanEnv,SCHOOLDB_SERVER_CONTACT_LOOKUP_KEY:randomBytes(32).toString('base64')};
    assert.notEqual(run(wrongLookup,['--env-file='+keyFile]).status,0);
    const wrongData={...cleanEnv,SCHOOLDB_SERVER_CONTACT_KEYS:JSON.stringify({[report.activeKeyId]:randomBytes(32).toString('base64')})};
    assert.notEqual(run(wrongData,['--env-file='+keyFile]).status,0);
    await fs.writeFile(manifestFile,JSON.stringify({manifest:'0'.repeat(64)}));
    assert.notEqual(run(cleanEnv,['--env-file='+keyFile]).status,0);
    restoredClient=new pg.Client({connectionString:restored.toString()});await restoredClient.connect();
    const state=await restoredClient.query('SELECT phase FROM "ServerContactEncryptionState" WHERE id=$1',['contacts']);
    assert.equal(state.rows[0].phase,'ENFORCED');
    await fs.writeFile(manifestFile,JSON.stringify({manifest:report.manifest}));
    const sourceUrl={...cleanEnv,RESTORE_VERIFY_DATABASE_URL:target.toString()};
    assert.notEqual(run(sourceUrl,['--env-file='+keyFile]).status,0);
    console.log('Synthetic encrypted pg_dump/pg_restore and independent-process key recovery passed; missing/wrong keys, wrong manifests and source-target reuse rejected. Restored enforcement remained unchanged. This is not production key custody evidence.');
  } catch {
    throw new Error('Synthetic contact backup/recovery failed; raw database errors and key material suppressed.');
  } finally {
    await restoredClient?.end();
    if(created)await admin.query('DROP DATABASE "'+name+'" WITH (FORCE)');
    await fs.rm(directory,{recursive:true,force:true});
  }
}
