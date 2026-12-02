"use client";

import { createContext, useContext } from "react";
import { toast } from "@/components/ui";
import { colorHex, fmtQty, isLow, isUnused, round3, type ItemDTO } from "@/lib/types";

export type Actions = {
  isAdmin: boolean;
  adjust: (i: ItemDTO) => void;
  edit: (i: ItemDTO) => void;
  remove: (i: ItemDTO) => void;
  qr: (i: ItemDTO) => void;
  order: (i: ItemDTO) => void;
  isOrdered: (itemId: number) => boolean;
};

export const ActionsCtx = createContext<Actions | null>(null);

export function useActions(): Actions {
  const a = useContext(ActionsCtx);
  if (!a) throw new Error("ActionsCtx missing");
  return a;
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast(`Nukopijuota: ${text}`);
}

export function pluralLt(n: number, one: string, few: string, many: string) {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a === 0 || (b >= 11 && b <= 19)) return many;
  return few;
}

export function UnusedBadge({ item }: { item: ItemDTO }) {
  if (!isUnused(item)) return null;

  return (
    <span className="inline-flex rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900 ring-1 ring-amber-300">
      Nenaudojama
    </span>
  );
}

export function CodeChip({ code }: { code: string }) {
  if (!code) return null;
  return (
    <button
      type="button"
      onClick={() => copyText(code)}
      title="Spustelėkite, kad nukopijuotumėte kodą"
      className="group inline-flex max-w-full items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600 transition hover:bg-indigo-100 hover:text-indigo-700 active:scale-95"
    >
      <span className="truncate">{code}</span>
      <span className="opacity-50 group-hover:opacity-100">⧉</span>
    </button>
  );
}

export function QtyBlock({ item }: { item: ItemDTO }) {
  const low = isLow(item);
  const isRoll = Boolean(item.meta.rollWidthCm && item.meta.rollFullLengthM && item.meta.rollFullDiameterCm && item.meta.rollTubeDiameterCm);
  const rollArea = isRoll ? (item.meta.rollWidthCm! / 100) * item.meta.rollFullLengthM! * item.quantity / 100 : 0;
  return (
    <div className="flex items-stretch gap-2">
      <div className={`min-w-0 flex-1 rounded-xl px-3 py-2 ring-1 ${low ? "bg-red-50 ring-red-200" : "bg-white/80 ring-slate-200"}`}>
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{isRoll ? "Rulono likutis" : "Turima"}</div>
        <div className={`truncate text-3xl font-extrabold leading-tight tabular-nums ${low ? "text-red-600" : "text-slate-900"}`}>
          {fmtQty(item.quantity)}
          <span className="ml-1 text-base font-semibold text-slate-500">{item.unit}</span>
        </div>
      </div>
      {isRoll ? (
        <div className="min-w-[112px] rounded-xl bg-sky-50 px-3 py-2 ring-1 ring-sky-200">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">Apytiksliai</div>
          <div className="text-xl font-bold leading-tight tabular-nums text-sky-800">{fmtQty(round3(rollArea))}<span className="ml-1 text-sm">m²</span></div>
        </div>
      ) : <div className="min-w-[92px] rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-300">
        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Min. rezervas</div>
        <div className="text-xl font-bold leading-tight tabular-nums text-amber-800">
          {fmtQty(item.minQuantity)}
          <span className="ml-1 text-sm font-semibold">{item.unit}</span>
        </div>
      </div>}
    </div>
  );
}

export function StockBar({ item }: { item: ItemDTO }) {
  const isRoll = Boolean(item.meta.rollWidthCm && item.meta.rollFullLengthM && item.meta.rollFullDiameterCm && item.meta.rollTubeDiameterCm);
  const scale = isRoll ? 100 : Math.max(item.minQuantity * 2, item.quantity, 0.0001);
  const pct = Math.min(100, (item.quantity / scale) * 100);
  const minPct = Math.min(100, (item.minQuantity / scale) * 100);
  const low = isLow(item);
  const mid = !low && item.minQuantity > 0 && item.quantity <= item.minQuantity * 1.5;
  return (
    <div className="relative mt-2 h-2.5 rounded-full bg-slate-200/80">
      <div
        className={`h-full rounded-full transition-all duration-500 ${low ? "bg-red-500" : mid ? "bg-amber-400" : "bg-emerald-500"}`}
        style={{ width: `${pct}%` }}
      />
      {item.minQuantity > 0 && (
        <span className="absolute -top-1 h-4.5 w-0.5 rounded bg-amber-600" style={{ left: `calc(${minPct}% - 1px)`, height: "18px" }} />
      )}
    </div>
  );
}

