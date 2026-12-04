import { RoleShell } from "@/components/v1/RoleShell";

export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleShell
      title="Operasyon"
      links={[
        { href: "/admin", label: "Panel" },
      ]}
    >
      {children}
    </RoleShell>
  );
}
