import { lockWeek, resetDemo, retryFailedJobs, setDemoUser, transitionWeek } from "@/lib/actions";
import type { UserSummary, Week } from "@/lib/types";

const FEATURED = ["user-selen", "user-mehmet", "user-elif"];

/** Demo kontrol çubuğu: gerçek sistemde bu adımları zamanlayıcı (cut-off) ve operasyon ekibi yapar. */
export function DemoBar({
  week,
  users,
  demoUserId,
  batchBlocked = false,
}: {
  week: Week;
  users: UserSummary[];
  demoUserId: string;
  batchBlocked?: boolean;
}) {
  const subscribers = users.filter((u) => u.source === "SUBSCRIBER");
  const options = [
    ...subscribers.filter((u) => FEATURED.includes(u.id)),
    ...subscribers.filter((u) => !FEATURED.includes(u.id)).slice(0, 25),
  ];
  const known = options.some((u) => u.id === demoUserId);
  const s = week.status;
  return (
    <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 text-sm">
      <form action={setDemoUser} className="flex items-center gap-2">
        <label htmlFor="demo-user" className="text-[#7a6456]">Demo kullanıcı</label>
        <select
          id="demo-user"
          name="userId"
          // Çerezdeki kullanıcı listede yoksa (ör. seed değişti) tarayıcı ilk seçeneği gösterir ve seçilmiş gibi
          // görünür; bunun yerine açıkça "seçin" yazsın.
          defaultValue={known ? demoUserId : ""}
          required
          className="rounded-full border border-[#e6d5c3] bg-white px-3 py-1.5"
        >
          {!known && (
            <option value="" disabled>
              — kullanıcı seçin —
            </option>
          )}
          {options.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} · {u.neighborhood}
            </option>
          ))}
        </select>
        <button className="rounded-full bg-white px-3 py-1.5 ring-1 ring-[#e6d5c3]">Seç</button>
      </form>
      <span className="mx-1 h-5 w-px bg-[#e6d5c3]" />
      <form className="flex flex-wrap items-center gap-2">
        <span className="text-[#7a6456]">{week.label}</span>
        {s === "DRAFT" && (
          <button formAction={lockWeek} className="rounded-full bg-[#b23a2f] px-3 py-1.5 text-white">
            Cut-off: kilitle ve optimize et
          </button>
        )}
        {s === "LOCKED" && (
          <>
            <button formAction={retryFailedJobs} className="rounded-full bg-white px-3 py-1.5 ring-1 ring-[#e6d5c3]">
              Başarısız işleri yeniden dene
            </button>
            <button formAction={transitionWeek.bind(null, "DRAFT")} className="rounded-full px-3 py-1.5 text-[#7a6456]">
              Kilidi aç
            </button>
          </>
        )}
        {s === "OPTIMIZED" && batchBlocked && (
          <span className="rounded-full bg-[#f6e3bf] px-3 py-1.5 text-[#7a5212]">
            Minimum parti onayı Operasyon sayfasında
          </span>
        )}
        {s === "OPTIMIZED" && !batchBlocked && (
          <button formAction={transitionWeek.bind(null, "CONFIRMED")} className="rounded-full bg-[#6b7f3b] px-3 py-1.5 text-white">
            Değişim penceresini kapat · mutfağa gönder
          </button>
        )}
        {s === "CONFIRMED" && (
          <button formAction={transitionWeek.bind(null, "IN_PRODUCTION")} className="rounded-full bg-[#6b7f3b] px-3 py-1.5 text-white">
            Üretime başla
          </button>
        )}
        {s === "IN_PRODUCTION" && (
          <button formAction={transitionWeek.bind(null, "DELIVERED")} className="rounded-full bg-[#6b7f3b] px-3 py-1.5 text-white">
            Teslim edildi
          </button>
        )}
        <button formAction={resetDemo} className="rounded-full px-3 py-1.5 text-[#7a6456]">
          Veriyi sıfırla
        </button>
      </form>
    </div>
  );
}
