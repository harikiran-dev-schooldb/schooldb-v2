import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { requirePlatformOwner } from "@/lib/business-owner";
import { getBusinessDocumentById } from "@/features/marketing-business/service";
import { publicBusiness } from "@/lib/public-business";
import { PrintDocument } from "./PrintDocument";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Commercial document",
  robots: { index: false, follow: false },
};
const money = (v: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    v / 100,
  );
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  try {
    await requirePlatformOwner();
  } catch {
    notFound();
  }
  const doc = await getBusinessDocumentById((await params).id);
  if (!doc) notFound();
  return (
    <main className="min-h-screen bg-white p-5 text-slate-900 sm:p-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex justify-between print:hidden">
          <Link
            href="/marketing/business#documents"
            className="text-indigo-700"
          >
            Back to business
          </Link>
          <PrintDocument />
        </div>
        <div className="flex flex-wrap justify-between gap-5 border-b border-slate-300 pb-6">
          <div>
            <h1 className="text-3xl font-bold text-indigo-800">SchoolDB</h1>
            <p>{publicBusiness.legalName}</p>
            <p className="text-sm">{publicBusiness.businessEmail}</p>
            <p className="text-sm">{publicBusiness.phone}</p>
          </div>
          <div>
            <h2 className="text-xl font-bold">
              {doc.kind === "QUOTE" ? "Quotation" : "Commercial invoice"}
            </h2>
            <p className="break-all text-xs">{doc.number}</p>
            <p className="text-sm">Status: {doc.status}</p>
          </div>
        </div>
        <div className="my-6 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs uppercase text-slate-500">Prepared for</p>
            <p className="font-bold">{doc.customer}</p>
            <p className="break-all text-sm">{doc.contactEmail}</p>
          </div>
          <div>
            <p>Created: {doc.createdAt.toISOString().slice(0, 10)}</p>
            <p>
              {doc.kind === "QUOTE" ? "Valid until" : "Payment due"}:{" "}
              {doc.dueAt.toISOString().slice(0, 10)}
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-slate-300 p-5">
          <p className="font-bold">Agreed service scope</p>
          <p className="mt-3 whitespace-pre-wrap break-words">
            {doc.description}
          </p>
          <p className="mt-3 text-sm">{doc.modules.join(", ")}</p>
        </div>
        <dl className="ml-auto mt-6 max-w-sm space-y-3">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{money(doc.subtotalPaise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Tax (as entered)</dt>
            <dd>{money(doc.taxPaise)}</dd>
          </div>
          <div className="flex justify-between border-t pt-3 text-lg font-bold">
            <dt>Total INR</dt>
            <dd>{money(doc.totalPaise)}</dd>
          </div>
        </dl>
        <p className="mt-8 border-t pt-4 text-xs text-slate-600">
          Commercial record only. Not a certified GST tax invoice or e-invoice.
          Confirm statutory tax documentation and payment terms separately.
          Draft and void documents are not payable.
        </p>
      </div>
    </main>
  );
}
