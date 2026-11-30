import Link from "next/link";
import { AutoRefresh } from "@/components/AutoRefresh";
import { LabGreeting } from "@/components/dashboard/LabGreeting";
import { PresencePanel } from "@/components/dashboard/PresencePanel";
import { AnimatedIcon } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardData, getPresence } from "@/lib/data";
import { fmtDateTime, fmtQty, fmtSigned, MOVEMENT_LABELS } from "@/lib/types";

export const dynamic = "force-dynamic";

const TILE_GRADIENTS = [
  "from-pink-500 to-rose-500",
  "from-sky-500 to-indigo-500",
  "from-amber-400 to-orange-500",
  "from-emerald-500 to-teal-500",
  "from-violet-500 to-purple-600",
  "from-cyan-500 to-blue-500",
  "from-slate-500 to-slate-700",
];

export default async function DashboardPage() {
  const user = (await getCurrentUser())!;
  const [data, presence] = await Promise.all([getDashboardData(), getPresence()]);

  return (
    <div className="space-y-6">
      <AutoRefresh />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <LabGreeting name={user.displayName} />
        </div>
        <PresencePanel initial={presence} meId={user.id} />
      </div>

      <section>
        <h2 className="mb-3 text-lg font-extrabold text-slate-900">Skiltys</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {data.sections.map((s, i) => {
            const st = data.stats[s.id];
            return (
              <Link
                key={s.id}
                href={`/s/${s.slug}`}
                className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br ${TILE_GRADIENTS[i % TILE_GRADIENTS.length]} p-4 text-white shadow-md transition hover:-translate-y-1 hover:shadow-xl active:scale-[0.98]`}
              >
                <div className="pointer-events-none absolute -bottom-6 -right-6 h-24 w-24 rounded-full bg-white/15" />
                <AnimatedIcon icon={s.icon} className="text-4xl" delay={i * 0.35} />
                <p className="mt-3 text-base font-extrabold leading-tight">{s.name}</p>
                <p className="mt-0.5 text-xs text-white/80">{st?.items ?? 0} prekių</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {st && st.low > 0 && (
                    <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-red-600">⚠ {st.low} žemi</span>
                  )}
                  {st && st.orders > 0 && (
                    <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-amber-700">🚚 {st.orders} užsakyta</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-slate-900">
            ⚠️ Baigiasi
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600">{data.lowItems.length}</span>
          </h2>
          {data.lowItems.length === 0 ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-3 text-sm font-medium text-emerald-700">✅ Visų prekių likučiai pakankami.</p>
          ) : (
            <ul className="space-y-1.5">
              {data.lowItems.slice(0, 10).map((i) => (
                <li key={i.id}>
                  <Link href={`/s/${i.sectionSlug}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 ring-1 ring-red-100 hover:bg-red-50">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-slate-800">{i.name}</span>
                      <span className="block truncate text-xs text-slate-400">
                        {i.sectionName} · {i.categoryName}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-lg font-extrabold leading-none text-red-600">
                        {fmtQty(i.quantity)} <span className="text-xs font-semibold">{i.unit}</span>
                      </span>
                      <span className="text-[11px] font-semibold text-amber-700">min. {fmtQty(i.minQuantity)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold text-slate-900">
            🚚 Užsakytos medžiagos
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">{data.orders.length}</span>
          </h2>
          {data.orders.length === 0 ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-3 text-sm font-medium text-emerald-700">✅ Šiuo metu nėra užsakytų medžiagų.</p>
          ) : (
            <ul className="space-y-1.5">
              {data.orders.slice(0, 10).map((o) => (
                <li key={o.id}>
                  <Link href={`/s/${o.sectionSlug}`} className="block rounded-xl bg-amber-50/60 px-3 py-2 ring-1 ring-amber-100 hover:bg-amber-50">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-bold text-slate-800">{o.title}</span>
                      <span className="shrink-0 text-sm font-extrabold text-amber-800">
                        {fmtQty(o.quantity)} {o.unit}
                      </span>
                    </span>
                    <span className="block text-xs text-slate-500">
                      {o.sectionIcon} {o.sectionName} · užsakė <b>{o.orderedByName}</b> · {fmtDateTime(o.createdAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-base font-extrabold text-slate-900">🕒 Paskutiniai veiksmai</h2>
          {data.recent.length === 0 ? (
            <p className="text-sm text-slate-400">Dar nėra veiksmų.</p>
          ) : (
            <ul className="space-y-2">
              {data.recent.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-slate-800">{m.itemName}</span>
                    <span className="block text-xs text-slate-400">
                      {m.userName} · {MOVEMENT_LABELS[m.type] ?? m.type}
                      {m.undone ? " (atšaukta)" : ""} · {fmtDateTime(m.createdAt)}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                      m.delta < 0 ? "bg-red-50 text-red-600" : m.delta > 0 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                    } ${m.undone ? "line-through opacity-60" : ""}`}
                  >
                    {fmtSigned(m.delta)} {m.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
