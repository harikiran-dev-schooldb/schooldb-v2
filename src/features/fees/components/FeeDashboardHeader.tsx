"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, CircleDollarSign, ReceiptText, Wallet } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { AcademicYearSelect } from "@/components/common/select";
import { Button } from "@/components/ui/button";

type Props = {
  academicYearId: string;
  onAcademicYearChange: (value: string) => void;
};

export function FeeDashboardHeader({
  academicYearId,
  onAcademicYearChange,
}: Props) {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const yearQuery = academicYearId
    ? `?academicYearId=${encodeURIComponent(academicYearId)}`
    : "";

  return (
    <PageHeader
      eyebrow="Fees & Accounts"
      title="Fee Dashboard"
      description="Monitor collections, term-wise health, ageing dues, and recent receipts."
      action={
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="w-[152px] shrink-0">
            <AcademicYearSelect
              value={academicYearId}
              onChange={onAcademicYearChange}
              triggerClassName="h-10 rounded-xl bg-card text-xs font-semibold sm:h-9"
            />
          </div>

          {schoolSlug ? (
            <>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-10 rounded-xl px-3 text-xs font-semibold sm:h-9"
              >
                <Link href={`/${schoolSlug}/fees/outstanding${yearQuery}`}>
                  <CircleDollarSign className="size-3.5 text-amber-600 dark:text-amber-400" />
                  Outstanding
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-10 rounded-xl px-3 text-xs font-semibold sm:h-9"
              >
                <Link href={`/${schoolSlug}/fees/payments`}>
                  <ReceiptText className="size-3.5 text-primary" />
                  Payments
                </Link>
              </Button>
              <Button
                asChild
                size="sm"
                className="h-10 rounded-xl bg-gradient-to-b from-[#2E54E4] to-[#1E3BB5] px-3.5 text-xs font-semibold text-white shadow-sm hover:from-[#2648CF] hover:to-[#18319C] sm:h-9"
              >
                <Link href={`/${schoolSlug}/fees/collection`}>
                  <Wallet className="size-3.5" />
                  Collect Fees
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </>
          ) : null}
        </div>
      }
    />
  );
}
