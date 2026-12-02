"use client";

import { useId } from "react";
import {
  CHEM_PRESETS,
  PAPER_PRESETS,
  PRESETS,
  colorHex,
  fmtQty,
  isLow,
  isUnused,
  pieceArea,
  round3,
  sumPieces,
  type ItemDTO,
} from "@/lib/types";
import { CodeChip, ItemCard, ItemToolbar, QtyBlock, StockBar, UnusedBadge, pluralLt } from "./parts";

const collator = new Intl.Collator("lt", { numeric: true, sensitivity: "base" });
export const byName = (a: ItemDTO, b: ItemDTO) =>
  Number(isUnused(a)) - Number(isUnused(b)) || collator.compare(a.name, b.name);

/* ------------------------------------------------------------------ */
/* Įprastos prekės (su grupėmis/variantais)                            */
/* ------------------------------------------------------------------ */
export function StandardView({ items }: { items: ItemDTO[] }) {
  type Block = { key: string; single?: ItemDTO; group?: ItemDTO[] };
  const groups = new Map<string, ItemDTO[]>();
  const blocks: Block[] = [];
  for (const i of items) {
    if (i.groupName) {
      const list = groups.get(i.groupName) ?? [];
      list.push(i);
      groups.set(i.groupName, list);
    } else {
      blocks.push({ key: i.name, single: i });
    }
  }
  for (const [name, list] of groups) blocks.push({ key: name, group: list.sort(byName) });

  const blockIsUnused = (block: Block) =>
    block.single ? isUnused(block.single) : Boolean(block.group?.every(isUnused));

  blocks.sort(
    (a, b) =>
      Number(blockIsUnused(a)) - Number(blockIsUnused(b)) ||
      collator.compare(a.key, b.key),
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {blocks.map((b) =>
        b.single ? (
          <ItemCard key={`s${b.single.id}`} item={b.single} />
        ) : (
          <GroupBlock key={`g${b.key}`} name={b.key} items={b.group!} />
        ),
      )}
    </div>
  );
}

