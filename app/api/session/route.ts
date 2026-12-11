import { NextResponse } from "next/server";
import {
  completeSession,
  ensureSession,
  getLogs,
  getSession,
  reopenSession,
} from "@/lib/db";
import type { Mode } from "@/lib/exercises";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const day = Number(url.searchParams.get("day"));
  const mode = url.searchParams.get("mode");
  const date = url.searchParams.get("date") ?? "";

  if (
    ![1, 2, 3].includes(day) ||
    (mode !== "gym" && mode !== "home") ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    return NextResponse.json({ error: "Invalid session query." }, { status: 400 });
  }

  try {
    const session = await getSession(date, day, mode as Mode);
    return NextResponse.json({
      session,
      logs: session ? await getLogs(session.id) : [],
    });
  } catch (error) {
    console.error("[session:get]", error);
    return NextResponse.json({ error: "Could not load the session." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: { action?: string; date?: string; day?: number; mode?: string; notes?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const day = Number(body.day);
  const mode = body.mode === "home" ? "home" : body.mode === "gym" ? "gym" : null;
  const date = body.date ?? "";

  if (!mode || ![1, 2, 3].includes(day) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Invalid session payload." }, { status: 400 });
  }

  try {
    const session = await ensureSession(date, day, mode);
    if (body.action === "complete") {
      await completeSession(session.id, String(body.notes ?? "").slice(0, 1200));
    } else if (body.action === "reopen") {
      await reopenSession(session.id);
    } else if (body.action === "notes") {
      const notes = String(body.notes ?? "").slice(0, 1200);
      if (session.status === "completed") {
        await completeSession(session.id, notes);
      }
    } else {
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    const updated = await getSession(date, day, mode);
    return NextResponse.json({ ok: true, session: updated, logs: await getLogs(session.id) });
  } catch (error) {
    console.error("[session]", error);
    return NextResponse.json({ error: "Could not update the session." }, { status: 500 });
  }
}
