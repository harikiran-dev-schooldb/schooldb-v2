import { getCommunicationFeatureFlags, OFFICIAL_SENDER_IDENTITIES } from "./constants.ts";

export type ProviderSendInput = {
  from: string;
  replyTo?: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  idempotencyKey: string;
  timeoutMs?: number;
};

export type ProviderSendResult =
  | {
      ok: true;
      provider: "RESEND" | "AWS_SES" | "GOOGLE_SMTP_RELAY";
      providerMessageId: string | null;
      status: "ACCEPTED";
      costMicros: number;
    }
  | {
      ok: false;
      provider: "RESEND" | "AWS_SES" | "GOOGLE_SMTP_RELAY" | "SMS_PLACEHOLDER";
      errorCode: string;
      errorSummary: string;
      httpStatus?: number;
      /**
       * When true, the remote provider may have accepted the message before a
       * timeout/5xx interrupted the response. Callers MUST NOT blindly resend.
       */
      ambiguousOutcome: boolean;
      retryable: boolean;
    };

export async function sendEmailViaResend(
  input: ProviderSendInput,
): Promise<ProviderSendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      provider: "RESEND",
      errorCode: "UNCONFIGURED",
      errorSummary: "RESEND_API_KEY is not configured.",
      ambiguousOutcome: false,
      retryable: false,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    input.timeoutMs ?? 15_000,
  );

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        from: input.from,
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
        to: [input.to],
        subject: input.subject,
        text: input.text,
        html: input.html,
      }),
      signal: controller.signal,
    });

    if (response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { id?: string };
      return {
        ok: true,
        provider: "RESEND",
        providerMessageId: typeof payload.id === "string" ? payload.id : null,
        status: "ACCEPTED",
        costMicros: 0,
      };
    }

    const ambiguous = response.status >= 500 || response.status === 408;
    return {
      ok: false,
      provider: "RESEND",
      httpStatus: response.status,
      errorCode: `RESEND_HTTP_${response.status}`,
      errorSummary: ambiguous
        ? `Resend returned ${response.status}; delivery outcome is ambiguous — manual check required.`
        : `Resend rejected request (${response.status}).`,
      ambiguousOutcome: ambiguous,
      retryable: response.status === 429,
    };
  } catch (error) {
    const isAbort = error instanceof Error && error.name === "AbortError";
    return {
      ok: false,
      provider: "RESEND",
      errorCode: isAbort ? "RESEND_TIMEOUT" : "RESEND_NETWORK_ERROR",
      errorSummary:
        "Network interruption while contacting Resend; outcome is ambiguous — do not blindly resend.",
      ambiguousOutcome: true,
      retryable: false,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendEmailViaConfiguredProvider(
  input: ProviderSendInput,
  preferredProvider?: "RESEND" | "AWS_SES" | "GOOGLE_SMTP_RELAY",
): Promise<ProviderSendResult> {
  const flags = getCommunicationFeatureFlags();
  const provider =
    preferredProvider ??
    (flags.defaultEmailProvider === "AWS_SES"
      ? "AWS_SES"
      : flags.defaultEmailProvider === "GOOGLE_SMTP_RELAY"
        ? "GOOGLE_SMTP_RELAY"
        : "RESEND");

  if (provider === "RESEND") {
    return sendEmailViaResend(input);
  }

  if (provider === "AWS_SES") {
    if (!flags.awsSesConfigured) {
      return {
        ok: false,
        provider: "AWS_SES",
        errorCode: "UNCONFIGURED",
        errorSummary:
          "Amazon SES credentials (AWS_SES_REGION / AWS_SES_ACCESS_KEY_ID / AWS_SES_SECRET_ACCESS_KEY) are not configured.",
        ambiguousOutcome: false,
        retryable: false,
      };
    }
    return {
      ok: false,
      provider: "AWS_SES",
      errorCode: "ADAPTER_PENDING_SDK",
      errorSummary:
        "Amazon SES credentials detected; install @aws-sdk/client-ses and enable SES signing before switching traffic.",
      ambiguousOutcome: false,
      retryable: false,
    };
  }

  if (!flags.googleSmtpRelayConfigured) {
    return {
      ok: false,
      provider: "GOOGLE_SMTP_RELAY",
      errorCode: "UNCONFIGURED",
      errorSummary:
        "Google Workspace SMTP Relay (GOOGLE_SMTP_RELAY_HOST / GOOGLE_SMTP_RELAY_FROM) is not configured.",
      ambiguousOutcome: false,
      retryable: false,
    };
  }

  return {
    ok: false,
    provider: "GOOGLE_SMTP_RELAY",
    errorCode: "ADAPTER_PENDING_SMTP_CLIENT",
    errorSummary:
      "Google SMTP Relay env vars detected; configure outbound relay TLS transport (nodemailer/relay bridge) for production delivery.",
    ambiguousOutcome: false,
    retryable: false,
  };
}

export function validateGoogleWorkspaceSenderIdentity(email: string): {
  known: boolean;
  identityKind: "MAILBOX" | "ALIAS" | "GROUP" | "CUSTOM";
  supportsIndependentOAuth: boolean;
  note: string;
} {
  const normalized = email.trim().toLowerCase();
  const match = OFFICIAL_SENDER_IDENTITIES.find(
    (entry) => entry.email.toLowerCase() === normalized,
  );
  if (!match) {
    return {
      known: false,
      identityKind: "CUSTOM",
      supportsIndependentOAuth: false,
      note: "Verify this custom domain sender with SPF/DKIM/DMARC before sending.",
    };
  }
  return {
    known: true,
    identityKind: match.identityKind,
    supportsIndependentOAuth: match.supportsOAuth,
    note: match.supportsOAuth
      ? "Authorised Workspace mailbox: supports Gmail API OAuth."
      : `${match.identityKind} identity: never assume independent OAuth credentials; send through a parent authorised mailbox, SMTP relay, or transactional subdomain.`,
  };
}
