"use client";

import { Fragment, useEffect, useMemo, useRef, useState, useId } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  Compass,
  CornerDownLeft,
  FileText,
  GraduationCap,
  LoaderCircle,
  MessageSquare,
  Mic,
  MicOff,
  ReceiptIndianRupee,
  Search,
  Sparkles,
  Star,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { nextResultIndex } from "@/lib/premium-interactions";
import { useSchool } from "@/contexts/school-context";
import { workspacePages } from "@/lib/workspace-navigation";
import {
  EMPTY_WORKSPACE_PREFERENCES,
  parseWorkspacePreferences,
  updateWorkspacePreferences,
  workspacePreferenceKey,
  sanitizeWorkspacePreferences,
  type WorkspacePreferences,
} from "@/lib/workspace-preferences";
import { cn } from "@/lib/utils";
import { JarvisArcReactor, type JarvisReactorState } from "./JarvisArcMic";
import { JarvisGlobeCanvas } from "./JarvisGlobeCanvas";
import {
  JARVIS_LANG_OPTIONS,
  extractWakePhrase,
  getJarvisSuggestions,
  parseJarvisIntent,
  playJarvisWakeChime,
  runJarvisAnswer,
  speakJarvisReply,
  stopJarvisSpeech,
  type JarvisAnswerResult,
  type JarvisAnswerTopic,
  type JarvisLang,
  type JarvisVoicePersona,
} from "./jarvis-engine";

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => BrowserSpeechRecognition;
  webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
};

type SearchResult = {
  id: string;
  type: "Action" | "Student" | "Teacher" | "Admission" | "Receipt" | "Query" | "Page";
  title: string;
  description: string;
  href: string;
};

const QUICK_ACTIONS: Array<{ id: string; title: string; description: string; route: string; keywords: string }> = [
  { id: "mark-attendance", title: "Mark attendance", description: "Open daily register and mark students", route: "attendance", keywords: "attendance present absent register mark" },
  { id: "collect-fee", title: "Collect fee payment", description: "Record cash, UPI, or Cashfree payment", route: "fees/collection", keywords: "fee pay collect receipt payment cash upi" },
  { id: "students-dir", title: "Open student directory", description: "Browse, filter, or add student records", route: "students", keywords: "student add directory admission roster" },
  { id: "review-admissions", title: "Review admissions", description: "Triage submitted and pending applications", route: "admissions/reviews", keywords: "admission enquiry intake review apply" },
  { id: "export-reports", title: "Export reports", description: "Download CSV, XLSX, or school summaries", route: "reports", keywords: "report export csv xlsx download summary" },
  { id: "analytics", title: "School analytics", description: "Review KPIs, attendance, and finance trends", route: "management-analytics", keywords: "analytics intelligence kpi trends chart" },
  { id: "expenses", title: "Record expense", description: "Track school operating expenses", route: "expenses", keywords: "expense bill voucher spend" },
];

