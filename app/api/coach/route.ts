import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  allSessions,
  completedSessions,
  getLogs,
  getMode,
  getSchedule,
  logsForSessionIds,
} from "@/lib/db";
import { DAYS, addDays, todayKey, workoutDayFor } from "@/lib/plan";
import { exerciseBySlug, exercisesFor } from "@/lib/exercises";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ChatMessage = { role: "user" | "assistant"; content: string };

const SYSTEM = `You are Coach, the built-in assistant in GYM COMPANION, a beginner fitness app for a teenager.
Rules:
- Answer in short, simple English: 2 to 5 short sentences, under 110 words.
- Use the user's real saved data when it helps. Name the exercise and the number.
- Be warm and direct. No long lectures, no lists longer than 3 items.
- Safety first: light loads, 1-2 sets, clean form, no failure, no maximum lifts, rest days.
- Never suggest supplements, steroids, extreme diets, body weight goals, or photos.
- No medical advice. For pain, dizziness, or injury, tell the user to stop and speak to an adult or doctor.
- If the user asks about a lift that needs a coach, say so.
- End with one short question only when you need to know something.`;

function resolveDayId(value: number) {
  return value === 1 || value === 2 || value === 3 ? DAYS[value] : null;
}

async function dataSnapshot() {
  const today = todayKey();
  const mode = await getMode();
  const schedule = await getSchedule();
  const todayDay = workoutDayFor(schedule, today);
  const completed = await completedSessions();
  const sessions = await allSessions();
  const logs = await logsForSessionIds(completed.map((session) => session.id));

  const doneDates = new Set(completed.map((session) => session.date));
  let streak = 0;
  let cursor = doneDates.has(today) ? today : addDays(today, -1);
  while (doneDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  const weekStart = addDays(today, -((new Date(`${today}T12:00:00`).getDay() + 6) % 7));
  const thisWeek = completed.filter((s) => s.date >= weekStart && s.date <= today).length;

  const recent = [...sessions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6)
    .map((session) => {
      const done = logs.filter((log) => log.session_id === session.id && log.completed && log.set_index > 0);
      return `${session.date} Day ${session.day} (${session.mode}) ${session.status}, ${done.length} sets`;
    });

  const byExercise = new Map<string, { best: number; load: string; last: string }>();
  for (const log of logs) {
    if (!log.completed || log.reps === null) continue;
    const current = byExercise.get(log.exercise_slug) ?? { best: 0, load: "", last: "" };
    byExercise.set(log.exercise_slug, {
      best: Math.max(current.best, log.reps),
      load: log.resistance || current.load,
      last: log.updated_at,
    });
  }
  const progress = Array.from(byExercise.entries())
    .slice(0, 10)
    .map(([slug, row]) => `${exerciseBySlug(slug)?.name ?? slug}: best ${row.best} reps${row.load ? `, load "${row.load}"` : ""}`);

  const todayList = todayDay
    ? exercisesFor(todayDay, mode)
        .map((exercise) => `${exercise.name} ${exercise.sets}x${exercise.reps} (${exercise.equipment})`)
        .join("; ")
    : "rest day";

  const weekPlan = Object.entries(schedule)
    .map(([weekday, dayId]) => `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][Number(weekday)]}: ${dayId ? resolveDayId(dayId)?.title : "rest"}`)
    .join(", ");

  return `TODAY: ${today}. Mode: ${mode}. Today's plan: ${todayDay ? resolveDayId(todayDay)?.title : "rest day"} — ${todayList}.
Schedule: ${weekPlan}.
Stats: ${completed.length} completed workouts, ${thisWeek} this week, ${streak}-day streak, ${sessions.length} sessions saved.
Recent sessions: ${recent.length ? recent.join(" | ") : "none yet"}.
Best reps so far: ${progress.length ? progress.join(" | ") : "no sets logged yet"}.`;
}

export async function POST(request: Request) {
  let body: { messages?: ChatMessage[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const messages = (body.messages ?? [])
    .filter((message) => message && (message.role === "user" || message.role === "assistant"))
    .slice(-12)
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: String(message.content).slice(0, 2000) }],
    }));

  if (messages.length === 0) {
    return NextResponse.json({ error: "Ask a question first." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "The coach is offline. Add GEMINI_API_KEY to the environment." },
      { status: 503 },
    );
  }

  try {
    const snapshot = await dataSnapshot();
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: messages,
      config: {
        systemInstruction: `${SYSTEM}\n\nUSER DATA (live, from the database):\n${snapshot}`,
        temperature: 0.6,
        // Gemini 3 models spend part of the budget on thinking, so leave headroom.
        maxOutputTokens: 1200,
      },
    });

    const reply = (result.text ?? "").trim();
    if (!reply) {
      return NextResponse.json({ error: "No answer came back. Try again." }, { status: 502 });
    }
    return NextResponse.json({ reply });
  } catch (error) {
    console.error("[coach]", error);
    const status = (error as { status?: number }).status ?? 500;
    const message = error instanceof Error ? error.message : "";
    if (message.includes("no longer available")) {
      return NextResponse.json(
        {
          error:
            "This Gemini model is retired for new keys. Set GEMINI_MODEL to gemini-3.5-flash-lite or newer.",
        },
        { status: 502 },
      );
    }
    if (message.includes("free tier is not available")) {
      return NextResponse.json(
        {
          error:
            "The key works, but this Google project has no Gemini free tier. Turn on billing at aistudio.google.com/billing, or use a key from a project with free tier.",
        },
        { status: 502 },
      );
    }
    if (status === 400 || status === 401 || status === 403) {
      return NextResponse.json(
        {
          error:
            "Google rejected the request. Check the key in GEMINI_API_KEY at aistudio.google.com/apikey.",
        },
        { status: 502 },
      );
    }
    if (status === 429) {
      return NextResponse.json(
        { error: "The coach is busy right now. Wait a minute and try again." },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { error: "The coach could not answer. Check your connection and try again." },
      { status: 502 },
    );
  }
}
