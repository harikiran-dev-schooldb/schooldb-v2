"use client";

import { useAuth } from "@clerk/nextjs";
import { BellRing, Download, Info, LoaderCircle, RefreshCw, Share, WifiOff, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  browserPushState,
  enableBrowserPush,
  isAppleMobile,
  isStandalonePwa,
  refreshBrowserPush,
  setBrowserPushSession,
  type BrowserPushState,
} from "@/lib/browser-push";
import { isSchoolDbProductionHost } from "@/lib/production-domain";
import { schoolSlugFromPath } from "@/lib/tenant-context";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export function PwaRegistration() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const pathname = usePathname();
  const schoolSlug = useMemo(() => schoolSlugFromPath(pathname), [pathname]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showAppleInstructions, setShowAppleInstructions] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [pushDialogOpen, setPushDialogOpen] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushState, setPushState] = useState<BrowserPushState>("available");
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const updateConnection = () => setOnline(navigator.onLine);
    updateConnection();
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  useEffect(() => {
    // Offline mode was retired. Remove snapshots, queued writes, and caches
    // created by earlier releases while retaining the worker for web push.
    localStorage.removeItem("schooldb:pwa:active-owner");
    if ("indexedDB" in window) indexedDB.deleteDatabase("schooldb-pwa");
    if ("caches" in window) {
      void caches.keys().then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith("schooldb-pwa-")).map((key) => caches.delete(key))),
      );
    }
    if (!("serviceWorker" in navigator)) return;

    const hostname = window.location.hostname.toLowerCase();
    const isLocalProductionPreview = process.env.NODE_ENV === "production"
      && ["localhost", "127.0.0.1", "[::1]", "::1"].includes(hostname);

    if (!isSchoolDbProductionHost(hostname) && !isLocalProductionPreview) {
      void navigator.serviceWorker.getRegistrations().then((registrations) =>
        Promise.all(registrations.map((registration) => registration.unregister())),
      );
      if ("caches" in window) {
        void caches.keys().then((keys) =>
          Promise.all(
            keys
              .filter((key) => key.startsWith("schooldb-pwa-"))
              .map((key) => caches.delete(key)),
          ),
        );
      }
      return;
    }

    const watchForUpdate = (registration: ServiceWorkerRegistration) => {
      if (registration.waiting && navigator.serviceWorker.controller) setUpdateReady(true);
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) {
            setUpdateReady(true);
          }
        });
      });
    };
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" })
        .then(watchForUpdate)
        .catch(() => {
          // Installation support should never interrupt the application UI.
        });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }

    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  useEffect(() => {
    if (!isSchoolDbProductionHost(window.location.hostname) || isStandalonePwa()) return;
    if (sessionStorage.getItem("schooldb:pwa-install-dismissed")) return;

    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setShowAppleInstructions(false);
    };

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    const appleInstructionTimer = isAppleMobile()
      ? window.setTimeout(() => setShowAppleInstructions(true), 0)
      : undefined;

    return () => {
      if (appleInstructionTimer !== undefined) window.clearTimeout(appleInstructionTimer);
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (!isLoaded || isSignedIn) return;
    void setBrowserPushSession(null);
  }, [isLoaded, isSignedIn]);

  useEffect(() => {
    if (!isSchoolDbProductionHost(window.location.hostname)) return;
    if (!isLoaded || !isSignedIn || !userId || !schoolSlug) return;
    if (pathname.includes("/login") || pathname.endsWith("/logout")) return;

    let cancelled = false;
    const prepare = async () => {
      const refreshed = await refreshBrowserPush(schoolSlug);
      if (cancelled || refreshed) {
        if (!cancelled) setPushState("enabled");
        return;
      }
      const nextState = browserPushState(schoolSlug);
      setPushState(nextState);
      if (nextState !== "available") return;
      const snoozedUntil = Number(localStorage.getItem(`schooldb:push-snooze:${schoolSlug}`) || 0);
      if (Date.now() < snoozedUntil) return;
      window.setTimeout(() => {
        if (!cancelled) setPushDialogOpen(true);
      }, 1_200);
    };
    void prepare();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, pathname, schoolSlug, userId]);

  function dismissInstallPrompt() {
    sessionStorage.setItem("schooldb:pwa-install-dismissed", "1");
    setInstallPrompt(null);
    setShowAppleInstructions(false);
  }

  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome !== "accepted") dismissInstallPrompt();
    setInstallPrompt(null);
  }

  async function enableNotifications() {
    if (!schoolSlug) return;
    setPushBusy(true);
    try {
      const enabled = await enableBrowserPush(schoolSlug);
      if (enabled) {
        setPushState("enabled");
        setPushDialogOpen(false);
        localStorage.removeItem(`schooldb:push-snooze:${schoolSlug}`);
        toast.success("SchoolDB notifications are enabled.");
      }
    } catch (error) {
      setPushState(browserPushState(schoolSlug));
      toast.error(error instanceof Error ? error.message : "Unable to enable notifications.");
    } finally {
      setPushBusy(false);
    }
  }

  function snoozeNotifications() {
    if (schoolSlug) {
      localStorage.setItem(
        `schooldb:push-snooze:${schoolSlug}`,
        String(Date.now() + 3 * 24 * 60 * 60 * 1_000),
      );
    }
    setPushDialogOpen(false);
  }

  async function applyUpdate() {
    const registration = await navigator.serviceWorker.getRegistration("/");
    if (!registration?.waiting) {
      window.location.reload();
      return;
    }
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
    registration?.waiting?.postMessage({ type: "SKIP_WAITING" });
  }

  return (
    <>
      {!online && (
        <aside
          role="status"
          aria-live="polite"
          className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-amber-300/60 bg-amber-50/95 p-3 text-amber-950 shadow-2xl backdrop-blur-xl dark:border-amber-400/25 dark:bg-amber-950/90 dark:text-amber-50 xl:bottom-4"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15">
            <WifiOff className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">You&apos;re offline</p>
            <p className="text-xs leading-5 opacity-80">Viewing the current screen is safe. Reconnect before saving changes.</p>
          </div>
        </aside>
      )}

      {online && (installPrompt || showAppleInstructions || updateReady) && (
        <aside className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border/70 bg-card/95 p-3 shadow-2xl backdrop-blur-xl xl:bottom-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {updateReady ? <RefreshCw className="size-5" /> : showAppleInstructions ? <Share className="size-5" /> : <Download className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{updateReady ? "SchoolDB update ready" : "Install SchoolDB"}</p>
            <p className="text-xs leading-5 text-muted-foreground">
              {updateReady
                ? "Reload to use the newest version of SchoolDB."
                : showAppleInstructions
                  ? "Tap Share, then Add to Home Screen. Open the installed app to enable iPhone notifications."
                  : "Install the app for faster access and reliable notifications."}
            </p>
          </div>
          {updateReady ? (
            <Button type="button" size="sm" onClick={() => void applyUpdate()}>Update</Button>
          ) : installPrompt ? (
            <Button type="button" size="sm" className="shrink-0" onClick={() => void install()}>
              Install
            </Button>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0 rounded-lg"
            aria-label="Dismiss"
            onClick={() => updateReady ? setUpdateReady(false) : dismissInstallPrompt()}
          >
            <X className="size-4" />
          </Button>
        </aside>
      )}

      <Dialog open={pushDialogOpen} onOpenChange={setPushDialogOpen}>
        <DialogContent
          showCloseButton={false}
          overlayClassName="bg-slate-950/60 backdrop-blur-[2px]"
          className="isolate max-w-[640px] gap-5 overflow-x-hidden rounded-[28px] border-primary/20 bg-card p-5 text-card-foreground shadow-[0_24px_80px_-20px_rgb(49_46_129_/_0.45)] sm:rounded-[32px] sm:p-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-48 overflow-hidden rounded-t-[inherit]"
          >
            <div className="absolute inset-0 bg-linear-to-bl from-primary/15 via-primary/5 to-transparent" />
            <div className="absolute -right-20 -top-36 h-72 w-96 -rotate-12 rounded-[45%] border border-primary/10 bg-linear-to-br from-indigo-500/15 to-violet-500/10" />
          </div>
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close"
              className="absolute right-3 top-3 size-11 rounded-full border border-border/70 bg-card/85 text-foreground shadow-sm hover:bg-muted sm:right-5 sm:top-5"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </DialogClose>
          <DialogHeader className="gap-0 pr-0 text-left">
            <div className="mb-5 flex min-w-0 items-center gap-3 pr-12 sm:mb-6 sm:gap-4">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-indigo-600 to-violet-700 text-white shadow-lg shadow-indigo-600/25 sm:size-16">
                <BellRing className="size-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xl font-extrabold tracking-tight">SchoolDB</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Notifications</p>
              </div>
            </div>
            <DialogTitle className="text-2xl font-extrabold leading-tight tracking-tight sm:text-[28px]">
              Stay updated by your school
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm leading-6 sm:text-[15px]">
              Allow SchoolDB to notify you about homework, attendance, fees, exams, leave decisions, and urgent announcements.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-start gap-3 rounded-2xl border border-primary/15 bg-primary/[0.06] p-3.5 text-sm leading-6 text-foreground sm:items-center sm:p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Info className="size-5" aria-hidden="true" />
            </span>
            <p className="min-w-0 border-l border-primary/20 pl-3">
              You can choose notification categories and inspect app status from the notification settings page.
            </p>
          </div>
          <DialogFooter className="gap-2 pt-1 sm:flex-wrap sm:items-center sm:gap-3">
            <Button type="button" variant="ghost" className="min-h-11 rounded-full sm:mr-auto" onClick={snoozeNotifications}>
              Not now
            </Button>
            {schoolSlug && (
              <Button asChild variant="outline" className="min-h-11 rounded-full border-primary/20 px-4">
                <Link href={`/${schoolSlug}/pwa`} onClick={() => setPushDialogOpen(false)}>Notification settings</Link>
              </Button>
            )}
            <Button
              type="button"
              disabled={pushBusy || pushState !== "available"}
              aria-busy={pushBusy}
              className="min-h-11 rounded-full bg-linear-to-r from-indigo-600 to-violet-700 px-5 text-white shadow-lg shadow-indigo-600/20 hover:brightness-110"
              onClick={() => void enableNotifications()}
            >
              {pushBusy && <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
              {pushBusy ? "Enabling…" : "Enable notifications"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
