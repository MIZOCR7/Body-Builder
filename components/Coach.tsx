"use client";

import { useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };

type SpeechRecognitionResultLike = {
  results: { [index: number]: { [index: number]: { transcript: string } } };
};
type RecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionResultLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

const QUICK = ["What should I train today?", "How did my week go?", "Is my last set too heavy?"];

export function Coach() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(true);
  const listRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function say(text: string) {
    if (!speak || typeof window === "undefined" || !window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-GB";
    utterance.rate = 1.02;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const next = [...messages, { role: "user" as const, content: question }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = (await response.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!response.ok || !data.reply) throw new Error(data.error ?? "No answer.");
      setMessages([...next, { role: "assistant", content: data.reply }]);
      say(data.reply);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reach the coach.");
    } finally {
      setBusy(false);
    }
  }

  function toggleMic() {
    const win = window as unknown as {
      SpeechRecognition?: new () => RecognitionLike;
      webkitSpeechRecognition?: new () => RecognitionLike;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) {
      setError("Voice input is not supported in this browser. Type instead.");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const recognition = new Ctor();
    recognition.lang = "en-GB";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript) void send(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "Close the coach" : "Ask the coach"}
        aria-expanded={open}
        className="fixed bottom-[4.9rem] right-4 z-[55] grid h-14 w-14 place-items-center rounded-full bg-accent text-[#0a0d02] shadow-[0_14px_40px_-12px_rgba(201,242,74,0.8)] transition hover:scale-105 md:bottom-6 md:right-6"
      >
        {open ? (
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3a7 7 0 0 0-7 7v3l-2 4h18l-2-4v-3a7 7 0 0 0-7-7z" />
            <path d="M9.5 20a2.5 2.5 0 0 0 5 0" />
          </svg>
        )}
      </button>

      {open && (
        <section
          className="fixed inset-x-3 bottom-[8.6rem] z-[55] flex max-h-[70vh] flex-col rounded-2xl border border-line bg-panel shadow-2xl md:inset-x-auto md:bottom-24 md:right-6 md:w-[400px]"
          aria-label="Coach assistant"
        >
          <header className="flex items-center gap-2 border-b border-line px-4 py-3">
            <span className="h-2 w-2 rounded-full bg-accent" />
            <div className="flex-1">
              <p className="display text-sm font-semibold">Coach</p>
              <p className="text-[0.68rem] text-muted">Sees your saved progress</p>
            </div>
            <button
              type="button"
              onClick={() => setSpeak((value) => !value)}
              aria-pressed={speak}
              className={`chip ${speak ? "chip-accent" : ""}`}
              title="Read answers aloud"
            >
              {speak ? "🔊 Voice" : "🔇 Mute"}
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-muted">
                  Ask about today&apos;s plan, your saved sets, or a form question.
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="chip text-left normal-case tracking-normal hover:text-accent"
                      onClick={() => void send(prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((message, index) => (
              <div
                key={index}
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  message.role === "user"
                    ? "ml-auto bg-accent text-[#0a0d02]"
                    : "border border-line bg-ink/60 text-text"
                }`}
              >
                {message.content}
              </div>
            ))}
            {busy && (
              <div className="flex items-center gap-2 text-xs text-muted">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> Coach is thinking…
              </div>
            )}
            {error && <p className="text-xs text-ember">{error}</p>}
          </div>

          <form
            className="flex items-center gap-2 border-t border-line p-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
          >
            <button
              type="button"
              onClick={toggleMic}
              aria-label={listening ? "Stop listening" : "Speak your question"}
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border transition ${
                listening ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:text-text"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
            </button>
            <input
              className="field"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={listening ? "Listening…" : "Ask your coach"}
              aria-label="Ask the coach"
            />
            <button
              type="submit"
              className="btn btn-accent shrink-0 px-4"
              disabled={busy || !input.trim()}
              aria-label="Send"
            >
              →
            </button>
          </form>
        </section>
      )}
    </>
  );
}
