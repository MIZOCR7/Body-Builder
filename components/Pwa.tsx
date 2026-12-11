"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { flushQueue, queuedCount, syncPendingMode } from "@/lib/offline";

export function Pwa() {
  const router = useRouter();
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator && process.env.NODE_ENV !== "development") {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const update = () => {
      setOffline(!navigator.onLine);
      setWaiting(queuedCount());
    };

    const sync = async () => {
      const sent = await flushQueue();
      await syncPendingMode();
      update();
      if (sent > 0) router.refresh();
    };

    update();
    void sync();

    const onOnline = () => {
      update();
      void sync();
    };
    const onOffline = () => update();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    // The server can come back while the phone still reports "online".
    const timer = window.setInterval(() => {
      update();
      if (queuedCount() > 0 && navigator.onLine) void sync();
    }, 15000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.clearInterval(timer);
    };
  }, [router]);

  if (!offline && waiting === 0) return null;

  return (
    <div className="fixed inset-x-0 top-14 z-40 flex justify-center px-3 sm:top-16">
      <p className="rounded-full border border-accent/30 bg-[#10140a]/95 px-3.5 py-1.5 text-[0.7rem] text-accent shadow-lg">
        {offline
          ? waiting > 0
            ? `Offline · ${waiting} change${waiting === 1 ? "" : "s"} saved on this phone`
            : "Offline · videos and sets work"
          : `${waiting} change${waiting === 1 ? "" : "s"} waiting to sync…`}
      </p>
    </div>
  );
}
