import { optimizeWeek, resetDemo, setDemoUser, setWeekStatus } from "@/lib/actions";
import type { Store } from "@/lib/types";

export function DemoBar({ store }: { store: Store }) {
  const featured = store.users.filter((user) =>
    ["user-ayse", "user-mehmet", "user-elif"].includes(user.id),
  );

  return (
    <form className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 text-sm">
      <label className="text-[#7a6456]">Demo kullanıcı</label>
      <select
        name="userId"
        defaultValue={store.demoUserId}
        className="rounded-full border border-[#e6d5c3] bg-white px-3 py-1.5"
      >
        {[...new Map([...featured, ...store.users.slice(0, 12)].map((user) => [user.id, user])).values()].map((user) => (
          <option key={user.id} value={user.id}>
            {user.name} · {user.neighborhood}
          </option>
        ))}
      </select>
      <button
        formAction={async (data) => {
          "use server";
          await setDemoUser(String(data.get("userId")));
        }}
        className="rounded-full bg-white px-3 py-1.5 ring-1 ring-[#e6d5c3]"
      >
        Seç
      </button>
      <button
        formAction={optimizeWeek}
        className="rounded-full bg-[#b23a2f] px-3 py-1.5 text-white"
      >
        Haftalık optimizasyonu çalıştır
      </button>
      <button
        formAction={async () => {
          "use server";
          await setWeekStatus("IN_PRODUCTION");
        }}
        className="rounded-full bg-[#6b7f3b] px-3 py-1.5 text-white"
      >
        Mutfağa onayla
      </button>
      <button formAction={resetDemo} className="rounded-full px-3 py-1.5 text-[#7a6456]">
        Veriyi sıfırla
      </button>
    </form>
  );
}
