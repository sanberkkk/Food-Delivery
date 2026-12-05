import Link from "next/link";

/** Kelime işareti: görseldeki "Nutrilens^AI" gibi; üst simge rolü ya da bağlamı gösterir. */
export function Brand({ href = "/", tag }: { href?: string; tag?: string }) {
  return (
    <Link href={href} className="inline-flex items-start text-xl font-medium tracking-tight text-ink">
      YemekKapımda
      {tag && <sup className="ml-0.5 mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">{tag}</sup>}
    </Link>
  );
}
