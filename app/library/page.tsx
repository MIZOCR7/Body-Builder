import { LibraryBrowser } from "@/components/LibraryBrowser";
import { EXERCISES } from "@/lib/exercises";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Exercise library — GYM COMPANION",
};

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ muscle?: string }>;
}) {
  const { muscle } = await searchParams;

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl border border-line">
        <img
          src="/img/muscle-core.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060708] via-[#060708]/90 to-transparent" />
        <div className="relative p-5 sm:p-7">
          <p className="eyebrow">Exercise library</p>
          <h1 className="display mt-1 text-3xl font-semibold sm:text-4xl">Find your move.</h1>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="chip chip-accent">{EXERCISES.length} exercises</span>
            <span className="chip">Gym + home</span>
            <span className="chip">Video each</span>
          </div>
        </div>
      </section>

      <LibraryBrowser exercises={EXERCISES} initialMuscle={muscle} />
    </div>
  );
}
