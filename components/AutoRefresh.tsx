"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Periodically refreshes server data only while this browser tab is visible. */
export function AutoRefresh({ intervalMs = 5 * 60 * 1000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
    };

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshIfVisible();
    }, intervalMs);

    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      // A tab returning from the background gets fresh data immediately.
      refreshIfVisible();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [intervalMs, router]);

  return null;
}
