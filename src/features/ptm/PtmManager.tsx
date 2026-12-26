"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Calendar, Clock, FileText, Link2, MapPin, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type PtmBookingItem = {
  id: string;
  notes: string | null;
  student: { id: string; fullName: string | null; admissionNo: string };
};

type PtmSlotItem = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string | null;
  meetingLink: string | null;
  capacity: number;
  teacher: { id: string; fullName: string };
  bookings: PtmBookingItem[];
};

type TeacherOption = { id: string; fullName: string };

export function PtmManager({
  isTeacher,
  schoolSlug,
}: {
  isTeacher: boolean;
  schoolSlug: string;
}) {
  const [slots, setSlots] = useState<PtmSlotItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [teacherId, setTeacherId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("10:15");
  const [location, setLocation] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [capacity, setCapacity] = useState("1");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/ptm/slots", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Unable to load PTM slots.");
      setSlots(json.data?.slots ?? []);
      setTeachers(json.data?.teachers ?? []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to load PTM slots.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/v1/ptm/slots", { cache: "no-store" })
      .then(async (res) => ({ res, json: await res.json() }))
      .then(({ res, json }) => {
        if (!active) return;
        if (!res.ok) throw new Error(json.message || "Unable to load PTM slots.");
        setSlots(json.data?.slots ?? []);
        setTeachers(json.data?.teachers ?? []);
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : "Unable to load PTM slots.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function createSlot(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/ptm/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isTeacher ? {} : { teacherId }),
          date,
          startTime,
          endTime,
          location: location.trim() || undefined,
          meetingLink: meetingLink.trim() || undefined,
          capacity: Number(capacity) || 1,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not create PTM slot.");
      toast.success("PTM slot published.");
      setLocation("");
      setMeetingLink("");
      void load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create PTM slot.");
    } finally {
      setSaving(false);
    }
  }

  async function removeSlot(id: string) {
    try {
      const res = await fetch(`/api/v1/ptm/slots?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Could not remove slot.");
      toast.success("PTM slot removed.");
      setSlots((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not remove slot.");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="size-4 text-primary" />
            Publish PTM Time Slot
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createSlot} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {!isTeacher && (
              <div className="space-y-1.5">
                <Label htmlFor="ptm-teacher">Teacher</Label>
                <select
                  id="ptm-teacher"
                  required
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="">Select teacher</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="ptm-date">Date</Label>
              <Input
                id="ptm-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ptm-start">Start time</Label>
              <Input
                id="ptm-start"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ptm-end">End time</Label>
              <Input
                id="ptm-end"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ptm-location">Room / Location (optional)</Label>
              <Input
                id="ptm-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Room 104 / Staff Room"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ptm-link">Online Meeting Link (optional)</Label>
              <Input
                id="ptm-link"
                type="url"
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
                placeholder="https://meet.google.com/..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ptm-capacity">Capacity</Label>
              <Input
                id="ptm-capacity"
                type="number"
                min={1}
                max={10}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                {saving ? "Publishing..." : "Publish Slot"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Scheduled PTM Slots</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading slots...</p>
          ) : slots.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No PTM slots published yet. Create one above so parents can book appointments.
            </p>
          ) : (
            <div className="space-y-3">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border/70 p-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{slot.teacher.fullName}</span>
                      <Badge variant={slot.bookings.length >= slot.capacity ? "secondary" : "outline"}>
                        <Users className="mr-1 size-3" />
                        {slot.bookings.length}/{slot.capacity} booked
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="size-3.5" />
                        {slot.date.slice(0, 10)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5" />
                        {slot.startTime} – {slot.endTime}
                      </span>
                      {slot.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" />
                          {slot.location}
                        </span>
                      )}
                      {slot.meetingLink && (
                        <a
                          href={slot.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary underline"
                        >
                          <Link2 className="size-3.5" />
                          Join link
                        </a>
                      )}
                    </div>
                    {slot.bookings.length > 0 && (
                      <div className="space-y-1.5 pt-2">
                        {slot.bookings.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-wrap items-center gap-2 text-xs text-foreground"
                          >
                            <span>
                              Booked by:{" "}
                              <span className="font-medium">
                                {b.student.fullName ?? b.student.admissionNo}
                              </span>{" "}
                              ({b.student.admissionNo})
                            </span>
                            <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" asChild>
                              <Link href={`/${schoolSlug}/ptm/briefing/${b.student.id}`}>
                                <FileText className="mr-1 size-3" />
                                PTM Briefing
                              </Link>
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void removeSlot(slot.id)}
                    aria-label="Remove PTM slot"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