function GroupBlock({ name, items }: { name: string; items: ItemDTO[] }) {
  const hex = items.map((i) => colorHex(i.color)).find(Boolean) ?? null;
  const total = items.reduce((s, i) => s + i.quantity, 0);
  const low = items.filter(isLow).length;
  return (
    <div className="col-span-full overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3" style={hex ? { borderLeft: `6px solid ${hex}` } : undefined}>
        <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
          {hex && <span className="h-3 w-3 rounded-full" style={{ background: hex }} />}
          {name}
        </h3>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
            {items.length} {pluralLt(items.length, "variantas", "variantai", "variantų")}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
            iš viso {fmtQty(total)} {items[0]?.unit}
          </span>
          {low > 0 && <span className="rounded-full bg-red-50 px-2 py-0.5 text-red-600">⚠ {low} žemi</span>}
        </div>
      </div>
      <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((i) => (
          <ItemCard key={i.id} item={i} compact accent={hex} />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Foto popierius: paviršiai (Silk/Lustre/Glossy) × pločiai            */
/* ------------------------------------------------------------------ */
const widthOf = (i: ItemDTO) => i.meta.width ?? Number.MAX_SAFE_INTEGER;

export function PaperGrid({ items }: { items: ItemDTO[] }) {
  const keys = PAPER_PRESETS as readonly string[];
  const others = items.filter((i) => !i.preset || !keys.includes(i.preset)).sort(byName);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        {PAPER_PRESETS.map((key) => {
          const p = PRESETS[key];
          const list = items.filter((i) => i.preset === key).sort(
            (a, b) =>
              Number(isUnused(a)) - Number(isUnused(b)) ||
              widthOf(a) - widthOf(b) ||
              byName(a, b),
          );
          const low = list.filter(isLow).length;
          return (
            <div key={key} className="overflow-hidden rounded-2xl ring-1" style={{ background: p.soft, ["--tw-ring-color" as string]: p.border }}>
              <div className="flex items-center justify-between px-4 py-3 text-white" style={{ background: `linear-gradient(135deg, ${p.main}, ${p.dark})` }}>
                <span className="text-lg font-extrabold tracking-wide">{p.label}</span>
                <span className="text-xs font-semibold text-white/90">
                  {low > 0 ? `⚠ ${low} žemi · ` : ""}
                  {list.length} {pluralLt(list.length, "plotis", "pločiai", "pločių")}
                </span>
              </div>
              <div className="space-y-3 p-3">
                {list.map((i) => (
                  <ItemCard key={i.id} item={i} compact accent={p.main} title={i.meta.width ? `${fmtQty(i.meta.width)} cm` : i.name} />
                ))}
                {list.length === 0 && <p className="px-2 py-6 text-center text-sm text-slate-400">Nėra pločių. Pridėkite prekę.</p>}
              </div>
            </div>
          );
        })}
      </div>
      {others.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((i) => (
            <ItemCard key={i.id} item={i} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Foto chemija: bakai                                                 */
/* ------------------------------------------------------------------ */
function Tank({ fill, color, width, label }: { fill: number; color: string; width: number; label?: string }) {
  const id = useId().replace(/:/g, "");
  const height = Math.round(width * 1.3);
  const bodyY = 16;
  const bodyH = 58;
  const liquidH = bodyH * fill;
  const showText = width >= 48;
  return (
    <svg width={width} height={height} viewBox="0 0 60 78" className="shrink-0 drop-shadow-sm">
      <defs>
        <clipPath id={`tank-${id}`}>
          <rect x="6" y={bodyY} width="48" height={bodyH} rx="8" />
        </clipPath>
      </defs>
      <rect x="19" y="3" width="22" height="13" rx="3" fill="#94a3b8" />
      <rect x="22" y="0" width="16" height="5" rx="2" fill="#64748b" />
      <rect x="6" y={bodyY} width="48" height={bodyH} rx="8" fill="#f1f5f9" />
      <g clipPath={`url(#tank-${id})`}>
        <rect x="6" y={bodyY + bodyH - liquidH} width="48" height={liquidH} fill={color} />
        {fill > 0 && <rect x="6" y={bodyY + bodyH - liquidH} width="48" height="3" fill="#fff" opacity="0.4" />}
        <rect x="11" y={bodyY + 6} width="5" height={bodyH - 12} rx="2.5" fill="#fff" opacity="0.3" />
      </g>
      <rect x="6" y={bodyY} width="48" height={bodyH} rx="8" fill="none" stroke="#64748b" strokeWidth="2.5" />
      {showText && (
        <text
          x="30"
          y={bodyY + bodyH / 2 + 6}
          textAnchor="middle"
          fontSize="15"
          fontWeight="800"
          fill="#fff"
          stroke="rgba(15,23,42,0.55)"
          strokeWidth="3"
          paintOrder="stroke"
        >
          {label}
        </text>
      )}
    </svg>
  );
}

function ChemCard({ item }: { item: ItemDTO }) {
  const p = item.preset ? PRESETS[item.preset] : undefined;
  const color = p?.main ?? colorHex(item.color) ?? "#6366f1";
  const small = item.preset === "stb";
  const width = small ? 32 : 64;
  const full = Math.floor(item.quantity + 1e-9);
  const frac = round3(item.quantity - full);
  const MAX = 30;
  const tanks: number[] = [...Array<number>(Math.min(full, MAX)).fill(1)];
  if (frac > 0.0005) tanks.push(frac);
  if (tanks.length === 0) tanks.push(0);
  const low = isLow(item);

  const unused = isUnused(item);
  return (
    <div className="card overflow-hidden" style={{ borderTop: `6px solid ${color}` }}>
      <div className="p-4">
        {unused && <div className="mb-2"><UnusedBadge item={item} /></div>}
        <div className={unused ? "grayscale opacity-60" : ""}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="flex flex-wrap items-center gap-2 text-base font-extrabold text-slate-900">
              {item.name}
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

        <div
          className="mt-3 flex min-h-[110px] flex-wrap items-end gap-2 rounded-xl px-3 pb-3 pt-4"
          style={{ background: p?.soft ?? "#f8fafc", boxShadow: `inset 0 0 0 1px ${p?.border ?? "#e2e8f0"}` }}
        >
          {tanks.map((f, idx) => (
            <Tank
              key={idx}
              fill={f}
              color={color}
              width={width}
              label={f >= 0.999 ? p?.short : `${Math.round(f * 100)}%`}
            />
          ))}
          {full > MAX && <span className="self-center text-sm font-bold text-slate-500">+{full - MAX}</span>}
        </div>
        <p className="mt-2 text-xs font-semibold text-slate-500">
          {full > 0 ? `${full} ${pluralLt(full, "pilnas bakas", "pilni bakai", "pilnų bakų")}` : "Pilnų bakų nėra"}
          {frac > 0.0005 && ` + ${fmtQty(frac)} bako`}
          {small && " · mažesni bakai"}
        </p>
        {low && <p className="mt-1 text-xs font-bold text-red-600">⚠ Žemas likutis – pasiektas minimalus rezervas</p>}

        <div className="mt-3">
          <QtyBlock item={item} />
          <StockBar item={item} />
        </div>
        {item.notes && (
          <p className="mt-3 whitespace-pre-wrap rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-900 ring-1 ring-yellow-200">📝 {item.notes}</p>
        )}
        </div>
        <ItemToolbar item={item} />
      </div>
    </div>
  );
}

export function ChemistryView({ items }: { items: ItemDTO[] }) {
  const order = CHEM_PRESETS as readonly string[];
  const sorted = [...items].sort((a, b) => {
    const unusedOrder = Number(isUnused(a)) - Number(isUnused(b));
    if (unusedOrder !== 0) return unusedOrder;

    const ia = a.preset ? order.indexOf(a.preset) : 99;
    const ib = b.preset ? order.indexOf(b.preset) : 99;
    return ia - ib || byName(a, b);
  });
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {sorted.map((i) => (
        <ChemCard key={i.id} item={i} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rašalas: procentai, indas užpildomas iki 100%                       */
/* ------------------------------------------------------------------ */
function InkCard({ item }: { item: ItemDTO }) {
  const color = colorHex(item.color) ?? "#475569";
  const fillPct = Math.max(0, Math.min(100, item.quantity));
  const minPct = Math.max(0, Math.min(100, item.minQuantity));
  const low = isLow(item);
  const unused = isUnused(item);
  return (
    <div className="card p-4" style={{ borderLeft: `6px solid ${color}` }}>
      {unused && <div className="mb-2"><UnusedBadge item={item} /></div>}
      <div className={unused ? "grayscale opacity-60" : ""}>
      <div className="flex gap-4">
        <div className="relative h-40 w-16 shrink-0 overflow-hidden rounded-2xl bg-slate-100 ring-2 ring-slate-300" title={`${fmtQty(item.quantity)}%`}>
          <div
            className="absolute inset-x-0 bottom-0 transition-all duration-700"
            style={{ height: `${fillPct}%`, background: `linear-gradient(180deg, ${color}d9, ${color})` }}
          />
          {item.minQuantity > 0 && (
            <div className="absolute inset-x-0 border-t-2 border-dashed border-amber-500" style={{ bottom: `${minPct}%` }}>
              <span className="absolute -top-2.5 right-0.5 rounded bg-amber-500 px-1 text-[8px] font-bold text-white">MIN</span>
            </div>
          )}
          <div className="absolute inset-y-2 left-2 w-1.5 rounded bg-white/40" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="flex flex-wrap items-center gap-2 text-base font-extrabold text-slate-900">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />
                {item.name}
              </h3>
              {item.description && <p className="mt-0.5 text-sm text-slate-500">{item.description}</p>}
            </div>
            <CodeChip code={item.code} />
          </div>
          <div className="mt-3">
            <QtyBlock item={item} />
          </div>
          {low && <p className="mt-2 text-xs font-bold text-red-600">⚠ Žemas likutis</p>}
        </div>
      </div>
      {item.notes && (
        <p className="mt-3 whitespace-pre-wrap rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-900 ring-1 ring-yellow-200">📝 {item.notes}</p>
      )}
      </div>
      <ItemToolbar item={item} />
    </div>
  );
}

export function InkView({ items }: { items: ItemDTO[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {[...items].sort(byName).map((i) => (
        <InkCard key={i.id} item={i} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pagrindai: plokščių dalys sumuojamos į m²                           */
/* ------------------------------------------------------------------ */
function AreaCard({ item }: { item: ItemDTO }) {
  const hex = colorHex(item.color);
  const pieces = item.meta.pieces ?? [];
  const sum = sumPieces(pieces);
  const adj = round3(item.quantity - sum);
  const sheetArea = item.meta.sheetW && item.meta.sheetH ? (item.meta.sheetW * item.meta.sheetH) / 10000 : 0;
  const sheets = sheetArea ? Math.round((item.quantity / sheetArea) * 100) / 100 : null;
  const low = isLow(item);
  const unused = isUnused(item);
  return (
    <div className="card p-4" style={hex ? { borderLeft: `6px solid ${hex}`, backgroundColor: `${hex}10` } : undefined}>
      {unused && <div className="mb-2"><UnusedBadge item={item} /></div>}
      <div className={unused ? "grayscale opacity-60" : ""}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 text-base font-extrabold text-slate-900">
            {hex && <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: hex }} />}
            {item.name}
          </h3>
          {item.description && <p className="mt-0.5 text-sm text-slate-500">{item.description}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <CodeChip code={item.code} />
          {item.qrEnabled && (
            <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600">
              QR −{fmtQty(item.qrStep)} m²
            </span>
          )}
        </div>
      </div>
      {low && <p className="mt-2 text-xs font-bold text-red-600">⚠ Žemas likutis – pasiektas minimalus rezervas</p>}
      <div className="mt-3">
        <QtyBlock item={item} />
        <StockBar item={item} />
      </div>
      {sheets !== null && (
        <p className="mt-2 text-xs font-semibold text-slate-500">
          ≈ {fmtQty(sheets)} pilnos plokštės ({fmtQty(item.meta.sheetW!)}×{fmtQty(item.meta.sheetH!)} cm)
        </p>
      )}

      <div className="mt-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">Turimos dalys</p>
        {pieces.length === 0 ? (
          <p className="text-xs text-slate-400">Dalių sąrašas tuščias – paspauskite „Koreguoti“ ir suveskite plokštes.</p>
        ) : (
          <ul className="space-y-1">
            {pieces.map((p, idx) => (
              <li key={idx} className="flex items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-slate-700">
                  {fmtQty(p.n)} × {fmtQty(p.w)}×{fmtQty(p.h)} cm
                </span>
                <span className="tabular-nums text-slate-500">{fmtQty(round3(pieceArea(p)))} m²</span>
              </li>
            ))}
            {Math.abs(adj) > 0.0005 && (
              <li className="flex items-center justify-between gap-2 text-sm">
                <span className="font-semibold italic text-slate-500">Korekcijos</span>
                <span className="tabular-nums text-slate-500">{adj > 0 ? "+" : "−"}{fmtQty(Math.abs(adj))} m²</span>
              </li>
            )}
            <li className="flex items-center justify-between gap-2 border-t border-slate-200 pt-1 text-sm font-extrabold text-slate-900">
              <span>Iš viso</span>
              <span className="tabular-nums">{fmtQty(item.quantity)} m²</span>
            </li>
          </ul>
        )}
      </div>
      {item.notes && (
        <p className="mt-3 whitespace-pre-wrap rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-900 ring-1 ring-yellow-200">📝 {item.notes}</p>
      )}
      </div>
      <ItemToolbar item={item} />
    </div>
  );
}

export function AreaView({ items }: { items: ItemDTO[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {[...items].sort(byName).map((i) => (
        <AreaCard key={i.id} item={i} />
      ))}
    </div>
  );
}

/* Rulonai: procentinis likutis ir apytikslis plotas */
export function RollView({ items }: { items: ItemDTO[] }) {
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...items].sort(byName).map((item) => <ItemCard key={item.id} item={item} />)}</div>;
}
