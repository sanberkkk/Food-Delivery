import { RoleShell } from "@/components/v1/RoleShell";

export const dynamic = "force-dynamic";

export default function KitchenLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleShell title="Mutfak" links={[{ href: "/kitchen", label: "Üretim", soon: true }]}>
      {children}
    </RoleShell>
  );
}
