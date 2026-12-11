import Link from "next/link";
import { notFound } from "next/navigation";
import { Thumb } from "@/components/Thumb";
import { VideoPanel } from "@/components/VideoPanel";
import { EXERCISES, MUSCLE_LABELS, exerciseBySlug } from "@/lib/exercises";
import { DAYS } from "@/lib/plan";

export const dynamic = "force-dynamic";

export default async function ExercisePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const exercise = exerciseBySlug(slug);
  if (!exercise) notFound();

  const dayInfo = DAYS[exercise.day];
  const related = EXERCISES.filter(
    (item) => item.slug !== exercise.slug && item.primary === exercise.primary,
  ).slice(0, 3);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 text-[0.7rem] text-muted">
        <Link href="/library" className="hover:text-text">
          Library
        </Link>
        <span>/</span>
        <Link href={`/library?muscle=${exercise.primary}`} className="hover:text-text">
          {MUSCLE_LABELS[exercise.primary]}
        </Link>
      </div>

      <section className="card overflow-hidden">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="order-2 p-4 sm:p-6 lg:order-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="chip chip-accent">{MUSCLE_LABELS[exercise.primary]}</span>
              {exercise.modes.map((mode) => (
                <span key={mode} className="chip">
                  {mode === "gym" ? "Gym" : "Home"}
                </span>
              ))}
              <span className="chip">{exercise.beginner ? "Beginner" : "With a coach"}</span>
            </div>

            <h1 className="display mt-2 text-2xl font-semibold leading-tight sm:text-4xl">
              {exercise.name}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{exercise.description}</p>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: "Sets", value: String(exercise.sets) },
                { label: "Reps", value: exercise.reps.replace(" reps", "") },
                { label: "Rest", value: "60–90 s" },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-line bg-ink/40 p-2.5 text-center">
                  <p className="display text-lg font-semibold text-accent">{item.value}</p>
                  <p className="text-[0.6rem] uppercase tracking-widest text-muted">{item.label}</p>
                </div>
              ))}
            </div>

            <p className="mt-3 rounded-xl border border-line bg-ink/40 px-3 py-2 text-[0.78rem] text-muted">
              <span className="text-text">Equipment:</span> {exercise.equipment}
            </p>

            <div className="mt-3 rounded-xl border border-accent/25 bg-accent/[0.05] px-3 py-2.5 text-[0.8rem] leading-snug">
              <span className="font-semibold text-accent">Load: </span>
              <span className="text-muted">{exercise.resistance}</span>
            </div>

            <div className="mt-3 space-y-2">
              {[
                { title: "Form cues", items: exercise.cues, tone: "text-accent" },
                { title: "Common mistakes", items: exercise.mistakes, tone: "text-ember" },
                { title: "Safety", items: exercise.safety, tone: "text-sky" },
              ].map((block) => (
                <details
                  key={block.title}
                  className="group rounded-xl border border-line bg-ink/40 px-3.5 py-2.5"
                  open={block.title === "Form cues"}
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
                    <span className={block.tone}>{block.title}</span>
                    <span className="text-xs text-muted transition group-open:rotate-180">
                      {block.items.length} ⌄
                    </span>
                  </summary>
                  <ul className="mt-2 space-y-1.5 text-[0.82rem] leading-snug text-muted">
                    {block.items.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span className="text-muted/60">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/workout/${exercise.day}?mode=${exercise.modes[0]}`}
                className="btn btn-accent btn-sm"
              >
                Open Day {exercise.day} · {dayInfo.title}
              </Link>
              <Link href="/learn" className="btn btn-ghost btn-sm">
                Safety guide
              </Link>
            </div>
          </div>

          <div className="order-1 border-b border-line p-3 sm:p-5 lg:order-2 lg:border-l lg:border-b-0">
            <VideoPanel slug={exercise.slug} name={exercise.name} />
            <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-line bg-ink/40 p-2.5">
              <Thumb
                muscle={exercise.primary}
                alt={`${MUSCLE_LABELS[exercise.primary]} muscles`}
                className="h-11 w-11 shrink-0"
              />
              <p className="text-xs text-muted">
                <span className="text-[0.6rem] uppercase tracking-widest">Muscles · </span>
                {[exercise.primary, ...exercise.secondary]
                  .map((muscle) => MUSCLE_LABELS[muscle])
                  .join(" · ")}
              </p>
            </div>
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section>
          <p className="eyebrow">More {MUSCLE_LABELS[exercise.primary].toLowerCase()}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {related.map((item) => (
              <Link
                key={item.slug}
                href={`/library/${item.slug}`}
                className="card card-hover flex items-center gap-3 p-2.5"
              >
                <Thumb muscle={item.primary} alt="" className="h-11 w-11 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="text-[0.7rem] text-muted">
                    {item.sets} × {item.reps}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
