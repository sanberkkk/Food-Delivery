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
    <div className="mx-auto mb-4 flex max-w-6xl flex-wrap items-center gap-2 rounded-[2rem] bg-surface px-5 py-3 text-sm">
      {/* key: seçim değişince form yeniden kurulsun. Yoksa React 19 action sonrası formu sıfırlar ve
          select eski defaultValue'ya (listenin başına) döner; sayfa doğru kullanıcıyı gösterse de liste yanlış görünür. */}
      <form key={demoUserId} action={setDemoUser} className="flex items-center gap-2">
        <label htmlFor="demo-user" className="text-muted">Demo kullanıcı</label>
        <select
          id="demo-user"
          name="userId"
          // Çerezdeki kullanıcı listede yoksa (ör. seed değişti) tarayıcı ilk seçeneği gösterir ve seçilmiş gibi
          // görünür; bunun yerine açıkça "seçin" yazsın.
          defaultValue={known ? demoUserId : ""}
          required
          className="rounded-full bg-surface-2 px-4 py-2 outline-none focus:ring-2 focus:ring-lime-strong"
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
        <button className="rounded-full bg-surface-3 px-4 py-2 hover:bg-line">Seç</button>
      </form>
      <span className="mx-1 h-5 w-px bg-line" />
      <form className="flex flex-wrap items-center gap-2">
        <span className="text-muted">{week.label}</span>
        {s === "DRAFT" && (
          <button formAction={lockWeek} className="rounded-full bg-ink px-4 py-2 text-white hover:bg-ink-2">
            Cut-off: kilitle ve optimize et
          </button>
        )}
        {s === "LOCKED" && (
          <>
            <button formAction={retryFailedJobs} className="rounded-full bg-surface-3 px-4 py-2 hover:bg-line">
              Başarısız işleri yeniden dene
            </button>
            <button formAction={transitionWeek.bind(null, "DRAFT")} className="rounded-full px-3 py-1.5 text-muted">
              Kilidi aç
            </button>
          </>
        )}
        {s === "OPTIMIZED" && batchBlocked && (
          <span className="rounded-full bg-honey-soft px-3 py-1.5 text-honey-ink">
            Minimum parti onayı Operasyon sayfasında
          </span>
        )}
        {s === "OPTIMIZED" && !batchBlocked && (
          <button formAction={transitionWeek.bind(null, "CONFIRMED")} className="rounded-full bg-ink px-4 py-2 text-white hover:bg-ink-2">
            Değişim penceresini kapat · mutfağa gönder
          </button>
        )}
        {s === "CONFIRMED" && (
          <button formAction={transitionWeek.bind(null, "IN_PRODUCTION")} className="rounded-full bg-ink px-4 py-2 text-white hover:bg-ink-2">
            Üretime başla
          </button>
        )}
        {s === "IN_PRODUCTION" && (
          <button formAction={transitionWeek.bind(null, "DELIVERED")} className="rounded-full bg-ink px-4 py-2 text-white hover:bg-ink-2">
            Teslim edildi
          </button>
        )}
        <button formAction={resetDemo} className="rounded-full px-3 py-1.5 text-muted">
          Veriyi sıfırla
        </button>
      </form>
    </div>
  );
}
