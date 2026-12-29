"use client";

import { useSignIn, useUser } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRoundCog,
} from "lucide-react";
import { toast } from "sonner";

import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { isSelfServiceRole } from "@/lib/access-control";

import OTPLogin from "./OTPLogin";
import { AuthOrbitHero } from "./AuthOrbitHero";
import { GoogleSignInIcon } from "./GoogleSignInIcon";
import { SchoolSignInTransition, navigateAfterSchoolBrand } from "./SchoolSignInTransition";

type Props = {
  schoolSlug: string;
  schoolName: string;
  schoolLogo: string | null;
  googleEnabled?: boolean;
  emailOtpEnabled?: boolean;
  schooldbEmailOtp?: boolean;
  mobileOtpEnabled?: boolean;
};
type LoginMode = "OTP" | "EMAIL";
type AccountChoice = { id: string; role: string; name: string };

function destinationForRole(schoolSlug: string, role?: string) {
  if (role && isSelfServiceRole(role)) return `/${schoolSlug}/my`;
  // Resolve operational landing on the authenticated school entry.
  return `/${schoolSlug}`;
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") {
    const clerkError = error as {
      message?: string;
      errors?: Array<{ longMessage?: string; message?: string }>;
    };
    const detail = clerkError.errors?.[0];
    return detail?.longMessage || detail?.message || clerkError.message ||
      "Something went wrong. Please try again.";
  }
  return "Something went wrong. Please try again.";
}

