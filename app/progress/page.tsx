import Link from "next/link";
import { allSessions, completedSessions, getSchedule, logsForSessionIds } from "@/lib/db";
import { DAYS, addDays, prettyDate, todayKey } from "@/lib/plan";
import { MUSCLE_LABELS, exerciseBySlug } from "@/lib/exercises";
import type { SessionRow } from "@/lib/db";

export const dynamic = "force-dynamic";

function mondayOf(key: string) {
  const weekday = new Date(`${key}T12:00:00`).getDay();
  return addDays(key, -(weekday === 0 ? 6 : weekday - 1));
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) {
    return <span className="text-[0.7rem] text-muted">Need one more session</span>;
  }
  const width = 140;
  const height = 40;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = Math.max(max - min, 1);
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * (width - 6) + 3;
      const y = height - 4 - ((value - min) / span) * (height - 10);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline points={points} fill="none" stroke="#c9f24a" strokeWidth="2" strokeLinecap="round" />
      {values.map((value, index) => {
        const x = (index / (values.length - 1)) * (width - 6) + 3;
        const y = height - 4 - ((value - min) / span) * (height - 10);
        return <circle key={index} cx={x} cy={y} r="2" fill="#c9f24a" />;
      })}
    </svg>
  );
}

export default async function ProgressPage() {
  const today = todayKey();
  const sessions = await allSessions();
  const completed = await completedSessions();
  const logs = await logsForSessionIds(completed.map((session) => session.id));
  const schedule = await getSchedule();
  const plannedDays = Object.values(schedule).filter((day) => day > 0).length;

  const doneDates = new Set(completed.map((session) => session.date));
  const workingSets = logs.filter((log) => log.completed && log.set_index > 0);

  // 8-week completion chart
  const currentMonday = mondayOf(today);
  const weeks = Array.from({ length: 8 }, (_, index) => {
    const start = addDays(currentMonday, -7 * (7 - index));
    const days = Array.from({ length: 7 }, (_, day) => addDays(start, day));
    const count = completed.filter((session) => days.includes(session.date)).length;
    return { start, count, label: new Date(`${start}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) };
  });
  const bestWeek = Math.max(0, ...weeks.map((week) => week.count));

  // consistency grid: last 12 weeks aligned to Monday
  const gridStart = addDays(currentMonday, -7 * 11);
  const gridDays = Array.from({ length: 84 }, (_, index) => addDays(gridStart, index));

  // performance: best reps per date for each exercise with logs
  const sessionDate = new Map(sessions.map((session) => [session.id, session.date]));
  const performance = new Map<string, Map<string, number>>();
  for (const log of workingSets) {
    const date = sessionDate.get(log.session_id);
    if (!date || !log.reps) continue;
    const byDate = performance.get(log.exercise_slug) ?? new Map<string, number>();
    byDate.set(date, Math.max(byDate.get(date) ?? 0, log.reps));
    performance.set(log.exercise_slug, byDate);
  }
  const performanceRows = Array.from(performance.entries())
    .map(([slug, byDate]) => {
      const points = Array.from(byDate.entries()).sort(([a], [b]) => a.localeCompare(b));
      return {
        slug,
        name: exerciseBySlug(slug)?.name ?? slug,
        muscle: exerciseBySlug(slug) ? MUSCLE_LABELS[exerciseBySlug(slug)!.primary] : "",
        points,
      };
    })
    .sort((a, b) => b.points.length - a.points.length)
    .slice(0, 6);

  // notes
  const noteLogs = logs.filter((log) => log.set_index === 0 && log.note.trim().length > 0);
  const notes = [
    ...noteLogs.map((log) => ({
      date: sessionDate.get(log.session_id) ?? "",
      title: exerciseBySlug(log.exercise_slug)?.name ?? log.exercise_slug,
      text: log.note,
      type: "Technique note" as const,
    })),
    ...completed
      .filter((session) => session.notes.trim().length > 0)
      .map((session) => ({
        date: session.date,
        title: `Day ${session.day} — ${DAYS[session.day as 1 | 2 | 3]?.title}`,
        text: session.notes,
        type: "Session note" as const,
      })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10);

  // streak of consecutive days
  let streak = 0;
  let cursor = doneDates.has(today) ? today : addDays(today, -1);
  while (doneDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  const stats = [
    { label: "Completed workouts", value: completed.length, hint: "saved sessions" },
    { label: "Working sets", value: workingSets.length, hint: "marked done" },
    { label: "Day streak", value: streak, hint: "in a row" },
    { label: "Best week", value: bestWeek, hint: `of ${plannedDays || 3} planned` },
  ];

  return (
    <div className="space-y-6">
      <section className="card p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">Progress</p>
            <h1 className="display mt-1 text-2xl font-semibold sm:text-3xl">Your work, in numbers.</h1>
          </div>
          <p className="text-[0.7rem] text-muted">Reps and sessions only. No weight, no photos.</p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border border-line bg-ink/40 px-3 py-2.5">
              <p className="display text-2xl font-semibold text-accent">{stat.value}</p>
              <p className="mt-0.5 text-[0.7rem] text-text/90">{stat.label}</p>
              <p className="text-[0.6rem] uppercase tracking-widest text-muted">{stat.hint}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="card p-5 sm:p-6">
          <p className="eyebrow">Weekly completion · last 8 weeks</p>
          <div className="mt-4 flex h-44 items-end gap-2">
            {weeks.map((week) => {
              const target = plannedDays || 3;
              const height = Math.min(100, (week.count / Math.max(target, 1)) * 100);
              return (
                <div key={week.start} className="flex flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-[0.65rem] text-muted">{week.count}</span>
                  <div className="relative flex h-32 w-full items-end overflow-hidden rounded-lg bg-white/[0.04]">
                    <div
                      className="w-full rounded-lg bg-gradient-to-t from-accent-dim to-accent transition-all duration-700"
                      style={{ height: `${Math.max(height, week.count > 0 ? 8 : 2)}%` }}
                    />
                    <div className="absolute inset-x-0 bottom-0 h-px bg-line" />
                  </div>
                  <span className="text-[0.6rem] uppercase tracking-wide text-muted">
                    {week.label}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[0.7rem] text-muted">
            Target is 3 sessions a week. Rest days are part of the plan.
          </p>
        </section>

        <section className="card p-5 sm:p-6">
          <p className="eyebrow">Consistency · 12 weeks</p>
          <div className="mt-4 flex gap-[3px] overflow-x-auto pb-1">
            {Array.from({ length: 12 }, (_, weekIndex) => (
              <div key={weekIndex} className="flex flex-col gap-[3px]">
                {Array.from({ length: 7 }, (_, dayIndex) => {
                  const key = gridDays[weekIndex * 7 + dayIndex];
                  const done = doneDates.has(key);
                  const inProgress = sessions.some(
                    (session) => session.date === key && session.status === "in_progress",
                  );
                  return (
                    <div
                      key={key}
                      title={`${prettyDate(key)}${done ? " — workout saved" : inProgress ? " — session open" : ""}`}
                      className={`h-[15px] w-[15px] rounded-[3px] border ${
                        done
                          ? "border-accent/50 bg-accent"
                          : inProgress
                            ? "border-accent/30 bg-accent/25"
                            : "border-line bg-white/[0.03]"
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3 text-[0.62rem] text-muted">
            <span className="flex items-center gap-1">
              <i className="h-2.5 w-2.5 rounded-sm bg-accent" /> done
            </span>
            <span className="flex items-center gap-1">
              <i className="h-2.5 w-2.5 rounded-sm bg-accent/25" /> open
            </span>
            <span className="flex items-center gap-1">
              <i className="h-2.5 w-2.5 rounded-sm border border-line bg-white/[0.03]" /> rest
            </span>
          </div>
          <p className="mt-3 text-[0.7rem] text-muted">
            {doneDates.size} active day{doneDates.size === 1 ? "" : "s"} in your history.
          </p>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="card p-5 sm:p-6">
          <p className="eyebrow">Exercise performance</p>
          <p className="mt-1 text-[0.72rem] text-muted">
            Best completed reps per session. Improve when the reps feel easy and the form stays clean.
          </p>
          <div className="mt-4 space-y-3">
            {performanceRows.length === 0 && (
              <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
                No performance data yet. Complete a set in a workout to start this chart.
              </p>
            )}
            {performanceRows.map((row) => {
              const values = row.points.map(([, reps]) => reps);
              const latest = row.points[row.points.length - 1];
              return (
                <div
                  key={row.slug}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-ink/30 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/library/${row.slug}`}
                      className="truncate text-sm hover:text-accent"
                    >
                      {row.name}
                    </Link>
                    <p className="text-[0.65rem] text-muted">
                      {row.muscle} · {row.points.length} session{row.points.length === 1 ? "" : "s"} · best {Math.max(...values)} reps
                    </p>
                  </div>
                  <Sparkline values={values} />
                  <div className="text-right">
                    <p className="display text-sm text-accent">{latest[1]}</p>
                    <p className="text-[0.6rem] text-muted">{latest[0]}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <p className="eyebrow">Personal notes</p>
          <div className="mt-3 space-y-2.5">
            {notes.length === 0 && (
              <p className="text-sm text-muted">
                Write a technique note during a workout. Your notes appear here over time.
              </p>
            )}
            {notes.map((note, index) => (
              <div key={`${note.date}-${index}`} className="rounded-xl border border-line bg-ink/30 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[0.72rem] text-text/90">{note.title}</p>
                  <span className="shrink-0 text-[0.6rem] text-muted">{note.date}</span>
                </div>
                <p className="mt-1 text-[0.75rem] leading-snug text-muted">{note.text}</p>
                <p className="mt-1 text-[0.58rem] uppercase tracking-widest text-accent/70">
                  {note.type}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow">Session history</p>
          <Link href="/workout" className="text-xs text-muted hover:text-accent">
            Train again →
          </Link>
        </div>
        <p className="mt-1 text-[0.72rem] text-muted">
          Open a session to see its saved sets, resistance, and notes.
        </p>

        {sessions.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
            No sessions saved yet. Start with Day 1.
          </p>
        ) : (
          <div className="mt-2 divide-y divide-line/70">
            {[...sessions]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((session: SessionRow) => {
                const sessionLogs = logs.filter((log) => log.session_id === session.id);
                const setRows = sessionLogs.filter((log) => log.set_index > 0);
                const exerciseNotes = sessionLogs.filter(
                  (log) => log.set_index === 0 && log.note.trim().length > 0,
                );
                const doneCount = setRows.filter((log) => log.completed).length;
                const grouped = new Map<string, typeof setRows>();
                for (const row of setRows) {
                  grouped.set(row.exercise_slug, [...(grouped.get(row.exercise_slug) ?? []), row]);
                }
                return (
                  <details key={session.id} className="group">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 py-3">
                      <span className="text-[0.7rem] text-muted">
                        {session.date}
                      </span>
                      <span className="flex-1 text-sm">
                        Day {session.day} · {DAYS[session.day as 1 | 2 | 3]?.title}
                      </span>
                      <span className="chip">{session.mode === "gym" ? "Gym" : "Home"}</span>
                      <span className="text-[0.7rem] text-muted">{doneCount} sets done</span>
                      <span
                        className={`text-[0.62rem] uppercase tracking-wider ${
                          session.status === "completed" ? "text-accent" : "text-ember"
                        }`}
                      >
                        {session.status === "completed" ? "Completed" : "Open"}
                      </span>
                      <span className="text-muted transition group-open:rotate-180">⌄</span>
                    </summary>

                    <div className="mb-4 ml-1 space-y-3 rounded-xl border border-line bg-ink/30 p-3.5">
                      {grouped.size === 0 && (
                        <p className="text-xs text-muted">No sets were saved in this session.</p>
                      )}
                      {Array.from(grouped.entries()).map(([slug, rows]) => (
                        <div key={slug}>
                          <p className="text-[0.78rem] font-medium text-text">
                            {exerciseBySlug(slug)?.name ?? slug}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {rows
                              .sort((a, b) => a.set_index - b.set_index)
                              .map((row) => (
                                <span
                                  key={row.id}
                                  className={`rounded-md border px-2 py-1 text-[0.68rem] ${
                                    row.completed
                                      ? "border-accent/30 bg-accent/[0.07] text-text/90"
                                      : "border-line bg-white/[0.02] text-muted"
                                  }`}
                                >
                                  Set {row.set_index}: {row.reps ?? "–"} reps
                                  {row.resistance ? ` · ${row.resistance}` : ""}
                                  {row.completed ? " ✓" : ""}
                                </span>
                              ))}
                          </div>
                        </div>
                      ))}

                      {exerciseNotes.length > 0 && (
                        <div className="border-t border-line pt-2">
                          <p className="text-[0.62rem] uppercase tracking-widest text-accent/80">
                            Technique notes
                          </p>
                          {exerciseNotes.map((note) => (
                            <p key={note.id} className="mt-1 text-[0.75rem] text-muted">
                              <span className="text-text/80">
                                {exerciseBySlug(note.exercise_slug)?.name ?? note.exercise_slug}:
                              </span>{" "}
                              {note.note}
                            </p>
                          ))}
                        </div>
                      )}

                      {session.notes.trim() && (
                        <div className="border-t border-line pt-2">
                          <p className="text-[0.62rem] uppercase tracking-widest text-sky/80">
                            Session note
                          </p>
                          <p className="mt-1 text-[0.75rem] text-muted">{session.notes}</p>
                        </div>
                      )}
                    </div>
                  </details>
                );
              })}
          </div>
        )}
      </section>
    </div>
  );
}
