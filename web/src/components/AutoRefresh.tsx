"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Hafta LOCKED iken optimizasyon işleri arka planda koşar; sayfa birkaç saniyede bir yenilenir. */
export function AutoRefresh({ active, everyMs = 2500 }: { active: boolean; everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => router.refresh(), everyMs);
    return () => clearInterval(id);
  }, [active, everyMs, router]);
  return null;
}
