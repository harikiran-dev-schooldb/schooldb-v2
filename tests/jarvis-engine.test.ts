import assert from "node:assert/strict";
import test from "node:test";
import { extractWakePhrase, finalizedWakePhrase, parseJarvisIntent, runJarvisCopilotAsk, speakJarvisReply, speechTranscript, stopJarvisSpeech } from "../src/features/search/jarvis-engine.ts";

test("speech recognition joins transcript segments with spaces", () => {
  assert.equal(speechTranscript([
    { isFinal: true, 0: { transcript: "How many " } },
    { isFinal: true, 0: { transcript: " students" } },
    { isFinal: false, 0: { transcript: "total?" } },
  ]), "How many students total?");
});

test("wake commands wait for the completed phrase", () => {
  assert.deepEqual(finalizedWakePhrase([
    { isFinal: false, 0: { transcript: "Hey SchoolDB how many" } },
  ]), { woke: false, command: "" });
  assert.deepEqual(finalizedWakePhrase([
    { isFinal: true, 0: { transcript: "Hey SchoolDB how many students total?" } },
  ]), { woke: true, command: "how many students total" });
  assert.deepEqual(finalizedWakePhrase([]), { woke: false, command: "" });
});

test("Jarvis answers school questions and keeps record searches out of the copilot", () => {
  const allowed = new Set(["dashboard", "students"]);
  assert.deepEqual(parseJarvisIntent("How many students total?", allowed), {
    kind: "answer", topic: "school_overview", query: "How many students total?",
  });
  assert.deepEqual(parseJarvisIntent("find Demo Student", allowed), {
    kind: "search", searchText: "demo student", query: "find Demo Student",
  });
});

test("generic navigation cannot open a route absent from allowed routes", () => {
  const result = parseJarvisIntent("launch Private Admin", new Set(["dashboard"]), [
    { href: "users", title: "Private Admin", group: "Administration" },
  ]);
  assert.equal(result.kind, "search");
});

test("navigation aliases retain confirmation for attendance and fee collection", () => {
  for (const href of ["attendance", "fees/collection"]) {
    const result = parseJarvisIntent("launch Daily Desk", new Set([href]), [
      { href, title: "Daily Desk", group: "Workspace" },
    ]);
    assert.equal(result.kind, "navigate");
    if (result.kind === "navigate") assert.equal(result.requiresConfirm, true);
  }
});

test("wake word detection recognizes SchoolDB and Jarvis without dropping the command", () => {
  assert.deepEqual(extractWakePhrase("Hey School DB, open students"), { woke: true, command: "open students" });
  assert.deepEqual(extractWakePhrase("Hey Jarvis! how many students?"), { woke: true, command: "how many students" });
  assert.equal(extractWakePhrase("open students").woke, false);
});

test("copilot forwards cancellation and displays server errors", async (t) => {
  const controller = new AbortController();
  const mockedFetch = t.mock.method(globalThis, "fetch", async (_input: unknown, init?: RequestInit) => {
    assert.equal(init?.signal, controller.signal);
    return new Response(JSON.stringify({ error: "Copilot is temporarily unavailable." }), { status: 503 });
  });
  await assert.rejects(runJarvisCopilotAsk({
    question: "What needs attention?", mode: "ask", schoolSlug: "demo", lang: "en-IN", persona: "jarvis", signal: controller.signal,
  }), /Copilot is temporarily unavailable/);
  assert.equal(mockedFetch.mock.callCount(), 1);
});

test("voice playback falls back once on failure and stays silent after cancellation", async (t) => {
  const spoken: unknown[] = [];
  const audios: FakeAudio[] = [];
  class FakeAudio {
    src: string;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(src: string) { this.src = src; audios.push(this); }
    pause() {}
    async play() {}
  }
  const globals = {
    window: { speechSynthesis: { cancel() {}, getVoices: () => [], speak: (utterance: unknown) => spoken.push(utterance) } },
    Audio: FakeAudio,
    SpeechSynthesisUtterance: class { text: string; constructor(text: string) { this.text = text; } },
  };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  t.mock.method(globalThis, "fetch", async () => new Response(new Blob(["audio"])));
  t.mock.method(URL, "createObjectURL", () => "blob:test-voice");
  const revoked = t.mock.method(URL, "revokeObjectURL", () => {});
  speakJarvisReply("2,000 students", "en-IN", "jarvis", "demo");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(audios.length, 1);
  const failed = audios[0].onerror;
  assert.ok(failed);
  failed();
  failed();
  assert.equal(spoken.length, 1);
  assert.equal(revoked.mock.callCount(), 1);
  assert.equal(audios[0].src, "");

  speakJarvisReply("New answer", "en-IN", "jarvis", "demo");
  await new Promise((resolve) => setImmediate(resolve));
  const cancelledError = audios[1].onerror;
  stopJarvisSpeech();
  cancelledError?.();
  assert.equal(spoken.length, 1);
  assert.equal(revoked.mock.callCount(), 2);

  t.mock.method(FakeAudio.prototype, "play", async () => { throw new Error("Playback blocked"); });
  speakJarvisReply("Another answer", "en-IN", "jarvis", "demo");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(spoken.length, 2);
  assert.equal(revoked.mock.callCount(), 3);
  stopJarvisSpeech();
});
