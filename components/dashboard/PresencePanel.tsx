"use client";

import { useEffect, useState } from "react";
import { api, Avatar, toast } from "@/components/ui";
import { vilniusClock, type PresenceDTO } from "@/lib/types";

export function PresencePanel({ initial, meId }: { initial: PresenceDTO; meId: number }) {
  const [data, setData] = useState<PresenceDTO>(initial);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = () => api<PresenceDTO>("/api/presence", "POST", {}).then(setData).catch(() => {});
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, []);

  const imIn = data.inLab.some((u) => u.id === meId);

  async function toggle() {
    setBusy(true);
    try {
      setData(await api<PresenceDTO>("/api/presence", "POST", { inLab: !imIn }));
      toast(imIn ? "Pažymėta: išėjote iš laboratorijos" : "Pažymėta: esate laboratorijoje");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card flex flex-col gap-4 p-5">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">🧑‍🔬 Šiuo metu laboratorijoje</h2>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">{data.inLab.length}</span>
        </div>
        {data.inLab.length === 0 ? (
          <p className="text-sm text-slate-400">Šiuo metu niekas nepažymėjo, kad yra laboratorijoje.</p>
        ) : (
          <ul className="space-y-1.5">
            {data.inLab.map((u) => (
              <li key={u.id} className="flex items-center gap-2.5">
                <Avatar name={u.name} size={30} />
                <span className="text-sm font-semibold text-slate-800">{u.name}</span>
                {u.since && <span className="ml-auto text-xs text-slate-400">nuo {vilniusClock(new Date(u.since))}</span>}
              </li>
            ))}
          </ul>
        )}
        <button onClick={toggle} disabled={busy} className={`btn btn-sm mt-3 ${imIn ? "btn-soft" : "btn-primary"}`}>
          {imIn ? "👋 Išeinu iš laboratorijos" : "📍 Esu laboratorijoje"}
        </button>
      </div>

      <div className="border-t border-slate-100 pt-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">🟢 Prisijungę prie sistemos</h2>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">{data.online.length}</span>
        </div>
        <ul className="flex flex-wrap gap-2">
          {data.online.map((u) => (
            <li key={u.id} className="flex items-center gap-2 rounded-full bg-slate-50 py-1 pl-1 pr-3 ring-1 ring-slate-200">
              <span className="relative">
                <Avatar name={u.name} size={26} />
                <span className="anim-online absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
              </span>
              <span className="text-sm font-semibold text-slate-700">{u.name}</span>
              {u.role === "admin" && <span className="text-[10px] font-bold uppercase text-indigo-500">admin</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
