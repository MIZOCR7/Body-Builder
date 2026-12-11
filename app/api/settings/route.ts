import { NextResponse } from "next/server";
import { getMode, getSchedule, saveSchedule, setMode } from "@/lib/db";
import type { Mode } from "@/lib/exercises";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ mode: await getMode(), schedule: await getSchedule() });
  } catch (error) {
    console.error("[settings:get]", error);
    return NextResponse.json({ error: "Could not load settings." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: { mode?: string; schedule?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  try {
    if (body.mode === "gym" || body.mode === "home") {
      await setMode(body.mode as Mode);
    }

    if (body.schedule && typeof body.schedule === "object") {
      const next: Record<string, number> = {};
      for (let day = 0; day < 7; day++) {
        const value = Number(body.schedule[String(day)]);
        next[String(day)] = value === 1 || value === 2 || value === 3 ? value : 0;
      }
      await saveSchedule(next);
    }

    return NextResponse.json({ mode: await getMode(), schedule: await getSchedule() });
  } catch (error) {
    console.error("[settings]", error);
    return NextResponse.json({ error: "Could not save settings." }, { status: 500 });
  }
}
