"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  MUSCLE_LABELS,
  MUSCLE_ORDER,
  type Exercise,
  type MuscleGroup,
} from "@/lib/exercises";
import { Thumb } from "./Thumb";

type ModeFilter = "all" | "gym" | "home";

export function LibraryBrowser({
  exercises,
  initialMuscle,
}: {
  exercises: Exercise[];
  initialMuscle?: string;
}) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<"all" | MuscleGroup>(
    MUSCLE_ORDER.includes(initialMuscle as MuscleGroup) ? (initialMuscle as MuscleGroup) : "all",
  );
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");
  const [beginnerOnly, setBeginnerOnly] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return exercises.filter((exercise) => {
      if (muscle !== "all" && exercise.primary !== muscle) return false;
      if (modeFilter === "gym" && !exercise.modes.includes("gym")) return false;
      if (modeFilter === "home" && !exercise.modes.includes("home")) return false;
      if (beginnerOnly && !exercise.beginner) return false;
      if (!needle) return true;
      return (
        exercise.name.toLowerCase().includes(needle) ||
        exercise.description.toLowerCase().includes(needle) ||
        exercise.equipment.toLowerCase().includes(needle) ||
        exercise.secondary.some((group) => MUSCLE_LABELS[group].toLowerCase().includes(needle))
      );
    });
  }, [beginnerOnly, exercises, modeFilter, muscle, query]);

  return (
    <div>
      <div className="card p-3.5 sm:p-5">
        <input
          type="search"
          className="field"
          placeholder="Search exercise, muscle, equipment"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search exercises"
        />

        <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          {(["all", "gym", "home"] as ModeFilter[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setModeFilter(option)}
              className={`btn btn-sm shrink-0 ${
                modeFilter === option ? "bg-accent text-[#0a0d02]" : "btn-ghost"
              }`}
            >
              {option === "all" ? "All" : option === "gym" ? "Gym" : "Home"}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setBeginnerOnly((value) => !value)}
            className={`btn btn-sm shrink-0 ${beginnerOnly ? "bg-accent text-[#0a0d02]" : "btn-ghost"}`}
            aria-pressed={beginnerOnly}
          >
            Beginner
          </button>
        </div>

        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          <button
            type="button"
            onClick={() => setMuscle("all")}
            className={`chip shrink-0 ${muscle === "all" ? "chip-accent" : "hover:text-text"}`}
          >
            All
          </button>
          {MUSCLE_ORDER.map((group) => (
            <button
              key={group}
              type="button"
              onClick={() => setMuscle(group)}
              className={`chip shrink-0 ${muscle === group ? "chip-accent" : "hover:text-text"}`}
            >
              {MUSCLE_LABELS[group]}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-3 text-xs text-muted">
        {filtered.length} exercise{filtered.length === 1 ? "" : "s"}
      </p>

      <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((exercise) => (
          <Link
            key={exercise.slug}
            href={`/library/${exercise.slug}`}
            className="card card-hover group flex overflow-hidden"
          >
            <div className="relative w-28 shrink-0 sm:w-full sm:h-auto">
              <Thumb
                muscle={exercise.primary}
                alt={`${MUSCLE_LABELS[exercise.primary]} artwork`}
                className="h-full w-full rounded-none border-0"
              />
            </div>
            <div className="min-w-0 flex-1 p-3.5 sm:p-4">
              <p className="text-[0.6rem] uppercase tracking-widest text-accent">
                {MUSCLE_LABELS[exercise.primary]}
              </p>
              <h3 className="display mt-0.5 text-base font-semibold leading-tight sm:text-lg">
                {exercise.name}
              </h3>
              <p className="mt-1 text-[0.72rem] text-muted">
                {exercise.sets} × {exercise.reps}
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {exercise.modes.map((mode) => (
                  <span key={mode} className="chip">
                    {mode === "gym" ? "Gym" : "Home"}
                  </span>
                ))}
                {!exercise.beginner && <span className="chip text-ember">Coach</span>}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="card mt-4 p-8 text-center text-sm text-muted">
          Nothing matches. Clear the search.
        </div>
      )}
    </div>
  );
}
