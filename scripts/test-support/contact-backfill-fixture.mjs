import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function verifyContactBackfill({prisma, principal, staff, school, other, deviceId, key, student, year, klass}) {
  const route=await import('../../src/app/api/v1/vault/contact-backfill/route.ts');
  const {runContactBackfill}=await import('../../src/features/privacy/contact-backfill-client.ts');
  const {SCHOOL_CONTACT_INVENTORY}=await import('../../src/features/privacy/contact-inventory-core.ts');
  const {readMigrationReadiness}=await import('../../src/features/privacy/migration-readiness.service.ts');
  const {Prisma}=await import('../../src/generated/prisma/client.ts');
  const {encryptContactPayload}=await import('../../src/features/privacy/vault-crypto.ts');
  const id=()=>randomUUID();
  const fields=type=>SCHOOL_CONTACT_INVENTORY.find(row=>row.table===type).fields;
  const payload=type=>Object.fromEntries(fields(type).map((field,index)=>[field,index===0?'  0000000000  ':index===1?'':null]));
  const seeds=Array.from({length:2000},(_,i)=>({id:id(),schoolId:school.id,admissionNo:'backfill-'+i,gender:'MALE',dob:new Date('2012-01-01'),...payload('Student')}));
  await prisma.student.createMany({data:seeds});
  await prisma.teacher.create({data:{schoolId:school.id,employeeId:id(),fullName:'Synthetic',gender:'MALE',...payload('Teacher')}});
  await prisma.admissionApplication.create({data:{schoolId:school.id,academicYearId:year.id,applyingClassId:klass.id,applicationNo:id(),studentName:'Synthetic',gender:'MALE',dob:new Date('2012-01-01'),...payload('AdmissionApplication')}});
  await prisma.admissionEnquiry.create({data:{schoolId:school.id,academicYearId:year.id,classId:klass.id,studentName:'Synthetic',parentName:'Synthetic',source:'TEST',...payload('AdmissionEnquiry')}});
  await prisma.transportVehicle.create({data:{schoolId:school.id,registrationNo:id(),capacity:1,driverName:'Synthetic',...payload('TransportVehicle')}});
  await prisma.studentHealthRecord.create({data:{schoolId:school.id,studentId:student.id,updatedBy:principal.userId,...payload('StudentHealthRecord')}});
  await prisma.pickupAuthorization.create({data:{schoolId:school.id,studentId:student.id,authorizedName:'Synthetic',relationship:'Synthetic',validFrom:new Date(),pickupCode:id().slice(0,20),approvedBy:principal.userId,...payload('PickupAuthorization')}});
  await prisma.visitorLog.create({data:{schoolId:school.id,visitorName:'Synthetic',purpose:'Synthetic',gatePassCode:id().slice(0,20),recordedBy:principal.userId,...payload('VisitorLog')}});
  await prisma.supportTicket.create({data:{schoolId:school.id,ticketNo:id(),subject:'Synthetic',description:'Synthetic',type:'GENERAL',...payload('SupportTicket')}});
  const campaign=await prisma.whatsappCampaign.create({data:{schoolId:school.id,title:'Synthetic',message:'Synthetic',templateName:'TEST',targetType:'TEST',targetLabel:'TEST',createdBy:principal.userId}});
  await prisma.whatsappRecipient.create({data:{schoolId:school.id,campaignId:campaign.id,...payload('WhatsappRecipient')}});
  const outsider=await prisma.student.create({data:{schoolId:other.id,admissionNo:id(),gender:'MALE',dob:new Date('2012-01-01'),phone:'9000000099'}});
  const headers={'Content-Type':'application/json','x-vault-device-id':deviceId};
  async function get(type,after='',sourceId){
    const response=await route.GET(new Request('http://localhost/api/v1/vault/contact-backfill?'+new URLSearchParams({type,after,...(sourceId?{sourceId}:{})}),{headers}));
    return {status:response.status,body:await response.json(),cache:response.headers.get('Cache-Control')};
  }
  async function write(body){
    const response=await route.POST(new Request('http://localhost/api/v1/vault/contact-backfill',{method:'POST',headers,body:JSON.stringify(body)}));
    return {status:response.status,body:await response.json()};
  }
  const transport={page:async(...args)=>{const result=await get(...args);assert.equal(result.status,200);assert.equal(result.cache,'private, no-store');return result.body.data;},write:async body=>{const result=await write(body);assert.equal(result.status,200,JSON.stringify(result.body));return result.body.data;}};
  async function snapshot(){
    const result=[];
    for(const entry of SCHOOL_CONTACT_INVENTORY)result.push(await prisma.$queryRaw(Prisma.sql`SELECT * FROM ${Prisma.raw('"'+entry.table+'"')} WHERE "schoolId"=${school.id} ORDER BY id`));
    return result;
  }
  const originals=await snapshot();
  globalThis.__contactFlowActor=principal;
  const previousEnabled=process.env.SCHOOLDB_CONTACT_BACKFILL_ENABLED, previousSchools=process.env.SCHOOLDB_CONTACT_BACKFILL_SCHOOL_IDS;
  try {
    process.env.SCHOOLDB_CONTACT_BACKFILL_ENABLED='false';
    assert.equal((await get('Student')).status,404);
    process.env.SCHOOLDB_CONTACT_BACKFILL_ENABLED='true';process.env.SCHOOLDB_CONTACT_BACKFILL_SCHOOL_IDS=other.id;
    assert.equal((await get('Student')).status,404);
    process.env.SCHOOLDB_CONTACT_BACKFILL_SCHOOL_IDS=school.id;
    assert.equal((await get('Student','',outsider.id)).status,404);
    globalThis.__contactFlowActor=staff;assert.equal((await get('Student')).status,403);globalThis.__contactFlowActor=principal;
    const wrongDevice=headers['x-vault-device-id'];headers['x-vault-device-id']=id();assert.equal((await get('Student')).status,403);headers['x-vault-device-id']=wrongDevice;
    const fresh=(await get('Student','',seeds[0].id)).body.data.records[0];
    const encrypted=await encryptContactPayload({key,schoolId:school.id,recordId:fresh.recordId,keyVersion:1,payload:fresh.payload});
    const input={action:'copy',type:'Student',sourceId:fresh.sourceId,sourceUpdatedAt:fresh.sourceUpdatedAt,id:fresh.recordId,keyVersion:1,ciphertext:encrypted.ciphertext,nonce:encrypted.nonce};
    assert.equal((await write({...input,sourceUpdatedAt:new Date(0).toISOString()})).status,409);
    assert.equal((await write({...input,deletePlaintext:true})).status,400);
    assert.equal((await write(input)).status,200);assert.equal((await write(input)).status,200);
    assert.equal((await write({...input,id:id()})).status,409);
    // The pre-existing Vault value intentionally differs from the ordinary field.
    // It must survive every run and be counted as a conflict.
    const prior=await prisma.encryptedStudentData.findUnique({where:{schoolId_studentId_category:{schoolId:school.id,studentId:student.id,category:'CONTACT'}}});
    const aborted=new AbortController();
    await assert.rejects(runContactBackfill({key,schoolId:school.id,keyVersion:1,transport,signal:aborted.signal,onProgress:progress=>{if(progress.checked===13)aborted.abort();}}),e=>e.name==='AbortError');
    const options={key,schoolId:school.id,keyVersion:1,transport,signal:new AbortController().signal,onProgress:()=>{}};
    const result=await runContactBackfill(options);
    assert.equal(result.checked,2010);assert.equal(result.conflicts,1);
    assert.deepEqual(await snapshot(),originals);
    assert.equal((await prisma.encryptedStudentData.findUnique({where:{id:prior.id}})).ciphertext,prior.ciphertext);
    assert.equal(await prisma.encryptedStudentData.count({where:{schoolId:other.id}}),0);
    assert.equal(await prisma.encryptedModuleContact.count({where:{schoolId:school.id}}),9);
    const before=await prisma.encryptedStudentData.count({where:{schoolId:school.id}});
    const rerun=await runContactBackfill(options);assert.equal(rerun.copied,0);assert.equal(rerun.conflicts,1);
    assert.equal(await prisma.encryptedStudentData.count({where:{schoolId:school.id}}),before);
    let report=await prisma.$transaction(tx=>readMigrationReadiness(tx,school.id));
    assert.equal(report.coverage.total,2010);assert.equal(report.coverage.matched,2009);assert.equal(report.coverage.failed,1);assert.equal(report.cutoverReady,false);
    const rollout=await import('../../src/features/privacy/privacy-rollout.service.ts');
    assert.equal((await rollout.privacyRolloutSnapshot(principal)).readiness.encryptedCopiesReconciled,false);
    // Explicit synthetic Principal edit (separate from migration) resolves the
    // deliberate conflict, proving that MATCH receipts really permit this one
    // reconciliation gate; external release gates must remain false.
    const studentRoute=await import('../../src/app/api/v1/vault/students/[id]/contact/route.ts');
    const studentContext={params:Promise.resolve({id:student.id})};
    const originalPayload=(await get('Student','',student.id)).body.data.records[0];
    const matching=await encryptContactPayload({key,schoolId:school.id,recordId:prior.id,keyVersion:1,payload:originalPayload.payload});
    const matchedSave=await studentRoute.PUT(new Request('http://localhost/contact',{method:'PUT',headers,body:JSON.stringify({...matching,expectedUpdatedAt:prior.updatedAt.toISOString()})}),studentContext);
    assert.equal(matchedSave.status,200);
    const matchedRecord=(await get('Student','',student.id)).body.data.records[0];
    assert.equal((await write({action:'review',type:'Student',sourceId:student.id,id:prior.id,keyVersion:1,sourceUpdatedAt:matchedRecord.sourceUpdatedAt,recordUpdatedAt:matchedRecord.copy.updatedAt,outcome:'MATCH'})).status,200);
    const ready=(await rollout.privacyRolloutSnapshot(principal)).readiness;
    assert.equal(ready.encryptedCopiesReconciled,true);assert.equal(ready.independentSecurityReviewVerified,false);
    const {decryptContactPayload:restorePayload}=await import('../../src/features/privacy/vault-crypto.ts');
    const previousValue=await restorePayload({key,schoolId:school.id,recordId:prior.id,keyVersion:1,...prior});
    const restore=await encryptContactPayload({key,schoolId:school.id,recordId:prior.id,keyVersion:1,payload:previousValue});
    const restored=await studentRoute.PUT(new Request('http://localhost/contact',{method:'PUT',headers,body:JSON.stringify({...restore,expectedUpdatedAt:matchedRecord.copy.updatedAt})}),studentContext);assert.equal(restored.status,200);
    assert.equal((await rollout.privacyRolloutSnapshot(principal)).readiness.encryptedCopiesReconciled,false);
    const moduleRoute=await import('../../src/app/api/v1/vault/module-record/route.ts');
    const moduleCrypto=await import('../../src/features/privacy/module-contact-crypto.ts');
    const {MODULE_CONTACT_TYPES,moduleContactFields}=await import('../../src/features/privacy/module-contact-core.ts');
    async function moduleRead(type,sourceId){const response=await moduleRoute.GET(new Request('http://localhost/api/v1/vault/module-record?'+new URLSearchParams({type,...(sourceId?{sourceId}:{})}),{headers}));return{status:response.status,body:await response.json(),cache:response.headers.get('Cache-Control')};}
    async function moduleSave(value){const response=await moduleRoute.PUT(new Request('http://localhost/api/v1/vault/module-record',{method:'PUT',headers,body:JSON.stringify(value)}));return{status:response.status,body:await response.json()};}
    for(const type of MODULE_CONTACT_TYPES){
      const page=await moduleRead(type);assert.equal(page.status,200);assert.equal(page.cache,'private, no-store');
      const sourceId=page.body.data.records[0].id;
      const loaded=await moduleRead(type,sourceId);assert.equal(loaded.status,200);
      const record=loaded.body.data;
      const scope={schoolId:school.id,type,sourceId,recordId:record.id,keyVersion:1};
      const original=await moduleCrypto.decryptModuleContact(key,scope,record);
      const field=moduleContactFields(type)[0];const revised={...original,[field]:'  Encrypted-only edit  '};
      const encrypted=await moduleCrypto.encryptModuleContact(key,scope,revised);
      const input={type,sourceId,id:record.id,keyVersion:1,expectedUpdatedAt:record.updatedAt,...encrypted};
      const saved=await moduleSave(input);assert.equal(saved.status,200);
      assert.equal((await moduleSave(input)).status,409);
      const readback=(await moduleRead(type,sourceId)).body.data;
      assert.deepEqual(await moduleCrypto.decryptModuleContact(key,scope,readback),revised);
      if(type==='Teacher'){
        await prisma.teacher.update({where:{id:sourceId},data:Object.fromEntries(moduleContactFields(type).map(field=>[field,null]))});
        const withoutPlaintext=(await moduleRead(type,sourceId)).body.data;
        assert.deepEqual(await moduleCrypto.decryptModuleContact(key,scope,withoutPlaintext),revised);
      }
      globalThis.__contactFlowActor=staff;assert.equal((await moduleRead(type,sourceId)).status,403);globalThis.__contactFlowActor=principal;
      globalThis.__contactFlowActor={...principal,schoolId:other.id};assert.ok([401,403].includes((await moduleRead(type,sourceId)).status));globalThis.__contactFlowActor=principal;
    }
    assert.equal((await rollout.privacyRolloutSnapshot(principal)).readiness.encryptedCopiesReconciled,false);
    console.log('Encrypted module workspace: all 9 modules read/edit/readback, stale-update rejection, staff/school rejection, and Teacher reads with all original contact columns null passed.');
    await prisma.student.update({where:{id:seeds[0].id},data:{phone:'Changed after migration'}});
    report=await prisma.$transaction(tx=>readMigrationReadiness(tx,school.id));assert.ok(report.coverage.stale>=1);
    // Actual persisted migration output is decryptable by the normal web reader.
    const persisted=(await get('Student','',seeds[1].id)).body.data.records[0];
    const {decryptContactPayload}=await import('../../src/features/privacy/vault-crypto.ts');
    assert.deepEqual(await decryptContactPayload({key,schoolId:school.id,recordId:persisted.copy.id,keyVersion:1,...persisted.copy}),persisted.payload);
    console.log('Contact backfill: 2,000 students + 9 modules, pause/resume, rerun, exact originals, conflict preservation, stale detection, role/device/school gates and stored readback passed.');
  } finally {
    if(previousEnabled===undefined)delete process.env.SCHOOLDB_CONTACT_BACKFILL_ENABLED;else process.env.SCHOOLDB_CONTACT_BACKFILL_ENABLED=previousEnabled;
    if(previousSchools===undefined)delete process.env.SCHOOLDB_CONTACT_BACKFILL_SCHOOL_IDS;else process.env.SCHOOLDB_CONTACT_BACKFILL_SCHOOL_IDS=previousSchools;
  }
}
