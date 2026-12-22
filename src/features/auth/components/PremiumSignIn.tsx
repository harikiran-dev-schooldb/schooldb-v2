"use client";

import { SignIn } from "@clerk/nextjs";
import {
  BarChart3,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";

type PremiumSignInProps = {
  schoolSlug?: string;
};

export function PremiumSignIn({ schoolSlug }: PremiumSignInProps) {
  const dashboardUrl = schoolSlug ? `/${schoolSlug}` : "/choose-school";

  return (
    <main className="schooldb-auth-scene relative min-h-screen overflow-hidden bg-background">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-100 blur-3xl dark:bg-indigo-950/50" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-violet-100 blur-3xl dark:bg-violet-950/50" />
        <div className="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-50 blur-3xl dark:bg-cyan-950/30" />
      </div>

      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-8">
        <div className="grid w-full max-w-6xl overflow-hidden rounded-3xl border border-border bg-card shadow-xl shadow-slate-200/60 dark:shadow-none lg:grid-cols-2">
          {/* Left side */}
          <section className="hidden flex-col justify-between bg-muted/40 p-10 lg:flex xl:p-14">
            <div>
              {/* Logo */}
              <div className="mb-12 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary shadow-lg shadow-indigo-600/20">
                  <GraduationCap className="h-6 w-6 text-primary-foreground" />
                </div>

                <div>
                  <h1 className="text-xl font-bold tracking-tight text-foreground">
                    SchoolDB
                  </h1>

                  <p className="text-xs text-muted-foreground">
                    School Management Platform
                  </p>
                </div>
              </div>

              {/* Heading */}
              <div className="max-w-lg">
                <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-primary">
                  Welcome back
                </p>

                <h2 className="text-4xl font-bold leading-tight tracking-tight text-foreground xl:text-5xl">
                  Manage your school
                  <span className="block text-primary">smarter.</span>
                </h2>

                <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">
                  One powerful platform for students, teachers, attendance,
                  fees, academics and complete school administration.
                </p>
              </div>

              {/* Features */}
              <div className="mt-10 space-y-5">
                <Feature
                  icon={ShieldCheck}
                  title="Secure & Reliable"
                  description="Your school data stays protected."
                />

                <Feature
                  icon={BarChart3}
                  title="Powerful Analytics"
                  description="Make better decisions with real-time insights."
                />

                <Feature
                  icon={CheckCircle2}
                  title="Everything in One Place"
                  description="Manage your entire school from one platform."
                />
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} SchoolDB. All rights reserved.
            </p>
          </section>

          {/* Right side */}
          <section className="flex items-center justify-center bg-card p-6 sm:p-10 lg:p-14">
            <div className="w-full max-w-md">
              {/* Mobile logo */}
              <div className="mb-8 flex items-center justify-center gap-3 lg:hidden">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-md shadow-indigo-600/20">
                  <GraduationCap className="h-5 w-5 text-primary-foreground" />
                </div>

                <div>
                  <h1 className="font-bold text-foreground">SchoolDB</h1>

                  <p className="text-xs text-muted-foreground">
                    School Management Platform
                  </p>
                </div>
              </div>

              {/* Heading */}
              <div className="mb-8 text-center">
                <h2 className="text-2xl font-bold tracking-tight text-foreground">
                  Sign in to SchoolDB
                </h2>

                <p className="mt-2 text-sm text-muted-foreground">
                  Access your school management dashboard
                </p>
              </div>

              <SignIn
                forceRedirectUrl={dashboardUrl}
                fallbackRedirectUrl={dashboardUrl}
                appearance={{
                  variables: {
                    colorPrimary: "#4338ca",
                    colorBackground: "var(--card)",
                    colorForeground: "var(--foreground)",
                    colorMutedForeground: "var(--muted-foreground)",
                    colorInput: "var(--card)",
                    colorInputForeground: "var(--foreground)",
                    borderRadius: "0.75rem",
                  },

                  elements: {
                    rootBox: "w-full",
                    card: "w-full bg-transparent shadow-none border-0 p-0",

                    headerTitle: "hidden",
                    headerSubtitle: "hidden",

                    socialButtonsBlockButton:
                      "border border-border bg-card text-foreground shadow-sm hover:bg-muted",

                    socialButtonsBlockButtonText: "text-foreground font-medium",

                    formFieldLabel: "text-sm font-medium text-foreground",

                    formFieldInput:
                      "border-input bg-card text-foreground placeholder:text-muted-foreground shadow-sm focus:border-primary focus:ring-2 focus:ring-primary/20",

                    formButtonPrimary:
                      "bg-primary text-primary-foreground shadow-md shadow-indigo-600/20 hover:bg-primary/90",

                    footerActionLink:
                      "font-medium text-primary hover:text-primary/80",

                    identityPreviewText: "text-foreground",

                    formFieldSuccessText: "text-emerald-600 dark:text-emerald-400",

                    formFieldErrorText: "text-red-600 dark:text-red-400",

                    alert: "border border-border bg-muted/50 text-foreground",
                  },
                }}
              />

              <p className="mt-7 text-center text-xs leading-5 text-muted-foreground">
                By continuing, you agree to our{" "}
                <span className="font-medium text-foreground/80">Terms of Service</span> and{" "}
                <span className="font-medium text-foreground/80">Privacy Policy</span>.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function Feature({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card shadow-sm">
        <Icon className="h-5 w-5 text-primary" />
      </div>

      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>

        <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