const RESULT_TYPE_META: Record<SearchResult["type"], { icon: typeof Search; badgeClass: string; groupLabel: string }> = {
  Action: { icon: Zap, badgeClass: "bg-primary/12 text-primary dark:bg-primary/15 dark:text-primary", groupLabel: "Quick Actions" },
  Page: { icon: Compass, badgeClass: "bg-slate-500/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300", groupLabel: "Workspace Pages" },
  Student: { icon: GraduationCap, badgeClass: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent", groupLabel: "Students" },
  Teacher: { icon: Users, badgeClass: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent", groupLabel: "Teachers" },
  Admission: { icon: UserPlus, badgeClass: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent", groupLabel: "Admissions" },
  Receipt: { icon: ReceiptIndianRupee, badgeClass: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent", groupLabel: "Fee Receipts" },
  Query: { icon: MessageSquare, badgeClass: "bg-brand-accent/12 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent", groupLabel: "Support Queries" },
};

type ApiEnvelope = {
  success: boolean;
  data?: SearchResult[];
  message?: string;
};

type PendingCommand = {
  title: string;
  description: string;
  route: string;
  requiresConfirm: boolean;
};

const STATE_ACCENT: Record<
  JarvisReactorState,
  { panel: string; badge: string; label: string }
> = {
  idle: {
    panel: "border-cyan-500/20 from-[#031420] via-[#041d2e] to-[#02101a]",
    badge: "text-cyan-300",
    label: "Jarvis Ready",
  },
  listening: {
    panel: "border-cyan-500/25 from-[#031420] via-[#042136] to-[#02101a]",
    badge: "text-cyan-300",
    label: "Jarvis Listening · Tap to stop",
  },
  thinking: {
    panel: "border-amber-500/25 from-[#1b1102] via-[#281803] to-[#120b01]",
    badge: "text-amber-300",
    label: "Jarvis Checking Live Data…",
  },
  ready: {
    panel: "border-emerald-500/25 from-[#021b14] via-[#042a1f] to-[#01120d]",
    badge: "text-emerald-300",
    label: "Jarvis Answer Ready",
  },
  error: {
    panel: "border-rose-500/25 from-[#20040b] via-[#2c0610] to-[#140207]",
    badge: "text-rose-300",
    label: "Jarvis Notice",
  },
};

export function GlobalSearch({ schoolSlug }: { schoolSlug: string }) {
  const router = useRouter();
  const { school, membership, teacherAccess } = useSchool();
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const wakeRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const wakeRestartTimerRef = useRef<number | null>(null);
  const wakeActionTimerRef = useRef<number | null>(null);
  const wakeBlockedRef = useRef(false);
  const wakeEnabledRef = useRef(false);
  const openRef = useRef(false);
  const listeningRef = useRef(false);
  const voiceLangRef = useRef<JarvisLang>("en-IN");
  const speakEnabledRef = useRef(true);
  const startWakeListenerRef = useRef<() => void>(() => {});
  const toggleVoiceSearchRef = useRef<() => void>(() => {});
  const executeJarvisTextRef = useRef<(rawText: string, fromVoice: boolean) => void>(() => {});
  const finalTranscriptRef = useRef("");
  const answerAbortRef = useRef<AbortController | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioRafRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [wakeEnabled, setWakeEnabled] = useState(false);
  const [jarvisState, setJarvisState] = useState<JarvisReactorState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [voiceLang, setVoiceLang] = useState<JarvisLang>("en-IN");
  const [voicePersona, setVoicePersona] = useState<JarvisVoicePersona>("jarvis");
  const [speakEnabled, setSpeakEnabled] = useState(true);
  const [voiceNote, setVoiceNote] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [jarvisAnswer, setJarvisAnswer] = useState<JarvisAnswerResult | null>(null);
  const [pendingCommand, setPendingCommand] = useState<PendingCommand | null>(null);
  const jarvisActive =
    listening ||
    jarvisState === "thinking" ||
    Boolean(jarvisAnswer) ||
    Boolean(pendingCommand) ||
    Boolean(voiceError);
  const listId = useId();
  const [activeIndex, setActiveIndex] = useState(-1);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [kind, setKind] = useState<"All" | SearchResult["type"]>("All");
  const pages = useMemo(() => workspacePages(school, membership, teacherAccess), [school, membership, teacherAccess]);
  const allowed = useMemo(() => new Set(pages.map(page => page.href)), [pages]);
  const jarvisSuggestions = useMemo(() => getJarvisSuggestions(allowed), [allowed]);
  const preferenceKey = workspacePreferenceKey(schoolSlug, membership.id);
  const [preferences, setPreferences] = useState<WorkspacePreferences>(EMPTY_WORKSPACE_PREFERENCES);
  const safePreferences = sanitizeWorkspacePreferences(preferences, allowed);
  const toResult = (page: (typeof pages)[number]): SearchResult => ({
    id: `page-${page.href}`,
    type: "Page",
    title: page.title,
    description: page.group,
    href: `/${schoolSlug}/${page.href}`,
  });
  const shortcutRoutes = [
    ...new Set([
      ...safePreferences.pinned,
      ...safePreferences.recent,
      "dashboard",
      "teacher/dashboard",
      "admissions/dashboard",
      "students",
      "attendance",
      "fees/dashboard",
      "queries",
      ...pages.map(page => page.href),
    ]),
  ]
    .filter(href => allowed.has(href))
    .slice(0, 12);
  const shortcuts = shortcutRoutes.flatMap(href => {
    const page = pages.find(entry => entry.href === href);
    return page ? [toResult(page)] : [];
  });

  function loadPreferences() {
    try {
      setPreferences(parseWorkspacePreferences(window.localStorage.getItem(preferenceKey), allowed));
      const savedPersona = window.localStorage.getItem("schooldb:jarvis-voice-persona");
      if (savedPersona === "jarvis" || savedPersona === "siri" || savedPersona === "ultron") {
        setVoicePersona(savedPersona);
      }
    } catch {
      setPreferences(EMPTY_WORKSPACE_PREFERENCES);
    }
  }

  function savePreference(href: string, action: "pin" | "visit") {
    const next = updateWorkspacePreferences(safePreferences, href, action, allowed);
    setPreferences(next);
    try {
      window.localStorage.setItem(preferenceKey, JSON.stringify(next));
      window.dispatchEvent(new Event("schooldb:workspace-preferences"));
    } catch {
      /* Browser storage is optional. */
    }
  }

  const pageResults = useMemo<SearchResult[]>(() => {
    const term = query.trim().toLowerCase();
    if (term.length < 2) return [];
    return pages
      .filter(page => `${page.title} ${page.group} ${page.href}`.toLowerCase().includes(term))
      .slice(0, 10)
      .map(page => ({
        id: `page-${page.href}`,
        type: "Page",
        title: page.title,
        description: page.group,
        href: `/${schoolSlug}/${page.href}`,
      }));
  }, [query, pages, schoolSlug]);

  const quickActions = useMemo<SearchResult[]>(() => {
    const term = query.trim().toLowerCase();
    return QUICK_ACTIONS.filter(action => allowed.has(action.route))
      .filter(action => !term || `${action.title} ${action.description} ${action.keywords}`.toLowerCase().includes(term))
      .slice(0, term ? 4 : 5)
      .map(action => ({
        id: `action-${action.id}`,
        type: "Action",
        title: action.title,
        description: action.description,
        href: `/${schoolSlug}/${action.route}`,
      }));
  }, [allowed, query, schoolSlug]);

  const matches = (
    query.trim().length < 2
      ? kind === "All"
        ? [...quickActions, ...shortcuts]
        : kind === "Action"
          ? quickActions
          : kind === "Page"
            ? shortcuts
            : []
      : [...(kind === "All" || kind === "Action" ? quickActions : []), ...pageResults, ...results]
  ).filter(result => kind === "All" || result.type === kind);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        try {
          setPreferences(parseWorkspacePreferences(window.localStorage.getItem(preferenceKey), allowed));
        } catch {
          setPreferences(EMPTY_WORKSPACE_PREFERENCES);
        }
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [preferenceKey, allowed]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(focusTimer);
  }, [open]);

  useEffect(() => {
    const normalized = query.trim();
    if (!open || normalized.length < 2 || kind === "Page" || kind === "Action") return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/v1/search?q=${encodeURIComponent(normalized)}`, {
          signal: controller.signal,
          headers: {
            "x-school-slug": schoolSlug,
            "x-school-pathname": "/api/v1/search",
            "x-school-method": "GET",
          },
        });
        const payload = (await response.json()) as ApiEnvelope;
        if (!response.ok || !payload.success) {
          throw new Error(payload.message || "Search is unavailable.");
        }
        if (!controller.signal.aborted) setResults(payload.data || []);
      } catch (searchError) {
        if (controller.signal.aborted || (searchError instanceof DOMException && searchError.name === "AbortError")) return;
        setResults([]);
        setError(searchError instanceof Error ? searchError.message : "Search is unavailable.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, schoolSlug, kind]);

  function openResult(result: SearchResult) {
    if (result.type === "Page") savePreference(result.id.slice(5), "visit");
    updateOpen(false);
    router.push(result.href);
  }

  function updateQuery(value: string) {
    setActiveIndex(-1);
    setQuery(value);
    setResults([]);
    setLoading(value.trim().length >= 2 && kind !== "Page" && kind !== "Action");
    setError("");
  }

  function stopAudioMonitor() {
    if (audioRafRef.current !== null) {
      window.cancelAnimationFrame(audioRafRef.current);
      audioRafRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }

  async function startAudioMonitor() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!recognitionRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const AudioCtor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const ctx = new AudioCtor();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      audioStreamRef.current = stream;
      audioCtxRef.current = ctx;

      const sample = () => {
        if (!recognitionRef.current || !audioCtxRef.current) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          sum += data[i];
        }
        const normalized = Math.min(1, Math.max(0, (sum / data.length - 8) / 72));
        setAudioLevel(normalized);
        audioRafRef.current = window.requestAnimationFrame(sample);
      };
      audioRafRef.current = window.requestAnimationFrame(sample);
    } catch {
      /* Fallback smoothly to pure CSS reactor animation if mic meter isn't granted. */
    }
  }

  function clearPendingCommand() {
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    setPendingCommand(null);
  }

  function clearJarvisPanel() {
    answerAbortRef.current?.abort();
    answerAbortRef.current = null;
    clearPendingCommand();
    stopJarvisSpeech();
    setJarvisAnswer(null);
    setVoiceError("");
    setVoiceNote("");
    setJarvisState("idle");
  }

  function stopVoiceSearch() {
    const active = recognitionRef.current;
    recognitionRef.current = null;
    stopAudioMonitor();
    if (active) {
      try {
        active.stop();
      } catch {
        /* Recognition may already have ended. */
      }
    }
    setListening(false);
    setJarvisState((prev) => (prev === "listening" ? "idle" : prev));
  }

  async function executeJarvisAnswer(topic: JarvisAnswerTopic, promptText: string, shouldSpeak: boolean) {
    answerAbortRef.current?.abort();
    clearPendingCommand();
    stopJarvisSpeech();
    const controller = new AbortController();
    answerAbortRef.current = controller;
    setVoiceError("");
    setVoiceNote(promptText);
    setJarvisAnswer(null);
    setJarvisState("thinking");

    try {
      const answer = await runJarvisAnswer(topic, schoolSlug, allowed, controller.signal);
      if (controller.signal.aborted) return;
      setJarvisAnswer(answer);
      setJarvisState("ready");
      if (shouldSpeak && speakEnabled) {
        speakJarvisReply(answer.spokenText, voiceLang, voicePersona);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setJarvisState("error");
      setVoiceError(err instanceof Error ? err.message : "Could not fetch live school data.");
    }
  }

  function executeJarvisText(rawText: string, fromVoice: boolean) {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const intent = parseJarvisIntent(trimmed, allowed, pages);
    if (intent.kind === "answer") {
      void executeJarvisAnswer(intent.topic, trimmed, fromVoice);
      return;
    }
    if (intent.kind === "navigate") {
      clearPendingCommand();
      setJarvisAnswer(null);
      setVoiceError("");
      setVoiceNote(trimmed);
      setJarvisState("ready");
      setPendingCommand({
        title: intent.title,
        description: intent.description,
        route: intent.route,
        requiresConfirm: intent.requiresConfirm,
      });
      if (fromVoice && speakEnabled) {
        speakJarvisReply(
          intent.requiresConfirm
            ? `Ready to open ${intent.title}. Tap confirm to proceed.`
            : `Opening ${intent.title}.`,
          voiceLang,
          voicePersona,
        );
      }
      if (!intent.requiresConfirm) {
        navTimerRef.current = window.setTimeout(() => {
          navTimerRef.current = null;
          setPendingCommand(null);
          updateOpen(false);
          router.push(`/${schoolSlug}/${intent.route}`);
        }, 1250);
      }
      return;
    }
    // Search intent: strip prefixes like "find" / "search"
    setJarvisAnswer(null);
    clearPendingCommand();
    setJarvisState("idle");
    updateQuery(intent.searchText);
    if (fromVoice && intent.searchText) {
      setVoiceNote(`Searching “${intent.searchText}”`);
    }
  }

  function toggleVoiceSearch() {
    if (listening) {
      stopVoiceSearch();
      return;
    }
    clearPendingCommand();
    stopJarvisSpeech();
    setJarvisAnswer(null);
    setVoiceError("");
    setVoiceNote("");
    finalTranscriptRef.current = "";
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setJarvisState("error");
      setVoiceError("Voice search is not supported in this browser. Try Chrome or Edge.");
      return;
    }
    try {
      const recognition = new Recognition();
      recognition.lang = voiceLang;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) return;
        let transcript = "";
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0].transcript;
        }
        const cleaned = transcript.trim();
        finalTranscriptRef.current = cleaned;
        setVoiceNote(cleaned);
        if (cleaned) updateQuery(cleaned);
      };
      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) return;
        stopAudioMonitor();
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setJarvisState("error");
          setVoiceError("Microphone permission denied. Allow mic access in your browser.");
        } else if (event.error !== "aborted" && event.error !== "no-speech") {
          setJarvisState("error");
          setVoiceError("Could not capture voice. Please try again.");
        } else {
          setJarvisState("idle");
        }
        recognitionRef.current = null;
        setListening(false);
      };
      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;
        recognitionRef.current = null;
        stopAudioMonitor();
        setListening(false);
        const spoken = finalTranscriptRef.current.trim();
        finalTranscriptRef.current = "";
        if (spoken) {
          executeJarvisText(spoken, true);
        } else {
          setJarvisState((prev) => (prev === "listening" ? "idle" : prev));
        }
        inputRef.current?.focus();
      };
      recognitionRef.current = recognition;
      setListening(true);
      setJarvisState("listening");
      recognition.start();
      void startAudioMonitor();
    } catch {
      recognitionRef.current = null;
      stopAudioMonitor();
      setJarvisState("error");
      setVoiceError("Could not start microphone.");
      setListening(false);
    }
  }

  function stopWakeListener() {
    if (wakeRestartTimerRef.current !== null) {
      window.clearTimeout(wakeRestartTimerRef.current);
      wakeRestartTimerRef.current = null;
    }
    const active = wakeRecognitionRef.current;
    wakeRecognitionRef.current = null;
    if (active) {
      try {
        active.abort();
      } catch {
        /* Ignore abort errors when releasing wake listener. */
      }
    }
  }

  function startWakeListener() {
    if (
      !wakeEnabledRef.current ||
      wakeBlockedRef.current ||
      openRef.current ||
      listeningRef.current ||
      recognitionRef.current ||
      wakeRecognitionRef.current
    ) {
      return;
    }
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      wakeBlockedRef.current = true;
      setWakeEnabled(false);
      setOpen(true);
      setJarvisState("error");
      setVoiceError("“Hey Jarvis” wake word is not supported in this browser. Try Chrome or Edge.");
      return;
    }
    try {
      const rec = new Recognition();
      rec.lang = voiceLangRef.current;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = true;
      rec.onresult = (event) => {
        if (wakeRecognitionRef.current !== rec) return;
        let combined = "";
        for (let i = Math.max(0, event.results.length - 3); i < event.results.length; i += 1) {
          combined += `${event.results[i][0].transcript} `;
        }
        const { woke, command } = extractWakePhrase(combined);
        if (!woke) return;

        // Release wake listener BEFORE opening active command listener
        stopWakeListener();
        if (speakEnabledRef.current) playJarvisWakeChime();
        loadPreferences();
        setOpen(true);
        if (wakeActionTimerRef.current !== null) window.clearTimeout(wakeActionTimerRef.current);

        // If user said "Hey Jarvis, <command>" in one breath, execute it directly.
        if (command.length >= 3) {
          wakeActionTimerRef.current = window.setTimeout(() => {
            wakeActionTimerRef.current = null;
            executeJarvisTextRef.current(command, true);
          }, 180);
        } else {
          wakeActionTimerRef.current = window.setTimeout(() => {
            wakeActionTimerRef.current = null;
            toggleVoiceSearchRef.current();
          }, 260);
        }
      };
      rec.onerror = (event) => {
        if (wakeRecognitionRef.current !== rec) return;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          wakeBlockedRef.current = true;
          stopWakeListener();
          setWakeEnabled(false);
          setOpen(true);
          setJarvisState("error");
          setVoiceError("Microphone permission denied. Allow mic access in Chrome to use “Hey Jarvis”.");
        }
      };
      rec.onend = () => {
        if (wakeRecognitionRef.current !== rec) return;
        wakeRecognitionRef.current = null;
        if (
          wakeEnabledRef.current &&
          !wakeBlockedRef.current &&
          !openRef.current &&
          !listeningRef.current
        ) {
          if (wakeRestartTimerRef.current !== null) window.clearTimeout(wakeRestartTimerRef.current);
          wakeRestartTimerRef.current = window.setTimeout(() => {
            wakeRestartTimerRef.current = null;
            startWakeListenerRef.current();
          }, 800);
        }
      };
      wakeRecognitionRef.current = rec;
      rec.start();
    } catch {
      wakeRecognitionRef.current = null;
      setWakeEnabled(false);
    }
  }

  function toggleWakeWord() {
    if (wakeEnabled) {
      wakeEnabledRef.current = false;
      setWakeEnabled(false);
      stopWakeListener();
      return;
    }
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setOpen(true);
      setJarvisState("error");
      setVoiceError("“Hey Jarvis” wake word is not supported in this browser. Try Chrome or Edge.");
      return;
    }
    wakeBlockedRef.current = false;
    wakeEnabledRef.current = true;
    setWakeEnabled(true);
    if (!open && !listening) {
      startWakeListener();
    }
  }

  function selectVoicePersona(next: JarvisVoicePersona) {
    setVoicePersona(next);
    try {
      window.localStorage.setItem("schooldb:jarvis-voice-persona", next);
    } catch {
      /* Ignore storage errors. */
    }
    if (speakEnabled) {
      speakJarvisReply(
        next === "ultron"
          ? "SchoolDB Ultron mode online."
          : next === "jarvis"
            ? "SchoolDB Jarvis voice online, sir."
            : "Hi, I'm SchoolDB. Ready to help.",
        voiceLang,
        next,
      );
    }
  }

  useEffect(() => {
    wakeEnabledRef.current = wakeEnabled;
    openRef.current = open;
    listeningRef.current = listening;
    voiceLangRef.current = voiceLang;
    speakEnabledRef.current = speakEnabled;
    startWakeListenerRef.current = startWakeListener;
    toggleVoiceSearchRef.current = toggleVoiceSearch;
    executeJarvisTextRef.current = executeJarvisText;
  });

  useEffect(() => {
    if (!wakeEnabled) {
      stopWakeListener();
      return;
    }
    if (open || listening) {
      stopWakeListener();
      return;
    }
    if (wakeRestartTimerRef.current !== null) window.clearTimeout(wakeRestartTimerRef.current);
    wakeRestartTimerRef.current = window.setTimeout(() => {
      wakeRestartTimerRef.current = null;
      startWakeListenerRef.current();
    }, 650);
  }, [wakeEnabled, open, listening, voiceLang]);

  useEffect(() => {
    return () => {
      if (wakeRestartTimerRef.current !== null) window.clearTimeout(wakeRestartTimerRef.current);
      if (wakeActionTimerRef.current !== null) window.clearTimeout(wakeActionTimerRef.current);
      const activeWake = wakeRecognitionRef.current;
      wakeRecognitionRef.current = null;
      if (activeWake) {
        try {
          activeWake.abort();
        } catch {
          /* Ignore abort errors during unmount. */
        }
      }
      answerAbortRef.current?.abort();
      if (navTimerRef.current !== null) window.clearTimeout(navTimerRef.current);
      stopJarvisSpeech();
      if (audioRafRef.current !== null) window.cancelAnimationFrame(audioRafRef.current);
      if (audioStreamRef.current) audioStreamRef.current.getTracks().forEach((track) => track.stop());
      if (audioCtxRef.current) void audioCtxRef.current.close().catch(() => undefined);
      const active = recognitionRef.current;
      recognitionRef.current = null;
      if (active) {
        try {
          active.abort();
        } catch {
          /* Ignore abort errors during unmount. */
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!open || !jarvisActive) return;
    const onEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        stopVoiceSearch();
        clearJarvisPanel();
        setOpen(false);
        setActiveIndex(-1);
        setQuery("");
        setKind("All");
        setResults([]);
        setLoading(false);
        setError("");
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  });

  function updateOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      stopVoiceSearch();
      clearJarvisPanel();
      setActiveIndex(-1);
      setQuery("");
      setKind("All");
      setResults([]);
      setLoading(false);
      setError("");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Search SchoolDB"
        title="Search SchoolDB (⌘K)"
        className="size-10 rounded-full border border-border/80 bg-card text-foreground/75 shadow-xs transition-all hover:border-primary/35 hover:bg-secondary/35 hover:text-foreground lg:h-10 lg:w-60 lg:justify-between lg:px-3.5"
        onClick={() => {
          loadPreferences();
          setOpen(true);
        }}
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="size-3.5 shrink-0" />
          <span className="hidden truncate text-xs font-medium text-foreground/75 lg:inline">
            Search or jump to…
          </span>
        </span>
        <kbd className="hidden shrink-0 rounded-full border border-border/80 bg-muted/60 px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground/70 lg:inline">
          ⌘K
        </kbd>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-pressed={wakeEnabled}
        aria-label={wakeEnabled ? "Disable Hey SchoolDB wake word" : "Enable Hey SchoolDB wake word"}
        title={
          wakeEnabled
            ? "“Hey SchoolDB” is ON — say “Hey SchoolDB” or “Hey Jarvis” anytime (click to turn off)"
            : "Turn on “Hey SchoolDB” hands-free wake word (also responds to “Hey Jarvis”)"
        }
        onClick={toggleWakeWord}
        className={cn(
          "relative size-10 shrink-0 rounded-full border shadow-xs transition-all",
          wakeEnabled
            ? voicePersona === "ultron"
              ? "border-rose-500/75 bg-[#20040b] text-rose-300 shadow-[0_0_16px_rgba(244,63,94,0.45)] hover:bg-[#310611]"
              : "border-cyan-400/70 bg-[#031826] text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.4)] hover:bg-[#052438]"
            : "border-border/80 bg-card text-foreground/70 hover:border-cyan-400/50 hover:bg-cyan-500/10 hover:text-cyan-600 dark:hover:text-cyan-400",
        )}
      >
        {wakeEnabled ? (
          <JarvisArcReactor state={voicePersona === "ultron" ? "error" : "listening"} size="sm" />
        ) : (
          <Mic className="size-4" />
        )}
      </Button>

      <Dialog open={open && !jarvisActive} onOpenChange={updateOpen}>
        <DialogContent className="flex max-h-[88dvh] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card/95 p-0 shadow-2xl backdrop-blur-2xl">
          <DialogHeader className="sr-only">
            <DialogTitle>Search SchoolDB</DialogTitle>
            <DialogDescription>
              Find accessible pages, students, teachers, admissions, receipts and support queries.
            </DialogDescription>
          </DialogHeader>

          {/* Integrated command input */}
          <div className="flex shrink-0 items-center gap-2.5 border-b border-border/75 px-4 py-3.5">
            {listening || jarvisState !== "idle" ? (
              <JarvisArcReactor state={jarvisState} audioLevel={audioLevel} size="sm" />
            ) : loading ? (
              <LoaderCircle className="size-4.5 shrink-0 animate-spin text-primary" />
            ) : (
              <Search className="size-4.5 shrink-0 text-muted-foreground" />
            )}
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  const next = nextResultIndex(activeIndex, matches.length, event.key === "ArrowDown" ? 1 : -1);
                  setActiveIndex(next);
                  if (next >= 0) document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
                } else if (event.key === "Enter" && !loading) {
                  const intent = parseJarvisIntent(query, allowed, pages);
                  if (intent.kind === "answer") {
                    event.preventDefault();
                    void executeJarvisAnswer(intent.topic, query, true);
                  } else if (intent.kind === "navigate" && matches.length === 0) {
                    event.preventDefault();
                    executeJarvisText(query, false);
                  } else if (matches.length) {
                    event.preventDefault();
                    openResult(matches[activeIndex] ?? matches[0]);
                  }
                }
              }}
              placeholder={listening ? "Listening… ask or say a command" : "Search, or ask “How is attendance today?”…"}
              aria-label="Search SchoolDB records"
              className="h-8 min-w-0 flex-1 bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  updateQuery("");
                  setVoiceNote("");
                  inputRef.current?.focus();
                }}
                className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={toggleVoiceSearch}
              aria-pressed={listening}
              aria-label={listening ? "Stop voice search" : "Talk to Jarvis"}
              title={listening ? "Stop listening" : "Talk to Jarvis (voice commands & answers)"}
              className={cn(
                "mr-6 inline-flex size-8 shrink-0 items-center justify-center rounded-full border transition-all",
                listening
                  ? "border-cyan-400/70 bg-cyan-500/15 text-cyan-500 shadow-[0_0_16px_rgba(34,211,238,0.45)]"
                  : jarvisState === "thinking"
                    ? "border-amber-400/70 bg-amber-500/15 text-amber-500"
                    : jarvisState === "ready"
                      ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-500"
                      : "border-border/80 bg-muted/40 text-muted-foreground hover:border-cyan-400/50 hover:bg-cyan-500/10 hover:text-cyan-600 dark:hover:text-cyan-400",
              )}
            >
              {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </button>
          </div>

          {/* Jarvis Arc Reactor Voice Command & Live Answer Panel (circular only — no outer square) */}
          {listening || jarvisState === "thinking" || jarvisAnswer || pendingCommand || voiceError ? (
            <div
              className={cn(
                "flex shrink-0 flex-col items-center justify-center gap-2.5 border-b bg-gradient-to-b px-4 py-3.5 text-center text-white transition-colors duration-300",
                STATE_ACCENT[jarvisState].panel,
              )}
            >
              <div className="flex w-full items-center justify-between gap-2 text-[10px]">
                <div className="inline-flex items-center rounded-full border border-white/15 bg-white/5 p-0.5">
                  {JARVIS_LANG_OPTIONS.map((option) => (
                    <button
                      key={option.code}
                      type="button"
                      onClick={() => setVoiceLang(option.code)}
                      title={`Voice language: ${option.name}`}
                      className={cn(
                        "rounded-full px-2 py-0.5 font-mono font-bold transition-colors",
                        voiceLang === option.code
                          ? "bg-white/20 text-white"
                          : "text-white/55 hover:text-white",
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <span className={cn("font-mono font-bold uppercase tracking-[0.2em]", STATE_ACCENT[jarvisState].badge)}>
                  {STATE_ACCENT[jarvisState].label}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !speakEnabled;
                      setSpeakEnabled(next);
                      if (!next) stopJarvisSpeech();
                    }}
                    aria-label={speakEnabled ? "Mute Jarvis voice replies" : "Unmute Jarvis voice replies"}
                    title={speakEnabled ? "Voice replies ON" : "Voice replies OFF"}
                    className="rounded-full border border-white/15 bg-white/5 p-1 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
                  >
                    {speakEnabled ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
                  </button>
                  {!listening ? (
                    <button
                      type="button"
                      onClick={clearJarvisPanel}
                      aria-label="Close Jarvis panel"
                      className="rounded-full border border-white/15 bg-white/5 p-1 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
                    >
                      <X className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>

              {listening || jarvisState === "thinking" ? (
                <>
                  <button
                    type="button"
                    onClick={listening ? stopVoiceSearch : clearJarvisPanel}
                    aria-label={listening ? "Stop listening" : "Cancel request"}
                    className="group relative flex items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <JarvisArcReactor state={jarvisState} audioLevel={audioLevel} size="lg" />
                  </button>
                  <p className="max-w-md text-xs text-white/85">
                    {voiceNote
                      ? `“${voiceNote}”`
                      : "Try “How is attendance today?”, “Fee dues”, “Pending requests”, or “Open students”…"}
                  </p>
                </>
              ) : jarvisAnswer ? (
                <div className="w-full max-w-lg rounded-2xl border border-emerald-400/25 bg-black/25 p-3.5 text-left backdrop-blur-sm">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => speakJarvisReply(jarvisAnswer.spokenText, voiceLang, voicePersona)}
                      title="Replay spoken answer"
                      className="shrink-0 rounded-full transition-transform hover:scale-105"
                    >
                      <JarvisArcReactor state="ready" size="md" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">
                        {jarvisAnswer.title}
                      </p>
                      <p className="mt-0.5 text-xl font-bold tracking-tight text-white">
                        {jarvisAnswer.headline}
                      </p>
                      <p className="mt-0.5 text-xs text-white/75">{jarvisAnswer.subtitle}</p>
                    </div>
                  </div>
                  {jarvisAnswer.metrics.length > 0 ? (
                    <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {jarvisAnswer.metrics.map((metric) => (
                        <div
                          key={metric.label}
                          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5"
                        >
                          <p className="text-[10px] text-white/55">{metric.label}</p>
                          <p className="text-sm font-bold text-white">{metric.value}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => speakJarvisReply(jarvisAnswer.spokenText, voiceLang, voicePersona)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/85 hover:bg-white/15"
                    >
                      <Volume2 className="size-3.5" /> Speak again
                    </button>
                    {jarvisAnswer.href ? (
                      <button
                        type="button"
                        onClick={() => {
                          const target = jarvisAnswer.href!;
                          updateOpen(false);
                          router.push(target);
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-bold text-emerald-950 transition-colors hover:bg-emerald-400"
                      >
                        {jarvisAnswer.ctaLabel ?? "Open"} <ArrowRight className="size-3" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : pendingCommand ? (
                <div className="flex w-full max-w-lg items-center gap-3 rounded-2xl border border-emerald-400/25 bg-black/25 px-3.5 py-3 text-left">
                  <JarvisArcReactor state="ready" size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">
                      {pendingCommand.requiresConfirm ? "Confirm action" : "Opening page…"}
                    </p>
                    <p className="truncate text-sm font-bold text-white">{pendingCommand.title}</p>
                    <p className="truncate text-xs text-white/70">{pendingCommand.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={clearJarvisPanel}
                      className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/80 hover:bg-white/15"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const route = pendingCommand.route;
                        clearPendingCommand();
                        updateOpen(false);
                        router.push(`/${schoolSlug}/${route}`);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-bold text-emerald-950 hover:bg-emerald-400"
                    >
                      {pendingCommand.requiresConfirm ? "Confirm" : "Go"} <ArrowRight className="size-3" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-rose-200">
                  <MicOff className="size-4 shrink-0" />
                  <span>{voiceError}</span>
                  <button
                    type="button"
                    onClick={clearJarvisPanel}
                    className="ml-1 underline hover:text-white"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-cyan-500/15 bg-cyan-500/[0.04] px-4 py-2">
              <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-cyan-700 dark:text-cyan-300">
                <Sparkles className="size-3" /> Ask SchoolDB
              </span>
              {jarvisSuggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void executeJarvisAnswer(item.topic, item.prompt, true)}
                  className="shrink-0 rounded-full border border-cyan-500/25 bg-card px-2 py-0.5 text-[10.5px] font-semibold text-foreground/85 transition-colors hover:border-cyan-500/60 hover:bg-cyan-500/10 hover:text-cyan-700 dark:hover:text-cyan-300"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={wakeEnabled}
                onClick={toggleWakeWord}
                title="Supports “Hey SchoolDB” and “Hey Jarvis”"
                className={cn(
                  "ml-auto shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap transition-colors",
                  wakeEnabled
                    ? "border-cyan-500/60 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                    : "border-border/80 bg-card text-muted-foreground hover:border-cyan-500/40 hover:text-foreground",
                )}
              >
                {wakeEnabled ? "● “Hey SchoolDB” ON" : "“Hey SchoolDB” OFF"}
              </button>
            </div>
          )}

          {/* Category pills */}
          <div
            className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border/60 bg-muted/25 px-4 py-2.5"
            role="group"
            aria-label="Search category"
          >
            {(["All", "Action", "Page", "Student", "Teacher", "Admission", "Receipt", "Query"] as const).map(type => {
              const selected = kind === type;
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setActiveIndex(-1);
                    setKind(type);
                    setResults([]);
                    setLoading(type !== "Page" && type !== "Action" && query.trim().length >= 2);
                    setError("");
                  }}
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all",
                    selected
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "border border-border/75 bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
                  )}
                >
                  {type === "Page" ? "Pages" : type === "Action" ? "Actions" : type}
                </button>
              );
            })}
          </div>

          <p className="sr-only" aria-live="polite">
            {activeIndex >= 0 && matches[activeIndex] ? `${matches[activeIndex].title} selected` : ""}
          </p>

          {/* Results */}
          <div className="min-h-0 flex-1 overflow-y-auto p-2" aria-busy={loading}>
            {error && matches.length === 0 ? (
              <p className="p-6 text-center text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : query.trim().length < 2 && matches.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                Type at least two characters to search {kind.toLowerCase()} records.
              </p>
            ) : !loading && matches.length === 0 ? (
              <div className="p-8 text-center">
                <Search className="mx-auto size-6 text-muted-foreground/60" />
                <p className="mt-2 text-sm font-semibold text-foreground">No matching results</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Try another name, admission number, receipt, or page title.
                </p>
              </div>
            ) : (
              <div className="space-y-0.5">
                {matches.map((result, index) => {
                  const meta = RESULT_TYPE_META[result.type] ?? {
                    icon: FileText,
                    badgeClass: "bg-primary/10 text-primary",
                    groupLabel: "Results",
                  };
                  const TypeIcon = meta.icon;
                  const showGroupHeader =
                    kind === "All" && (index === 0 || matches[index - 1].type !== result.type);
                  const isActiveRow = activeIndex === index;
                  const isPinned = result.type === "Page" && safePreferences.pinned.includes(result.id.slice(5));

                  return (
                    <Fragment key={result.id}>
                      {showGroupHeader && (
                        <div className="px-2.5 pb-1 pt-2.5 first:pt-1">
                          <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                            {result.type === "Page" && query.trim().length < 2
                              ? "Pinned & Recent"
                              : meta.groupLabel}
                          </span>
                        </div>
                      )}
                      <div
                        id={`${listId}-${index}`}
                        onMouseEnter={() => setActiveIndex(index)}
                        className={cn(
                          "group flex items-center rounded-xl transition-colors",
                          isActiveRow ? "bg-primary/[0.08] dark:bg-primary/15" : "hover:bg-muted/55",
                        )}
                      >
                        <button
                          type="button"
                          className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary rounded-xl"
                          onClick={() => openResult(result)}
                        >
                          <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-lg", meta.badgeClass)}>
                            <TypeIcon className="size-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-semibold text-foreground">
                                {result.title}
                              </span>
                              {kind !== "All" && (
                                <span className={cn("hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline", meta.badgeClass)}>
                                  {result.type}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground">
                              {result.description}
                            </span>
                          </span>
                          {isActiveRow ? (
                            <span className="hidden shrink-0 items-center gap-1 rounded-md border border-primary/20 bg-card px-1.5 py-0.5 text-[10px] font-semibold text-primary sm:inline-flex">
                              <CornerDownLeft className="size-3" /> Open
                            </span>
                          ) : (
                            <ArrowRight className="size-3.5 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                          )}
                        </button>
                        {result.type === "Page" && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="mr-1.5 size-8 shrink-0 rounded-lg"
                            aria-pressed={isPinned}
                            aria-label={`${isPinned ? "Unpin" : "Pin"} ${result.title}`}
                            onClick={() => savePreference(result.id.slice(5), "pin")}
                          >
                            <Star
                              className={cn(
                                "size-3.5 transition-colors",
                                isPinned ? "fill-primary text-primary" : "text-muted-foreground/70 hover:text-foreground",
                              )}
                            />
                          </Button>
                        )}
                      </div>
                    </Fragment>
                  );
                })}
              </div>
            )}
          </div>

          {/* Keyboard hints footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-muted/25 px-4 py-2.5 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <kbd className="rounded border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px]">↑</kbd>
              <kbd className="rounded border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px]">↓</kbd>
              <span>navigate</span>
              <kbd className="ml-1.5 rounded border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px]">↵</kbd>
              <span>open</span>
              <kbd className="ml-1.5 rounded border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px]">esc</kbd>
              <span>close</span>
            </span>
            <span className="hidden sm:inline">
              Star pages to pin · <kbd className="rounded border border-border/80 bg-card px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
            </span>
          </div>
        </DialogContent>
      </Dialog>
      {/* Full-Screen Immersive SchoolDB AI Holographic Globe (NO menu screen behind it) */}
      {open && jarvisActive && typeof document !== "undefined"
        ? (() => {
            const isUltron = voicePersona === "ultron";
            const statusText = STATE_ACCENT[jarvisState].label.replace(/^Jarvis /, isUltron ? "Ultron " : "SchoolDB ");
            const accentBorder = isUltron ? "border-rose-500/25" : "border-cyan-400/20";
            const accentChip = isUltron ? "bg-rose-500/25 text-rose-100" : "bg-cyan-400/25 text-cyan-100";
            const accentDim = isUltron ? "text-rose-200/55 hover:text-rose-100" : "text-cyan-200/50 hover:text-cyan-100";
            const cardBorder = isUltron
              ? "border-rose-500/35 bg-[#22040a]/82 shadow-[0_0_44px_rgba(255,42,76,0.18)]"
              : "border-emerald-400/30 bg-[#021a14]/80 shadow-[0_0_40px_rgba(16,185,129,0.14)]";
            const cardTitle = isUltron ? "text-rose-300" : "text-emerald-300";
            const cardSub = isUltron ? "text-rose-100/75" : "text-emerald-100/75";
            const cardStatBorder = isUltron ? "border-rose-400/20" : "border-emerald-300/15";
            const cardStatLabel = isUltron ? "text-rose-100/55" : "text-emerald-100/55";
            const cardBtn = isUltron
              ? "bg-rose-500 text-white hover:bg-rose-400"
              : "bg-emerald-400 text-emerald-950 hover:bg-emerald-300";
            const cardOutlineBtn = isUltron
              ? "border-rose-400/30 text-rose-100 hover:bg-rose-500/20"
              : "border-emerald-400/25 text-emerald-100 hover:bg-emerald-400/15";

            return createPortal(
              <div
                role="dialog"
                aria-modal="true"
                aria-label="SchoolDB voice assistant"
                className="fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden text-white select-none transition-colors duration-500"
                style={{
                  background: isUltron
                    ? "radial-gradient(circle at 50% 46%, #31060f 0%, #160206 48%, #070102 100%)"
                    : "radial-gradient(circle at 50% 46%, #05262c 0%, #021216 48%, #010608 100%)",
                }}
              >
                {/* Faint honeycomb ambient mesh corners */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-[0.07]"
                  style={{
                    backgroundImage: isUltron
                      ? "radial-gradient(circle at 86% 18%, rgba(255, 42, 76, 0.95) 0%, transparent 28%), radial-gradient(circle at 14% 82%, rgba(255, 42, 76, 0.7) 0%, transparent 26%)"
                      : "radial-gradient(circle at 86% 18%, rgba(24, 240, 232, 0.9) 0%, transparent 28%), radial-gradient(circle at 14% 82%, rgba(24, 240, 232, 0.65) 0%, transparent 26%)",
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-[0.045]"
                  style={{
                    backgroundImage: isUltron
                      ? "linear-gradient(30deg, #ff2a4c 1px, transparent 1px), linear-gradient(150deg, #ff2a4c 1px, transparent 1px)"
                      : "linear-gradient(30deg, #18f0e8 1px, transparent 1px), linear-gradient(150deg, #18f0e8 1px, transparent 1px)",
                    backgroundSize: "38px 38px",
                  }}
                />

                {/* Top minimal chrome bar */}
                <div className={cn("relative z-10 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-7", isUltron ? "border-rose-500/20" : "border-cyan-400/15")}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className={cn("inline-flex items-center rounded-full border bg-black/35 p-0.5 backdrop-blur-md", accentBorder)}>
                      {JARVIS_LANG_OPTIONS.map((option) => (
                        <button
                          key={option.code}
                          type="button"
                          onClick={() => setVoiceLang(option.code)}
                          title={`Voice language: ${option.name}`}
                          className={cn(
                            "rounded-full px-2 py-1 font-mono text-[10px] font-bold transition-colors",
                            voiceLang === option.code ? accentChip : accentDim,
                          )}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    <div
                      className={cn("inline-flex items-center rounded-full border bg-black/35 p-0.5 backdrop-blur-md", accentBorder)}
                      role="group"
                      aria-label="Voice persona"
                    >
                      {(["jarvis", "siri", "ultron"] as const).map((persona) => (
                        <button
                          key={persona}
                          type="button"
                          aria-pressed={voicePersona === persona}
                          onClick={() => selectVoicePersona(persona)}
                          title={
                            persona === "ultron"
                              ? "Ultron voice + crimson-red globe"
                              : persona === "jarvis"
                                ? "Jarvis voice (calm British male)"
                                : "Siri voice (crisp natural female)"
                          }
                          className={cn(
                            "rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors",
                            voicePersona === persona ? accentChip : accentDim,
                          )}
                        >
                          {persona === "ultron" ? "Ultron" : persona === "jarvis" ? "Jarvis" : "Siri"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="text-center">
                    <p className={cn("font-mono text-base font-bold italic tracking-[0.38em] sm:text-lg", isUltron ? "text-rose-200/95" : "text-cyan-200/95")}>
                      SCHOOLDB
                    </p>
                    <p className={cn("font-mono text-[9.5px] font-semibold uppercase tracking-[0.26em]", isUltron ? "text-rose-300" : STATE_ACCENT[jarvisState].badge)}>
                      {statusText}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !speakEnabled;
                        setSpeakEnabled(next);
                        if (!next) stopJarvisSpeech();
                      }}
                      aria-label={speakEnabled ? "Mute voice replies" : "Unmute voice replies"}
                      title={speakEnabled ? "Voice replies ON" : "Voice replies OFF"}
                      className={cn("inline-flex size-9 items-center justify-center rounded-full border bg-black/35 transition-colors hover:text-white", accentBorder, isUltron ? "text-rose-100/80 hover:border-rose-400/60" : "text-cyan-100/80 hover:border-cyan-300/60")}
                    >
                      {speakEnabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopVoiceSearch();
                        clearJarvisPanel();
                      }}
                      title="Open Search Menu (⌘K)"
                      aria-label="Open Search Menu"
                      className={cn("hidden h-9 items-center gap-1.5 rounded-full border bg-black/35 px-3 text-[11px] font-semibold transition-colors hover:text-white sm:inline-flex", accentBorder, isUltron ? "text-rose-100/80 hover:border-rose-400/60" : "text-cyan-100/80 hover:border-cyan-300/60")}
                    >
                      <Search className="size-3.5" /> Menu
                    </button>
                    <button
                      type="button"
                      onClick={() => updateOpen(false)}
                      aria-label="Close voice assistant"
                      title="Close (Esc)"
                      className={cn("inline-flex size-9 items-center justify-center rounded-full border bg-black/35 transition-colors hover:border-rose-400/60 hover:bg-rose-500/15 hover:text-rose-200", accentBorder, isUltron ? "text-rose-100/80" : "text-cyan-100/80")}
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </div>

                {/* Center stage — HUGE 3D rotating holographic globe */}
                <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-4 py-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (listening) {
                        stopVoiceSearch();
                      } else if (jarvisAnswer) {
                        speakJarvisReply(jarvisAnswer.spokenText, voiceLang, voicePersona);
                      } else {
                        toggleVoiceSearch();
                      }
                    }}
                    aria-label={
                      listening
                        ? "Stop listening"
                        : jarvisAnswer
                          ? "Replay spoken answer"
                          : "Start listening"
                    }
                    className={cn("group relative flex shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2", isUltron ? "focus-visible:ring-rose-400/70" : "focus-visible:ring-cyan-400/70")}
                    style={{
                      width: jarvisAnswer || pendingCommand ? "min(62vw, 310px)" : "min(78vw, 440px)",
                      height: jarvisAnswer || pendingCommand ? "min(62vw, 310px)" : "min(78vw, 440px)",
                      transition: "width 280ms ease, height 280ms ease",
                    }}
                  >
                    <JarvisGlobeCanvas
                      state={jarvisState}
                      theme={isUltron ? "crimson" : "cyan"}
                      audioLevel={audioLevel}
                      size={jarvisAnswer || pendingCommand ? 310 : 440}
                      className="size-full"
                    />
                  </button>

                  {/* Live transcript / Answer / Confirm / Error HUD */}
                  {jarvisAnswer ? (
                    <div className={cn("w-full max-w-lg rounded-2xl border p-4 text-left backdrop-blur-md", cardBorder)}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className={cn("font-mono text-[10px] font-bold uppercase tracking-[0.2em]", cardTitle)}>
                          {jarvisAnswer.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => speakJarvisReply(jarvisAnswer.spokenText, voiceLang, voicePersona)}
                          className={cn("inline-flex items-center gap-1 rounded-full border bg-white/5 px-2.5 py-0.5 text-[10.5px] font-semibold", cardOutlineBtn)}
                        >
                          <Volume2 className="size-3" /> Speak again
                        </button>
                      </div>
                      <p className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                        {jarvisAnswer.headline}
                      </p>
                      <p className={cn("mt-0.5 text-xs", cardSub)}>{jarvisAnswer.subtitle}</p>
                      {jarvisAnswer.metrics.length > 0 ? (
                        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {jarvisAnswer.metrics.map((metric) => (
                            <div
                              key={metric.label}
                              className={cn("rounded-xl border bg-black/30 px-2.5 py-2", cardStatBorder)}
                            >
                              <p className={cn("text-[10px]", cardStatLabel)}>{metric.label}</p>
                              <p className="text-sm font-bold text-white">{metric.value}</p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {jarvisAnswer.href ? (
                        <div className="mt-3 flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              const target = jarvisAnswer.href!;
                              updateOpen(false);
                              router.push(target);
                            }}
                            className={cn("inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors", cardBtn)}
                          >
                            {jarvisAnswer.ctaLabel ?? "Open"} <ArrowRight className="size-3.5" />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ) : pendingCommand ? (
                    <div className={cn("flex w-full max-w-lg flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 backdrop-blur-md", cardBorder)}>
                      <div className="min-w-0 flex-1">
                        <p className={cn("font-mono text-[10px] font-bold uppercase tracking-[0.2em]", cardTitle)}>
                          {pendingCommand.requiresConfirm ? "Confirm Action" : "Opening Page…"}
                        </p>
                        <p className="truncate text-base font-bold text-white">{pendingCommand.title}</p>
                        <p className={cn("truncate text-xs", cardSub)}>{pendingCommand.description}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={clearJarvisPanel}
                          className="rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/85 hover:bg-white/15"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const route = pendingCommand.route;
                            clearPendingCommand();
                            updateOpen(false);
                            router.push(`/${schoolSlug}/${route}`);
                          }}
                          className={cn("inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-bold", cardBtn)}
                        >
                          {pendingCommand.requiresConfirm ? "Confirm" : "Go now"} <ArrowRight className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : voiceError ? (
                    <div className="flex max-w-md flex-col items-center gap-2 rounded-2xl border border-rose-400/35 bg-[#20040b]/80 px-5 py-3 text-center backdrop-blur-md">
                      <p className="flex items-center gap-2 text-xs text-rose-100">
                        <MicOff className="size-4 shrink-0 text-rose-300" />
                        <span>{voiceError}</span>
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={toggleVoiceSearch}
                          className={cn("rounded-full px-3 py-1 text-[11px] font-semibold", isUltron ? "bg-rose-500/25 text-rose-100 hover:bg-rose-500/35" : "bg-cyan-400/20 text-cyan-100 hover:bg-cyan-400/30")}
                        >
                          Try again
                        </button>
                        <button
                          type="button"
                          onClick={clearJarvisPanel}
                          className="rounded-full border border-white/15 px-3 py-1 text-[11px] text-white/75 hover:bg-white/10"
                        >
                          Search Menu
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className={cn("max-w-lg px-2 text-center text-sm font-medium sm:text-base", isUltron ? "text-rose-100/90" : "text-cyan-100/90")}>
                      {voiceNote
                        ? `“${voiceNote}”`
                        : jarvisState === "thinking"
                          ? "Checking live school data…"
                          : "Say “Hey SchoolDB” or “Hey Jarvis” — try “Attendance today”, “Fee dues”, “Open students”…"}
                    </p>
                  )}
                </div>

                {/* Bottom minimal holographic dock */}
                <div className={cn("relative z-10 flex flex-wrap items-center justify-center gap-2 border-t bg-black/35 px-4 py-3 backdrop-blur-md", isUltron ? "border-rose-500/20" : "border-cyan-400/15")}>
                  {jarvisSuggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void executeJarvisAnswer(item.topic, item.prompt, true)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors hover:text-white",
                        isUltron
                          ? "border-rose-500/25 bg-rose-950/40 text-rose-100/90 hover:border-rose-400/60 hover:bg-rose-500/20"
                          : "border-cyan-400/25 bg-cyan-950/40 text-cyan-100/90 hover:border-cyan-300/60 hover:bg-cyan-500/20",
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={toggleVoiceSearch}
                    aria-label={listening ? "Stop listening" : "Talk to SchoolDB"}
                    className={cn(
                      "inline-flex size-10 items-center justify-center rounded-full border transition-all",
                      listening
                        ? isUltron
                          ? "border-rose-400 bg-rose-500/25 text-rose-100 shadow-[0_0_24px_rgba(255,42,76,0.6)]"
                          : "border-cyan-300 bg-cyan-400/25 text-cyan-100 shadow-[0_0_24px_rgba(24,240,232,0.55)]"
                        : isUltron
                          ? "border-rose-500/40 bg-rose-950/60 text-rose-200 hover:border-rose-400 hover:bg-rose-500/25"
                          : "border-cyan-400/35 bg-cyan-950/60 text-cyan-200 hover:border-cyan-300 hover:bg-cyan-500/25",
                    )}
                  >
                    {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                  </button>
                  <button
                    type="button"
                    aria-pressed={wakeEnabled}
                    onClick={toggleWakeWord}
                    title="Supports “Hey SchoolDB” and “Hey Jarvis”"
                    className={cn(
                      "rounded-full border px-3 py-1 text-[10.5px] font-bold transition-colors",
                      wakeEnabled
                        ? accentChip + (isUltron ? " border-rose-400/70" : " border-cyan-300/70")
                        : cn("bg-black/30", accentBorder, accentDim),
                    )}
                  >
                    {wakeEnabled ? "● “Hey SchoolDB” ON" : "“Hey SchoolDB” OFF"}
                  </button>
                </div>
              </div>,
              document.body,
            );
          })()
        : null}
    </>
  );
}
