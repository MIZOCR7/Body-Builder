import type { MuscleGroup } from "@/lib/exercises";

export function Thumb({
  muscle,
  alt,
  className = "",
  accent,
}: {
  muscle: MuscleGroup;
  alt: string;
  className?: string;
  accent?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-line bg-panel ${className}`}
      style={accent ? { boxShadow: `inset 0 0 0 1px ${accent}22` } : undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/img/muscle-${muscle}.jpg`}
        alt={alt}
        loading="lazy"
        className="thumb-img h-full w-full object-cover opacity-90"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070809] via-[#070809]/15 to-transparent" />
    </div>
  );
}
