import Link from "next/link";
import { ModeSwitch } from "@/components/ModeSwitch";
import { ScheduleEditor } from "@/components/ScheduleEditor";
import { Thumb } from "@/components/Thumb";
import {
  allSessions,
  completedSessions,
  getMode,
  getSchedule,
  logsForSessionIds,
  recentSessions,
} from "@/lib/db";
import { DAYS, WEEKDAYS, addDays, prettyDate, todayKey, workoutDayFor } from "@/lib/plan";
import { MUSCLE_LABELS, MUSCLE_ORDER, exercisesFor } from "@/lib/exercises";

export const dynamic = "force-dynamic";

function mondayOf(key: string) {
  const weekday = new Date(`${key}T12:00:00`).getDay();
  return addDays(key, -(weekday === 0 ? 6 : weekday - 1));
}

export default async function DashboardPage() {
  const today = todayKey();
  const mode = await getMode();
  const schedule = await getSchedule();
  const todayDay = workoutDayFor(schedule, today);
  const todayExercises = todayDay ? exercisesFor(todayDay, mode) : [];

  const completed = await completedSessions();
  const recent = await recentSessions(3);
  const sessions = await allSessions();
  const logs = await logsForSessionIds(completed.map((session) => session.id));
  const loggedSets = logs.filter((log) => log.completed && log.set_index > 0).length;

  const weekStart = mondayOf(today);
  const thisWeek = completed.filter((session) => session.date >= weekStart && session.date <= today);
  const uniqueDays = Array.from(new Set(completed.map((session) => session.date))).sort();
  const doneToday = completed.some((session) => session.date === today);

  let streak = 0;
  let cursor = uniqueDays.includes(today) ? today : addDays(today, -1);
  while (uniqueDays.includes(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  const nextDayLink = (() => {
    if (todayDay) return `/workout/${todayDay}?mode=${mode}`;
    for (let offset = 1; offset <= 7; offset++) {
      const day = workoutDayFor(schedule, addDays(today, offset));
      if (day) return `/workout/${day}?mode=${mode}`;
    }
    return `/workout/1?mode=${mode}`;
  })();

  const todayInfo = todayDay ? DAYS[todayDay as 1 | 2 | 3] : null;

  return (
    <div className="space-y-5">
      {/* ── today ───────────────────────── */}
      <section className="relative overflow-hidden rounded-3xl border border-line">
        <img
          src={todayInfo?.image ?? "/img/hero.jpg"}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060708] via-[#060708]/90 to-[#060708]/35" />
        <div className="relative p-5 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip chip-accent">{mode === "gym" ? "🏋️ Gym" : "🏠 Home"}</span>
            <span className="text-xs text-muted">{prettyDate(today)}</span>
          </div>

          <h1 className="display mt-3 text-3xl font-semibold leading-[1.05] sm:text-5xl">
            {todayInfo ? todayInfo.title : "Rest day"}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {todayInfo ? todayInfo.focus : "Recovery and light movement."}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <Link href={nextDayLink} className="btn btn-accent">
              {doneToday ? "OPEN TODAY'S WORKOUT" : todayInfo ? "START WORKOUT" : "START NEXT WORKOUT"}
              <span aria-hidden>→</span>
            </Link>
            <Link href={nextDayLink} className="btn btn-ghost">
              {todayExercises.length} exercises
            </Link>
            <ModeSwitch mode={mode} navigate={false} />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "Workouts", value: completed.length },
              { label: "This week", value: `${thisWeek.length}/3` },
              { label: "Streak", value: `${streak}d` },
              { label: "Sets", value: loggedSets },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-line bg-black/45 px-3 py-2">
                <p className="display text-xl font-semibold text-accent">{stat.value}</p>
                <p className="text-[0.62rem] uppercase tracking-widest text-muted">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {!todayInfo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky/25 bg-sky/[0.06] px-4 py-3">
          <p className="text-sm text-sky">Rest day. Recovery is part of the plan.</p>
          <ScheduleEditor schedule={schedule} />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        {/* ── today's list ─────────────── */}
        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="eyebrow">Today&apos;s moves</p>
            <span className="text-[0.68rem] text-muted">2 sets · light load</span>
          </div>

          {todayInfo ? (
            <ul className="mt-3 space-y-2">
              {todayExercises.map((exercise, index) => {
                const done = logs.some(
                  (log) =>
                    log.exercise_slug === exercise.slug &&
                    log.completed &&
                    log.set_index > 0 &&
                    completed.some((session) => session.id === log.session_id && session.date === today),
                );
                return (
                  <li key={exercise.slug}>
                    <Link
                      href={`/library/${exercise.slug}`}
                      className="flex items-center gap-3 rounded-xl border border-line bg-ink/40 p-2.5 transition hover:border-accent/40"
                    >
                      <span className="w-5 text-center text-[0.7rem] text-muted">{index + 1}</span>
                      <Thumb muscle={exercise.primary} alt="" className="h-12 w-12 shrink-0 rounded-lg" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.95rem] font-medium">{exercise.name}</p>
                        <p className="text-[0.7rem] text-muted">
                          {exercise.sets} × {exercise.reps}
                        </p>
                      </div>
                      {done ? (
                        <span className="text-sm text-accent">✓</span>
                      ) : (
                        <span className="chip">{MUSCLE_LABELS[exercise.primary]}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-line p-6 text-center">
              <p className="text-3xl">🌙</p>
              <p className="mt-2 text-sm text-muted">No lifting today. Walk, stretch, sleep.</p>
            </div>
          )}

          <div className="mt-3 flex gap-2">
            <Link href={nextDayLink} className="btn btn-accent btn-sm flex-1 sm:flex-none">
              {todayInfo ? "Start workout" : "Next workout"}
            </Link>
            <Link href="/library" className="btn btn-ghost btn-sm flex-1 sm:flex-none">
              Library
            </Link>
          </div>
        </section>

        {/* ── week ─────────────────────── */}
        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="eyebrow">This week</p>
            <ScheduleEditor schedule={schedule} />
          </div>
          <div className="mt-3 space-y-1.5">
            {WEEKDAYS.map((weekday) => {
              const dayId = schedule[String(weekday.index)] ?? 0;
              const info = dayId ? DAYS[dayId as 1 | 2 | 3] : null;
              const isToday = new Date(`${today}T12:00:00`).getDay() === weekday.index;
              const done = completed.some(
                (session) =>
                  session.day === dayId &&
                  new Date(`${session.date}T12:00:00`).getDay() === weekday.index &&
                  session.date >= weekStart &&
                  session.date <= today,
              );
              return (
                <Link
                  key={weekday.index}
                  href={info ? `/workout/${dayId}?mode=${mode}` : "/learn"}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition hover:border-accent/40 ${
                    isToday ? "border-accent/50 bg-accent/[0.06]" : "border-line bg-ink/30"
                  }`}
                >
                  <span
                    className={`w-8 text-[0.72rem] font-medium uppercase ${
                      isToday ? "text-accent" : "text-muted"
                    }`}
                  >
                    {weekday.short}
                  </span>
                  <span className={`flex-1 text-sm ${info ? "" : "text-muted"}`}>
                    {info ? info.title : "Rest"}
                  </span>
                  {done ? (
                    <span className="text-sm text-accent">✓</span>
                  ) : info ? (
                    <span className="text-xs text-muted">→</span>
                  ) : null}
                </Link>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between text-[0.7rem] text-muted">
            <span>{thisWeek.length} of 3 done</span>
            <Link href="/progress" className="hover:text-accent">
              Progress →
            </Link>
          </div>
        </section>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr]">
        {/* ── history ─────────────────── */}
        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="eyebrow">Recent workouts</p>
            <Link href="/progress" className="text-xs text-muted hover:text-accent">
              All →
            </Link>
          </div>
          <ul className="mt-2 divide-y divide-line/70">
            {recent.length === 0 && (
              <li className="py-4 text-sm text-muted">No workouts yet. Start Day 1.</li>
            )}
            {recent.map((session) => (
              <li key={session.id} className="flex items-center gap-3 py-2.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />
                <p className="min-w-0 flex-1 truncate text-sm">
                  Day {session.day} · {DAYS[session.day as 1 | 2 | 3]?.title}
                </p>
                <span className="text-[0.68rem] text-muted">{session.date.slice(5)}</span>
                <span className="text-[0.68rem] text-accent">{session.done_sets} sets</span>
              </li>
            ))}
          </ul>
          {sessions.length > 0 && (
            <p className="mt-2 text-[0.68rem] text-muted">{sessions.length} sessions saved.</p>
          )}
        </section>

        {/* ── library ─────────────────── */}
        <section className="card p-4 sm:p-5">
          <p className="eyebrow">Find an exercise</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MUSCLE_ORDER.map((muscle) => (
              <Link
                key={muscle}
                href={`/library?muscle=${muscle}`}
                className="chip transition hover:border-accent/50 hover:text-accent"
              >
                {MUSCLE_LABELS[muscle]}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl border border-line bg-ink/30 px-3 py-2.5">
            <span className="text-xs text-muted">30 exercises · gym + home</span>
            <Link href="/library" className="text-xs text-accent">
              Browse →
            </Link>
          </div>
        </section>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        {([1, 2, 3] as const).map((dayId) => (
          <Link
            key={dayId}
            href={`/workout/${dayId}?mode=${mode}`}
            className="card card-hover group relative h-32 overflow-hidden"
          >
            <img
              src={DAYS[dayId].image}
              alt=""
              className="h-full w-full object-cover opacity-60"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0c0e] via-[#0b0c0e]/30 to-transparent" />
            <div className="absolute bottom-3 left-4">
              <p className="text-[0.62rem] uppercase tracking-widest text-accent">Day {dayId}</p>
              <p className="display text-lg font-semibold">{DAYS[dayId].title}</p>
            </div>
            <span className="absolute right-4 top-3 text-xs text-muted transition group-hover:text-accent">
              →
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}
