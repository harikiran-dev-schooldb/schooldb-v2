import {randomBytes} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
const [output,id='key1']=process.argv.slice(2);
if(!output||!/^[A-Za-z0-9_-]{1,40}$/.test(id))throw new Error('Usage: node scripts/create-server-contact-keys.mjs /private/path/outside/repository.env [key-id]');
const requested=path.resolve(output),root=await fs.realpath(path.resolve(import.meta.dirname,'..'));
const parent=await fs.realpath(path.dirname(requested));
const target=path.join(parent,path.basename(requested));
if(target===root||target.startsWith(root+path.sep))throw new Error('Encryption key material must be written outside the repository.');
for(let directory=parent;;directory=path.dirname(directory)){
  if(await fs.stat(path.join(directory,'.git')).then(()=>true,()=>false))throw new Error('Do not create key material inside a Git working tree.');
  if(path.dirname(directory)===directory)break;
}
const file=await fs.open(target,'wx',0o600);
try{
  await file.writeFile(`SCHOOLDB_SERVER_CONTACT_ACTIVE_KEY=${id}\nSCHOOLDB_SERVER_CONTACT_KEYS='${JSON.stringify({[id]:randomBytes(32).toString('base64')})}'\nSCHOOLDB_SERVER_CONTACT_LOOKUP_KEY=${randomBytes(32).toString('base64')}\n`);
}finally{await file.close();}
console.log('Independent key material written to the requested private file. Values were not printed. Import through your secret manager and verify protected recovery copies before any migration.');
