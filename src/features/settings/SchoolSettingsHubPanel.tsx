"use client";

import type { ComponentType } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardList,
  CreditCard,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  Landmark,
  Layers,
  LockKeyhole,
  MessageSquare,
  QrCode,
  School,
  ScrollText,
  Settings2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { SettingsIconKey, SettingsLinkGroup } from "./settings-types";

const ICON_MAP: Record<SettingsIconKey, ComponentType<{ className?: string }>> = {
  shield: ShieldCheck,
  users: Users,
  school: School,
  calendar: CalendarDays,
  graduation: GraduationCap,
  "file-check": FileCheck2,
  award: Award,
  bell: Bell,
  activity: Activity,
  scroll: ScrollText,
  "credit-card": CreditCard,
  landmark: Landmark,
  qr: QrCode,
  "user-round": UserRound,
  book: BookOpen,
  wallet: Wallet,
  clipboard: ClipboardList,
  message: MessageSquare,
  help: HelpCircle,
  settings: Settings2,
  smartphone: Smartphone,
  layers: Layers,
  sparkles: Sparkles,
  lock: LockKeyhole,
};

export function SettingsLinkIcon({
  icon,
  className,
}: {
  icon: SettingsIconKey;
  className?: string;
}) {
  const Icon = ICON_MAP[icon] ?? Settings2;
  return <Icon className={className} />;
}

export function SchoolSettingsHubPanel({
  groups,
}: {
  groups: SettingsLinkGroup[];
}) {
  if (groups.length === 0) {
    return null;
  }

  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <Card key={group.title}>
          <CardHeader>
            <CardTitle>{group.title}</CardTitle>
            <CardDescription>{group.description}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-start gap-3.5 rounded-2xl border border-border/70 bg-card p-4 transition-colors hover:border-primary/35 hover:bg-primary/[0.025] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/20"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/[0.07] text-primary transition-colors group-hover:bg-primary/15">
                    <SettingsLinkIcon icon={item.icon} className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {item.title}
                      </p>
                      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                    </div>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {item.description}
                    </p>
                    {item.badge ? (
                      <Badge variant="secondary" className="mt-2">
                        {item.badge}
                      </Badge>
                    ) : null}
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
