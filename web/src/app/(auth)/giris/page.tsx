import { AuthForm } from "@/components/v1/AuthForm";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function LoginPage({ searchParams }: Props) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return (
    <>
      <AuthForm mode="login" next={next} expired={sp.expired === "1"} />
      <details className="mt-4 rounded-2xl bg-[#efe2d2] px-4 py-3 text-sm text-[#4a372c]">
        <summary className="cursor-pointer">Demo hesapları</summary>
        <p className="mt-2">Şifre: <code>demo12345</code></p>
        <ul className="mt-1 space-y-0.5">
          <li><code>selen@yemekkapimda.test</code> — abone</li>
          <li><code>sanberk@yemekkapimda.test</code> — abone</li>
          <li><code>burak@yemekkapimda.test</code> — abone</li>
          <li><code>mutfak.kadikoy@yemekkapimda.test</code> — mutfak</li>
          <li><code>admin@yemekkapimda.test</code> — operasyon</li>
        </ul>
      </details>
      <p className="mt-4 text-center text-sm text-[#7a6456]">
        Sunum için tüm sistemi giriş yapmadan görmek isterseniz:{" "}
        <a href="/demo" className="text-[#b23a2f] underline">demo ekranı</a>
      </p>
    </>
  );
}