export function TenantOtpSignIn({
  schoolSlug,
  schoolName,
  schoolLogo,
  googleEnabled = false,
  emailOtpEnabled = true,
  schooldbEmailOtp = false,
  mobileOtpEnabled = true,
}: Props) {
  const { isLoaded: userLoaded, isSignedIn } = useUser();
  const { fetchStatus: signInStatus, signIn } = useSignIn();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [emailAddress, setEmailAddress] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [loginMode, setLoginMode] = useState<LoginMode>(mobileOtpEnabled ? "OTP" : "EMAIL");
  const [isArriving, setIsArriving] = useState(false);
  const [isEnteringWorkspace, setIsEnteringWorkspace] = useState(false);
  const [accountChoices, setAccountChoices] = useState<AccountChoice[]>([]);
  const [challengeId, setChallengeId] = useState("");
  const otpInputRef = useRef<HTMLInputElement>(null);
  const workspaceTransitionStartedRef = useRef(false);


  const enterWorkspace = useCallback(
    (destination: string) => {
      if (workspaceTransitionStartedRef.current) return;

      workspaceTransitionStartedRef.current = true;
      setIsEnteringWorkspace(true);
      navigateAfterSchoolBrand(destination);
    },
    [],
  );

  useEffect(() => {
    const transitionSchool = window.sessionStorage.getItem(
      "schooldb-school-transition",
    );
    if (transitionSchool !== schoolSlug) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.sessionStorage.removeItem("schooldb-school-transition");
      return;
    }

    let exitTimer = 0;
    const enterFrame = window.requestAnimationFrame(() => {
      setIsArriving(true);
      exitTimer = window.setTimeout(() => {
        setIsArriving(false);
        window.sessionStorage.removeItem("schooldb-school-transition");
      }, 760);
    });
    return () => {
      window.cancelAnimationFrame(enterFrame);
      window.clearTimeout(exitTimer);
    };
  }, [schoolSlug]);

  useEffect(() => {
    if (pendingVerification) otpInputRef.current?.focus();
  }, [pendingVerification]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = window.setInterval(
      () => setResendTimer((current) => Math.max(0, current - 1)),
      1_000,
    );
    return () => window.clearInterval(timer);
  }, [resendTimer]);

  useEffect(() => {
    if (userLoaded && isSignedIn) enterWorkspace("/" + schoolSlug);
  }, [enterWorkspace, isSignedIn, schoolSlug, userLoaded]);

  const handleSendOTP = async () => {
    if (isSending) return;
    if (!/^[6-9]\d{9}$/.test(phoneNumber)) {
      toast.error("Enter a valid 10-digit mobile number.");
      return;
    }
    setIsSending(true);
    try {
      const response = await fetch("/api/v1/public/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneNumber, schoolSlug }),
      });
      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) throw new Error(data.error || "Failed to send OTP.");
      setPendingVerification(true);
      setOtpCode("");
      setResendTimer(30);
      toast.success("Verification code sent through WhatsApp.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  const finalizeSignIn = async (role?: string) => {
    if (signIn.status !== "complete") {
      throw new Error("Authentication could not be completed.");
    }
    const destination = destinationForRole(schoolSlug, role);
    const finalizeResult = await signIn.finalize({
      navigate: ({ decorateUrl }) =>
        enterWorkspace(decorateUrl(destination)),
    });
    if (finalizeResult.error) throw finalizeResult.error;
  };

  const completeSignIn = async (token: string, role?: string) => {
    const ticketResult = await signIn.ticket({ ticket: token });
    if (ticketResult.error) throw ticketResult.error;
    await finalizeSignIn(role);
  };

  const handleSendEmailCode = async () => {
    if (isSending || signInStatus === "fetching") return;
    if (!/^\S+@\S+\.\S+$/.test(emailAddress.trim())) {
      toast.error("Enter a valid email address.");
      return;
    }
    setIsSending(true);
    try {
      if (schooldbEmailOtp) {
        const response = await fetch("/api/v1/public/auth/send-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel: "EMAIL", email: emailAddress.trim(), schoolSlug }),
        });
        const data = await response.json() as { error?: string };
        if (!response.ok) throw new Error(data.error || "Unable to send email OTP.");
      } else {
        const result = await signIn.emailCode.sendCode({ emailAddress: emailAddress.trim() });
        if (result.error) throw result.error;
      }
      setEmailCode("");
      setEmailCodeSent(true);
      setResendTimer(30);
      toast.success("Verification code sent to your email.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  const handleEmailCodeSignIn = async () => {
    if (isSending || signInStatus === "fetching") return;
    if (!/^\d{6}$/.test(emailCode)) {
      toast.error("Enter the complete 6-digit email code.");
      return;
    }
    setIsSending(true);
    try {
      if (schooldbEmailOtp) {
        const response = await fetch("/api/v1/public/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "VERIFY", channel: "EMAIL", email: emailAddress.trim(), otp: emailCode, schoolSlug }),
        });
        const data = await response.json() as {
          error?: string; token?: string; role?: string;
          requiresAccountSelection?: boolean; challengeId?: string; accounts?: AccountChoice[];
        };
        if (!response.ok) throw new Error(data.error || "Email OTP verification failed.");
        if (data.requiresAccountSelection && data.challengeId && data.accounts?.length) {
          setChallengeId(data.challengeId);
          setAccountChoices(data.accounts);
          toast.success("Email verified. Choose an account or role.");
          return;
        }
        if (!data.token) throw new Error("Authentication could not be completed.");
        await completeSignIn(data.token, data.role);
      } else {
        const result = await signIn.emailCode.verifyCode({ code: emailCode });
        if (result.error) throw result.error;
        if (signIn.status !== "complete") throw new Error("Email verification could not be completed.");
        await finalizeSignIn();
      }
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  const handleSignIn = async () => {
    if (isSending || signInStatus === "fetching") return;
    if (!/^\d{6}$/.test(otpCode)) {
      toast.error("Enter the complete 6-digit code.");
      return;
    }
    setIsSending(true);
    try {
      const response = await fetch("/api/v1/public/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "VERIFY",
          phone: phoneNumber,
          otp: otpCode,
          schoolSlug,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        token?: string;
        role?: string;
        requiresAccountSelection?: boolean;
        challengeId?: string;
        accounts?: AccountChoice[];
      };
      if (!response.ok) {
        throw new Error(data.error || "OTP verification failed.");
      }
      if (
        data.requiresAccountSelection &&
        data.challengeId &&
        data.accounts?.length
      ) {
        setChallengeId(data.challengeId);
        setAccountChoices(data.accounts);
        toast.success("Mobile number verified. Choose an account or role.");
        return;
      }
      if (!data.token) {
        throw new Error("Authentication could not be completed.");
      }
      await completeSignIn(data.token, data.role);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  const handleAccountSelect = async (accountId: string) => {
    if (isSending || signInStatus === "fetching" || !challengeId) return;
    setIsSending(true);
    try {
      const response = await fetch("/api/v1/public/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SELECT",
          challengeId,
          accountId,
          schoolSlug,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        token?: string;
        role?: string;
      };
      if (!response.ok || !data.token) {
        throw new Error(data.error || "Account selection failed.");
      }
      await completeSignIn(data.token, data.role);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  const emailMode = loginMode === "EMAIL";

  const switchLoginMode = (mode: LoginMode) => {
    setLoginMode(mode);
    setPendingVerification(false);
    setOtpCode("");
    setResendTimer(0);
    setAccountChoices([]);
    setChallengeId("");
    setEmailCode("");
    setEmailCodeSent(false);
  };

  const resetPhone = () => {
    setPendingVerification(false);
    setOtpCode("");
    setResendTimer(0);
    setAccountChoices([]);
    setChallengeId("");
  };

  const formatRole = (role: string) =>
    role
      .replaceAll("_", " ")
      .toLowerCase()
      .replace(/\b\w/g, (letter) => letter.toUpperCase());

  return (
    <main className={"schooldb-auth-scene relative min-h-screen overflow-hidden bg-background px-4 py-5 text-foreground sm:px-7 lg:px-9 lg:py-7 xl:px-12 " + (isArriving ? "is-arriving" : "")}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="schooldb-anime-speedlines absolute left-1/2 top-1/2 size-[140vmax] -translate-x-1/2 -translate-y-1/2 opacity-[0.08]" />
        <div className="schooldb-anime-slash schooldb-anime-slash-one" />
        <span className="absolute left-4 top-4 h-7 w-7 border-l-2 border-t-2 border-primary/45 sm:left-7 sm:top-6" />
        <span className="absolute right-4 top-4 h-7 w-7 border-r-2 border-t-2 border-primary/45 sm:right-7 sm:top-6" />
        <span className="absolute bottom-4 left-4 h-7 w-7 border-b-2 border-l-2 border-brand-accent/50 sm:bottom-6 sm:left-7" />
        <span className="absolute bottom-4 right-4 h-7 w-7 border-b-2 border-r-2 border-brand-accent/50 sm:bottom-6 sm:right-7" />
      </div>
      {isEnteringWorkspace && <SchoolSignInTransition schoolName={schoolName} schoolLogo={schoolLogo} verified />}
      {isArriving && !isEnteringWorkspace && (
        <div className="schooldb-auth-arrival pointer-events-none fixed inset-0 z-50 flex items-center justify-center" aria-hidden="true">
          <div className="schooldb-auth-arrival-orbit absolute size-52 rounded-full border border-white/25" />
          <div className="schooldb-auth-arrival-identity relative flex flex-col items-center text-center">
            <SchoolLogo
              src={schoolLogo || "/pwa-192.png"}
              schoolName={schoolName}
              sizes="88px"
              className="schooldb-shared-logo size-[88px] rounded-[24px] shadow-[0_24px_70px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
              priority
            />
            <p className="mt-5 text-[10px] font-black uppercase tracking-[0.24em] text-primary">
              Opening secure portal
            </p>
            <p className="mt-2 max-w-xs text-xl font-black tracking-tight text-foreground">
              {schoolName}
            </p>
          </div>
        </div>
      )}
      <div className="schooldb-aurora schooldb-aurora-one" aria-hidden="true" />
      <div className="schooldb-aurora schooldb-aurora-two" aria-hidden="true" />
      <div className="schooldb-auth-stars absolute inset-0" aria-hidden="true" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_110%,color-mix(in_srgb,var(--primary)_10%,transparent),transparent_43%)]" aria-hidden="true" />

      <header className="relative z-20 mx-auto flex w-full max-w-[1680px] items-center justify-between">
        <div className="flex items-center gap-3.5">
          <Image
            src="/schooldb-app-logo.png"
            alt=""
            width={48}
            height={48}
            priority
            className="schooldb-logo-glow size-11 rounded-2xl object-cover shadow-[0_10px_30px_color-mix(in_srgb,var(--primary)_18%,transparent)] sm:size-12"
          />
          <div>
            <p className="text-lg font-black tracking-[-0.035em] sm:text-xl">SchoolDB</p>
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground sm:text-[10px]">
              Smarter schools · brighter futures
            </p>
          </div>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-border bg-card/75 px-4 py-2 text-xs font-semibold text-muted-foreground shadow-sm backdrop-blur-xl sm:flex">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-40" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
          </span>
          <span className="max-w-[280px] truncate">Secure portal for {schoolName}</span>
        </div>
      </header>

      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-100px)] w-full min-w-0 max-w-[1680px] items-center gap-8 py-8 lg:py-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(440px,0.8fr)] xl:gap-10">
        <AuthOrbitHero />

        <section className="flex w-full min-w-0 items-center justify-center xl:justify-end">
          <div className="w-full min-w-0 max-w-[530px]">
            <div className="schooldb-auth-card relative overflow-hidden rounded-[30px] border border-border bg-card/95 p-5 shadow-[0_35px_100px_color-mix(in_srgb,var(--primary)_14%,transparent),0_8px_30px_rgba(15,23,42,.06),inset_0_1px_0_rgba(255,255,255,.95)] backdrop-blur-2xl sm:rounded-[36px] sm:p-8 xl:p-9">
              <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
              <div className="pointer-events-none absolute -right-20 -top-20 size-52 rounded-full bg-primary/6 blur-3xl" />
              <div className="schooldb-card-sheen pointer-events-none absolute inset-y-0 -left-1/2 w-1/3" aria-hidden="true" />
                <div className="relative mb-7">
                  <div className="mb-5 flex items-center gap-3">
                    <SchoolLogo
                      src={schoolLogo}
                      schoolName={schoolName}
                      sizes="44px"
                      className="size-11 rounded-2xl"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-foreground">
                        {schoolName}
                      </p>
                      <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-muted-foreground">
                        Secure school portal
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="size-3.5" />
                    Verified access
                  </div>
                  <h1 className="mt-4 text-3xl font-black tracking-[-0.05em] text-foreground sm:text-[2.45rem]">
                    {emailMode ? "Email verification" : "WhatsApp verification"}
                  </h1>
                  <p className="mt-2.5 max-w-md text-sm leading-6 text-muted-foreground">
                    {emailMode
                      ? `Receive a secure OTP on your ${schoolName} email ID.`
                      : "Use your registered mobile number to receive a secure OTP."}
                  </p>
                </div>

                <div className="relative mb-6 flex items-center justify-between gap-3 rounded-2xl border border-primary/15 bg-primary/5 px-4 py-3.5">
                  <span className="flex items-center gap-2 text-sm font-bold text-foreground">
                    {emailMode ? (
                      <Mail className="size-4 text-primary" />
                    ) : (
                      <ShieldCheck className="size-4 text-primary" />
                    )}
                    {emailMode ? "Email OTP" : "WhatsApp OTP"}
                  </span>
                  {emailMode && mobileOtpEnabled && (
                    <button
                      type="button"
                      onClick={() => switchLoginMode("OTP")}
                      className="text-xs font-bold text-primary transition hover:text-primary"
                    >
                      Back to WhatsApp login
                    </button>
                  )}
                </div>

                {!emailOtpEnabled && !mobileOtpEnabled ? (
                  <div className="rounded-2xl border border-primary/15 bg-primary/5 p-4 text-sm leading-6 text-foreground">
                    Continue with Google using the registered email for this school.
                  </div>
                ) : emailMode && accountChoices.length === 0 ? (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void (emailCodeSent
                        ? handleEmailCodeSignIn()
                        : handleSendEmailCode());
                    }}
                    className="space-y-5"
                  >
                    <label className="grid gap-2.5">
                      <span className="text-sm font-bold text-foreground">
                        {schooldbEmailOtp ? "Registered SchoolDB email ID" : "School email ID"}
                      </span>
                      <div className="group relative">
                        <Mail className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground transition group-focus-within:text-primary" />
                        <input
                          type="email"
                          inputMode="email"
                          autoComplete="username"
                          value={emailAddress}
                          onChange={(event) => setEmailAddress(event.target.value)}
                          placeholder="name@school.com"
                          disabled={emailCodeSent}
                          className="h-[56px] w-full rounded-2xl border border-border bg-muted/60 pl-12 pr-4 text-[15px] font-semibold text-foreground outline-none transition placeholder:font-medium placeholder:text-muted-foreground hover:border-primary/40 focus:border-primary/60 focus:bg-card focus:ring-4 focus:ring-primary/10 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                        />
                      </div>
                    </label>

                    {emailCodeSent ? (
                      <div className="grid gap-3">
                        <div className="flex items-end justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-foreground">
                              Email verification code
                            </p>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">
                              Sent to {emailAddress.trim()}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleSendEmailCode()}
                            disabled={resendTimer > 0 || isSending}
                            className="shrink-0 text-xs font-bold text-primary transition hover:text-primary disabled:cursor-not-allowed disabled:text-muted-foreground"
                          >
                            {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend code"}
                          </button>
                        </div>
                        <div className="group relative">
                          <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 text-muted-foreground transition group-focus-within:text-primary" />
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={emailCode}
                            onChange={(event) =>
                              setEmailCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                            }
                            placeholder="• • • • • •"
                            className="h-[60px] w-full rounded-2xl border border-border bg-muted/60 pl-12 pr-4 text-center text-xl font-extrabold tracking-[0.38em] text-foreground outline-none transition placeholder:tracking-[0.18em] placeholder:text-muted-foreground/70 hover:border-primary/40 focus:border-primary/60 focus:bg-card focus:ring-4 focus:ring-primary/10"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] leading-5 text-muted-foreground">
                        We will send a 6-digit verification code to your school email ID.
                      </p>
                    )}

                    {emailCodeSent && (
                      <button
                        type="button"
                        onClick={() => {
                          setEmailCodeSent(false);
                          setEmailCode("");
                          setResendTimer(0);
                        }}
                        className="text-xs font-bold text-muted-foreground transition hover:text-primary"
                      >
                        Use a different email address
                      </button>
                    )}

                    <button
                      type="submit"
                      disabled={isSending || signInStatus === "fetching"}
                      className="schooldb-primary-action group relative flex h-[54px] w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-primary px-5 text-sm font-extrabold text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                    >
                      {isSending ? (
                        <LoaderCircle className="size-5 animate-spin" />
                      ) : (
                        <>
                          {emailCodeSent ? "Verify & continue" : "Send email OTP"}
                          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                        </>
                      )}
                    </button>
                  </form>
                ) : accountChoices.length > 0 ? (
                  <div className="space-y-4">
                    <div className="flex gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3.5">
                      <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-300" />
                      <div>
                        <p className="text-sm font-bold text-foreground">
                          {emailMode ? "Email verified" : "Mobile number verified"}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-emerald-700 dark:text-emerald-300">
                          Select the person and role you want to continue as.
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-3" aria-label="Choose an account or role">
                      {accountChoices.map((account) => (
                        <button
                          key={account.id}
                          type="button"
                          disabled={isSending}
                          onClick={() => void handleAccountSelect(account.id)}
                          className="group flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[0_14px_30px_color-mix(in_srgb,var(--primary)_10%,transparent)] disabled:cursor-wait disabled:opacity-60"
                        >
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/5 text-primary">
                            <UserRoundCog className="size-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-extrabold text-foreground">
                              {account.name}
                            </span>
                            <span className="mt-1 block text-xs font-semibold text-muted-foreground">
                              {formatRole(account.role)}
                            </span>
                          </span>
                          {isSending ? (
                            <LoaderCircle className="size-5 animate-spin text-primary" />
                          ) : (
                            <ChevronRight className="size-5 text-muted-foreground/70 transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                          )}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => emailMode ? switchLoginMode("EMAIL") : resetPhone()}
                      className="text-xs font-bold text-muted-foreground transition hover:text-primary"
                    >
                      {emailMode ? "Use a different email address" : "Use a different mobile number"}
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void (pendingVerification ? handleSignIn() : handleSendOTP());
                    }}
                    className="space-y-5"
                  >
                    <OTPLogin
                      phoneNumber={phoneNumber}
                      otpCode={otpCode}
                      setPhoneNumber={setPhoneNumber}
                      setOtpCode={setOtpCode}
                      pendingVerification={pendingVerification}
                      otpInputRef={otpInputRef}
                      isSending={isSending}
                      resendTimer={resendTimer}
                      handleSendOTP={handleSendOTP}
                    />

                    {pendingVerification && (
                      <button
                        type="button"
                        onClick={resetPhone}
                        className="text-xs font-bold text-muted-foreground transition hover:text-primary"
                      >
                        Use a different mobile number
                      </button>
                    )}

                    <button
                      type="submit"
                      disabled={
                        isSending || (pendingVerification && otpCode.length !== 6)
                      }
                      className="schooldb-primary-action group relative flex h-[54px] w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-primary px-5 text-sm font-extrabold text-primary-foreground shadow-sm transition hover:-translate-y-0.5 hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                    >
                      {isSending ? (
                        <LoaderCircle className="size-5 animate-spin" />
                      ) : (
                        <>
                          {pendingVerification
                            ? "Verify & continue"
                            : "Send WhatsApp OTP"}
                          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                        </>
                      )}
                    </button>

                    {emailOtpEnabled && <div className="flex items-center gap-3 pt-1">
                      <div className="h-px flex-1 bg-muted" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                        Alternative sign in
                      </span>
                      <div className="h-px flex-1 bg-muted" />
                    </div>}
                    {emailOtpEnabled && <button
                      type="button"
                      onClick={() => switchLoginMode("EMAIL")}
                      className="group flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card text-sm font-bold text-foreground transition hover:border-primary/25 hover:bg-primary/5 hover:text-primary"
                    >
                      <Mail className="size-4 text-primary" />
                      Use email OTP instead
                      <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    </button>}
                  </form>
                )}

                {googleEnabled && !accountChoices.length && !pendingVerification && !emailCodeSent && (
                  <div className="mt-3 space-y-2">
                    <a href={`/api/v1/public/auth/google/start?schoolSlug=${encodeURIComponent(schoolSlug)}`}
                       className="flex h-12 w-full items-center justify-center gap-3 rounded-2xl border border-border bg-card text-sm font-bold text-foreground transition hover:border-primary/25 hover:bg-primary/5">
                      <GoogleSignInIcon />
                      Continue with Google
                    </a>
                    <p className="text-center text-[11px] text-muted-foreground">Use your registered Google email. Shared emails require OTP login.</p>
                  </div>
                )}

                <div className="my-7 flex items-center gap-3">
                  <div className="h-px flex-1 bg-muted" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                    New admission
                  </span>
                  <div className="h-px flex-1 bg-muted" />
                </div>

                <Link
                  href={"/" + schoolSlug + "/apply"}
                  className="group flex items-center justify-between rounded-2xl border border-border bg-muted/70 px-4 py-3.5 transition hover:border-primary/25 hover:bg-primary/5"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-card text-primary shadow-sm ring-1 ring-border">
                      <FileText className="size-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-foreground">
                        Apply for admission
                      </span>
                      <span className="mt-0.5 block text-[11px] font-medium text-muted-foreground">
                        Start a new student application
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                </Link>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 text-[11px] font-medium text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-emerald-500" />
                  Secure connection
                </span>
                <Link href="/security" className="transition hover:text-primary">
                  Security
                </Link>
                <Link href="/privacy-policy" className="transition hover:text-primary">
                  Privacy
                </Link>
                <span>Powered by SchoolDB</span>
              </div>
            </div>
        </section>
      </div>
    </main>
  );
}
