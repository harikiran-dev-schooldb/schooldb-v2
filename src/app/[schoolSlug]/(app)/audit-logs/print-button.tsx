"use client";
import { Button } from "@/components/ui/button";
export function PrintAuditPage() {
  return <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>Print / save PDF (page)</Button>;
}
