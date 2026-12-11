"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Mode } from "@/lib/exercises";
import { rememberMode, rememberModeForSync } from "@/lib/offline";

export function ModeSwitch({
  mode,
  day,
  navigate = true,
}: {
  mode: Mode;
  day?: number;
  navigate?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useState<Mode>(mode);

  function choose(next: Mode) {
    if (next === optimistic) return;
    setOptimistic(next);
    rememberMode(next);
    startTransition(async () => {
      try {
        const response = await fetch("/api/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: next }),
        });
        if (!response.ok) rememberModeForSync(next);
      } catch {
        // No internet: remember the choice and send it later.
        rememberModeForSync(next);
      }
      if (navigate && day) {
        router.push(`/workout/${day}?mode=${next}`);
      }
      router.refresh();
    });
  }

  return (
    <div
      className={`inline-flex items-center rounded-full border border-line bg-panel p-1 ${
        isPending ? "opacity-70" : ""
      }`}
      role="group"
      aria-label="Training mode"
    >
      {(["gym", "home"] as Mode[]).map((option) => {
        const active = optimistic === option;
        return (
          <button
            key={option}
            type="button"
            onClick={() => choose(option)}
            aria-pressed={active}
            className={`flex min-h-[2.6rem] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider transition sm:px-5 ${
              active
                ? "bg-accent text-[#0a0d02] shadow-[0_6px_24px_-10px_rgba(201,242,74,0.9)]"
                : "text-muted hover:text-text"
            }`}
          >
            <span aria-hidden>{option === "gym" ? "🏋️" : "🏠"}</span>
            {option === "gym" ? "Gym" : "Home"} mode
          </button>
        );
      })}
    </div>
  );
}
