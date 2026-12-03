import Link from "next/link";
import { Wireframe } from "@/components/v1/RoleShell";

export default function AdminPage() {
  return (
    <>
      <Wireframe
        week={4}
        title="Operasyon paneli"
        blocks={[
          { label: "H3 ısı haritası", note: "Talep res 7/8 seçilebilir; hub hizmet alanı çerçeveleri (GET /admin/heatmap, /admin/hubs). Demodaki HexMap bileşeni.", wide: true },
          { label: "Hafta ve demo saati", note: "Durum, geçiş geçmişi, “demo saatini ilerlet” butonu (POST /admin/demo/advance)." },
          { label: "Optimizasyon çalışmaları", note: "Hub × hafta: durum, süre, kalite %, doğrulama (GET /admin/optimization-runs)." },
          { label: "Kısa parti onayı", note: "Minimum partinin altındaki yemekler için istisna onayı." },
          { label: "Hesaplar", note: "Rol ve son giriş (GET /admin/accounts — hazır)." },
        ]}
      />
      <p className="text-sm text-[#7a6456]">
        Bu ekranlar hazır olana kadar eski demo panelleri: <Link href="/demo" className="underline">Demo özeti</Link> ·{" "}
        <Link href="/harita" className="underline">H3 harita</Link> ·{" "}
        <Link href="/operasyon" className="underline">Operasyon</Link> · <Link href="/mutfak" className="underline">Mutfak</Link>
      </p>
    </>
  );
}
