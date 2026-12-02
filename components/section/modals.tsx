"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { api, ConfirmModal, Field, Modal, parseNum, toast } from "@/components/ui";
import {
  CHEM_PRESETS,
  ICON_CHOICES,
  ITEM_COLORS,
  KINDS,
  PAPER_PRESETS,
  PRESETS,
  UNIT_SUGGESTIONS,
  fmtQty,
  fmtSigned,
  isLow,
  itemLabel,
  pieceArea,
  round3,
  sumPieces,
  type CategoryDTO,
  type ItemDTO,
  type OrderDTO,
  type Kind,
  type Piece,
} from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Pagalbiniai                                                         */
/* ------------------------------------------------------------------ */
export function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => onChange("")}
        className={`grid h-8 w-8 place-items-center rounded-full bg-white text-xs text-slate-400 ring-2 ${value === "" ? "ring-slate-900" : "ring-slate-200"}`}
        title="Be spalvos"
      >
        ∅
      </button>
      {ITEM_COLORS.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={() => onChange(c.key)}
          title={c.name}
          className={`h-8 w-8 rounded-full ring-2 ring-offset-2 transition active:scale-90 ${value === c.key ? "ring-slate-900" : "ring-transparent"}`}
          style={{ background: c.hex }}
        />
      ))}
    </div>
  );
}

const defaultUnit = (k: Kind) => ({ standard: "vnt.", paper: "rul.", chemistry: "bak.", ink: "%", area: "m²", roll: "%" })[k];

/* ------------------------------------------------------------------ */
/* Likučio koregavimas                                                 */
/* ------------------------------------------------------------------ */
export function AdjustModal({
  item,
  kind,
  onClose,
  onDone,
}: {
  item: ItemDTO | null;
  kind: Kind;
  onClose: () => void;
  onDone: () => void;
}) {
  if (!item) return null;
  return <AdjustBody key={item.id} item={item} kind={kind} onClose={onClose} onDone={onDone} />;
}

type Row = { n: string; w: string; h: string };

