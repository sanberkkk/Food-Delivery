import type { Metadata, Viewport } from "next";
import "@fontsource-variable/outfit";
import "@fontsource-variable/fraunces";
import { AutoRefresh } from "@/components/AutoRefresh";
import { DemoBar } from "@/components/DemoBar";
import { Flash } from "@/components/Flash";
import { Nav } from "@/components/Nav";
import { api, tryApi } from "@/lib/api";
import { demoUserId } from "@/lib/session";
import type { CurrentWeek, UserSummary } from "@/lib/types";
import "./globals.css";

export const metadata: Metadata = {
  title: "YemekKapımda",
  description: "Anadolu’dan talebe göre planlanan ev yemeği aboneliği prototipi",
  applicationName: "YemekKapımda",
};

export const viewport: Viewport = { themeColor: "#b23a2f" };

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const res = await tryApi(() => Promise.all([api.get<CurrentWeek>("/api/weeks/current"), api.get<UserSummary[]>("/api/users")]));
  const userId = await demoUserId();
  const week = res.ok ? res.data[0].week : undefined;
  return (
    <html lang="tr" className="h-full antialiased">
      <body className="min-h-full font-sans">
        <Nav status={week?.status} />
        {res.ok && week ? (
          <DemoBar
            week={week}
            users={res.data[1]}
            demoUserId={userId}
            batchBlocked={res.data[0].shortBatches.length > 0 && !res.data[0].batchApproved}
          />
        ) : null}
        <AutoRefresh active={week?.status === "LOCKED"} />
        <div className="mx-auto max-w-6xl px-4 pb-16">
          <Flash />
          {children}
        </div>
      </body>
    </html>
  );
}
