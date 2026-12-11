import Link from "next/link";
import { notFound } from "next/navigation";
import { ModeSwitch } from "@/components/ModeSwitch";
import { WorkoutBoard } from "@/components/WorkoutBoard";
import { getMode } from "@/lib/db";
import { exerciseBySlug, exercisesFor, type Mode } from "@/lib/exercises";
import { DAYS, modeLabel, todayKey } from "@/lib/plan";

export const dynamic = "force-dynamic";

export default async function WorkoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ day: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { day: dayParam } = await params;
  const { mode: modeParam } = await searchParams;
  const day = Number(dayParam);
  if (day !== 1 && day !== 2 && day !== 3) notFound();

  const dayInfo = DAYS[day as 1 | 2 | 3];
  const mode: Mode =
    modeParam === "gym" || modeParam === "home" ? modeParam : await getMode();
  const exercises = exercisesFor(day, mode);
  const date = todayKey();

  const alternatives: Record<string, string> = {};
  for (const exercise of exercises) {
    if (!exercise.pair || exercise.pair === exercise.slug) continue;
    const pair = exerciseBySlug(exercise.pair);
    if (pair) alternatives[exercise.slug] = pair.name;
  }

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl border border-line">
        <img
          src={dayInfo.image}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060708] via-[#060708]/90 to-[#060708]/40" />
        <div className="relative p-5 sm:p-7">
          <div className="flex items-center gap-1.5 text-[0.7rem] text-muted">
            <Link href="/workout" className="hover:text-text">
              Plan
            </Link>
            <span>/</span>
            <span>Day {day}</span>
            <span>/</span>
            <span className="text-text">{modeLabel(mode)}</span>
          </div>

          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="display text-3xl font-semibold sm:text-4xl">{dayInfo.title}</h1>
              <p className="mt-1 text-xs text-muted sm:text-sm">{dayInfo.focus}</p>
            </div>
            <ModeSwitch mode={mode} day={day} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {[1, 2, 3].map((option) => (
              <Link
                key={option}
                href={`/workout/${option}?mode=${mode}`}
                className={`btn btn-sm ${option === day ? "bg-accent text-[#0a0d02]" : "btn-ghost"}`}
              >
                Day {option}
              </Link>
            ))}
            <span className="text-[0.7rem] text-muted">
              {exercises.length} moves · progress saved per mode
            </span>
          </div>
        </div>
      </section>

      <WorkoutBoard
        exercises={exercises}
        day={day}
        mode={mode}
        date={date}
        alternatives={alternatives}
      />
    </div>
  );
}
