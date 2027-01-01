// Local synthetic UI harness. Never imported by the app or used for real auth.
// Renders the actual component/coordinator with browser WebCrypto/IndexedDB;
// only HTTP responses are simulated. No database or external API access.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const root=path.resolve(import.meta.dirname,'../..');
const directory=await fs.mkdtemp(path.join(os.tmpdir(),'schooldb-backfill-ui-'));
const source=name=>JSON.stringify(path.join(root,'src',name));
await fs.writeFile(path.join(directory,'typescript-loader.cjs'),`const ts=require(${JSON.stringify(path.join(root,'node_modules/typescript'))}); module.exports=function(source){return ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;};`);
await fs.writeFile(path.join(directory,'entry.tsx'),`
import React from 'react';import {createRoot} from 'react-dom/client';
import {ContactBackfillPanel} from ${source('features/privacy/ContactBackfillPanel.tsx')};
import {ModuleContactVault} from ${source('features/privacy/ModuleContactVault.tsx')};
import {ServerContactStorageCard} from ${source('features/privacy/ServerContactStorageCard.tsx')};
import {CONTACT_BACKFILL_TYPES} from ${source('features/privacy/contact-backfill-core.ts')};
import {generateDeviceKeyPair,generateContactVaultKey,wrapVaultKeyForDevice} from ${source('features/privacy/vault-crypto.ts')};
import {loadDeviceKeyPair,storeDeviceKeyPair} from ${source('features/privacy/vault-device-store.ts')};
async function main(){
const deviceId='synthetic-device';
localStorage.setItem('schooldb-vault-device:synthetic',deviceId);
let wrappedKey=localStorage.getItem('synthetic-wrapped');
if(!await loadDeviceKeyPair(deviceId)||!wrappedKey){const pair=await generateDeviceKeyPair();await storeDeviceKeyPair(deviceId,pair);wrappedKey=await wrapVaultKeyForDevice(await generateContactVaultKey(),pair.publicKey);localStorage.setItem('synthetic-wrapped',wrappedKey);}
const rows=Object.fromEntries(CONTACT_BACKFILL_TYPES.map(type=>[type,Array.from({length:type==='Student'?30:type==='Teacher'?1:0},(_,i)=>({sourceId:type+'-'+i,sourceUpdatedAt:'2026-12-31T00:00:00.000Z',recordId:crypto.randomUUID(),payload:type==='Student'?{phone:'  0000000000  ',address:'',city:'విజయవాడ'}:{phone:'0000000000'},copy:null}))]));
const stored=JSON.parse(localStorage.getItem('synthetic-copies')||'{}');
for(const group of Object.values(rows))for(const row of group){const prior=stored[row.sourceId];if(prior){row.copy=prior.copy;row.recordId=prior.copy.id;}}
window.fetch=async(raw,options={})=>{
if(options.signal?.aborted)throw new DOMException('Aborted','AbortError');
const url=new URL(raw,location.origin);let data;
if(url.pathname==='/api/v1/vault/unlock')data={schoolId:'synthetic-school',keyVersion:1,wrappedKey};
else if(url.pathname==='/api/v1/vault/module-record'){
const type=options.method==='PUT'?JSON.parse(options.body).type:url.searchParams.get('type');
const sourceId=options.method==='PUT'?JSON.parse(options.body).sourceId:url.searchParams.get('sourceId');
if(!sourceId)data={schoolId:'synthetic-school',type,keyVersion:1,records:rows[type].map(row=>({id:row.sourceId})),nextCursor:null};
else{
const row=rows[type].find(row=>row.sourceId===sourceId);if(!row)throw new Error('Synthetic record missing');
if(options.method==='PUT'){
const input=JSON.parse(options.body);if((row.copy?.updatedAt||null)!==input.expectedUpdatedAt)return new Response(JSON.stringify({message:'Encrypted contact changed.'}),{status:409});
row.copy={id:input.id,ciphertext:input.ciphertext,nonce:input.nonce,keyVersion:1,formatVersion:1,algorithm:'AES-256-GCM',updatedAt:new Date().toISOString()};stored[sourceId]={copy:row.copy,matched:false};localStorage.setItem('synthetic-copies',JSON.stringify(stored));
}
data={schoolId:'synthetic-school',type,sourceId,keyVersion:1,id:row.copy?.id||row.recordId,ciphertext:row.copy?.ciphertext||null,nonce:row.copy?.nonce||null,formatVersion:1,updatedAt:row.copy?.updatedAt||null};
}
}
else if(url.pathname==='/api/v1/vault/contact-backfill'){
if(options.method==='POST'){
const input=JSON.parse(options.body);const row=rows[input.type].find(row=>row.sourceId===input.sourceId);
if(input.action==='copy'){if(row.copy)throw new Error('Fixture refused overwrite');row.copy={id:input.id,ciphertext:input.ciphertext,nonce:input.nonce,keyVersion:1,formatVersion:1,algorithm:'AES-256-GCM',updatedAt:new Date().toISOString()};}
stored[row.sourceId]={copy:row.copy,matched:input.action==='review'&&input.outcome==='MATCH'};localStorage.setItem('synthetic-copies',JSON.stringify(stored));data={id:input.id};
}else{const type=url.searchParams.get('type'),sourceId=url.searchParams.get('sourceId');const page=rows[type].filter(row=>sourceId?row.sourceId===sourceId:row.sourceId>(url.searchParams.get('after')||'')).sort((a,b)=>a.sourceId.localeCompare(b.sourceId));data={schoolId:'synthetic-school',keyVersion:1,type,records:page.slice(0,25),nextCursor:page.length>25?page[24].sourceId:null};}
}else if(url.pathname==='/api/v1/privacy-policy/migration-readiness'){
const report=CONTACT_BACKFILL_TYPES.map(type=>{const records=rows[type];const matched=records.filter(row=>stored[row.sourceId]?.matched).length;return{table:type,label:type,total:records.length,matched,missing:records.filter(row=>!row.copy).length,stale:0,failed:0,unverified:records.filter(row=>row.copy&&!stored[row.sourceId]?.matched).length};});
const coverage=report.reduce((total,row)=>{for(const field of ['total','matched','missing','stale','failed','unverified'])total[field]=(total[field]||0)+row[field];return total;},{});data={rows:report,coverage};
}else throw new Error('Synthetic UI cannot access this endpoint');
return new Response(JSON.stringify({data}),{status:200,headers:{'Content-Type':'application/json','Cache-Control':'private, no-store'}});
};
createRoot(document.getElementById('root')).render(<main><h1>Synthetic migration UI test</h1><p>Test contacts only · simulated API · actual browser encryption and component</p><ServerContactStorageCard health={{defaultMode:'SERVER_MANAGED',configured:true,phase:'ENFORCED',active:true,writesPaused:false}}/><ContactBackfillPanel schoolSlug='synthetic'/><ModuleContactVault schoolId='synthetic-school' schoolSlug='synthetic'/></main>);
}main();
`);
const {webpack}=require('next/dist/compiled/webpack/webpack');
await new Promise((resolve,reject)=>webpack({mode:'development',devtool:false,entry:path.join(directory,'entry.tsx'),output:{path:directory,filename:'bundle.js'},resolve:{extensions:['.tsx','.ts','.js'],modules:[path.join(root,'node_modules'),'node_modules'],alias:{'@':path.join(root,'src')}},module:{rules:[{test:/\.tsx?$/,use:path.join(directory,'typescript-loader.cjs')}]}},(error,stats)=>error||stats.hasErrors()?reject(error||new Error(stats.toString({all:false,errors:true}))):resolve()));
const html='<!doctype html><html><head><meta charset="utf-8"><title>SchoolDB synthetic migration verification</title><style>body{font:16px system-ui;background:#f5f6fa;color:#172033;margin:3rem}main{max-width:1000px;margin:auto}button{padding:12px;margin:8px;border-radius:10px;cursor:pointer}button:disabled{opacity:.4}table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #ddd}label{display:block;margin:20px 0}[data-slot=card]{background:white;border:1px solid #ddd;padding:24px;border-radius:16px}[role=status]{padding:12px;background:#eef2ff}p{line-height:1.6}</style></head><body><div id="root"></div><script src="/bundle.js"></script></body></html>';
const server=http.createServer(async(req,res)=>{res.setHeader('Cache-Control','no-store');if(req.url==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(await fs.readFile(path.join(directory,'bundle.js')));}else{res.setHeader('Content-Type','text/html');res.end(html);}});
server.listen(55440,'127.0.0.1',()=>console.log('Synthetic contact migration UI: http://127.0.0.1:55440'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
