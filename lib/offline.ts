"use client";

/**
 * Everything that lets the app work with no internet:
 *  - a queue of failed writes, sent again when the phone is back online
 *  - a local snapshot of the open workout
 *  - video files stored on the phone in IndexedDB
 */

const QUEUE_KEY = "gc:queue:v1";
const MODE_KEY = "gc:mode:v1";

export type QueueItem = { id: string; url: string; body: unknown };

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ── write queue ─────────────────────────────────────────────────
export function readQueue(): QueueItem[] {
  if (typeof window === "undefined") return [];
  return safeParse<QueueItem[]>(window.localStorage.getItem(QUEUE_KEY), []);
}

function writeQueue(items: QueueItem[]) {
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-400)));
}

export function queueRequest(url: string, body: unknown) {
  if (typeof window === "undefined") return;
  const items = readQueue().filter(
    (item) => !(item.url === url && JSON.stringify(item.body) === JSON.stringify(body)),
  );
  items.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, url, body });
  writeQueue(items);
}

export function queuedCount() {
  return readQueue().length;
}

/** Send every queued write. Returns how many were accepted. */
export async function flushQueue(): Promise<number> {
  if (typeof window === "undefined" || !navigator.onLine) return 0;
  let synced = 0;
  let items = readQueue();
  while (items.length > 0) {
    const item = items[0];
    try {
      const response = await fetch(item.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item.body),
      });
      // 2xx saved, 4xx will never work: drop both. Keep 5xx and network errors.
      if (response.ok || (response.status >= 400 && response.status < 500)) {
        items = items.slice(1);
        writeQueue(items);
        synced += 1;
        continue;
      }
      break;
    } catch {
      break;
    }
  }
  return synced;
}

// ── workout snapshot ────────────────────────────────────────────
export type Snapshot = {
  entries: Record<string, { reps: string; resistance: string; completed: boolean; note: string }>;
  status: "in_progress" | "completed";
  notes: string;
};

export function snapshotKey(date: string, day: number, mode: string) {
  return `gc:session:${date}:${day}:${mode}`;
}

export function saveSnapshot(key: string, snapshot: Snapshot) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(snapshot));
  } catch {
    // Storage full: the queue still has the writes.
  }
}

export function readSnapshot(key: string): Snapshot | null {
  if (typeof window === "undefined") return null;
  return safeParse<Snapshot | null>(window.localStorage.getItem(key), null);
}

// ── mode setting ────────────────────────────────────────────────
export function rememberMode(mode: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MODE_KEY, mode);
}

export function rememberModeForSync(mode: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(`${MODE_KEY}:pending`, mode);
}

export async function syncPendingMode() {
  if (typeof window === "undefined") return;
  const pending = window.localStorage.getItem(`${MODE_KEY}:pending`);
  if (!pending || !navigator.onLine) return;
  try {
    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: pending }),
    });
    if (response.ok) window.localStorage.removeItem(`${MODE_KEY}:pending`);
  } catch {
    // Try again on the next online event.
  }
}

// ── videos in IndexedDB ─────────────────────────────────────────
const DB_NAME = "gc-media";
const STORE = "videos";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = run(tx.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );
}

export async function getSavedVideo(url: string): Promise<Blob | null> {
  try {
    const blob = await withStore<Blob | undefined>("readonly", (store) => store.get(url));
    return blob ?? null;
  } catch {
    return null;
  }
}

export async function savedVideoUrls(): Promise<string[]> {
  try {
    const keys = await withStore<IDBValidKey[]>("readonly", (store) => store.getAllKeys());
    return keys.map(String);
  } catch {
    return [];
  }
}

export async function removeSavedVideo(url: string) {
  try {
    await withStore("readwrite", (store) => store.delete(url));
  } catch {
    // Ignore.
  }
}

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch {
    // The phone may say no. Cached files still work.
  }
}

export async function storageEstimate() {
  try {
    const estimate = await navigator.storage?.estimate?.();
    return { usage: estimate?.usage ?? 0, quota: estimate?.quota ?? 0 };
  } catch {
    return { usage: 0, quota: 0 };
  }
}

/** Download one clip and store it on the phone. */
export async function downloadVideo(url: string, onProgress?: (ratio: number) => void) {
  const response = await fetch(url, { mode: "cors" });
  if (!response.ok) throw new Error("Download failed");
  const total = Number(response.headers.get("content-length")) || 0;
  const reader = response.body?.getReader();
  if (!reader) {
    const blob = await response.blob();
    await withStore("readwrite", (store) => store.put(blob, url));
    return blob.size;
  }

  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.length;
      if (total) onProgress?.(Math.min(received / total, 1));
    }
  }
  const blob = new Blob(chunks as BlobPart[], {
    type: response.headers.get("content-type") || "video/mp4",
  });
  await withStore("readwrite", (store) => store.put(blob, url));
  return blob.size;
}
