"use client";

import { useEffect, useState } from "react";
import { Copy, Landmark } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type VirtualAccountInfo = {
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  virtualUpiId: string | null;
};

export function StudentVirtualAccountCard({
  studentId,
  schoolSlug,
}: {
  studentId: string;
  schoolSlug: string;
}) {
  const [account, setAccount] = useState<VirtualAccountInfo | null>(null);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ schoolSlug });
    void fetch(`/api/v1/my/fees/${encodeURIComponent(studentId)}/virtual-account?${qs.toString()}`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((json) => {
        if (active && json.success && json.data) {
          setAccount(json.data);
        }
      })
      .catch(() => {
        // Virtual account not enabled or unavailable
      });
    return () => {
      active = false;
    };
  }, [studentId, schoolSlug]);

  if (!account) return null;

  const copyText = (label: string, val: string) => {
    void navigator.clipboard.writeText(val);
    toast.success(`${label} copied.`);
  };

  return (
    <Card className="border-brand-accent/25 bg-brand-accent/[0.04]">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Landmark className="size-4 text-brand-accent" />
            Pay via NEFT / IMPS / UPI Virtual Account
          </CardTitle>
          <Badge variant="outline" className="border-brand-accent/30 text-brand-accent dark:text-brand-accent">
            Zero-MDR / Auto-Receipt
          </Badge>
        </div>
        <CardDescription>
          Transfer any pending fee amount to this student&apos;s dedicated account. Receipts are generated automatically once credited.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-xl border border-border/70 bg-card px-3 py-2">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">Account Number</p>
            <p className="font-mono font-semibold">{account.accountNumber}</p>
          </div>
          <Button size="icon" variant="ghost" onClick={() => copyText("Account number", account.accountNumber)}>
            <Copy className="size-4" />
          </Button>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-border/70 bg-card px-3 py-2">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">IFSC · {account.bankName}</p>
            <p className="font-mono font-semibold">{account.ifscCode}</p>
          </div>
          <Button size="icon" variant="ghost" onClick={() => copyText("IFSC code", account.ifscCode)}>
            <Copy className="size-4" />
          </Button>
        </div>
        {account.virtualUpiId && (
          <div className="flex items-center justify-between rounded-xl border border-border/70 bg-card px-3 py-2 sm:col-span-2">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Dedicated Student UPI ID</p>
              <p className="font-mono font-semibold">{account.virtualUpiId}</p>
            </div>
            <Button size="icon" variant="ghost" onClick={() => copyText("UPI ID", account.virtualUpiId!)}>
              <Copy className="size-4" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
