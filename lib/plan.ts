import type { Mode } from "./exercises";

export type DayInfo = {
  id: 1 | 2 | 3;
  title: string;
  focus: string;
  image: string;
  accent: string;
  summary: string;
};

export const DAYS: Record<1 | 2 | 3, DayInfo> = {
  1: {
    id: 1,
    title: "Push Day",
    focus: "Chest · Shoulders · Triceps",
    image: "/img/day-push.jpg",
    accent: "#c9f24a",
    summary:
      "Press and raise. Train the muscles that push things away from your body, with light loads and clean form.",
  },
  2: {
    id: 2,
    title: "Pull Day",
    focus: "Back · Rear Shoulders · Biceps",
    image: "/img/day-pull.jpg",
    accent: "#7dd3fc",
    summary:
      "Row and pull. Train the back and the arms that bend, and learn to move the shoulder blades with control.",
  },
  3: {
    id: 3,
    title: "Legs & Core",
    focus: "Quads · Hamstrings · Glutes · Calves · Abs",
    image: "/img/day-legs.jpg",
    accent: "#ffb86b",
    summary:
      "Squat, hinge, and brace. Train the lower body and the core with body weight first, then light resistance.",
  },
};

export const WEEKDAYS = [
  { index: 1, short: "Mon", long: "Monday" },
  { index: 2, short: "Tue", long: "Tuesday" },
  { index: 3, short: "Wed", long: "Wednesday" },
  { index: 4, short: "Thu", long: "Thursday" },
  { index: 5, short: "Fri", long: "Friday" },
  { index: 6, short: "Sat", long: "Saturday" },
  { index: 0, short: "Sun", long: "Sunday" },
] as const;

/** weekday index (0 = Sunday) -> workout day, or 0 for rest */
export type Schedule = Record<string, number>;

export const DEFAULT_SCHEDULE: Schedule = {
  "1": 1,
  "2": 0,
  "3": 2,
  "4": 0,
  "5": 3,
  "6": 0,
  "0": 0,
};

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function todayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function keyToDate(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, days: number) {
  const date = keyToDate(key);
  date.setDate(date.getDate() + days);
  return todayKey(date);
}

export function weekdayOf(key: string) {
  return keyToDate(key).getDay();
}

export function prettyDate(key: string) {
  return keyToDate(key).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function shortDate(key: string) {
  return keyToDate(key).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function parseSchedule(raw: string | undefined | null): Schedule {
  if (!raw) return { ...DEFAULT_SCHEDULE };
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const next: Schedule = {};
    for (let i = 0; i < 7; i++) {
      const value = Number(parsed[String(i)]);
      next[String(i)] = value === 1 || value === 2 || value === 3 ? value : 0;
    }
    return next;
  } catch {
    return { ...DEFAULT_SCHEDULE };
  }
}

export function workoutDayFor(schedule: Schedule, dateKey: string): number {
  return schedule[String(weekdayOf(dateKey))] ?? 0;
}

export function modeLabel(mode: Mode) {
  return mode === "gym" ? "Gym Mode" : "Home Mode";
}
