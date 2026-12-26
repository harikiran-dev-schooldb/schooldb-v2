"use client";

import Link from "next/link";
import { ArrowLeft, Check, Copy, ExternalLink, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function PtmBriefingActions({
  schoolSlug,
  studentId,
  whatsAppSummary,
}: {
  schoolSlug: string;
  studentId: string;
  whatsAppSummary: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(whatsAppSummary);
      setCopied(true);
      toast.success("WhatsApp summary copied to clipboard.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy summary. Select and copy manually.");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Button variant="outline" size="sm" asChild>
        <Link href={`/${schoolSlug}/ptm`}>
          <ArrowLeft className="mr-1.5 size-4" />
          Back to PTM
        </Link>
      </Button>
      <Button variant="outline" size="sm" asChild>
        <Link href={`/${schoolSlug}/students/${studentId}`}>
          <ExternalLink className="mr-1.5 size-4" />
          Full Profile
        </Link>
      </Button>
      <Button variant="outline" size="sm" onClick={() => void handleCopy()}>
        {copied ? (
          <Check className="mr-1.5 size-4 text-emerald-600" />
        ) : (
          <Copy className="mr-1.5 size-4" />
        )}
        {copied ? "Copied" : "Copy WhatsApp Summary"}
      </Button>
      <Button size="sm" onClick={() => window.print()}>
        <Printer className="mr-1.5 size-4" />
        Print / Save PDF
      </Button>
    </div>
  );
}
