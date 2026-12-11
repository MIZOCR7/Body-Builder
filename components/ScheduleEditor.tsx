"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { WEEKDAYS, type Schedule } from "@/lib/plan";

export function ScheduleEditor({ schedule }: { schedule: Schedule }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Schedule>(schedule);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schedule: draft }),
      });
      if (!response.ok) throw new Error("Save failed");
      setOpen(false);
      router.refresh();
    } catch {
      setError("Could not save the schedule. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => {
          setDraft(schedule);
          setOpen(true);
        }}
      >
        Adjust days
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <div
            className="card w-full max-w-lg p-5"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-title"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="schedule-title" className="display text-lg font-semibold">
                  Adjust your week
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Pick a workout day or rest. Keep at least one rest day between hard sessions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-line px-2 py-1 text-xs text-muted hover:text-text"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {WEEKDAYS.map((weekday) => (
                <div key={weekday.index} className="flex items-center justify-between gap-3">
                  <span className="text-sm text-muted">{weekday.long}</span>
                  <select
                    className="field w-48"
                    value={String(draft[String(weekday.index)] ?? 0)}
                    onChange={(event) =>
                      setDraft({ ...draft, [String(weekday.index)]: Number(event.target.value) })
                    }
                  >
                    <option value="0">Rest / light activity</option>
                    <option value="1">Day 1 — Push</option>
                    <option value="2">Day 2 — Pull</option>
                    <option value="3">Day 3 — Legs &amp; Core</option>
                  </select>
                </div>
              ))}
            </div>

            <p className="mt-3 rounded-lg border border-line bg-panel2/60 px-3 py-2 text-[0.7rem] text-muted">
              Default plan: Monday Push, Wednesday Pull, Friday Legs &amp; Core. Keep rest days
              between sessions so your muscles recover.
            </p>

            {error && <p className="mt-2 text-xs text-ember">{error}</p>}

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-accent" onClick={save} disabled={saving}>
                {saving ? "Saving…" : "Save schedule"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

