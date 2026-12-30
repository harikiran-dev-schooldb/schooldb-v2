"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";

export function SetupPrintButton() {
  return (
    <Button
      type="button"
      variant="outline"
      className="print:hidden"
      onClick={() => window.print()}
    >
      <Printer className="size-4" /> Print / Save PDF
    </Button>
  );
}