function AdjustBody({ item, kind, onClose, onDone }: { item: ItemDTO; kind: Kind; onClose: () => void; onDone: () => void }) {
  type Mode = "delta" | "set" | "pieces";
  const isArea = kind === "area";
  const isRoll = kind === "roll";
  const [rollDiameter, setRollDiameter] = useState(String(item.meta.rollCurrentDiameterCm ?? item.meta.rollFullDiameterCm ?? ""));
  const [mode, setMode] = useState<Mode>(isArea ? "pieces" : "delta");
  const [deltaStr, setDeltaStr] = useState("");
  const [setStr, setSetStr] = useState(fmtQty(item.quantity));
  const [rows, setRows] = useState<Row[]>(
    (item.meta.pieces ?? []).map((p) => ({ n: fmtQty(p.n), w: fmtQty(p.w), h: fmtQty(p.h) })),
  );
  const [resetAdj, setResetAdj] = useState(false);
  const [busy, setBusy] = useState(false);

  const adj = round3(item.quantity - sumPieces(item.meta.pieces));
  const parsedRows: Piece[] = rows
    .map((r) => ({ n: parseNum(r.n), w: parseNum(r.w), h: parseNum(r.h) }))
    .filter((r) => r.n > 0 && r.w > 0 && r.h > 0);
  const newSum = sumPieces(parsedRows);

  const baseChips = kind === "chemistry" || kind === "area" ? [0.1, 0.5, 1] : [1, 5, 10];
  const chipSet = new Set<number>(baseChips);
  if (item.qrStep > 0) chipSet.add(item.qrStep);
  const chips = [...chipSet].sort((a, b) => a - b);

  const delta = parseNum(deltaStr);
  const setVal = parseNum(setStr);
  let after = item.quantity;
  if (mode === "delta") after = Number.isFinite(delta) ? round3(item.quantity + delta) : item.quantity;
  else if (mode === "set") after = Number.isFinite(setVal) ? round3(setVal) : item.quantity;
  else after = Math.max(0, round3(newSum + (resetAdj ? 0 : adj)));

  const rollFull = item.meta.rollFullDiameterCm ?? 0;
  const rollTube = item.meta.rollTubeDiameterCm ?? 0;
  const invalid = isRoll
    ? !(parseNum(rollDiameter) >= rollTube && parseNum(rollDiameter) <= rollFull && rollTube > 0 && rollFull > rollTube)
    : after < 0 || (mode === "delta" && (!Number.isFinite(delta) || delta === 0)) || (mode === "set" && !Number.isFinite(setVal));

  function addChip(c: number) {
    const cur = Number.isFinite(delta) ? delta : 0;
    setDeltaStr(fmtQty(round3(cur + c)));
  }

  function addSheet() {
    const w = item.meta.sheetW;
    const h = item.meta.sheetH;
    if (!w || !h) return;
    setRows((rs) => {
      const idx = rs.findIndex((r) => parseNum(r.w) === w && parseNum(r.h) === h);
      if (idx >= 0) return rs.map((r, i) => (i === idx ? { ...r, n: fmtQty((parseNum(r.n) || 0) + 1) } : r));
      return [...rs, { n: "1", w: fmtQty(w), h: fmtQty(h) }];
    });
  }

  async function save() {
    setBusy(true);
    try {
      const body = isRoll ? { rollDiameterCm: parseNum(rollDiameter) } :
        mode === "delta" ? { delta } : mode === "set" ? { set: setVal } : { pieces: parsedRows, resetAdjust: resetAdj };
      await api(`/api/items/${item.id}/adjust`, "POST", body);
      toast(isRoll ? `${itemLabel(item)}: rulono likutis atnaujintas` : `${itemLabel(item)}: dabar ${fmtQty(after)} ${item.unit}`);
      onDone();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    } finally {
      setBusy(false);
    }
  }

  const tabs: { key: Mode; label: string }[] = isRoll ? [] : isArea
    ? [
        { key: "pieces", label: "📐 Dalys (matmenys)" },
        { key: "delta", label: "± m²" },
        { key: "set", label: "Tiksli suma" },
      ]
    : [
        { key: "delta", label: "± Pridėti / atimti" },
        { key: "set", label: "Nustatyti tikslų likutį" },
      ];

  return (
    <Modal
      open
      onClose={onClose}
      title={`⚖️ ${itemLabel(item)}`}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Atšaukti
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy || invalid}>
            Išsaugoti
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {isRoll ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
              Dabartinis likutis: <b>{fmtQty(item.quantity)}%</b>
            </div>
            <Field label="Dabartinis rulono skersmuo (cm)" hint={`Pilnas: ${fmtQty(item.meta.rollFullDiameterCm ?? 0)} cm · Tūba: ${fmtQty(item.meta.rollTubeDiameterCm ?? 0)} cm`}>
              <input className="input text-lg font-bold" inputMode="decimal" value={rollDiameter} onChange={(e) => setRollDiameter(e.target.value)} autoFocus />
            </Field>
            {(() => { const d = parseNum(rollDiameter); const full = item.meta.rollFullDiameterCm ?? 0; const tube = item.meta.rollTubeDiameterCm ?? 0; const pct = full > tube && d >= tube ? Math.max(0, Math.min(100, ((d*d-tube*tube)/(full*full-tube*tube))*100)) : 0; const area = (item.meta.rollWidthCm ?? 0) / 100 * (item.meta.rollFullLengthM ?? 0) * pct / 100; return <div className="rounded-xl bg-indigo-50 p-3 text-sm"><b className="text-2xl">{fmtQty(round3(pct))}%</b><div>Apytikslis likutis: <b>{fmtQty(round3(area))} m²</b></div></div>; })()}
          </div>
        ) : <>
        <div className="flex rounded-xl bg-slate-100 p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setMode(t.key)}
              className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-bold transition sm:text-sm ${mode === t.key ? "bg-white text-indigo-700 shadow" : "text-slate-500"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Dabar</p>
            <p className="text-2xl font-extrabold tabular-nums text-slate-700">
              {fmtQty(item.quantity)} <span className="text-sm text-slate-400">{item.unit}</span>
            </p>
          </div>
          <span className="text-2xl text-slate-300">→</span>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Bus</p>
            <p className={`text-3xl font-extrabold tabular-nums ${after < 0 ? "text-red-600" : isLow({ quantity: after, minQuantity: item.minQuantity }) ? "text-amber-600" : "text-emerald-600"}`}>
              {fmtQty(after)} <span className="text-sm text-slate-400">{item.unit}</span>
            </p>
            {after !== item.quantity && <p className="text-xs font-bold text-slate-500">{fmtSigned(after - item.quantity)}</p>}
          </div>
        </div>
        {after < 0 && <p className="text-sm font-semibold text-red-600">Likutis negali būti mažesnis nei 0.</p>}

        {mode === "delta" && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {[...chips].reverse().map((c) => (
                <button key={`m${c}`} className="btn bg-red-50 text-red-700 ring-1 ring-red-200 hover:bg-red-100" onClick={() => addChip(-c)}>
                  − {fmtQty(c)}
                </button>
              ))}
              {chips.map((c) => (
                <button key={`p${c}`} className="btn bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100" onClick={() => addChip(c)}>
                  + {fmtQty(c)}
                </button>
              ))}
            </div>
            <Field label={`Pakeitimas (${item.unit}) – pvz. -3 arba 12`}>
              <input className="input text-lg font-bold" inputMode="decimal" value={deltaStr} onChange={(e) => setDeltaStr(e.target.value)} placeholder="0" autoFocus />
            </Field>
          </div>
        )}

        {mode === "set" && (
          <Field label={`Tikslus likutis (${item.unit})`} hint="Naudokite po inventorizacijos – likutis bus pakeistas į įvestą reikšmę.">
            <input className="input text-lg font-bold" inputMode="decimal" value={setStr} onChange={(e) => setSetStr(e.target.value)} autoFocus />
          </Field>
        )}

        {mode === "pieces" && (
          <div className="space-y-3">
            <p className="text-sm text-slate-500">
              Suveskite turimas plokštes: <b>kiekis × plotis × aukštis (cm)</b>. Bendras plotas (m²) susumuojamas automatiškai.
            </p>
            <div className="space-y-2">
              {rows.map((r, idx) => {
                const a = pieceArea({ n: parseNum(r.n) || 0, w: parseNum(r.w) || 0, h: parseNum(r.h) || 0 });
                return (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input className="input !w-16 text-center" inputMode="decimal" value={r.n} onChange={(e) => setRows(rows.map((x, i) => (i === idx ? { ...x, n: e.target.value } : x)))} placeholder="vnt." aria-label="Kiekis" />
                    <span className="text-slate-400">×</span>
                    <input className="input !w-20 text-center" inputMode="decimal" value={r.w} onChange={(e) => setRows(rows.map((x, i) => (i === idx ? { ...x, w: e.target.value } : x)))} placeholder="plotis" aria-label="Plotis cm" />
                    <span className="text-slate-400">×</span>
                    <input className="input !w-20 text-center" inputMode="decimal" value={r.h} onChange={(e) => setRows(rows.map((x, i) => (i === idx ? { ...x, h: e.target.value } : x)))} placeholder="aukštis" aria-label="Aukštis cm" />
                    <span className="w-16 shrink-0 text-right text-xs font-bold tabular-nums text-slate-500">{fmtQty(round3(a))} m²</span>
                    <button className="btn btn-soft btn-sm" onClick={() => setRows(rows.filter((_, i) => i !== idx))} aria-label="Pašalinti eilutę">
                      ✕
                    </button>
                  </div>
                );
              })}
              {rows.length === 0 && <p className="rounded-xl bg-slate-50 p-3 text-center text-sm text-slate-400">Dalių nėra – pridėkite eilutę.</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {item.meta.sheetW && item.meta.sheetH && (
                <button className="btn btn-soft btn-sm" onClick={addSheet}>
                  ＋ Pilna plokštė ({fmtQty(item.meta.sheetW)}×{fmtQty(item.meta.sheetH)})
                </button>
              )}
              <button className="btn btn-soft btn-sm" onClick={() => setRows([...rows, { n: "1", w: "", h: "" }])}>
                ＋ Kita dalis
              </button>
            </div>
            <div className="rounded-xl bg-indigo-50 px-4 py-3 text-sm ring-1 ring-indigo-100">
              <div className="flex justify-between">
                <span className="text-slate-600">Dalių suma</span>
                <b className="tabular-nums">{fmtQty(newSum)} m²</b>
              </div>
              {Math.abs(adj) > 0.0005 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Ankstesnės korekcijos</span>
                  <b className="tabular-nums">{resetAdj ? "0" : `${adj > 0 ? "+" : "−"}${fmtQty(Math.abs(adj))}`} m²</b>
                </div>
              )}
              <div className="mt-1 flex justify-between border-t border-indigo-100 pt-1 text-base">
                <span className="font-bold text-slate-800">Iš viso</span>
                <b className="tabular-nums text-indigo-700">{fmtQty(after)} m²</b>
              </div>
            </div>
            {Math.abs(adj) > 0.0005 && (
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={resetAdj} onChange={(e) => setResetAdj(e.target.checked)} className="h-4 w-4 rounded" />
                Skaičiuoti tik pagal dalis (nunulinti ankstesnes korekcijas)
              </label>
            )}
          </div>
        )}
        </>}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Prekės sukūrimas / redagavimas                                      */
