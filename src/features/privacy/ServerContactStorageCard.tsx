import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ServerContactHealth } from "./server-contact-health";

export function ServerContactStorageCard({ health }: { health: ServerContactHealth }) {
  return <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><CardTitle>Default contact storage · Server-managed</CardTitle><Badge variant={health.active ? "success" : "warning"}>{health.active ? "Encrypted storage enforced" : health.writesPaused ? "Migration · contact writes paused" : "Activation pending"}</Badge></div>
    <CardDescription>SchoolDB servers decrypt contacts for authorized workflows. School-held Contact Vault remains a separate, stricter option.</CardDescription></CardHeader>
    <CardContent className="space-y-2 text-sm text-muted-foreground"><p>Existing permissions, contact approvals, expiry and audit rules still apply. Keys are managed outside the database; Android does not receive storage keys.</p>
      {!health.active && <p>Existing contacts are not claimed as encrypted-only until the deployment and stored-data migration have been verified.</p>}
      <p>Full phone numbers and email addresses support exact lookup. Partial contact searches and contact-value sorting are unavailable with encrypted storage.</p>
      <p>This setting covers the listed contact fields and school administration profile. It does not claim that documents, message bodies, logs, exports or historical backups are all encrypted by this feature.</p>
    </CardContent></Card>;
}
