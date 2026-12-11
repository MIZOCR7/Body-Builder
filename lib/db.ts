import fs from "node:fs";
import path from "node:path";
import type { Mode } from "./exercises";
import { DEFAULT_SCHEDULE, parseSchedule, type Schedule } from "./plan";

export type SessionRow = {
  id: number;
  date: string;
  day: number;
  mode: Mode;
  status: "in_progress" | "completed";
  notes: string;
  created_at: string;
  completed_at: string | null;
};

export type LogRow = {
  id: number;
  session_id: number;
  exercise_slug: string;
  set_index: number;
  reps: number | null;
  resistance: string;
  completed: number;
  note: string;
  updated_at: string;
};

type Row = Record<string, unknown>;

/**
 * Two drivers, one set of queries:
 *  - Local dev: better-sqlite3 against data/gym-companion.db
 *  - Vercel / hosted: Turso (libSQL over HTTP) when TURSO_DATABASE_URL is set
 * The SQL stays SQLite, so both paths behave the same.
 */
const TURSO_URL = process.env.TURSO_DATABASE_URL;
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN;

export const usingRemoteDb = Boolean(TURSO_URL);

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    day INTEGER NOT NULL,
    mode TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'in_progress',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    completed_at TEXT,
    UNIQUE(date, day, mode)
  )`,
  `CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    exercise_slug TEXT NOT NULL,
    set_index INTEGER NOT NULL,
    reps INTEGER,
    resistance TEXT NOT NULL DEFAULT '',
    completed INTEGER NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL,
    UNIQUE(session_id, exercise_slug, set_index)
  )`,
];

// ── local driver ────────────────────────────────────────────────
type LocalDb = import("better-sqlite3").Database;
type GlobalWithDb = typeof globalThis & { __gymDb?: LocalDb };

function localDb(): LocalDb {
  const globalWithDb = globalThis as GlobalWithDb;
  if (!globalWithDb.__gymDb) {
    // Loaded lazily so the package is never touched on Vercel.
    const Database = require("better-sqlite3") as typeof import("better-sqlite3");
    const dir = path.join(process.cwd(), "data");
    fs.mkdirSync(dir, { recursive: true });
    const db = new Database(path.join(dir, "gym-companion.db"));
    db.pragma("journal_mode = WAL");
    for (const statement of SCHEMA) db.exec(statement);
    globalWithDb.__gymDb = db;
  }
  return globalWithDb.__gymDb as LocalDb;
}

// ── remote driver ───────────────────────────────────────────────
type RemoteClient = {
  execute(input: { sql: string; args: unknown[] }): Promise<{ rows: Row[] }>;
};

let remotePromise: Promise<RemoteClient> | null = null;

function remoteClient(): Promise<RemoteClient> {
  if (!remotePromise) {
    remotePromise = import("@libsql/client/web").then(async ({ createClient }) => {
      const client = createClient({
        url: TURSO_URL as string,
        authToken: TURSO_TOKEN,
      }) as unknown as RemoteClient;
      for (const statement of SCHEMA) {
        await client.execute({ sql: statement, args: [] });
      }
      return client;
    });
  }
  return remotePromise;
}

// ── query helpers ───────────────────────────────────────────────
async function all<T = Row>(sql: string, args: unknown[] = []): Promise<T[]> {
  if (usingRemoteDb) {
    const result = await (await remoteClient()).execute({ sql, args });
    return result.rows as T[];
  }
  return localDb().prepare(sql).all(...args) as T[];
}

async function get<T = Row>(sql: string, args: unknown[] = []): Promise<T | undefined> {
  if (usingRemoteDb) {
    const result = await (await remoteClient()).execute({ sql, args });
    return result.rows[0] as T | undefined;
  }
  return localDb().prepare(sql).get(...args) as T | undefined;
}

async function run(sql: string, args: unknown[] = []): Promise<void> {
  if (usingRemoteDb) {
    await (await remoteClient()).execute({ sql, args });
    return;
  }
  localDb().prepare(sql).run(...args);
}

// ── settings ────────────────────────────────────────────────────
async function getSetting(key: string): Promise<string | null> {
  const row = await get<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]);
  return row?.value ?? null;
}

async function setSetting(key: string, value: string) {
  await run(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [key, value],
  );
}

export async function getMode(): Promise<Mode> {
  return (await getSetting("mode")) === "home" ? "home" : "gym";
}

export async function setMode(mode: Mode) {
  await setSetting("mode", mode);
}

export async function getSchedule(): Promise<Schedule> {
  return parseSchedule((await getSetting("schedule")) ?? JSON.stringify(DEFAULT_SCHEDULE));
}

export async function saveSchedule(schedule: Schedule) {
  await setSetting("schedule", JSON.stringify(schedule));
}

// ── sessions & logs ─────────────────────────────────────────────
export async function ensureSession(date: string, day: number, mode: Mode): Promise<SessionRow> {
  const existing = await getSession(date, day, mode);
  if (existing) return existing;
  await run(
    "INSERT INTO sessions (date, day, mode, status, notes, created_at) VALUES (?, ?, ?, 'in_progress', '', ?)",
    [date, day, mode, new Date().toISOString()],
  );
  return (await getSession(date, day, mode)) as SessionRow;
}

export async function getSession(
  date: string,
  day: number,
  mode: Mode,
): Promise<SessionRow | undefined> {
  return get<SessionRow>("SELECT * FROM sessions WHERE date = ? AND day = ? AND mode = ?", [
    date,
    day,
    mode,
  ]);
}

export async function getLogs(sessionId: number): Promise<LogRow[]> {
  return all<LogRow>("SELECT * FROM logs WHERE session_id = ? ORDER BY exercise_slug, set_index", [
    sessionId,
  ]);
}

export async function upsertLog(input: {
  sessionId: number;
  exerciseSlug: string;
  setIndex: number;
  reps: number | null;
  resistance: string;
  completed: boolean;
  note: string;
}) {
  await run(
    `INSERT INTO logs (session_id, exercise_slug, set_index, reps, resistance, completed, note, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(session_id, exercise_slug, set_index) DO UPDATE SET
       reps = excluded.reps,
       resistance = excluded.resistance,
       completed = excluded.completed,
       note = excluded.note,
       updated_at = excluded.updated_at`,
    [
      input.sessionId,
      input.exerciseSlug,
      input.setIndex,
      input.reps,
      input.resistance,
      input.completed ? 1 : 0,
      input.note,
      new Date().toISOString(),
    ],
  );
}

export async function completeSession(sessionId: number, notes: string) {
  await run("UPDATE sessions SET status = 'completed', notes = ?, completed_at = ? WHERE id = ?", [
    notes,
    new Date().toISOString(),
    sessionId,
  ]);
}

export async function reopenSession(sessionId: number) {
  await run("UPDATE sessions SET status = 'in_progress', completed_at = NULL WHERE id = ?", [
    sessionId,
  ]);
}

export async function recentSessions(limit = 12) {
  return all<SessionRow & { done_sets: number; logged_sets: number }>(
    `SELECT s.*,
      (SELECT COUNT(*) FROM logs l WHERE l.session_id = s.id AND l.completed = 1) AS done_sets,
      (SELECT COUNT(*) FROM logs l WHERE l.session_id = s.id) AS logged_sets
     FROM sessions s
     WHERE s.status = 'completed'
     ORDER BY s.date DESC, s.id DESC
     LIMIT ?`,
    [limit],
  );
}

export async function completedSessions(): Promise<SessionRow[]> {
  return all<SessionRow>("SELECT * FROM sessions WHERE status = 'completed' ORDER BY date ASC");
}

export async function allSessions(): Promise<SessionRow[]> {
  return all<SessionRow>("SELECT * FROM sessions ORDER BY date ASC");
}

export async function logsForSessionIds(ids: number[]): Promise<LogRow[]> {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => "?").join(",");
  return all<LogRow>(`SELECT * FROM logs WHERE session_id IN (${placeholders})`, ids);
}
