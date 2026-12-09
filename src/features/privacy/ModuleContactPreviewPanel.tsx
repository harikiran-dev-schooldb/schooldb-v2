"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MODULE_CONTACT_TYPES, moduleContactMatches, moduleContactType, type ModuleContactType } from "./module-contact-core";
import { encryptModuleContact, decryptModuleContact } from "./module-contact-crypto";
import { loadDeviceKeyPair } from "./vault-device-store";
import { unwrapVaultKeyForDevice } from "./vault-crypto";

type Copy = { id: string; ciphertext: string; nonce: string; updatedAt: string; sourceUpdatedAt: string; formatVersion: number };

export function ModuleContactPreviewPanel({ schoolSlug }: { schoolSlug: string }) {
  const [type, setType] = useState<ModuleContactType>("Teacher");
  const [sourceId, setSourceId] = useState("");
  const [busy, setBusy] = useState(false);
  const [cursor,setCursor]=useState<string|null>(null);
  const [finished,setFinished]=useState(false);
  async function copyAndReview(batchMode=false,refreshStale=false) {
    setBusy(true);
    try {
      const deviceId = localStorage.getItem("schooldb-vault-device:" + schoolSlug);
      if (!deviceId) throw new Error("Authorize this Principal browser first.");
      const keys = await loadDeviceKeyPair(deviceId);
      if (!keys) throw new Error("Browser private key unavailable.");
      const headers = { "x-school-slug": schoolSlug, "x-vault-device-id": deviceId, "Content-Type": "application/json" };
      async function read(path: string, body?: unknown) {
        const response = await fetch(path, { headers, cache: "no-store", ...(body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }) });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "Module preview failed.");
        return payload.data;
      }
      const endpoint = "/api/v1/vault/module-contact";
      const unlock = await read("/api/v1/vault/unlock");
      const batch = batchMode ? await read(endpoint + "?" + new URLSearchParams({type,batch:"1",...(cursor?{after:cursor}:{})}).toString()) : null;
      if(batch && (batch.schoolId!==unlock.schoolId || batch.keyVersion!==unlock.keyVersion || batch.type!==type)) throw new Error("Batch scope changed.");
      const ids:string[]=batch?batch.sourceIds:[sourceId.trim()];
      const key = await unwrapVaultKeyForDevice(unlock.wrappedKey, keys.privateKey);
      for(const selectedId of ids){
      const data = await read(endpoint + "?" + new URLSearchParams({ type, sourceId: selectedId }).toString());
      if (unlock.schoolId !== data.schoolId || unlock.keyVersion !== data.keyVersion || data.sourceId !== selectedId || data.type !== type) throw new Error("Vault scope changed.");
      const scope = { schoolId: data.schoolId, type, sourceId: selectedId, recordId: data.recordId, keyVersion: data.keyVersion };
      let copy: Copy | null = data.copy;
      if (!copy && !refreshStale) {
        const encrypted = await encryptModuleContact(key, scope, data.payload);
        copy = await read(endpoint, { type, sourceId: selectedId, id: scope.recordId, keyVersion: scope.keyVersion, sourceUpdatedAt: data.sourceUpdatedAt, ...encrypted });
      }
      if (refreshStale) {
        if (!copy || copy.sourceUpdatedAt === data.sourceUpdatedAt) throw new Error("Select a stale synthetic copy to refresh.");
        const encrypted = await encryptModuleContact(key, scope, data.payload);
        copy = await read(endpoint, { action:"refresh",type,sourceId:selectedId,id:scope.recordId,keyVersion:scope.keyVersion,sourceUpdatedAt:data.sourceUpdatedAt,expectedRecordUpdatedAt:copy.updatedAt,...encrypted });
      }
      if (!copy || copy.id !== scope.recordId || copy.formatVersion !== 1 || copy.sourceUpdatedAt !== data.sourceUpdatedAt) throw new Error("Source or copy revision changed.");
      const restored = await decryptModuleContact(key, scope, copy);
      if (!moduleContactMatches(data.payload, restored)) throw new Error("Stored copy does not match source. Nothing was deleted.");
      await read(endpoint, { action: "review", type, sourceId: selectedId, id: copy.id, keyVersion: scope.keyVersion, sourceUpdatedAt: data.sourceUpdatedAt, recordUpdatedAt: copy.updatedAt, ciphertext: copy.ciphertext, nonce: copy.nonce });
      }
      if(batch){setCursor(batch.nextCursor);setFinished(batch.nextCursor===null);}
      toast.success(ids.length+" synthetic copy review(s) completed. Plaintext retained.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Module contact preview failed."); }
    finally { setBusy(false); }
  }

  return <Card className="xl:col-span-2"><CardHeader><CardTitle>Module contact vault — synthetic preview</CardTitle><CardDescription>Copy and review explicitly allowed test records in this browser. No live module reads, edits or plaintext removal. Module copying is paused during pending key rotation.</CardDescription></CardHeader><CardContent className="space-y-3">
    <label className="block text-sm font-medium">Test module<select className="mt-1 block w-full rounded-lg border bg-background p-2" value={type} disabled={busy} onChange={event=>{setType(moduleContactType.parse(event.target.value));setCursor(null);setFinished(false);}}>{MODULE_CONTACT_TYPES.map(value=><option key={value}>{value}</option>)}</select></label>
    <label className="block text-sm font-medium">Allowlisted synthetic record ID<Input className="mt-1" value={sourceId} disabled={busy} onChange={event=>setSourceId(event.target.value)}/></label>
    <div className="flex flex-wrap gap-2"><Button disabled={busy || !sourceId.trim()} onClick={()=>void copyAndReview()}>{busy?"Verifying…":"Create or review encrypted copy"}</Button><Button variant="outline" disabled={busy||!sourceId.trim()} onClick={()=>void copyAndReview(false,true)}>Refresh stale fixture and review</Button><Button variant="outline" disabled={busy||finished} onClick={()=>void copyAndReview(true)}>Copy and review up to 10 fixtures</Button><Button variant="ghost" disabled={busy} onClick={()=>{setCursor(null);setFinished(false);}}>Restart batch scan</Button></div>
    {finished&&<p className="text-sm text-muted-foreground">End of eligible fixtures. Stale copies can only be refreshed explicitly with both current revisions.</p>}
  </CardContent></Card>;
}
