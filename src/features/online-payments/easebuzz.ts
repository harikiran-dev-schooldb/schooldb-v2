import { ApiError } from "@/lib/errors";
import {
  computeEasebuzzInitiateHash,
  computeEasebuzzRetrieveHash,
  computeEasebuzzReverseHash,
  formatEasebuzzAmount,
  isEasebuzzConfigured,
  verifyEasebuzzReverseHashWithCredentials,
} from "./easebuzz-signature";

export {
  computeEasebuzzInitiateHash,
  computeEasebuzzRetrieveHash,
  computeEasebuzzReverseHash,
  formatEasebuzzAmount,
  isEasebuzzConfigured,
};

export type EasebuzzMode = "sandbox" | "production";

export type EasebuzzTransaction = {
  txnid?: string;
  easepayid?: string;
  amount?: string | number;
  net_amount_debit?: string | number;
  status?: string;
  mode?: string;
  bank_ref_num?: string;
  error_Message?: string;
  firstname?: string;
  email?: string;
  productinfo?: string;
  udf1?: string;
  udf2?: string;
  udf3?: string;
  udf4?: string;
  udf5?: string;
  udf6?: string;
  udf7?: string;
  udf8?: string;
  udf9?: string;
  udf10?: string;
  hash?: string;
};

function config() {
  const key = process.env.EASEBUZZ_KEY?.trim();
  const salt = process.env.EASEBUZZ_SALT?.trim();
  const env = process.env.EASEBUZZ_ENV?.trim().toLowerCase();
  const mode: EasebuzzMode =
    env === "production" || env === "prod" ? "production" : "sandbox";

  if (!key || !salt) {
    throw new ApiError(503, "Easebuzz online payments are not configured yet.");
  }

  return {
    key,
    salt,
    mode,
    baseUrl:
      mode === "production"
        ? "https://pay.easebuzz.in"
        : "https://testpay.easebuzz.in",
  };
}

export function getEasebuzzMode(): EasebuzzMode {
  return config().mode;
}

export function getEasebuzzSalt(): string {
  return config().salt;
}

export function easebuzzPayUrl(accessKey: string): string {
  return `${config().baseUrl}/pay/${encodeURIComponent(accessKey)}`;
}

export function verifyEasebuzzReverseHash(
  payload: Record<string, string | undefined>,
): boolean {
  const { key, salt } = config();
  return verifyEasebuzzReverseHashWithCredentials(payload, key, salt);
}

export async function initiateEasebuzzLink(input: {
  txnid: string;
  amount: number;
  productinfo: string;
  firstname: string;
  phone: string;
  email: string;
  surl: string;
  furl: string;
  udf1?: string;
}): Promise<{ accessKey: string; payUrl: string }> {
  const { key, salt, baseUrl } = config();
  const formattedAmount = formatEasebuzzAmount(input.amount);
  const hash = computeEasebuzzInitiateHash({
    key,
    salt,
    txnid: input.txnid,
    amount: formattedAmount,
    productinfo: input.productinfo,
    firstname: input.firstname,
    email: input.email,
    udf1: input.udf1,
  });

  const body = new URLSearchParams({
    key,
    txnid: input.txnid,
    amount: formattedAmount,
    productinfo: input.productinfo,
    firstname: input.firstname,
    phone: input.phone,
    email: input.email,
    surl: input.surl,
    furl: input.furl,
    udf1: input.udf1 ?? "",
    udf2: "",
    udf3: "",
    udf4: "",
    udf5: "",
    udf6: "",
    udf7: "",
    udf8: "",
    udf9: "",
    udf10: "",
    hash,
  });

  const response = await fetch(`${baseUrl}/payment/initiateLink`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: body.toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });

  const data = (await response.json().catch(() => null)) as {
    status?: number;
    data?: string;
    error_desc?: string;
    message?: string;
  } | null;

  if (!response.ok || !data || data.status !== 1 || !data.data) {
    throw new ApiError(
      502,
      data?.error_desc ||
        data?.message ||
        "Easebuzz could not initiate this payment. Please try again.",
    );
  }

  return {
    accessKey: data.data,
    payUrl: `${baseUrl}/pay/${encodeURIComponent(data.data)}`,
  };
}

export async function retrieveEasebuzzTransaction(
  txnid: string,
): Promise<EasebuzzTransaction | null> {
  const { key, salt, baseUrl } = config();
  const hash = computeEasebuzzRetrieveHash(key, txnid, salt);
  const body = new URLSearchParams({ key, txnid, hash });

  const response = await fetch(`${baseUrl}/transaction/v2/retrieve`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: body.toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });

  const data = (await response.json().catch(() => null)) as {
    status?: boolean;
    msg?: EasebuzzTransaction | EasebuzzTransaction[];
  } | null;

  if (!response.ok || !data) {
    throw new ApiError(
      502,
      "Unable to verify payment status with Easebuzz. Please try again.",
    );
  }

  if (!data.status || !data.msg) return null;
  if (Array.isArray(data.msg)) {
    return (
      data.msg.find((item) => item.status?.toLowerCase() === "success") ??
      data.msg[0] ??
      null
    );
  }
  return data.msg;
}
