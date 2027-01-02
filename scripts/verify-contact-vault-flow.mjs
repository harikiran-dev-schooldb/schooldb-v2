import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { registerContactFlowFixtures } from './test-support/contact-flow-loader.mjs';

// Refuse remote or non-disposable databases. Fixtures use real services/schema,
// with only authenticated test identity, notification transport and rate-limit storage replaced.
const url = new URL(process.env.DATABASE_URL ?? '');
if(process.env.CI!=='true' || !['127.0.0.1','localhost'].includes(url.hostname) || url.pathname!=='/schooldb')throw new Error('Requires disposable local CI PostgreSQL.');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
registerContactFlowFixtures(root);
const {prisma}=await import('../src/lib/prisma.ts');
const access=await import('../src/features/contact-access/service.ts');
const vault=await import('../src/features/privacy/vault.service.ts');
const delivery=await import('../src/features/contact-access/delivery.service.ts');
const changes=await import('../src/features/contact-access/change.service.ts');
const crypto=await import('../src/features/privacy/vault-crypto.ts');
const transport=await import('../src/features/contact-access/delivery-crypto.ts');
const proposal=await import('../src/features/contact-access/change-crypto.ts');
const {sensitiveSessionFingerprint}=await import('../src/lib/sensitive-session-core.ts');
const contactRoute=await import('../src/app/api/v1/vault/students/[id]/contact/route.ts');
const {requireCurrentVaultDevice}=await import('../src/features/privacy/vault-authorization.ts');
const id=()=>randomUUID();
let checks=0;
async function deny(operation,status){await assert.rejects(operation,e=>status?e.status===status:true);checks++;}
try {
  const school=await prisma.school.create({data:{name:'Synthetic Contact Flow',slug:'contact-fixture-'+id()}});
  const other=await prisma.school.create({data:{name:'Other Synthetic School',slug:'contact-fixture-'+id()}});
  async function actor(role,designation=null,isPrivacyAuthority=false){
    const user=await prisma.user.create({data:{clerkUserId:'fixture-'+id(),email:id()+'@example.invalid'}});
    const member=await prisma.membership.create({data:{userId:user.id,schoolId:school.id,role,designation,isPrivacyAuthority},include:{user:true,school:true}});
    await prisma.authenticationEvent.create({data:{schoolId:school.id,userId:user.id,method:'EMAIL_OTP',sessionFingerprint:sensitiveSessionFingerprint(school.id,'synthetic-session'),expiresAt:new Date(Date.now()+600_000)}});
    return member;
  }
  const principal=await actor('SCHOOL_ADMIN','Principal',true), staff=await actor('RECEPTIONIST');
  const syllabus=await prisma.syllabus.create({data:{schoolId:school.id,name:'Synthetic'}});
  const branch=await prisma.academicBranch.create({data:{schoolId:school.id,syllabusId:syllabus.id,name:'Synthetic'}});
  const klass=await prisma.class.create({data:{schoolId:school.id,branchId:branch.id,name:'Synthetic'}});
  const section=await prisma.section.create({data:{classId:klass.id,name:'A'}});
  const year=await prisma.academicYear.create({data:{schoolId:school.id,name:'Synthetic',startDate:new Date('2026-01-01'),endDate:new Date('2027-01-01'),active:true}});
  const student=await prisma.student.create({data:{schoolId:school.id,admissionNo:id(),gender:'MALE',dob:new Date('2012-01-01'),phone:'9000000001'}});
  await prisma.studentEnrollment.create({data:{schoolId:school.id,studentId:student.id,academicYearId:year.id,classId:klass.id,sectionId:section.id}});
  globalThis.__contactFlowActor=staff;
  const request=await access.requestContactAccess({scope:'SCHOOL_WIDE',classIds:[],sectionIds:[],purpose:'Synthetic attendance follow-up'});
  await deny(()=>access.approveContactAccess(request.id,{scope:'SCHOOL_WIDE',classIds:[],sectionIds:[],expiresAt:null}),403);
  globalThis.__contactFlowActor=principal;
  const grant=await access.approveContactAccess(request.id,{scope:'SCHOOL_WIDE',classIds:[],sectionIds:[],expiresAt:new Date(Date.now()+3600_000).toISOString()});
  globalThis.__contactFlowActor=staff;
  assert.equal((await access.revealLegacyContact({studentId:student.id,field:'phone',reason:'ATTENDANCE'})).phone,'9000000001');checks++;
  globalThis.__contactFlowActor=principal;
  const deviceKeys=await crypto.generateDeviceKeyPair(), key=await crypto.generateContactVaultKey();
  const jwk=await globalThis.crypto.subtle.exportKey('jwk',deviceKeys.publicKey);
  const verifier=await crypto.vaultKeyVerifier(key);
  const recovery=await Promise.all(['Copy A','Copy B'].map(label=>crypto.createRecoveryEnvelope(key,label)));
  const initialized=await vault.activateContactVault(principal,{keyVerifier:verifier,device:{name:'Synthetic browser',platform:'WEB',publicKeyJwk:jwk,publicKeyFingerprint:await crypto.publicKeyFingerprint(jwk),wrappedKey:await crypto.wrapVaultKeyForDevice(key,deviceKeys.publicKey)},recoveryEnvelopes:recovery.map(x=>x.envelope)});
  for(let i=0;i<2;i++)await vault.verifyRecoveryEnvelope(principal,{recoveryEnvelopeId:initialized.recovery[i].id,keyVerifier:verifier,proof:await crypto.recoveryEnvelopeProof(recovery[i].code,recovery[i].envelope)});
  assert.equal((await prisma.schoolVault.findUnique({where:{schoolId:school.id}})).status,'ACTIVE');checks++;
  const headers={'Content-Type':'application/json','x-vault-device-id':initialized.deviceId};
  const ctx={params:Promise.resolve({id:student.id})};
  const first=await contactRoute.GET(new Request('http://localhost/contact',{headers}),ctx);
  const empty=(await first.json()).data;
  const encrypted=await crypto.encryptContactPayload({key,schoolId:school.id,recordId:empty.id,keyVersion:1,payload:{phone:'9000000002'}});
  async function save(input){const r=await contactRoute.PUT(new Request('http://localhost/contact',{method:'PUT',headers,body:JSON.stringify(input)}),ctx);return {response:r,body:await r.json()};}
  const saved=await save({...encrypted,expectedUpdatedAt:null});assert.equal(saved.response.status,200);checks++;
  const stale=await save({...encrypted,expectedUpdatedAt:null});assert.equal(stale.response.status,409);checks++;
  const row=await prisma.encryptedStudentData.findUnique({where:{schoolId_studentId_category:{schoolId:school.id,studentId:student.id,category:'CONTACT'}}});
  assert.equal(row.ciphertext,encrypted.ciphertext);
  assert.equal((await prisma.student.findUnique({where:{id:student.id}})).phone,'9000000001');checks++;
  const {verifyContactBackfill}=await import('./test-support/contact-backfill-fixture.mjs');
  await verifyContactBackfill({prisma,principal,staff,school,other,deviceId:initialized.deviceId,key,student,year,klass});
  const holdStudent=await prisma.student.create({data:{schoolId:school.id,admissionNo:id(),gender:'MALE',dob:new Date('2012-01-01'),phone:'9000000009'}});
  await prisma.studentEnrollment.create({data:{schoolId:school.id,studentId:holdStudent.id,academicYearId:year.id,classId:klass.id,sectionId:section.id}});
  globalThis.__contactFlowActor=staff;
  assert.equal((await access.revealLegacyContact({studentId:holdStudent.id,field:'phone',reason:'ATTENDANCE'})).phone,'9000000009');checks++;
  await prisma.schoolPrivacyRollout.upsert({where:{schoolId:school.id},create:{schoolId:school.id,state:'EMERGENCY_PROTECTION_HOLD'},update:{state:'EMERGENCY_PROTECTION_HOLD'}});
  await deny(()=>access.revealLegacyContact({studentId:holdStudent.id,field:'phone',reason:'ATTENDANCE'}),403);
  await assert.rejects(prisma.student.update({where:{id:holdStudent.id},data:{phone:'9000000010'}}));checks++;
  await prisma.privacyRolloutEvent.create({data:{schoolId:school.id,actorMembershipId:principal.id,fromState:'STANDARD_MODE',toState:'EMERGENCY_PROTECTION_HOLD',expectedVersion:1,reason:'Synthetic protective hold',readinessSnapshot:{},sessionFingerprint:sensitiveSessionFingerprint(school.id,'synthetic-session')}});
  await prisma.schoolPrivacyRollout.update({where:{schoolId:school.id},data:{state:'PRIVACY_PREPARATION'}});
  await deny(()=>access.revealLegacyContact({studentId:holdStudent.id,field:'phone',reason:'ATTENDANCE'}),403);
  await assert.rejects(prisma.student.update({where:{id:holdStudent.id},data:{phone:'9000000010'}}));checks++;
  assert.equal((await prisma.student.findUnique({where:{id:holdStudent.id}})).phone,'9000000009');checks++;
  globalThis.__contactFlowActor=staff;
  await deny(()=>access.revealLegacyContact({studentId:student.id,field:'phone',reason:'ATTENDANCE'}),403);
  const recipient=await transport.generateContactRecipientKeyPair();
  const identity=await transport.exportContactRecipientPublicKey(recipient.publicKey);
  const asked=await delivery.requestEncryptedContactDelivery({studentId:student.id,field:'phone',reason:'ATTENDANCE',publicKeyJwk:identity.jwk,publicKeyFingerprint:identity.fingerprint});
  globalThis.__contactFlowActor=principal;
  const pending=(await delivery.pendingEncryptedContactDeliveries(initialized.deviceId)).find(x=>x.requestId===asked.requestId);
  const binding={...pending.binding,expiresAt:transport.contactDeliveryExpiry()};
  await delivery.submitEncryptedContactDelivery(initialized.deviceId,{requestId:asked.requestId,keyVersion:1,expiresAt:binding.expiresAt,...await transport.encryptContactDelivery({publicKeyJwk:pending.publicKeyJwk,binding,value:'9000000002'})});
  globalThis.__contactFlowActor=staff;
  const received=await delivery.consumeEncryptedContactDelivery(asked.requestId);
  assert.equal(await transport.decryptContactDelivery({privateKey:recipient.privateKey,...received}),'9000000002');checks++;
  await deny(()=>delivery.consumeEncryptedContactDelivery(asked.requestId),404);
  assert.equal(await prisma.contactEncryptedDelivery.count({where:{requestId:asked.requestId}}),0);
  assert.equal((await prisma.contactRevealRequest.findUnique({where:{id:asked.requestId}})).status,'CONSUMED');checks++;
  const bootstrap=await changes.contactChangeBootstrap(student.id), changeId=id();
  const envelopes=await Promise.all(bootstrap.devices.map(async d=>({deviceId:d.id,...await proposal.encryptContactChange({publicKeyJwk:d.publicKeyJwk,binding:{requestId:changeId,schoolId:school.id,studentId:student.id,field:'phone',operation:'REPLACE',expectedRecordUpdatedAt:bootstrap.expectedRecordUpdatedAt,deviceId:d.id},value:'9000000003'})})));
  await changes.createContactChangeRequests([{id:changeId,studentId:student.id,field:'phone',operation:'REPLACE',reason:'Synthetic corrected contact',expectedRecordUpdatedAt:bootstrap.expectedRecordUpdatedAt,envelopes}]);
  globalThis.__contactFlowActor=principal;
  const proposed=(await changes.pendingContactChanges(initialized.deviceId)).find(x=>x.id===changeId);assert.ok(proposed);checks++;
  const updated=await crypto.encryptContactPayload({key,schoolId:school.id,recordId:row.id,keyVersion:1,payload:{phone:'9000000003'}});
  await changes.approveContactChange(initialized.deviceId,{requestId:changeId,decisionReason:'Synthetic verified correction',encrypted:{...updated,expectedUpdatedAt:bootstrap.expectedRecordUpdatedAt}});
  const result=await prisma.encryptedStudentData.findUnique({where:{id:row.id}});
  assert.equal((await crypto.decryptContactPayload({key,schoolId:school.id,recordId:row.id,keyVersion:1,...result})).phone,'9000000003');checks++;
  await deny(()=>changes.approveContactChange(initialized.deviceId,{requestId:changeId,decisionReason:'Synthetic repeated decision',encrypted:{...updated,expectedUpdatedAt:bootstrap.expectedRecordUpdatedAt}}),404);
  await prisma.$transaction(async tx=>{await requireCurrentVaultDevice(tx,principal,initialized.deviceId);});checks++;
  await deny(()=>vault.revokeVaultDevice(principal,initialized.deviceId),409);
  const secondKeys=await crypto.generateDeviceKeyPair();
  const secondJwk=await globalThis.crypto.subtle.exportKey('jwk',secondKeys.publicKey);
  const secondFingerprint=await crypto.publicKeyFingerprint(secondJwk);
  const second=await vault.requestVaultDevice(principal,{name:'Second synthetic browser',platform:'WEB',publicKeyJwk:secondJwk,publicKeyFingerprint:secondFingerprint});
  await vault.approveVaultDevice(principal,initialized.deviceId,second.deviceId,{keyVersion:1,publicKeyFingerprint:secondFingerprint,wrappedKey:await crypto.wrapVaultKeyForDevice(key,secondKeys.publicKey)});checks++;
  await vault.revokeVaultDevice(principal,initialized.deviceId);checks++;
  await deny(()=>prisma.$transaction(tx=>requireCurrentVaultDevice(tx,principal,initialized.deviceId)),403);
  await deny(()=>delivery.pendingEncryptedContactDeliveries(initialized.deviceId),403);
  const recoveredKey=await crypto.recoverVaultKey(recovery[0].code,recovery[0].envelope);
  const recoveredKeys=await crypto.generateDeviceKeyPair();
  const recoveredJwk=await globalThis.crypto.subtle.exportKey('jwk',recoveredKeys.publicKey);
  const replacement=await Promise.all(['Replacement A','Replacement B'].map(label=>crypto.createRecoveryEnvelope(recoveredKey,label)));
  const recovered=await vault.recoverVaultDevice(principal,{
    recoveryEnvelopeId:initialized.recovery[0].id,keyVersion:1,keyVerifier:verifier,
    proof:await crypto.recoveryEnvelopeProof(recovery[0].code,recovery[0].envelope),
    device:{name:'Recovered synthetic browser',platform:'WEB',publicKeyJwk:recoveredJwk,publicKeyFingerprint:await crypto.publicKeyFingerprint(recoveredJwk),wrappedKey:await crypto.wrapVaultKeyForDevice(recoveredKey,recoveredKeys.publicKey)},
    replacementRecoveryEnvelopes:replacement.map(x=>x.envelope),replacementProofs:await Promise.all(replacement.map(x=>crypto.recoveryEnvelopeProof(x.code,x.envelope))),
  });
  assert.equal((await prisma.vaultDevice.findUnique({where:{id:second.deviceId}})).status,'REVOKED');checks++;
  headers['x-vault-device-id']=recovered.deviceId;
  const reopened=await contactRoute.GET(new Request('http://localhost/contact',{headers}),ctx);
  assert.equal(reopened.status,200);checks++;
  const reopenedBody=(await reopened.json()).data;
  assert.equal((await crypto.decryptContactPayload({key:recoveredKey,schoolId:school.id,recordId:row.id,keyVersion:1,...reopenedBody})).phone,'9000000003');checks++;
  await prisma.membership.update({where:{id:principal.id},data:{isActive:false}});
  await deny(()=>prisma.$transaction(tx=>requireCurrentVaultDevice(tx,principal,recovered.deviceId)),403);
  await prisma.membership.update({where:{id:principal.id},data:{isActive:true}});
  await access.revokeContactAccess(grant.id);
  globalThis.__contactFlowActor=staff;
  await deny(()=>delivery.requestEncryptedContactDelivery({studentId:student.id,field:'phone',reason:'ATTENDANCE',publicKeyJwk:identity.jwk,publicKeyFingerprint:identity.fingerprint}),403);
  globalThis.__contactFlowActor={...principal,schoolId:other.id};
  await deny(()=>prisma.$transaction(tx=>requireCurrentVaultDevice(tx,globalThis.__contactFlowActor,initialized.deviceId)),403);
  console.log(`${checks} connected Contact Vault checks passed: approval, recovery verification, encrypted save, revision conflict, delivery, correction, additional device approval, last-device protection, lost-device recovery, revocation and school boundaries.`);
  console.log('Synthetic fixtures remain only in the disposable local CI database. No production data accessed.');
} finally {await prisma.$disconnect();await globalThis.postgresPool?.end();}
