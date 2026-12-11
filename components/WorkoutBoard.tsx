"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MUSCLE_LABELS, type Exercise, type Mode } from "@/lib/exercises";
import {
  flushQueue,
  queueRequest,
  readSnapshot,
  saveSnapshot,
  snapshotKey,
} from "@/lib/offline";
import { Thumb } from "./Thumb";
import { VideoPanel } from "./VideoPanel";

type Entry = {
  reps: string;
  resistance: string;
  completed: boolean;
  note: string;
};

type SessionStatus = "in_progress" | "completed";

const emptyEntry: Entry = { reps: "", resistance: "", completed: false, note: "" };

export function WorkoutBoard({
  exercises,
  day,
  mode,
  date,
  alternatives,
}: {
  exercises: Exercise[];
  day: number;
  mode: Mode;
  date: string;
  alternatives: Record<string, string>;
}) {
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const entriesRef = useRef<Record<string, Entry>>({});
  const [status, setStatus] = useState<SessionStatus>("in_progress");
  const [sessionNotes, setSessionNotes] = useState("");
  const [notesSaved, setNotesSaved] = useState(false);
  const [diskStatus, setDiskStatus] = useState<"loading" | "ready" | "error">("loading");
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [offlineNote, setOfflineNote] = useState(false);
  const exerciseKey = exercises.map((exercise) => exercise.slug).join(",");
  const localKey = snapshotKey(date, day, mode);

  const totalSets = useMemo(
    () => exercises.reduce((sum, exercise) => sum + exercise.sets, 0),
    [exercises],
  );
  const doneSets = useMemo(
    () =>
      exercises.reduce(
        (sum, exercise) =>
          sum +
          Array.from({ length: exercise.sets }).filter(
            (_, index) => entries[`${exercise.slug}:${index + 1}`]?.completed,
          ).length,
        0,
      ),
    [entries, exercises],
  );
  const percent = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;

  useEffect(() => {
    let cancelled = false;
    setDiskStatus("loading");
    fetch(`/api/session?day=${day}&mode=${mode}&date=${date}`)
      .then((response) => {
        if (!response.ok) throw new Error("Session request failed");
        return response.json();
      })
      .then(
        (data: {
          session: { status: SessionStatus; notes: string } | null;
          logs: {
            exercise_slug: string;
            set_index: number;
            reps: number | null;
            resistance: string;
            completed: number;
            note: string;
          }[];
        }) => {
          if (cancelled) return;
          const next: Record<string, Entry> = {};
          const logs = data.logs ?? [];
          const slugs = exerciseKey.split(",").filter(Boolean);
          for (const slug of slugs) {
            const exercise = exercises.find((item) => item.slug === slug);
            if (!exercise) continue;
            for (let setIndex = 0; setIndex <= exercise.sets; setIndex++) {
              const row = logs.find(
                (log) => log.exercise_slug === slug && log.set_index === setIndex,
              );
              next[`${slug}:${setIndex}`] = row
                ? {
                    reps: row.reps === null ? "" : String(row.reps),
                    resistance: row.resistance ?? "",
                    completed: Boolean(row.completed),
                    note: row.note ?? "",
                  }
                : { ...emptyEntry };
            }
          }
          entriesRef.current = next;
          setEntries(next);
          setStatus(data.session?.status ?? "in_progress");
          setSessionNotes(data.session?.notes ?? "");
          setOfflineNote(false);
          setDiskStatus("ready");
        },
      )
      .catch(() => {
        if (cancelled) return;
        const snapshot = readSnapshot(localKey);
        if (snapshot) {
          entriesRef.current = snapshot.entries;
          setEntries(snapshot.entries);
          setStatus(snapshot.status);
          setSessionNotes(snapshot.notes);
        }
        // No server: keep training. Every set is kept on this phone.
        setOfflineNote(true);
        setDiskStatus("ready");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, mode, date, exerciseKey, reloadKey]);

  // Back online: send what was saved on the phone, then load the server copy.
  useEffect(() => {
    const onOnline = () => {
      void flushQueue().then(() => setReloadKey((value) => value + 1));
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  function update(key: string, patch: Partial<Entry>) {
    const nextEntries = {
      ...entriesRef.current,
      [key]: { ...(entriesRef.current[key] ?? emptyEntry), ...patch },
    };
    entriesRef.current = nextEntries;
    setEntries(nextEntries);
    saveSnapshot(localKey, {
      entries: nextEntries,
      status,
      notes: sessionNotes,
    });
    return nextEntries[key];
  }

  async function persist(slug: string, setIndex: number, entry: Entry) {
    const body = {
      date,
      day,
      mode,
      exerciseSlug: slug,
      setIndex,
      reps: entry.reps,
      resistance: entry.resistance,
      completed: entry.completed,
      note: entry.note,
    };
    try {
      const response = await fetch("/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "Save failed");
      }
      setToast({ kind: "ok", text: "Saved" });
    } catch {
      queueRequest("/api/log", body);
      setToast({ kind: "ok", text: "Saved on this phone" });
    }
  }

  async function toggleSet(slug: string, setIndex: number) {
    const key = `${slug}:${setIndex}`;
    const current = entriesRef.current[key] ?? emptyEntry;
    const entry = update(key, { completed: !current.completed });
    await persist(slug, setIndex, entry);
  }

  async function finish() {
    setFinishing(true);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete", date, day, mode, notes: sessionNotes }),
      });
      if (!response.ok) throw new Error("Could not finish the workout.");
      setStatus("completed");
      saveSnapshot(localKey, { entries: entriesRef.current, status: "completed", notes: sessionNotes });
      setToast({ kind: "ok", text: "Workout saved" });
    } catch {
      queueRequest("/api/session", {
        action: "complete",
        date,
        day,
        mode,
        notes: sessionNotes,
      });
      setStatus("completed");
      saveSnapshot(localKey, { entries: entriesRef.current, status: "completed", notes: sessionNotes });
      setToast({ kind: "ok", text: "Workout saved on this phone" });
    } finally {
      setFinishing(false);
    }
  }

  async function reopen() {
    setFinishing(true);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reopen", date, day, mode }),
      });
      if (!response.ok) throw new Error("Could not reopen.");
      setStatus("in_progress");
      saveSnapshot(localKey, { entries: entriesRef.current, status: "in_progress", notes: sessionNotes });
      setToast({ kind: "ok", text: "Session reopened" });
    } catch {
      queueRequest("/api/session", { action: "reopen", date, day, mode });
      setStatus("in_progress");
      saveSnapshot(localKey, { entries: entriesRef.current, status: "in_progress", notes: sessionNotes });
      setToast({ kind: "ok", text: "Reopened on this phone" });
    } finally {
      setFinishing(false);
    }
  }

  async function saveNotes() {
    setNotesSaved(true);
    const body = { action: "notes", date, day, mode, notes: sessionNotes };
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error("Save failed");
      saveSnapshot(localKey, { entries: entriesRef.current, status, notes: sessionNotes });
      setToast({ kind: "ok", text: "Notes saved" });
    } catch {
      queueRequest("/api/session", body);
      saveSnapshot(localKey, { entries: entriesRef.current, status, notes: sessionNotes });
      setToast({ kind: "ok", text: "Note saved on this phone" });
    } finally {
      setTimeout(() => setNotesSaved(false), 1800);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card sticky top-[3.6rem] z-30 p-3 sm:p-4">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm">
                <span className="display text-base font-semibold text-accent">{doneSets}</span>
                <span className="text-muted"> / {totalSets} sets</span>
              </p>
              <p className="text-xs text-muted">{percent}%</p>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
          {status === "completed" ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={reopen} disabled={finishing}>
              Reopen
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={finish}
              disabled={finishing || doneSets === 0 || (diskStatus !== "ready" && !offlineNote)}
            >
              {finishing ? "Saving…" : "Finish"}
            </button>
          )}
        </div>
      </div>

      {status === "completed" && (
        <div className="flex items-center gap-2.5 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm">
          <span className="text-accent">✓</span>
          <p>Saved for {date}. Good work.</p>
        </div>
      )}

      {offlineNote && (
        <div className="flex items-start gap-2.5 rounded-xl border border-sky/30 bg-sky/[0.07] px-4 py-3 text-sm text-sky">
          <span aria-hidden>⌁</span>
          <p>
            No connection to the server. Keep training: every set saves on this phone and syncs when
            you are back online.
          </p>
        </div>
      )}

      <div className="stagger space-y-4">
        {exercises.map((exercise, index) => (
          <article key={exercise.slug} id={exercise.slug} className="card overflow-hidden">
            <div className="grid lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    <Thumb
                      muscle={exercise.primary}
                      alt={`${MUSCLE_LABELS[exercise.primary]} exercise`}
                      className="h-14 w-14 sm:h-16 sm:w-16"
                    />
                    <span className="absolute -left-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-accent text-[0.65rem] font-bold text-[#0a0d02]">
                      {index + 1}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="display text-lg font-semibold leading-tight">{exercise.name}</h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="chip chip-accent">
                        {exercise.sets} × {exercise.reps}
                      </span>
                      <span className="chip">{MUSCLE_LABELS[exercise.primary]}</span>
                      {!exercise.beginner && <span className="chip text-ember">Coach only</span>}
                    </div>
                  </div>
                </div>

                <details className="group mt-3 rounded-xl border border-line bg-ink/40 px-3.5 py-2.5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-text/90">
                    <span>How to do it · form · safety</span>
                    <span className="text-muted transition group-open:rotate-180">⌄</span>
                  </summary>
                  <p className="mt-2.5 text-[0.82rem] leading-relaxed text-muted">
                    {exercise.description}
                  </p>
                  <p className="mt-1.5 text-[0.72rem] text-muted/80">
                    {exercise.equipment} · rest 60–90 s
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-[0.65rem] uppercase tracking-widest text-accent">Form cues</p>
                      <ul className="mt-1.5 space-y-1.5 text-[0.8rem] leading-snug text-muted">
                        {exercise.cues.map((cue) => (
                          <li key={cue}>· {cue}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-[0.65rem] uppercase tracking-widest text-ember">Mistakes</p>
                      <ul className="mt-1.5 space-y-1.5 text-[0.8rem] leading-snug text-muted">
                        {exercise.mistakes.map((mistake) => (
                          <li key={mistake}>· {mistake}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-[0.65rem] uppercase tracking-widest text-sky">Safety</p>
                      <ul className="mt-1.5 space-y-1.5 text-[0.8rem] leading-snug text-muted">
                        {exercise.safety.map((note) => (
                          <li key={note}>· {note}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </details>

                <div className="mt-3 space-y-2">
                  {Array.from({ length: exercise.sets }, (_, setIndex) => setIndex + 1).map(
                    (setIndex) => {
                      const key = `${exercise.slug}:${setIndex}`;
                      const entry = entries[key] ?? emptyEntry;
                      return (
                        <div
                          key={key}
                          className={`rounded-xl border p-2.5 transition ${
                            entry.completed
                              ? "border-accent/40 bg-accent/[0.07]"
                              : "border-line bg-ink/40"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[0.68rem] uppercase tracking-wider text-muted">
                              Set {setIndex}
                            </span>
                            {entry.completed && <span className="text-xs text-accent">✓ done</span>}
                          </div>
                          <div className="mt-2 grid grid-cols-2 gap-2">
                            <label className="text-[0.65rem] uppercase tracking-wider text-muted">
                              Reps
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={500}
                                className="field mt-1 w-full text-center"
                                value={entry.reps}
                                onChange={(event) => update(key, { reps: event.target.value })}
                                onBlur={() => persist(exercise.slug, setIndex, entriesRef.current[key])}
                                placeholder="–"
                              />
                            </label>
                            <label className="text-[0.65rem] uppercase tracking-wider text-muted">
                              Load
                              <input
                                type="text"
                                className="field mt-1 w-full"
                                value={entry.resistance}
                                onChange={(event) => update(key, { resistance: event.target.value })}
                                onBlur={() => persist(exercise.slug, setIndex, entriesRef.current[key])}
                                placeholder={exercise.bodyweight ? "Body weight" : "4 kg"}
                              />
                            </label>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleSet(exercise.slug, setIndex)}
                            className={`btn mt-2 w-full btn-sm ${
                              entry.completed ? "bg-accent text-[#0a0d02]" : "btn-ghost"
                            }`}
                          >
                            {entry.completed ? "✓ Set done" : "Mark set done"}
                          </button>
                        </div>
                      );
                    },
                  )}
                  <input
                    type="text"
                    className="field mt-1"
                    value={(entries[`${exercise.slug}:0`] ?? emptyEntry).note}
                    onChange={(event) => update(`${exercise.slug}:0`, { note: event.target.value })}
                    onBlur={() =>
                      persist(
                        exercise.slug,
                        0,
                        entriesRef.current[`${exercise.slug}:0`] ?? emptyEntry,
                      )
                    }
                    placeholder="Technique note (optional)"
                    aria-label="Technique note"
                  />
                </div>

                {alternatives[exercise.slug] && (
                  <p className="mt-2.5 text-[0.72rem] text-muted">
                    <span className="text-accent">↔</span> {mode === "gym" ? "Home" : "Gym"}:{" "}
                    <span className="text-text/90">{alternatives[exercise.slug]}</span>
                  </p>
                )}
              </div>

              <div className="border-t border-line p-4 sm:p-5 lg:border-l lg:border-t-0">
                <VideoPanel slug={exercise.slug} name={exercise.name} />
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="card p-4 sm:p-5">
        <p className="eyebrow">Session note</p>
        <textarea
          className="field mt-2 min-h-20 resize-y"
          value={sessionNotes}
          onChange={(event) => setSessionNotes(event.target.value)}
          placeholder="Pain, balance, a win?"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-[0.68rem] text-muted">Saved in your history.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={saveNotes}>
            {notesSaved ? "Saved" : "Save note"}
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`fixed bottom-24 left-1/2 z-[70] -translate-x-1/2 rounded-full px-4 py-2 text-xs font-medium shadow-xl md:bottom-8 ${
            toast.kind === "ok" ? "bg-accent text-[#0a0d02]" : "bg-ember text-[#200d06]"
          }`}
          role="status"
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
