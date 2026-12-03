import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#b23a2f] text-sm font-semibold text-white">YK</span>
        <span>
          <span className="block font-[family-name:var(--font-display)] text-xl leading-none">YemekKapımda</span>
          <span className="text-xs tracking-wide text-[#7a6456]">Anadolu’dan ev yemeği aboneliği</span>
        </span>
      </Link>
      {children}
    </main>
  );
}
