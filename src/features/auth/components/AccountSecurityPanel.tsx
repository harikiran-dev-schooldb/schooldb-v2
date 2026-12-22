"use client";

import { useReverification, useSession, useUser } from "@clerk/nextjs";
import { isReverificationCancelledError } from "@clerk/nextjs/errors";
import { Laptop, MapPin, RefreshCw, Smartphone } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type DeviceSession = {
  id: string;
  status: string;
  lastActiveAt: Date;
  latestActivity: {
    browserName?: string;
    deviceType?: string;
    city?: string;
    country?: string;
    isMobile?: boolean;
  };
  revoke: () => Promise<unknown>;
};

export function AccountSecurityPanel() {
  const { user } = useUser();
  const { session } = useSession();
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<DeviceSession | null>(null);

  const revokeSessionWithReverification = useReverification(
    async (deviceSession: DeviceSession) => {
      await deviceSession.revoke();
    },
  );

  const loadSessions = useCallback(async () => {
    if (!user) return;
    setLoadingSessions(true);
    try {
      const activeSessions = await user.getSessions();
      setSessions(activeSessions.filter((item) => item.status === "active"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load active devices.");
    } finally {
      setLoadingSessions(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const timeout = window.setTimeout(() => void loadSessions(), 0);
    return () => window.clearTimeout(timeout);
  }, [loadSessions, user]);

  function revokeSession(deviceSession: DeviceSession) {
    setPendingRevoke(deviceSession);
  }

  async function confirmRevokeSession() {
    if (!pendingRevoke) return;
    const deviceSession = pendingRevoke;
    setPendingRevoke(null);
    setBusyAction(`session:${deviceSession.id}`);
    try {
      await revokeSessionWithReverification(deviceSession);
      setSessions((current) => current.filter((item) => item.id !== deviceSession.id));
      toast.success("Device session revoked.");
    } catch (error) {
      if (isReverificationCancelledError(error)) {
        toast.info("Identity verification was cancelled. The device remains signed in.");
        return;
      }
      toast.error(error instanceof Error ? error.message : "Could not revoke this device.");
    } finally {
      setBusyAction(null);
    }
  }

  const verifiedRecoveryEmail = user?.primaryEmailAddress?.verification?.status === "verified";

  return (
    <Card className="border-border/70 shadow-sm">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><Laptop className="size-5 text-primary" /> Trusted devices</CardTitle>
            <CardDescription className="mt-1.5">Review active sessions and sign out browsers you no longer recognize.</CardDescription>
          </div>
          <Badge variant={verifiedRecoveryEmail ? "success" : "warning"}>{verifiedRecoveryEmail ? "Recovery email verified" : "Check recovery email"}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div>
          <div className="flex items-center justify-between gap-3"><div><p className="text-sm font-semibold">Active devices</p><p className="mt-1 text-xs text-muted-foreground">Sessions currently able to access this account.</p></div><Button type="button" size="sm" variant="outline" disabled={loadingSessions || busyAction !== null || !user} onClick={() => void loadSessions()}><RefreshCw className={loadingSessions ? "size-4 animate-spin" : "size-4"} /> Refresh</Button></div>
          <div className="mt-3 grid gap-2">
            {loadingSessions ? <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Checking active devices…</p> : sessions.length ? sessions.map((deviceSession) => {
              const current = deviceSession.id === session?.id;
              const activity = deviceSession.latestActivity;
              const DeviceIcon = activity.isMobile ? Smartphone : Laptop;
              const location = [activity.city, activity.country].filter(Boolean).join(", ");
              return <div key={deviceSession.id} className="flex items-center gap-3 rounded-xl border p-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted"><DeviceIcon className="size-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-semibold">{activity.browserName || activity.deviceType || "SchoolDB device"}</p>{current ? <Badge variant="success">This device</Badge> : null}</div><p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"><span>Active {formatDate(deviceSession.lastActiveAt)}</span>{location ? <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{location}</span> : null}</p></div>{!current ? <Button type="button" size="sm" variant="outline" disabled={busyAction !== null} onClick={() => void revokeSession(deviceSession)}>Sign out</Button> : null}</div>;
            }) : <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No active device sessions were returned.</p>}
          </div>
        </div>
      </CardContent>
      <ConfirmDialog
        open={Boolean(pendingRevoke)}
        onOpenChange={(open) => { if (!open) setPendingRevoke(null); }}
        title="Sign out this device?"
        description="This browser session will be revoked and will need to sign in again to access SchoolDB."
        confirmLabel="Sign out device"
        tone="destructive"
        pending={busyAction !== null}
        onConfirm={() => void confirmRevokeSession()}
      />
    </Card>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}
