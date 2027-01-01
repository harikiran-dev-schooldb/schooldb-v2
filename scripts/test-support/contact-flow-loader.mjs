import { registerHooks } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import ts from 'typescript';

export function registerContactFlowFixtures(root) {
  const source = path.join(root, 'src');
  const mockAuth = `export async function requireMembership(){if(!globalThis.__contactFlowActor)throw new Error('Test actor missing');return globalThis.__contactFlowActor;} export const requireTenant=requireMembership; export const requirePermission=requireMembership; export async function requireRole(roles){const actor=await requireMembership();if(!roles.includes(actor.role))throw new Error('Test role denied');return actor;} export async function requireTeacherFeatureAccess(){}; export async function requireTeacherStudent(){}; export async function teacherClassScope(){return []};`;
  const policy = `export * from ${JSON.stringify(pathToFileURL(path.join(source,'features/privacy/privacy-policy-core.ts')).href)}; export { requireSensitiveSession as requireRecentAuthentication } from ${JSON.stringify(pathToFileURL(path.join(source,'lib/sensitive-session.ts')).href)}; export async function accountMigrationReadiness(){return {readyToDisableMobileOtp:false};}`;
  const mocks = new Map([
    [path.join(source,'lib/auth.ts'),mockAuth],
    [path.join(source,'features/privacy/privacy-policy.ts'),policy],
    [path.join(source,'features/notifications/privacy-events.ts'),'export async function queuePrivacyEvent(){return null;}'],
    [path.join(source,'lib/rate-limit.ts'),'export async function consumeRateLimit(){return {allowed:true};}'],
  ]);
  const virtual = (text) => ({url:'data:text/javascript,'+encodeURIComponent(text),shortCircuit:true});
  registerHooks({
    resolve(specifier,context,next) {
      if(specifier==='@clerk/nextjs/server')return virtual(`export async function auth(){const a=globalThis.__contactFlowActor;return {userId:a?.user.clerkUserId,sessionId:'synthetic-session'};} export async function clerkClient(){return {sessions:{async getSession(){if(globalThis.__contactFlowSessionLookupFails)throw new Error('Synthetic unavailable session provider');return {userId:globalThis.__contactFlowActor?.user.clerkUserId,status:'active',createdAt:globalThis.__contactFlowSessionCreatedAt??Date.now()};}}};}`);
      if(specifier==='next/server')return next('next/server.js',context);
      if(specifier==='next/headers')return virtual('export async function headers(){return new Headers({"user-agent":"SchoolDB synthetic fixture"});}');
      let target;
      if(specifier.startsWith('@/'))target=path.join(source,specifier.slice(2));
      else if(specifier.startsWith('.') && context.parentURL?.startsWith('file:'))target=fileURLToPath(new URL(specifier,context.parentURL));
      if(target && target.startsWith(source)) {
        if(!existsSync(target) && existsSync(target+'.ts'))target+='.ts';
        if(target.endsWith('.js') && !existsSync(target) && existsSync(target.slice(0,-3)+'.ts'))target=target.slice(0,-3)+'.ts';
        if(mocks.has(target))return virtual(mocks.get(target));
        if(existsSync(target))return {url:pathToFileURL(target).href,shortCircuit:true};
      }
      return next(specifier,context);
    },
    load(url,context,next) {
      if(url.startsWith('file:') && url.endsWith('.ts') && fileURLToPath(url).startsWith(source)) {
        return {format:'module',source:ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,shortCircuit:true};
      }
      return next(url,context);
    },
  });
}