export function ItemToolbar({ item }: { item: ItemDTO }) {
  const a = useActions();
  const low = isLow(item);
  const ordered = a.isOrdered(item.id);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      <button onClick={() => a.adjust(item)} className="btn btn-primary btn-sm flex-1 sm:flex-none">
        ⚖️ Koreguoti
      </button>
      {item.qrEnabled && !item.meta.rollWidthCm && (
        <button onClick={() => a.qr(item)} className="btn btn-ghost btn-sm" title="QR kodas">
          ▦ QR
        </button>
      )}
      <button onClick={() => a.order(item)} className={`btn btn-sm ${ordered ? "bg-orange-500 text-white ring-1 ring-orange-600 hover:bg-orange-600" : low ? "bg-rose-100 text-rose-800 ring-1 ring-rose-300 hover:bg-rose-200" : "btn-ghost"}`} title={ordered ? "Peržiūrėti arba koreguoti užsakymą" : low ? "Prekė dar neužsakyta" : "Užsakyti prekę"}>
        🚚 {ordered ? "Užsakyta" : low ? "Neužsakyta" : ""}
      </button>
      <button onClick={() => a.edit(item)} className="btn btn-ghost btn-sm" title={a.isAdmin ? "Redaguoti prekę" : "Pastabos ir spalva"}>
        {a.isAdmin ? "✏️" : "📝"}
      </button>
      {a.isAdmin && (
        <button onClick={() => a.remove(item)} className="btn btn-ghost btn-sm hover:!bg-red-50" title="Ištrinti prekę">
          🗑️
        </button>
      )}
    </div>
  );
}

export function ItemCard({
  item,
  title,
  compact,
  accent,
}: {
  item: ItemDTO;
  title?: string;
  compact?: boolean;
  accent?: string | null;
}) {
  const hex = colorHex(item.color) ?? accent ?? null;
  const low = isLow(item);
  const unused = isUnused(item);
  const ordered = useActions().isOrdered(item.id);
  return (
    <div
      className={`relative rounded-2xl ${compact ? "bg-white p-3 ring-1 ring-slate-200" : "card p-4"} ${ordered ? "!bg-orange-50 ring-2 !ring-orange-400" : low ? "!bg-rose-50 ring-2 !ring-rose-300 low-stock-glow" : ""}`}
      style={{ ...(hex ? { borderLeft: `6px solid ${hex}`, backgroundColor: ordered ? "#fff7ed" : low ? "#fff1f2" : compact ? undefined : `${hex}10` } : {}), ...(ordered ? { outline: "1px solid #fb923c", outlineOffset: "1px" } : low ? { outline: "1px solid #fda4af", outlineOffset: "1px" } : {}) }}
    >
      {unused && <div className="mb-2"><UnusedBadge item={item} /></div>}
      <div className={unused ? "grayscale opacity-60" : ""}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 text-base font-extrabold leading-snug text-slate-900">
            {hex && item.color && <span className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white" style={{ background: hex }} />}
            <span className="break-words">{title ?? item.name}</span>
          </h3>
          {item.description && <p className="mt-0.5 text-sm text-slate-500">{item.description}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <CodeChip code={item.code} />
          {item.qrEnabled && (
            <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600">
              QR −{fmtQty(item.qrStep)} {item.unit}
            </span>
          )}
        </div>
      </div>
      {low && <p className="mt-2 text-xs font-bold text-red-600">⚠ Žemas likutis – pasiektas minimalus rezervas</p>}
      <div className="mt-3">
        <QtyBlock item={item} />
        <StockBar item={item} />
      </div>
      {item.notes && (
        <p className="mt-3 whitespace-pre-wrap rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-900 ring-1 ring-yellow-200">
          📝 {item.notes}
        </p>
      )}
      </div>
      <ItemToolbar item={item} />
    </div>
  );
}
