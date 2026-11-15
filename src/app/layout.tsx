import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { DemoBar } from "@/components/DemoBar";
import { Nav } from "@/components/Nav";
import { loadStore } from "@/lib/store";
import "./globals.css";

const sans = Outfit({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: "YemekKapımda",
  description: "Anadolu’dan talebe göre planlanan ev yemeği aboneliği prototipi",
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: LayoutProps<"/">) {
  const store = loadStore();
  return (
    <html lang="tr" className={`${sans.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <Nav status={store.status} />
        <DemoBar store={store} />
        <div className="mx-auto max-w-6xl px-4 pb-16">{children}</div>
      </body>
    </html>
  );
}
