"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
import { CheckCircle2, KeyRound, Phone, RotateCw } from "lucide-react";

type Props = {
  phoneNumber: string;
  otpCode: string;
  setPhoneNumber: Dispatch<SetStateAction<string>>;
  setOtpCode: Dispatch<SetStateAction<string>>;
  pendingVerification: boolean;
  otpInputRef: RefObject<HTMLInputElement | null>;
  isSending: boolean;
  resendTimer: number;
  handleSendOTP: () => Promise<void>;
};

export default function OTPLogin({
  phoneNumber,
  otpCode,
  setPhoneNumber,
  setOtpCode,
  pendingVerification,
  otpInputRef,
  isSending,
  resendTimer,
  handleSendOTP,
}: Props) {
  return (
    <fieldset className="flex flex-col gap-5" disabled={isSending}>
      <label className="grid gap-2.5">
        <span className="flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-foreground">
            Registered mobile number
          </span>
          {pendingVerification && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="size-3.5" />
              OTP sent
            </span>
          )}
        </span>

        <div className="group relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
            <Phone className="size-4.5 text-muted-foreground transition group-focus-within:text-primary" />
          </div>
          <span className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 border-r border-border pr-3 text-sm font-bold text-muted-foreground">
            +91
          </span>
          <input
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            aria-label="Registered mobile number"
            value={phoneNumber}
            onChange={(event) =>
              setPhoneNumber(event.target.value.replace(/\D/g, "").slice(0, 10))
            }
            placeholder="98765 43210"
            disabled={pendingVerification}
            className="h-[56px] w-full rounded-2xl border border-border bg-muted/60 pl-[92px] pr-4 text-[15px] font-semibold tracking-[0.02em] text-foreground outline-none transition placeholder:font-medium placeholder:tracking-normal placeholder:text-muted-foreground hover:border-primary/40 focus:border-primary/60 focus:bg-card focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:bg-muted/80 disabled:text-muted-foreground"
          />
        </div>

        {!pendingVerification && (
          <span className="text-[11px] leading-5 text-muted-foreground">
            We will send a 6-digit verification code to your registered WhatsApp
            number.
          </span>
        )}
      </label>

      {pendingVerification && (
        <div className="grid gap-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-foreground">
                WhatsApp verification code
              </p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Sent to +91 ••••••{phoneNumber.slice(-4)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSendOTP}
              disabled={resendTimer > 0}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-1 py-1 text-xs font-bold text-primary transition hover:text-primary disabled:cursor-not-allowed disabled:text-muted-foreground"
            >
              <RotateCw className="size-3.5" />
              {resendTimer > 0 ? "Resend in " + resendTimer + "s" : "Resend OTP"}
            </button>
          </div>

          <div className="group relative">
            <KeyRound className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground transition group-focus-within:text-primary" />
            <input
              ref={otpInputRef}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              aria-label="Six digit WhatsApp code"
              value={otpCode}
              onChange={(event) =>
                setOtpCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="• • • • • •"
              className="h-[60px] w-full rounded-2xl border border-border bg-muted/60 pl-12 pr-4 text-center text-xl font-extrabold tracking-[0.38em] text-foreground outline-none transition placeholder:tracking-[0.18em] placeholder:text-muted-foreground/70 hover:border-primary/40 focus:border-primary/60 focus:bg-card focus:ring-4 focus:ring-primary/10"
            />
          </div>
        </div>
      )}
    </fieldset>
  );
}
