"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, toast } from "@/components/ui";
import { fmtQty, fmtSigned } from "@/lib/types";

type ItemInfo = { id: number; name: string; code: string; unit: string; quantity: number; minQuantity: number };
type ScanOk = { ok: true; duplicate?: boolean; movementId: number; delta: number; item: ItemInfo };

type State =
  | { phase: "loading" }
  | { phase: "done"; data: ScanOk; undone?: boolean }
  | { phase: "error"; message: string; item?: ItemInfo };

export function ScanResult({ token, userName }: { token: string; userName: string }) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const res = await fetch("/api/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (!res.ok) {
          setState({ phase: "error", message: data.error || "Nepavyko nuskaičiuoti", item: data.item });
        } else {
          setState({ phase: "done", data });
          if (navigator.vibrate) navigator.vibrate(120);
        }
      } catch {
        setState({ phase: "error", message: "Nepavyko susisiekti su serveriu" });
      }
    })();
  }, [token]);

  async function undo() {
    if (state.phase !== "done") return;
    try {
      const r = await api<{ item: ItemInfo }>("/api/scan", "POST", { undo: state.data.movementId });
      setState({ phase: "done", data: { ...state.data, item: r.item }, undone: true });
      toast("Nuskaitymas atšauktas");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      {state.phase === "loading" && (
        <div className="card grid place-items-center gap-3 p-10 text-center">
          <span className="anim-float text-5xl">📦</span>
          <p className="font-bold text-slate-700">Skaičiuojama…</p>
        </div>
      )}

      {state.phase === "done" && (
        <div className="card overflow-hidden">
          <div className={`px-6 py-6 text-center text-white ${state.undone ? "bg-slate-500" : "bg-gradient-to-br from-emerald-500 to-teal-600"}`}>
            <svg viewBox="0 0 52 52" className="mx-auto h-16 w-16" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="26" cy="26" r="23" opacity=".35" />
              {state.undone ? <path d="M16 26h20" className="anim-check" /> : <path d="M15 27l8 8 14-16" className="anim-check" />}
            </svg>
            <p className="mt-2 text-xl font-extrabold">
              {state.undone ? "Nuskaitymas atšauktas" : state.data.duplicate ? "Jau nuskaityta" : "Nuskaičiuota!"}
            </p>
            {!state.undone && (
              <p className="mt-1 text-4xl font-extrabold tabular-nums">
                {fmtSigned(state.data.delta)} <span className="text-xl">{state.data.item.unit}</span>
              </p>
            )}
          </div>
          <div className="space-y-4 p-6">
            <div>
              <p className="text-lg font-extrabold text-slate-900">{state.data.item.name}</p>
              <p className="text-xs text-slate-400">Kodas: {state.data.item.code || "—"}</p>
            </div>
            <div className="flex gap-2">
              <div
                className={`flex-1 rounded-xl px-4 py-3 ring-1 ${
                  state.data.item.minQuantity > 0 && state.data.item.quantity <= state.data.item.minQuantity
                    ? "bg-red-50 ring-red-200"
                    : "bg-slate-50 ring-slate-200"
                }`}
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Likutis dabar</p>
                <p className="text-3xl font-extrabold tabular-nums text-slate-900">
                  {fmtQty(state.data.item.quantity)} <span className="text-base text-slate-500">{state.data.item.unit}</span>
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-300">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">Min. rezervas</p>
                <p className="text-xl font-bold text-amber-800">
                  {fmtQty(state.data.item.minQuantity)} <span className="text-sm">{state.data.item.unit}</span>
                </p>
              </div>
            </div>
            {!state.undone && state.data.item.minQuantity > 0 && state.data.item.quantity <= state.data.item.minQuantity && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
                ⚠️ Likutis pasiekė minimalų rezervą – laikas užsakyti!
              </p>
            )}
            {state.data.duplicate && (
              <p className="rounded-xl bg-sky-50 px-3 py-2 text-xs font-medium text-sky-800">
                Šis kodas ką tik buvo nuskaitytas – pakartotinis nuskaitymas neatliktas.
              </p>
            )}
            <p className="text-xs text-slate-400">Skenavo: {userName}</p>
            <div className="grid gap-2">
              <Link href="/skenuoti" className="btn btn-primary py-3 text-base">
                📷 Skenuoti kitą
              </Link>
              <div className="grid grid-cols-2 gap-2">
                {!state.undone ? (
                  <button onClick={undo} className="btn btn-ghost">
                    ↩ Atšaukti
                  </button>
                ) : (
                  <span />
                )}
                <Link href="/" className="btn btn-ghost">
                  Į apžvalgą
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {state.phase === "error" && (
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-br from-red-500 to-rose-600 px-6 py-6 text-center text-white">
            <span className="text-5xl">⚠️</span>
            <p className="mt-2 text-lg font-extrabold">{state.message}</p>
          </div>
          <div className="space-y-3 p-6">
            {state.item && (
              <div>
                <p className="font-extrabold text-slate-900">{state.item.name}</p>
                <p className="text-sm text-slate-500">
                  Likutis: {fmtQty(state.item.quantity)} {state.item.unit}
                </p>
              </div>
            )}
            <Link href="/skenuoti" className="btn btn-primary w-full py-3">
              📷 Skenuoti kitą
            </Link>
            <Link href="/" className="btn btn-ghost w-full">
              Į apžvalgą
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
