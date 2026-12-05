import { AutoRefresh } from "@/components/AutoRefresh";
import { DemoBar } from "@/components/DemoBar";
import { Flash } from "@/components/Flash";
import { Nav } from "@/components/Nav";
import { api, tryApi } from "@/lib/api";
import { demoUserId } from "@/lib/session";
import type { CurrentWeek, UserSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

// Eski demo ekranları (/, /harita, /tercihler, /menu, /mutfak, /operasyon): G3'te rol ekranlarına taşınacak.
export default async function DemoLayout({ children }: { children: React.ReactNode }) {
  const res = await tryApi(() => Promise.all([api.get<CurrentWeek>("/api/weeks/current"), api.get<UserSummary[]>("/api/users")]));
  const userId = await demoUserId();
  const week = res.ok ? res.data[0].week : undefined;
  return (
    <>
      <Nav status={week?.status} />
      {res.ok && week ? (
        <div className="px-4">
        <DemoBar
          week={week}
          users={res.data[1]}
          demoUserId={userId}
          batchBlocked={res.data[0].shortBatches.length > 0 && !res.data[0].batchApproved}
        />
        </div>
      ) : null}
      <AutoRefresh active={week?.status === "LOCKED"} />
      <div className="mx-auto max-w-6xl px-4 pb-16">
        <Flash />
        {children}
      </div>
    </>
  );
}
