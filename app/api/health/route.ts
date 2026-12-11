import { NextResponse } from "next/server";
import { getMode, getSchedule, usingRemoteDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Open /api/health on the deployed site to check the database. */
export async function GET() {
  try {
    const mode = await getMode();
    const schedule = await getSchedule();
    return NextResponse.json({
      ok: true,
      database: usingRemoteDb ? "turso" : "local-file",
      mode,
      plannedDays: Object.values(schedule).filter((day) => day > 0).length,
    });
  } catch (error) {
    console.error("[health]", error);
    return NextResponse.json(
      {
        ok: false,
        database: usingRemoteDb ? "turso" : "local-file",
        error:
          "The database did not answer. Check TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel.",
      },
      { status: 500 },
    );
  }
}