/* ------------------------------------------------------------------ */
type Form = {
  name: string;
  groupName: string;
  description: string;
  notes: string;
  code: string;
  unit: string;
  quantity: string;
  minQuantity: string;
  qrEnabled: boolean;
  qrStep: string;
  color: string;
  preset: string;
  width: string;
  sheetW: string;
  sheetH: string;
  fullSheets: string;
  rollWidthCm: string;
  rollFullLengthM: string;
  rollFullDiameterCm: string;
  rollTubeDiameterCm: string;
};

function initForm(kind: Kind, item?: ItemDTO, groupName?: string): Form {
  if (item) {
    return {
      name: item.name,
      groupName: item.groupName ?? "",
      description: item.description,
      notes: item.notes,
      code: item.code,
      unit: item.unit,
      quantity: fmtQty(item.quantity),
      minQuantity: fmtQty(item.minQuantity),
      qrEnabled: item.qrEnabled,
      qrStep: fmtQty(item.qrStep),
      color: item.color ?? "",
      preset: item.preset ?? (kind === "paper" ? "silk" : kind === "chemistry" ? "cd" : ""),
      width: item.meta.width ? fmtQty(item.meta.width) : "",
      sheetW: item.meta.sheetW ? fmtQty(item.meta.sheetW) : "",
      sheetH: item.meta.sheetH ? fmtQty(item.meta.sheetH) : "",
      fullSheets: "",
      rollWidthCm: item.meta.rollWidthCm ? fmtQty(item.meta.rollWidthCm) : "",
      rollFullLengthM: item.meta.rollFullLengthM ? fmtQty(item.meta.rollFullLengthM) : "",
      rollFullDiameterCm: item.meta.rollFullDiameterCm ? fmtQty(item.meta.rollFullDiameterCm) : "",
      rollTubeDiameterCm: item.meta.rollTubeDiameterCm ? fmtQty(item.meta.rollTubeDiameterCm) : "",
    };
  }
  return {
    name: kind === "chemistry" ? PRESETS.cd.label : "",
    groupName: groupName ?? "",
    description: "",
    notes: "",
    code: "",
    unit: defaultUnit(kind),
    quantity: "0",
    minQuantity: "0",
    qrEnabled: false,
    qrStep: "1",
    color: "",
    preset: kind === "paper" ? "silk" : kind === "chemistry" ? "cd" : "",
    width: "",
    sheetW: "",
    sheetH: "",
    fullSheets: "",
    rollWidthCm: "",
    rollFullLengthM: "",
    rollFullDiameterCm: "",
    rollTubeDiameterCm: "",
  };
}

