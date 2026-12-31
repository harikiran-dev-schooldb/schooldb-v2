// Synthetic cross-platform compatibility fixture. No database, network or persisted private key.
import fs from 'node:fs/promises';
import { encryptContactDelivery } from '../src/features/contact-access/delivery-crypto.ts';
const [inputPath, outputPath] = process.argv.slice(2);
const { publicKeyJwk, binding, migration = false } = JSON.parse(await fs.readFile(inputPath, 'utf8'));
let value = 'Synthetic contact fixture';
if (migration) {
  const {runContactBackfill}=await import('../src/features/privacy/contact-backfill-client.ts');
  const {generateContactVaultKey,decryptContactPayload}=await import('../src/features/privacy/vault-crypto.ts');
  const key=await generateContactVaultKey();
  const {randomUUID}=await import('node:crypto');
  const row={sourceId:binding.studentId,sourceUpdatedAt:new Date().toISOString(),recordId:randomUUID(),payload:{fatherPhone:'  +91 0000000000  ',address:'',city:'విజయవాడ'},copy:null};
  const transport={
    page:async(type)=>({schoolId:binding.schoolId,keyVersion:binding.keyVersion,type,records:type==='Student'?[row]:[],nextCursor:null}),
    write:async(input)=>{
      if(input.action==='copy')row.copy={id:input.id,ciphertext:input.ciphertext,nonce:input.nonce,keyVersion:input.keyVersion,updatedAt:new Date().toISOString(),formatVersion:1,algorithm:'AES-256-GCM'};
      else if(input.outcome!=='MATCH')throw new Error('Migration comparison failed.');
    },
  };
  await runContactBackfill({key,schoolId:binding.schoolId,keyVersion:binding.keyVersion,transport,signal:new AbortController().signal,onProgress:()=>{}});
  const restored=await decryptContactPayload({key,schoolId:binding.schoolId,recordId:row.copy.id,keyVersion:binding.keyVersion,...row.copy});
  value=restored[binding.field];
}
await fs.writeFile(outputPath, JSON.stringify({ binding, ...await encryptContactDelivery({ publicKeyJwk, binding, value }) }));
