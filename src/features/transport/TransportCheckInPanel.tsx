"use client";

import { useCallback, useEffect, useState } from "react";
import { Bus, CheckCircle2, MapPin } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type RouteOption = {
  id: string;
  code: string;
  name: string;
  stops: Array<{ id: string; name: string }>;
};

type CheckInItem = {
  id: string;
  stopName: string;
  status: string;
  note: string | null;
  createdAt: string;
  route: { id: string; code: string; name: string };
};

export function TransportCheckInPanel({
  routes,
  canManage,
}: {
  routes: RouteOption[];
  canManage: boolean;
}) {
  const [checkIns, setCheckIns] = useState<CheckInItem[]>([]);
  const [routeId, setRouteId] = useState(routes[0]?.id ?? "");
  const [stopName, setStopName] = useState("");
  const [status, setStatus] = useState<"DEPARTED" | "ARRIVING" | "ARRIVED">("ARRIVING");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/transport/check-ins", { cache: "no-store" });
      const json = await res.json();
      if (res.ok) setCheckIns(json.data ?? []);
    } catch {
      // ignore load error
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/v1/transport/check-ins", { cache: "no-store" })
      .then(async (res) => ({ res, json: await res.json() }))
      .then(({ res, json }) => {
        if (active && res.ok) setCheckIns(json.data ?? []);
      })
      .catch(() => {
        // ignore initial load error
      });
    return () => {
      active = false;
    };
  }, []);

  async function submitCheckIn(e: React.FormEvent) {
    e.preventDefault();
    if (!routeId || !stopName.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/transport/check-ins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routeId,
          stopName: stopName.trim(),
          status,
          note: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not record check-in.");
      toast.success("Route stop check-in recorded.");
      setStopName("");
      setNote("");
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record check-in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Bus className="size-4 text-primary" />
          Live Route Check-Ins &amp; Stop Updates
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {canManage && routes.length > 0 && (
          <form onSubmit={submitCheckIn} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label htmlFor="checkin-route">Route</Label>
              <select
                id="checkin-route"
                value={routeId}
                onChange={(e) => setRouteId(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="checkin-stop">Stop name</Label>
              <Input
                id="checkin-stop"
                required
                value={stopName}
                onChange={(e) => setStopName(e.target.value)}
                placeholder="Main Gate / Stop 3"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="checkin-status">Status</Label>
              <select
                id="checkin-status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "DEPARTED" | "ARRIVING" | "ARRIVED")
                }
                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
              >
                <option value="DEPARTED">Departed</option>
                <option value="ARRIVING">Arriving</option>
                <option value="ARRIVED">Arrived</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="checkin-note">Note (optional)</Label>
              <Input
                id="checkin-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="5 mins away"
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? "Saving..." : "Log Check-In"}
              </Button>
            </div>
          </form>
        )}

        {checkIns.length === 0 ? (
          <p className="text-sm text-muted-foreground">No route check-ins logged yet.</p>
        ) : (
          <div className="space-y-2">
            {checkIns.slice(0, 10).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 px-3.5 py-2.5 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  <span className="font-semibold">{item.route.name}</span>
                  <Badge variant="outline">{item.status}</Badge>
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <MapPin className="size-3.5" />
                    {item.stopName}
                  </span>
                  {item.note && (
                    <span className="text-xs text-muted-foreground">· {item.note}</span>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {new Date(item.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