export function ItemFormModal({
  category,
  item,
  limited,
  groups,
  onClose,
  onDone,
}: {
  category: CategoryDTO;
  item?: ItemDTO;
  limited?: boolean;
  groups: string[];
  onClose: () => void;
  onDone: () => void;
}) {
  const kind = category.kind;
  const [f, setF] = useState<Form>(() => initForm(kind, item));
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => ({ ...s, [k]: v }));
  const editing = !!item;
  const qtyLabel = kind === "chemistry" ? "Likutis (bakai, pvz. 2,5)" : kind === "ink" ? "Likutis (%, gali būti >100)" : kind === "area" ? "Likutis (m²)" : "Likutis";

  const paperName = (() => {
    const w = parseNum(f.width);
    return `${PRESETS[f.preset]?.label ?? ""} ${Number.isFinite(w) ? fmtQty(w) : ""} cm`.trim();
  })();

  async function save() {
    setBusy(true);
    try {
      if (limited && item) {
        await api(`/api/items/${item.id}`, "PATCH", { notes: f.notes, color: f.color });
        toast("Išsaugota");
      } else {
        const meta: Record<string, unknown> = {};
        let name = f.name.trim();
        let groupName: string | null = f.groupName.trim() || null;
        let quantity = parseNum(f.quantity) || 0;
        if (kind === "paper") {
          const w = parseNum(f.width);
          if (!(w > 0)) throw new Error("Įveskite popieriaus plotį (cm)");
          meta.width = w;
          name = paperName;
          groupName = PRESETS[f.preset]?.label ?? null;
        }
        if (kind === "roll") {
          const width = parseNum(f.rollWidthCm), length = parseNum(f.rollFullLengthM), full = parseNum(f.rollFullDiameterCm), tube = parseNum(f.rollTubeDiameterCm);
          if (!(width > 0 && length > 0 && full > tube && tube > 0)) throw new Error("Įveskite rulono plotį, ilgį, pilną skersmenį ir tūbos skersmenį");
          meta.rollWidthCm = width; meta.rollFullLengthM = length; meta.rollFullDiameterCm = full; meta.rollTubeDiameterCm = tube;
          meta.rollCurrentDiameterCm = editing ? (item?.meta.rollCurrentDiameterCm ?? full) : full;
          quantity = 100;
        }
        if (kind === "area") {
          const sw = parseNum(f.sheetW);
          const sh = parseNum(f.sheetH);
          if (sw > 0) meta.sheetW = sw;
          if (sh > 0) meta.sheetH = sh;
          const n = parseNum(f.fullSheets);
          if (!editing && n > 0 && sw > 0 && sh > 0) {
            meta.pieces = [{ n, w: sw, h: sh }];
            quantity = round3((n * sw * sh) / 10000);
          }
        }
        if (!name) throw new Error("Įveskite pavadinimą");
        const payload = {
          name,
          groupName,
          description: f.description,
          notes: f.notes,
          code: f.code,
          unit: kind === "standard" || kind === "paper" ? f.unit : defaultUnit(kind),
          quantity,
          minQuantity: parseNum(f.minQuantity) || 0,
          qrEnabled: f.qrEnabled,
          qrStep: parseNum(f.qrStep) > 0 ? parseNum(f.qrStep) : 1,
          color: f.color || null,
          preset: kind === "paper" || kind === "chemistry" ? f.preset : null,
          meta,
        };
        if (editing && item) {
          const { quantity: _q, ...rest } = payload;
          void _q;
          await api(`/api/items/${item.id}`, "PATCH", rest);
          toast("Prekė atnaujinta");
        } else {
          await api("/api/items", "POST", { categoryId: category.id, items: [payload] });
          toast("Prekė sukurta");
        }
      }
      onDone();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={limited ? `📝 ${item ? itemLabel(item) : ""}` : editing ? "✏️ Redaguoti prekę" : `➕ Nauja prekė · ${category.name}`}
      size="lg"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Atšaukti
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>
            {editing ? "Išsaugoti" : "Sukurti prekę"}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {!limited && (
          <>
            {kind === "paper" && (
              <>
                <Field label="Paviršius">
                  <div className="flex gap-2">
                    {PAPER_PRESETS.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => set("preset", k)}
                        className="flex-1 rounded-xl px-2 py-2 text-sm font-bold text-white ring-2 ring-offset-2 transition"
                        style={{ background: PRESETS[k].main, ["--tw-ring-color" as string]: f.preset === k ? "#0f172a" : "transparent" }}
                      >
                        {PRESETS[k].label}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Plotis (cm)" hint={`Pavadinimas bus: ${paperName}`}>
                  <input className="input" inputMode="decimal" value={f.width} onChange={(e) => set("width", e.target.value)} placeholder="pvz. 12,7" />
                  <div className="mt-1.5 flex gap-1.5">
                    {["12,7", "15,2", "30,5"].map((w) => (
                      <button key={w} type="button" className="btn btn-soft btn-sm" onClick={() => set("width", w)}>
                        {w}
                      </button>
                    ))}
                  </div>
                </Field>
              </>
            )}

            {kind === "chemistry" && (
              <div className="sm:col-span-2">
                <Field label="Chemijos tipas">
                  <div className="flex flex-wrap gap-2">
                    {CHEM_PRESETS.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setF((s) => ({ ...s, preset: k, name: !s.name || Object.values(PRESETS).some((p) => p.label === s.name) ? PRESETS[k].label : s.name }))}
                        className="rounded-xl px-3 py-2 text-sm font-bold ring-2 ring-offset-2 transition"
                        style={{
                          background: PRESETS[k].main,
                          color: k === "stb" ? "#713f12" : "#fff",
                          ["--tw-ring-color" as string]: f.preset === k ? "#0f172a" : "transparent",
                        }}
                      >
                        {PRESETS[k].label}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
            )}

            {kind !== "paper" && (
              <div className={kind === "standard" ? "" : "sm:col-span-2"}>
                <Field label="Pavadinimas *" hint={f.groupName ? "Su grupe – čia įrašykite variantą (pvz. dydį)." : undefined}>
                  <input className="input" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={kind === "ink" ? "pvz. Cyan" : "Prekės pavadinimas"} autoFocus />
                </Field>
              </div>
            )}

            {kind === "standard" && (
              <Field label="Grupė (neprivaloma)" hint="Pvz. „Juodas rėmelis“ – tada pavadinime įrašykite dydį „30×40“.">
                <input className="input" list="group-list" value={f.groupName} onChange={(e) => set("groupName", e.target.value)} placeholder="Ta pati prekė, skirtingi dydžiai" />
                <datalist id="group-list">
                  {groups.map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </Field>
            )}

            <div className="sm:col-span-2">
              <Field label="Aprašymas (rodomas po pavadinimu)">
                <input className="input" value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Trumpas aprašymas" />
              </Field>
            </div>

            <Field label="Prekės kodas" hint="Spustelėjus kodą kortelėje jis nukopijuojamas. Palikus tuščią – sugeneruosime.">
              <input className="input font-mono" value={f.code} onChange={(e) => set("code", e.target.value)} placeholder="pvz. FP-SILK-127" />
            </Field>

            {(kind === "standard" || kind === "paper") && (
              <Field label="Matavimo vienetas">
                <input className="input" list="unit-list" value={f.unit} onChange={(e) => set("unit", e.target.value)} />
                <datalist id="unit-list">
                  {UNIT_SUGGESTIONS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </Field>
            )}

            {kind === "roll" && (
              <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                <Field label="Rulono plotis (cm)"><input className="input" inputMode="decimal" value={f.rollWidthCm} onChange={(e) => set("rollWidthCm", e.target.value)} placeholder="152" /></Field>
                <Field label="Pilno rulono ilgis (m)"><input className="input" inputMode="decimal" value={f.rollFullLengthM} onChange={(e) => set("rollFullLengthM", e.target.value)} placeholder="40" /></Field>
                <Field label="Pilno rulono skersmuo (cm)"><input className="input" inputMode="decimal" value={f.rollFullDiameterCm} onChange={(e) => set("rollFullDiameterCm", e.target.value)} placeholder="40" /></Field>
                <Field label="Tuščios tūbos skersmuo (cm)"><input className="input" inputMode="decimal" value={f.rollTubeDiameterCm} onChange={(e) => set("rollTubeDiameterCm", e.target.value)} placeholder="10" /></Field>
              </div>
            )}

            {kind === "area" && (
              <>
                <Field label="Pilnos plokštės plotis (cm)">
                  <input className="input" inputMode="decimal" value={f.sheetW} onChange={(e) => set("sheetW", e.target.value)} placeholder="pvz. 200" />
                </Field>
                <Field label="Pilnos plokštės aukštis (cm)">
                  <input className="input" inputMode="decimal" value={f.sheetH} onChange={(e) => set("sheetH", e.target.value)} placeholder="pvz. 300" />
                </Field>
              </>
            )}

            {!editing && kind === "area" ? (
              <Field label="Pilnų plokščių kiekis" hint="Mažesnes dalis pridėsite vėliau per „Koreguoti“.">
                <input className="input" inputMode="decimal" value={f.fullSheets} onChange={(e) => set("fullSheets", e.target.value)} placeholder="pvz. 2" />
              </Field>
            ) : (
              !editing && kind !== "roll" && (
                <Field label={qtyLabel}>
                  <input className="input" inputMode="decimal" value={f.quantity} onChange={(e) => set("quantity", e.target.value)} />
                </Field>
              )
            )}

            {kind === "roll" ? <Field label="Minimalus likutis (%)" hint="Užsakymas aktyvuojamas, kai likutis tampa mažesnis už šią ribą."><input className="input" inputMode="decimal" value={f.minQuantity} onChange={(e) => set("minQuantity", e.target.value)} placeholder="25" /></Field> : <Field label={`Minimalus rezervas${kind === "ink" ? " (%)" : kind === "chemistry" ? " (bakai)" : kind === "area" ? " (m²)" : ""}`}>
              <input className="input" inputMode="decimal" value={f.minQuantity} onChange={(e) => set("minQuantity", e.target.value)} />
            </Field>}

            {kind !== "roll" && <div className="rounded-2xl bg-indigo-50/60 p-3 ring-1 ring-indigo-100 sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-slate-800">
                <input type="checkbox" className="h-5 w-5 rounded" checked={f.qrEnabled} onChange={(e) => set("qrEnabled", e.target.checked)} />
                ▦ Aktyvuoti QR kodą šiai prekei
              </label>
              {f.qrEnabled && (
                <div className="mt-3 max-w-xs">
                  <Field label={`QR nuskaitymo matas (kiek nuskaičiuojama vienu skenavimu, ${kind === "standard" || kind === "paper" ? f.unit : defaultUnit(kind)})`}>
                    <input className="input" inputMode="decimal" value={f.qrStep} onChange={(e) => set("qrStep", e.target.value)} placeholder="1" />
                  </Field>
                  <p className="mt-1 text-xs text-slate-500">Pvz. 1, 0,2 arba 100.</p>
                </div>
              )}
            </div>}
          </>
        )}

        <div className="sm:col-span-2">
          <Field label="Spalva (lengvesniam atpažinimui)">
            <ColorPicker value={f.color} onChange={(v) => set("color", v)} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Pastabos">
            <textarea className="input min-h-[80px]" value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Papildomos pastabos apie prekę…" />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Greitas kelių prekių suvedimas                                      */
/* ------------------------------------------------------------------ */
type BulkRow = { name: string; code: string; qty: string; min: string };
const emptyRow = (): BulkRow => ({ name: "", code: "", qty: "", min: "" });

export function BulkAddModal({
  category,
  groups,
  onClose,
  onDone,
}: {
  category: CategoryDTO;
  groups: string[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [rows, setRows] = useState<BulkRow[]>(() => Array.from({ length: 6 }, emptyRow));
  const [groupName, setGroupName] = useState("");
  const [unit, setUnit] = useState("vnt.");
  const [qr, setQr] = useState(false);
  const [qrStep, setQrStep] = useState("1");
  const [color, setColor] = useState("");
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);

  const filled = rows.filter((r) => r.name.trim());

  function upd(i: number, k: keyof BulkRow, v: string) {
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, [k]: v } : r)));
  }

  function applyPaste() {
    const parsed: BulkRow[] = paste
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/\t|;/).map((p) => p.trim());
        return { name: parts[0] ?? "", code: parts[1] ?? "", qty: parts[2] ?? "", min: parts[3] ?? "" };
      });
    if (parsed.length === 0) return;
    setRows((rs) => [...rs.filter((r) => r.name.trim()), ...parsed, emptyRow(), emptyRow()]);
    setPaste("");
    toast(`Įkelta eilučių: ${parsed.length}`);
  }

  async function save() {
    setBusy(true);
    try {
      await api("/api/items", "POST", {
        categoryId: category.id,
        items: filled.map((r) => ({
          name: r.name,
          code: r.code,
          quantity: parseNum(r.qty) || 0,
          minQuantity: parseNum(r.min) || 0,
          groupName: groupName.trim() || null,
          unit,
          qrEnabled: qr,
          qrStep: parseNum(qrStep) > 0 ? parseNum(qrStep) : 1,
          color: color || null,
        })),
      });
      toast(`Sukurta prekių: ${filled.length}`);
      onDone();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={`⚡ Greitas suvedimas · ${category.name}`}
      footer={
        <>
          <span className="mr-auto text-sm text-slate-500">Bus sukurta: <b>{filled.length}</b></span>
          <button className="btn btn-ghost" onClick={onClose}>
            Atšaukti
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy || filled.length === 0}>
            Sukurti {filled.length || ""} prekes
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Grupė (neprivaloma)" hint="Pvz. „Juodas rėmelis“ – eilutėse įrašykite dydžius.">
            <input className="input" list="bulk-groups" value={groupName} onChange={(e) => setGroupName(e.target.value)} />
            <datalist id="bulk-groups">
              {groups.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </Field>
          <Field label="Matavimo vnt. visoms">
            <input className="input" list="bulk-units" value={unit} onChange={(e) => setUnit(e.target.value)} />
            <datalist id="bulk-units">
              {UNIT_SUGGESTIONS.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </Field>
          <div>
            <label className="flex h-full cursor-pointer items-end gap-2 pb-2 text-sm font-bold text-slate-700">
              <input type="checkbox" className="mb-0.5 h-5 w-5 rounded" checked={qr} onChange={(e) => setQr(e.target.checked)} />
              <span className="flex flex-col">
                ▦ QR kodai visoms
                {qr && (
                  <input className="input mt-1 !w-24 !py-1 text-xs" inputMode="decimal" value={qrStep} onChange={(e) => setQrStep(e.target.value)} placeholder="matas" />
                )}
              </span>
            </label>
          </div>
        </div>

        <Field label="Spalva visoms (neprivaloma)">
          <ColorPicker value={color} onChange={setColor} />
        </Field>

        <div className="overflow-x-auto rounded-2xl ring-1 ring-slate-200">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="w-8 px-2 py-2">#</th>
                <th className="px-2 py-2">Pavadinimas</th>
                <th className="w-32 px-2 py-2">Kodas</th>
                <th className="w-24 px-2 py-2">Likutis</th>
                <th className="w-24 px-2 py-2">Min.</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-slate-100">
                  <td className="px-2 py-1 text-xs text-slate-400">{i + 1}</td>
                  {(["name", "code", "qty", "min"] as const).map((k, ci) => (
                    <td key={k} className="px-1 py-1">
                      <input
                        className="input !rounded-lg !py-1.5"
                        inputMode={k === "qty" || k === "min" ? "decimal" : undefined}
                        value={r[k]}
                        onChange={(e) => upd(i, k, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && ci === 3) {
                            e.preventDefault();
                            if (i === rows.length - 1) setRows((rs) => [...rs, emptyRow()]);
                            setTimeout(() => {
                              const inputs = document.querySelectorAll<HTMLInputElement>("[data-bulk-name]");
                              inputs[i + 1]?.focus();
                            }, 0);
                          }
                        }}
                        data-bulk-name={k === "name" ? "" : undefined}
                        placeholder={k === "name" ? "Pavadinimas" : k === "code" ? "Kodas" : k === "qty" ? "0" : "0"}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-soft btn-sm" onClick={() => setRows((rs) => [...rs, emptyRow()])}>
            ＋ Eilutė
          </button>
          <button className="btn btn-soft btn-sm" onClick={() => setRows((rs) => [...rs, ...Array.from({ length: 5 }, emptyRow)])}>
            ＋ 5 eilutės
          </button>
        </div>

        <details className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
          <summary className="cursor-pointer text-sm font-bold text-slate-700">📋 Įklijuoti sąrašą (iš Excel ar teksto)</summary>
          <p className="mt-2 text-xs text-slate-500">
            Kiekviena eilutė – viena prekė. Stulpeliai atskiriami kabliataškiu arba tabuliacija: <code>pavadinimas ; kodas ; likutis ; min. rezervas</code>
          </p>
          <textarea className="input mt-2 min-h-[110px] font-mono text-xs" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"Poremis 10×15 ; POR-1015 ; 120 ; 40\nPoremis 13×18 ; POR-1318 ; 80 ; 40"} />
          <button className="btn btn-primary btn-sm mt-2" onClick={applyPaste} disabled={!paste.trim()}>
            Įkelti į lentelę
          </button>
        </details>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Greita inventorizacija (daug prekių vienu metu)                     */
/* ------------------------------------------------------------------ */
export function QuickCountModal({
  category,
  items,
  onClose,
  onDone,
}: {
  category: CategoryDTO;
  items: ItemDTO[];
  onClose: () => void;
  onDone: () => void;
}) {
  const collator = new Intl.Collator("lt", { numeric: true, sensitivity: "base" });
  const sorted = [...items].sort((a, b) => collator.compare(itemLabel(a), itemLabel(b)));
  const [vals, setVals] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const changed = sorted.filter((i) => {
    const v = parseNum(vals[i.id] ?? "");
    return Number.isFinite(v) && round3(v) !== i.quantity;
  });

  async function save() {
    setBusy(true);
    try {
      await Promise.all(changed.map((i) => api(`/api/items/${i.id}/adjust`, "POST", { set: parseNum(vals[i.id]) })));
      toast(`Atnaujinta likučių: ${changed.length}`);
      onDone();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`⚡ Greita inventorizacija · ${category.name}`}
      footer={
        <>
          <span className="mr-auto text-sm text-slate-500">Pakeitimų: <b>{changed.length}</b></span>
          <button className="btn btn-ghost" onClick={onClose}>
            Atšaukti
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy || changed.length === 0}>
            Išsaugoti visus
          </button>
        </>
      }
    >
      <p className="mb-3 text-sm text-slate-500">Įveskite faktinį kiekį prie tų prekių, kurių likutis pasikeitė. Tuščius laukus paliksime kaip yra.</p>
      <ul className="divide-y divide-slate-100">
        {sorted.map((i, idx) => {
          const v = parseNum(vals[i.id] ?? "");
          const diff = Number.isFinite(v) ? round3(v - i.quantity) : 0;
          return (
            <li key={i.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-800">{itemLabel(i)}</p>
                <p className="text-xs text-slate-400">
                  {i.code} · dabar <b className={isLow(i) ? "text-red-600" : "text-slate-600"}>{fmtQty(i.quantity)} {i.unit}</b> · min. {fmtQty(i.minQuantity)}
                </p>
              </div>
              {diff !== 0 && <span className={`text-xs font-extrabold ${diff < 0 ? "text-red-600" : "text-emerald-600"}`}>{fmtSigned(diff)}</span>}
              <input
                className="input !w-28 text-right font-bold"
                inputMode="decimal"
                placeholder={fmtQty(i.quantity)}
                value={vals[i.id] ?? ""}
                onChange={(e) => setVals((s) => ({ ...s, [i.id]: e.target.value }))}
                data-quick={idx}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    document.querySelector<HTMLInputElement>(`[data-quick="${idx + 1}"]`)?.focus();
                  }
                }}
              />
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* QR kodas                                                            */
/* ------------------------------------------------------------------ */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function QrModal({ item, onClose }: { item: ItemDTO | null; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [img, setImg] = useState("");

  useEffect(() => {
    if (!item) return;
    const link = `${window.location.origin}/scan/${item.qrToken}`;
    setUrl(link);
    QRCode.toDataURL(link, { width: 640, margin: 2, errorCorrectionLevel: "M" }).then(setImg);
  }, [item]);

  if (!item) return null;

  function print() {
    if (!item) return;
    const w = window.open("", "_blank", "width=440,height=620");
    if (!w) return toast("Naršyklė užblokavo langą – leiskite iššokančius langus", "err");
    w.document.write(
      `<html><head><title>QR ${esc(item.code)}</title><style>body{font-family:system-ui,sans-serif;text-align:center;padding:24px}img{width:280px;height:280px}h2{margin:10px 0 2px;font-size:20px}p{margin:3px 0;color:#444}.c{font-family:monospace;font-weight:700}</style></head><body><img src="${img}"/><h2>${esc(itemLabel(item))}</h2><p class="c">${esc(item.code)}</p><p>Nuskaitymas: −${fmtQty(item.qrStep)} ${esc(item.unit)}</p><script>window.onload=function(){setTimeout(function(){window.print()},200)}</script></body></html>`,
    );
    w.document.close();
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="▦ QR kodas"
      footer={
        <>
          <a href={img} download={`qr-${item.code || item.id}.png`} className="btn btn-ghost">
            ⬇ PNG
          </a>
          <button className="btn btn-primary" onClick={print} disabled={!img}>
            🖨️ Spausdinti etiketę
          </button>
        </>
      }
    >
      <div className="text-center">
        {img ? <img src={img} alt="QR kodas" className="mx-auto h-64 w-64 rounded-2xl ring-1 ring-slate-200" /> : <div className="mx-auto grid h-64 w-64 place-items-center text-slate-400">Generuojama…</div>}
        <p className="mt-3 text-lg font-extrabold text-slate-900">{itemLabel(item)}</p>
        <p className="font-mono text-sm font-semibold text-slate-500">{item.code}</p>
        <p className="mt-2 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
          Vienas nuskaitymas: −{fmtQty(item.qrStep)} {item.unit}
        </p>
        <p className="mt-3 break-all text-[11px] text-slate-400">{url}</p>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Užsakymas                                                           */
/* ------------------------------------------------------------------ */
export function OrderModal({
  sectionId,
  items,
  categories,
  preselect,
  existingOrder,
  onClose,
  onDone,
}: {
  sectionId: number;
  items: ItemDTO[];
  categories: CategoryDTO[];
  preselect: ItemDTO | null;
  existingOrder: OrderDTO | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [itemId, setItemId] = useState<string>(preselect ? String(preselect.id) : "");
  const [title, setTitle] = useState("");
  const [qty, setQty] = useState(existingOrder && existingOrder.quantity > 0 ? fmtQty(existingOrder.quantity) : "");
  const [note, setNote] = useState(existingOrder?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const collator = new Intl.Collator("lt", { numeric: true, sensitivity: "base" });
  const selected = items.find((i) => String(i.id) === itemId);

  async function save() {
    setBusy(true);
    try {
      if (existingOrder) {
        await api(`/api/orders/${existingOrder.id}`, "PATCH", { quantity: parseNum(qty), note });
        toast("Užsakymas atnaujintas");
      } else {
        const result = await api<{ updated?: boolean }>("/api/orders", "POST", {
          sectionId,
          itemId: selected ? selected.id : undefined,
          title: selected ? undefined : title,
          quantity: parseNum(qty),
          note,
        });
        toast(result.updated ? "Esamas užsakymas atnaujintas" : "Užsakymas užregistruotas");
      }
      onDone();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={existingOrder ? "🚚 Redaguoti užsakymą" : "🚚 Pažymėti užsakytą medžiagą"}
      footer={
        <>
          {existingOrder && <button className="btn btn-danger mr-auto" onClick={() => setConfirmCancel(true)} disabled={busy}>Atšaukti užsakymą</button>}
          <button className="btn btn-ghost" onClick={onClose}>Uždaryti</button>
          <button className="btn btn-primary" onClick={save} disabled={busy || (!selected && !title.trim())}>
            {existingOrder ? "Išsaugoti pakeitimus" : "Užregistruoti"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {existingOrder && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Ši prekė jau užsakyta. Keisdami duomenis atnaujinsite esamą užsakymą, naujas įrašas nebus kuriamas.</p>}
        <Field label="Prekė iš sąrašo">
          <select className="input" value={itemId} onChange={(e) => setItemId(e.target.value)} disabled={!!existingOrder}>
            <option value="">— Kita (įvesiu pats) —</option>
            {categories.map((c) => {
              const list = items.filter((i) => i.categoryId === c.id).sort((a, b) => collator.compare(itemLabel(a), itemLabel(b)));
              if (!list.length) return null;
              return (
                <optgroup key={c.id} label={c.name}>
                  {list.map((i) => (
                    <option key={i.id} value={i.id}>
                      {itemLabel(i)}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </Field>
        {!selected && (
          <Field label="Ką užsakėte?">
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Pavadinimas" autoFocus />
          </Field>
        )}
        <Field label={`Kiekis${selected ? ` (${selected.unit})` : ""}`}>
          <input className="input" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Neprivaloma – galima įrašyti gavus" />
        </Field>
        <Field label="Pastaba (neprivaloma)">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Pvz. tiekėjas, numatoma data" />
        </Field>
      </div>
      <ConfirmModal
        open={confirmCancel}
        danger
        title="Atšaukti užsakymą?"
        message={<>Užsakymas <b>{existingOrder?.title}</b> bus pašalintas iš aktyvių užsakymų.</>}
        confirmLabel="Atšaukti užsakymą"
        onClose={() => setConfirmCancel(false)}
        onConfirm={async () => {
          if (!existingOrder) return;
          try {
            await api(`/api/orders/${existingOrder.id}`, "DELETE");
            toast("Užsakymas atšauktas");
            setConfirmCancel(false);
            onDone();
            onClose();
          } catch (e) {
            toast(e instanceof Error ? e.message : "Klaida", "err");
          }
        }}
      />
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Kategorija                                                          */
/* ------------------------------------------------------------------ */
export function CategoryFormModal({
  sectionId,
  category,
  onClose,
  onDone,
}: {
  sectionId: number;
  category?: CategoryDTO;
  onClose: () => void;
  onDone: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [icon, setIcon] = useState(category?.icon ?? "📦");
  const [kind, setKind] = useState<Kind>(category?.kind ?? "standard");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      if (category) await api(`/api/categories/${category.id}`, "PATCH", { name, icon, kind });
      else await api("/api/categories", "POST", { sectionId, name, icon, kind });
      toast(category ? "Kategorija atnaujinta" : "Kategorija sukurta");
      onDone();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={category ? "✏️ Redaguoti kategoriją" : "➕ Nauja kategorija"}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Atšaukti
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy || !name.trim()}>
            Išsaugoti
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Pavadinimas">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="pvz. Paspartu" autoFocus />
        </Field>
        <Field label="Piktograma">
          <div className="flex flex-wrap gap-1.5">
            {ICON_CHOICES.map((ic) => (
              <button
                key={ic}
                type="button"
                onClick={() => setIcon(ic)}
                className={`grid h-10 w-10 place-items-center rounded-xl text-xl transition active:scale-90 ${icon === ic ? "bg-indigo-100 ring-2 ring-indigo-500" : "bg-slate-50 hover:bg-slate-100"}`}
              >
                {ic}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Atvaizdavimo tipas">
          <div className="grid gap-2">
            {KINDS.map((k) => (
              <label key={k.value} className={`flex cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 transition ${kind === k.value ? "bg-indigo-50 ring-indigo-400" : "ring-slate-200 hover:bg-slate-50"}`}>
                <input type="radio" name="kind" className="mt-1" checked={kind === k.value} onChange={() => setKind(k.value)} />
                <span>
                  <span className="block text-sm font-bold text-slate-800">{k.label}</span>
                  <span className="block text-xs text-slate-500">{k.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  );
}
