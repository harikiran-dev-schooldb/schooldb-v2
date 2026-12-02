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
  async function copyAndReview() {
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
      const selectedId = sourceId.trim();
      const data = await read(endpoint + "?" + new URLSearchParams({ type, sourceId: selectedId }).toString());
      if (unlock.schoolId !== data.schoolId || unlock.keyVersion !== data.keyVersion || data.sourceId !== selectedId || data.type !== type) throw new Error("Vault scope changed.");
      const scope = { schoolId: data.schoolId, type, sourceId: selectedId, recordId: data.recordId, keyVersion: data.keyVersion };
      const key = await unwrapVaultKeyForDevice(unlock.wrappedKey, keys.privateKey);
      let copy: Copy | null = data.copy;
      if (!copy) {
        const encrypted = await encryptModuleContact(key, scope, data.payload);
        copy = await read(endpoint, { type, sourceId: selectedId, id: scope.recordId, keyVersion: scope.keyVersion, sourceUpdatedAt: data.sourceUpdatedAt, ...encrypted });
      }
      if (!copy || copy.id !== scope.recordId || copy.formatVersion !== 1 || copy.sourceUpdatedAt !== data.sourceUpdatedAt) throw new Error("Source or copy revision changed.");
      const restored = await decryptModuleContact(key, scope, copy);
      if (!moduleContactMatches(data.payload, restored)) throw new Error("Stored copy does not match source. Nothing was deleted.");
      await read(endpoint, { action: "review", type, sourceId: selectedId, id: copy.id, keyVersion: scope.keyVersion, sourceUpdatedAt: data.sourceUpdatedAt, recordUpdatedAt: copy.updatedAt, ciphertext: copy.ciphertext, nonce: copy.nonce });
      toast.success("Synthetic encrypted copy matches source. Plaintext retained.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Module contact preview failed."); }
    finally { setBusy(false); }
  }

  return <Card className="xl:col-span-2"><CardHeader><CardTitle>Module contact vault — synthetic preview</CardTitle><CardDescription>Copy and review explicitly allowed test records in this browser. No live module reads, edits or plaintext removal. Student-only key rotation is blocked while module copies exist.</CardDescription></CardHeader><CardContent className="space-y-3">
    <label className="block text-sm font-medium">Test module<select className="mt-1 block w-full rounded-lg border bg-background p-2" value={type} disabled={busy} onChange={event=>setType(moduleContactType.parse(event.target.value))}>{MODULE_CONTACT_TYPES.map(value=><option key={value}>{value}</option>)}</select></label>
    <label className="block text-sm font-medium">Allowlisted synthetic record ID<Input className="mt-1" value={sourceId} disabled={busy} onChange={event=>setSourceId(event.target.value)}/></label>
    <Button disabled={busy || !sourceId.trim()} onClick={()=>void copyAndReview()}>{busy?"Verifying…":"Create or review encrypted copy"}</Button>
  </CardContent></Card>;
}
