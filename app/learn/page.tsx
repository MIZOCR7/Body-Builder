import Link from "next/link";

export const metadata = {
  title: "Learn & train safely — GYM COMPANION",
};

const SECTIONS = [
  {
    icon: "🔥",
    title: "Warm up first",
    tag: "5–8 min",
    points: [
      "Walk or cycle easily for 3 minutes.",
      "Arm circles, shoulder rolls, hip circles, ankle rocks.",
      "One easy set of the first exercise with no weight.",
    ],
  },
  {
    icon: "🧠",
    title: "Form before weight",
    tag: "Rule 1",
    points: [
      "Learn the movement with light resistance or body weight.",
      "Use 1–2 sets per exercise. More is not better while learning.",
      "Shaky reps mean the weight is too heavy.",
    ],
  },
  {
    icon: "🌬️",
    title: "Breathe with the rep",
    tag: "Every rep",
    points: [
      "Breathe out as you push, pull, or stand up.",
      "Breathe in as you lower.",
      "Never hold your breath.",
    ],
  },
  {
    icon: "🛌",
    title: "Recover between sessions",
    tag: "Rest days",
    points: [
      "Train the same muscle about two times a week.",
      "Keep one rest day between hard sessions.",
      "Light walking or stretching is fine on rest days.",
    ],
  },
  {
    icon: "🍽️",
    title: "Sleep and regular meals",
    tag: "Daily",
    points: [
      "Aim for 8–9 hours of sleep.",
      "Eat regular meals with protein, vegetables, and a starch.",
      "No powders or strict diets needed.",
    ],
  },
  {
    icon: "📈",
    title: "Add load slowly",
    tag: "Progression",
    points: [
      "Keep the same light weight until every set feels smooth.",
      "Then add 1–2 reps first. Add weight only after that.",
      "Do not train to failure.",
    ],
  },
  {
    icon: "🛑",
    title: "Know when to stop",
    tag: "Safety",
    points: [
      "Sharp or joint pain: stop at once.",
      "Dizziness, chest pain, numbness: get an adult.",
      "Pain that stays? See a doctor before training again.",
    ],
  },
];

const WARMUP = [
  ["2 min", "Easy march or walk in place"],
  ["30 s", "Arm circles"],
  ["30 s", "Shoulder rolls"],
  ["30 s", "Hip circles"],
  ["30 s", "Half squats"],
  ["30 s", "Ankle rocks"],
  ["1 min", "First exercise, no weight"],
];

export default function LearnPage() {
  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl border border-line">
        <img
          src="/img/hero.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060708] via-[#060708]/90 to-transparent" />
        <div className="relative p-5 sm:p-7">
          <p className="eyebrow">Learn &amp; safety</p>
          <h1 className="display mt-1 text-3xl font-semibold sm:text-4xl">Train safe. Get strong.</h1>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="chip chip-accent">7 short lessons</span>
            <span className="chip">No supplements</span>
            <span className="chip">No crash diets</span>
          </div>
        </div>
      </section>

      <section className="card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow">5-minute warm-up</p>
          <span className="chip chip-accent">Do this first</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
          {WARMUP.map(([time, move]) => (
            <div
              key={move}
              className="flex items-center gap-2 rounded-lg border border-line bg-ink/40 px-2.5 py-2"
            >
              <span className="shrink-0 text-[0.68rem] font-semibold text-accent">{time}</span>
              <span className="text-[0.75rem] leading-tight text-muted">{move}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-2.5 md:grid-cols-2">
        {SECTIONS.map((section, index) => (
          <details
            key={section.title}
            className="group card overflow-hidden p-0"
            open={index === 0}
          >
            <summary className="flex cursor-pointer list-none items-center gap-3 p-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-ink/60 text-lg">
                {section.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="display block text-base font-semibold leading-tight">
                  {section.title}
                </span>
                <span className="text-[0.66rem] uppercase tracking-widest text-muted">
                  {String(index + 1).padStart(2, "0")} · {section.tag}
                </span>
              </span>
              <span className="text-muted transition group-open:rotate-180">⌄</span>
            </summary>
            <ul className="space-y-2 px-3.5 pb-3.5 text-[0.82rem] leading-snug text-muted">
              {section.points.map((point) => (
                <li key={point} className="flex gap-2">
                  <span className="text-accent">✓</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>

      <section className="card p-4 sm:p-5">
        <p className="eyebrow">What this plan avoids</p>
        <div className="mt-2.5 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {[
            ["Max lifts", "No 1-rep max."],
            ["Failure sets", "Stop 1–2 reps early."],
            ["Supplements", "Not needed."],
            ["Extreme diets", "Eat regular meals."],
          ].map(([title, text]) => (
            <div key={title} className="rounded-xl border border-line bg-ink/40 p-2.5">
              <p className="text-[0.8rem] font-medium">✕ {title}</p>
              <p className="mt-0.5 text-[0.7rem] text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/25 bg-accent/[0.06] p-4">
        <div>
          <p className="display text-lg font-semibold">Ready? Start Day 1.</p>
          <p className="text-xs text-muted">Keep the first sessions light.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/workout/1" className="btn btn-accent btn-sm">
            Open Day 1
          </Link>
          <Link href="/library" className="btn btn-ghost btn-sm">
            Library
          </Link>
        </div>
      </section>

      <p className="text-center text-[0.68rem] leading-relaxed text-muted">
        General education, not medical advice. Ask a doctor before you start if you have a health
        condition.
      </p>
    </div>
  );
}
