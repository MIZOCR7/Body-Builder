import Link from "next/link";
import { ModeSwitch } from "@/components/ModeSwitch";
import { OfflinePanel } from "@/components/OfflinePanel";
import { ScheduleEditor } from "@/components/ScheduleEditor";
import { completedSessions, getMode, getSchedule } from "@/lib/db";
import { DAYS, WEEKDAYS, todayKey, workoutDayFor } from "@/lib/plan";
import { exercisesFor } from "@/lib/exercises";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Workout plan — GYM COMPANION",
};

export default async function WorkoutOverviewPage() {
  const mode = await getMode();
  const schedule = await getSchedule();
  const today = todayKey();
  const todayDay = workoutDayFor(schedule, today);
  const done = await completedSessions();

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-line">
        <img
          src="/img/day-push.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060708] via-[#060708]/90 to-[#060708]/40" />
        <div className="relative p-5 sm:p-8">
          <p className="eyebrow">Weekly plan</p>
          <h1 className="display mt-1 text-3xl font-semibold sm:text-4xl">Push · Pull · Legs</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <ModeSwitch mode={mode} navigate={false} />
            <span className="chip">2 sets</span>
            <span className="chip">Light load</span>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        {([1, 2, 3] as const).map((dayId) => {
          const info = DAYS[dayId];
          const list = exercisesFor(dayId, mode);
          const isToday = todayDay === dayId;
          return (
            <Link
              key={dayId}
              href={`/workout/${dayId}?mode=${mode}`}
              className={`card card-hover group overflow-hidden ${isToday ? "border-accent/50" : ""}`}
            >
              <div className="relative h-36 sm:h-40">
                <img
                  src={info.image}
                  alt=""
                  className="h-full w-full object-cover opacity-65 transition duration-500 group-hover:opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b0c0e] via-transparent to-transparent" />
                {isToday && (
                  <span className="chip chip-accent absolute left-3 top-3">Today</span>
                )}
                <div className="absolute bottom-3 left-4">
                  <p className="eyebrow text-[0.6rem]">Day {dayId}</p>
                  <h2 className="display text-xl font-semibold">{info.title}</h2>
                </div>
              </div>
              <div className="p-4">
                <p className="text-[0.72rem] text-muted">{info.focus}</p>
                <p className="mt-2 text-[0.72rem] text-muted">
                  {list.length} exercises · {list[0]?.equipment.split(",")[0] ?? "body weight"}
                </p>
                <span className="mt-2 inline-block text-xs text-accent">Open →</span>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <OfflinePanel />
        <section className="card p-4 sm:p-5">
          <p className="eyebrow">Progress rules</p>
          <ul className="mt-2.5 space-y-2 text-sm text-muted">
            {[
              "Clean form first. Light load second.",
              "All reps easy? Add 1–2 reps, not weight.",
              "Two smooth sessions? Then add a little load.",
              "Sharp pain? Stop and tell an adult.",
            ].map((rule) => (
              <li key={rule} className="flex gap-2">
                <span className="text-accent">✓</span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
          <Link href="/learn" className="btn btn-ghost btn-sm mt-3 w-full">
            Safety guide
          </Link>
        </section>
      </div>

      <section className="grid gap-2 sm:grid-cols-3">
        {[
          { icon: "🔥", title: "Warm up", text: "5 min easy movement" },
          { icon: "🏋️", title: "Train", text: "2 sets · rest 60–90 s" },
          { icon: "✅", title: "Finish", text: "Mark done · save" },
        ].map((step) => (
          <div key={step.title} className="card flex items-center gap-3 p-3.5">
            <span className="text-2xl">{step.icon}</span>
            <div>
              <p className="text-sm font-medium">{step.title}</p>
              <p className="text-[0.72rem] text-muted">{step.text}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="eyebrow">Your week</p>
            <ScheduleEditor schedule={schedule} />
          </div>
          <div className="mt-3 space-y-1.5">
            {WEEKDAYS.map((weekday) => {
              const dayId = schedule[String(weekday.index)] ?? 0;
              const info = dayId ? DAYS[dayId as 1 | 2 | 3] : null;
              const isToday = new Date(`${today}T12:00:00`).getDay() === weekday.index;
              return (
                <div
                  key={weekday.index}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                    isToday ? "border-accent/40 bg-accent/[0.05]" : "border-line bg-ink/30"
                  }`}
                >
                  <span
                    className={`w-8 text-[0.72rem] font-medium uppercase ${
                      isToday ? "text-accent" : "text-muted"
                    }`}
                  >
                    {weekday.short}
                  </span>
                  <span className="flex-1 text-sm">
                    {info ? (
                      <Link href={`/workout/${dayId}?mode=${mode}`} className="hover:text-accent">
                        Day {dayId} · {info.title}
                      </Link>
                    ) : (
                      <span className="text-muted">Rest</span>
                    )}
                  </span>
                  {info ? <span className="text-[0.65rem] text-muted">{info.focus.split(" · ")[0]}</span> : null}
                </div>
              );
            })}
          </div>
        </section>

        <section className="card flex flex-col justify-between p-4 sm:p-5">
          <div>
            <p className="eyebrow">Today</p>
            <p className="display mt-1 text-lg font-semibold">
              {todayDay ? DAYS[todayDay as 1 | 2 | 3].title : "Rest day"}
            </p>
            <p className="mt-1 text-xs text-muted">
              {todayDay ? "Warm up, then start." : "Walk, stretch, sleep."}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/workout/${todayDay || 1}?mode=${mode}`} className="btn btn-accent btn-sm">
              {todayDay ? "Start today" : "Start next"}
            </Link>
            <Link href="/learn" className="btn btn-ghost btn-sm">
              Safety
            </Link>
          </div>
        </section>
      </div>

      <p className="text-center text-[0.7rem] text-muted">
        {done.length} workouts saved. Ask a coach to watch your first resistance sessions.
      </p>
    </div>
  );
}
