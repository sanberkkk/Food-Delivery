import { RoleShell } from "@/components/v1/RoleShell";

export const dynamic = "force-dynamic";

export default function UserLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleShell
      title="Abone"
      links={[
        { href: "/app", label: "Özet" },
        { href: "/app/adres", label: "Adres" },
        { href: "/app/tercihler", label: "Tercihler" },
        { href: "/app/abonelik", label: "Abonelik" },
        { href: "/app/hafta", label: "Bu hafta" },
      ]}
    >
      {children}
    </RoleShell>
  );
}
