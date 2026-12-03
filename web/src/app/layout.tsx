import type { Metadata, Viewport } from "next";
import "@fontsource-variable/outfit";
import "@fontsource-variable/fraunces";
import "./globals.css";

export const metadata: Metadata = {
  title: "YemekKapımda",
  description: "Anadolu’dan talebe göre planlanan ev yemeği aboneliği",
  applicationName: "YemekKapımda",
};

export const viewport: Viewport = { themeColor: "#b23a2f" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className="h-full antialiased">
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
