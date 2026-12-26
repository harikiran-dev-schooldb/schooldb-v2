import { NextResponse } from "next/server";

import { verifyEasebuzzReverseHash } from "@/features/online-payments/easebuzz";
import {
  easebuzzPaymentService,
  easebuzzPublicToken,
} from "@/features/online-payments/services/easebuzz-payment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function parsePayload(request: Request): Promise<Record<string, string>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const json = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(json).map(([k, v]) => [k, v == null ? "" : String(v)]),
    );
  }
  const form = await request.formData().catch(() => null);
  if (!form) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    result[k] = typeof v === "string" ? v : "";
  }
  return result;
}

export async function POST(request: Request) {
  const payload = await parsePayload(request);
  const txnid = payload.txnid?.trim();

  if (!txnid || !verifyEasebuzzReverseHash(payload)) {
    return NextResponse.json(
      { success: false, message: "Invalid Easebuzz signature" },
      { status: 400 },
    );
  }

  try {
    await easebuzzPaymentService.verifyAndSettle(txnid, payload);
  } catch (error) {
    console.error("Easebuzz callback settlement error", error);
  }

  const token = payload.udf1?.trim() || easebuzzPublicToken(txnid);
  const origin = process.env.NEXT_PUBLIC_BASE_URL?.trim() || new URL(request.url).origin;
  const target = new URL(
    `/pay/easebuzz/${encodeURIComponent(txnid)}/${encodeURIComponent(token)}/complete`,
    origin,
  );
  return NextResponse.redirect(target, 303);
}
