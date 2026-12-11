import { NextResponse } from "next/server";
import { ensureSession, getLogs, upsertLog } from "@/lib/db";
import { exerciseBySlug, type Mode } from "@/lib/exercises";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  date?: string;
  day?: number;
  mode?: string;
  exerciseSlug?: string;
  setIndex?: number;
  reps?: number | string | null;
  resistance?: string;
  completed?: boolean;
  note?: string;
};

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const mode = body.mode === "home" ? "home" : body.mode === "gym" ? "gym" : null;
  const day = Number(body.day);
  const setIndex = Number(body.setIndex);
  const exercise = body.exerciseSlug ? exerciseBySlug(body.exerciseSlug) : undefined;

  if (
    !mode ||
    ![1, 2, 3].includes(day) ||
    !exercise ||
    exercise.day !== day ||
    !exercise.modes.includes(mode as Mode) ||
    !Number.isInteger(setIndex) ||
    setIndex < 0 ||
    setIndex > exercise.sets ||
    typeof body.date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(body.date)
  ) {
    return NextResponse.json({ error: "Invalid workout log payload." }, { status: 400 });
  }

  const repsValue =
    body.reps === null || body.reps === undefined || body.reps === "" ? null : Number(body.reps);
  if (repsValue !== null && (!Number.isFinite(repsValue) || repsValue < 0 || repsValue > 500)) {
    return NextResponse.json({ error: "Reps must be a number between 0 and 500." }, { status: 400 });
  }

  try {
    const session = await ensureSession(body.date, day, mode);
    await upsertLog({
      sessionId: session.id,
      exerciseSlug: exercise.slug,
      setIndex,
      reps: repsValue === null ? null : Math.round(repsValue),
      resistance: String(body.resistance ?? "").slice(0, 120),
      completed: Boolean(body.completed),
      note: String(body.note ?? "").slice(0, 600),
    });
    return NextResponse.json({ ok: true, logs: await getLogs(session.id) });
  } catch (error) {
    console.error("[log]", error);
    return NextResponse.json({ error: "Could not save this set. Try again." }, { status: 500 });
  }
}
