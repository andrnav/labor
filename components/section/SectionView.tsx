"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatedIcon, ConfirmModal, Field, Modal, api, parseNum, toast } from "@/components/ui";
import {
  fmtDateTime,
  fmtQty,
  ICON_CHOICES,
  isLow,
  itemLabel,
  type CategoryDTO,
  type ItemDTO,
  type OrderDTO,
  type SectionDTO,
} from "@/lib/types";
import { AreaView, ChemistryView, InkView, PaperGrid, RollView, StandardView } from "./kinds";
import {
  AdjustModal,
  BulkAddModal,
  CategoryFormModal,
  ItemFormModal,
  OrderModal,
  QrModal,
  QuickCountModal,
} from "./modals";
import { ActionsCtx, pluralLt, type Actions } from "./parts";

type Props = {
  section: SectionDTO;
  categories: CategoryDTO[];
  items: ItemDTO[];
  orders: OrderDTO[];
  isAdmin: boolean;
  userName: string;
};

export function SectionView({ section, categories, items, orders, isAdmin }: Props) {
  const router = useRouter();
  const refresh = () => router.refresh();

  const [q, setQ] = useState("");
  const [reorder, setReorder] = useState(false);
  const [adjust, setAdjust] = useState<ItemDTO | null>(null);
  const [editItem, setEditItem] = useState<ItemDTO | null>(null);
  const [createFor, setCreateFor] = useState<CategoryDTO | null>(null);
  const [bulkFor, setBulkFor] = useState<CategoryDTO | null>(null);
  const [quickFor, setQuickFor] = useState<CategoryDTO | null>(null);
  const [qrItem, setQrItem] = useState<ItemDTO | null>(null);
  const [orderFor, setOrderFor] = useState<{ item: ItemDTO | null } | null>(null);
  const [catForm, setCatForm] = useState<{ cat?: CategoryDTO } | null>(null);
  const [delItem, setDelItem] = useState<ItemDTO | null>(null);
  const [delCat, setDelCat] = useState<CategoryDTO | null>(null);
  const [renaming, setRenaming] = useState(false);

  // Atnaujina sandėlio duomenis kas 5 min. Tik aktyvioje kortelėje.
  // Atidarius bet kurį redagavimo langą, atnaujinimas pristabdomas.
  useEffect(() => {
    const intervalMs = 5 * 60 * 1000;
    const hasOpenModal = () => Boolean(
      adjust || editItem || createFor || bulkFor || quickFor || qrItem || orderFor || catForm || delItem || delCat || renaming
    );
    const refreshIfAllowed = () => {
      if (document.visibilityState !== "visible" || hasOpenModal()) return;
      router.refresh();
    };
    const timer = window.setInterval(refreshIfAllowed, intervalMs);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshIfAllowed();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [router, adjust, editItem, createFor, bulkFor, quickFor, qrItem, orderFor, catForm, delItem, delCat, renaming]);

  const kindOf = (categoryId: number) => categories.find((c) => c.id === categoryId)?.kind ?? "standard";
  const needle = q.trim().toLowerCase();
  const matches = (i: ItemDTO) => !needle || `${itemLabel(i)} ${i.code} ${i.description} ${i.notes}`.toLowerCase().includes(needle);

  const actions: Actions = {
    isAdmin,
    adjust: setAdjust,
    edit: setEditItem,
    remove: setDelItem,
    qr: setQrItem,
    order: (i) => setOrderFor({ item: i }),
    isOrdered: (itemId) => orders.some((o) => o.itemId === itemId),
  };

  async function moveCategory(c: CategoryDTO, move: "up" | "down") {
    try {
      await api(`/api/categories/${c.id}`, "PATCH", { move });
      refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    }
  }

  const groupsOf = (categoryId: number) =>
    [...new Set(items.filter((i) => i.categoryId === categoryId && i.groupName).map((i) => i.groupName as string))];

  const totalLow = items.filter(isLow).length;

  return (
    <ActionsCtx.Provider value={actions}>
      <div className="space-y-6">
        {/* Antraštė */}
        <header className="flex flex-wrap items-center gap-3">
          <AnimatedIcon icon={section.icon} className="text-5xl" />
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {section.name}
              {isAdmin && (
                <button onClick={() => setRenaming(true)} className="rounded-lg p-1 text-base text-slate-300 hover:bg-slate-200 hover:text-slate-600" title="Pervadinti skiltį">
                  ✏️
                </button>
              )}
            </h1>
            <p className="text-sm text-slate-500">
              {categories.length} {pluralLt(categories.length, "kategorija", "kategorijos", "kategorijų")} · {items.length}{" "}
              {pluralLt(items.length, "prekė", "prekės", "prekių")}
              {totalLow > 0 && <span className="font-bold text-red-600"> · ⚠ {totalLow} žemi likučiai</span>}
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <input className="input sm:!w-56" placeholder="🔍 Ieškoti prekės…" value={q} onChange={(e) => setQ(e.target.value)} />
            {isAdmin && (
              <>
                <button className="btn btn-primary" onClick={() => setCatForm({})}>
                  ＋ Kategorija
                </button>
                <button className={`btn ${reorder ? "bg-indigo-100 text-indigo-700 ring-2 ring-indigo-400" : "btn-ghost"}`} onClick={() => setReorder(!reorder)}>
                  ↕ {reorder ? "Baigti tvarkyti" : "Tvarkyti kategorijas"}
                </button>
              </>
            )}
          </div>
        </header>

        {/* Užsakytos medžiagos – visada viršuje */}
        <OrdersPanel
          orders={orders}
          lowItems={items.filter((item) => isLow(item) && !orders.some((order) => order.itemId === item.id) && matches(item))}
          onOrderItem={(item) => setOrderFor({ item })}
          onAdd={() => setOrderFor({ item: null })}
          onChanged={refresh}
        />

        {/* Kategorijų nuorodos */}
        {categories.length > 1 && (
          <nav className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <a key={c.id} href={`#cat-${c.id}`} className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-indigo-50 hover:text-indigo-700">
                {c.icon} {c.name}
              </a>
            ))}
          </nav>
        )}

        {categories.length === 0 && (
          <div className="card p-10 text-center">
            <p className="text-4xl">🗂️</p>
            <p className="mt-2 font-bold text-slate-800">Šioje skiltyje dar nėra kategorijų</p>
            {isAdmin ? (
              <button className="btn btn-primary mt-4" onClick={() => setCatForm({})}>
                ＋ Sukurti pirmą kategoriją
              </button>
            ) : (
              <p className="text-sm text-slate-500">Kategorijas gali sukurti administratorius.</p>
            )}
          </div>
        )}

        {/* Kategorijos */}
        {categories.map((c, idx) => {
          const all = items.filter((i) => i.categoryId === c.id);
          const list = all.filter(matches);
          const low = all.filter(isLow).length;
          return (
            <section key={c.id} id={`cat-${c.id}`} className="scroll-mt-20">
              <div className={`mb-3 flex flex-wrap items-center gap-2 rounded-2xl ${reorder ? "bg-indigo-50 p-2 ring-1 ring-indigo-200" : ""}`}>
                {reorder && (
                  <div className="flex flex-col">
                    <button disabled={idx === 0} onClick={() => moveCategory(c, "up")} className="rounded-md bg-white px-2 text-xs leading-5 ring-1 ring-slate-300 disabled:opacity-30" aria-label="Aukštyn">
                      ▲
                    </button>
                    <button disabled={idx === categories.length - 1} onClick={() => moveCategory(c, "down")} className="mt-0.5 rounded-md bg-white px-2 text-xs leading-5 ring-1 ring-slate-300 disabled:opacity-30" aria-label="Žemyn">
                      ▼
                    </button>
                  </div>
                )}
                {reorder && <span className="grid h-7 w-7 place-items-center rounded-full bg-indigo-600 text-xs font-extrabold text-white">{idx + 1}</span>}
                <span className="text-2xl">{c.icon}</span>
                <h2 className="text-xl font-extrabold text-slate-900">{c.name}</h2>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-600">{all.length}</span>
                {low > 0 && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600">⚠ {low}</span>}

                <div className="ml-auto flex flex-wrap items-center gap-1.5">
                  {reorder && isAdmin && (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => setCatForm({ cat: c })}>
                        ✏️ Redaguoti
                      </button>
                      <button className="btn btn-ghost btn-sm hover:!bg-red-50" onClick={() => setDelCat(c)}>
                        🗑️
                      </button>
                    </>
                  )}
                  {all.length > 1 && c.kind !== "area" && (
                    <button className="btn btn-ghost btn-sm" onClick={() => setQuickFor(c)}>
                      ⚡ Inventorizacija
                    </button>
                  )}
                  {isAdmin && (
                    <>
                      {c.kind === "standard" && (
                        <button className="btn btn-ghost btn-sm" onClick={() => setBulkFor(c)}>
                          📋 Greitas suvedimas
                        </button>
                      )}
                      <button className="btn btn-primary btn-sm" onClick={() => setCreateFor(c)}>
                        ＋ Prekė
                      </button>
                    </>
                  )}
                </div>
              </div>

              {all.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                  Kategorijoje dar nėra prekių.
                  {isAdmin && (
                    <div className="mt-3 flex justify-center gap-2">
                      <button className="btn btn-primary btn-sm" onClick={() => setCreateFor(c)}>
                        ＋ Pridėti prekę
                      </button>
                      {c.kind === "standard" && (
                        <button className="btn btn-ghost btn-sm" onClick={() => setBulkFor(c)}>
                          📋 Greitas suvedimas
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : list.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 p-5 text-center text-sm text-slate-400">Pagal paiešką prekių nerasta.</p>
              ) : c.kind === "paper" ? (
                <PaperGrid items={list} />
              ) : c.kind === "chemistry" ? (
                <ChemistryView items={list} />
              ) : c.kind === "ink" ? (
                <InkView items={list} />
              ) : c.kind === "area" ? (
                <AreaView items={list} />
              ) : c.kind === "roll" ? (
                <RollView items={list} />
              ) : (
                <StandardView items={list} />
              )}
            </section>
          );
        })}
      </div>

      {/* Modalai */}
      <AdjustModal item={adjust} kind={adjust ? kindOf(adjust.categoryId) : "standard"} onClose={() => setAdjust(null)} onDone={refresh} />
      <QrModal item={qrItem} onClose={() => setQrItem(null)} />

      {createFor && (
        <ItemFormModal key={`c${createFor.id}`} category={createFor} groups={groupsOf(createFor.id)} onClose={() => setCreateFor(null)} onDone={refresh} />
      )}
      {editItem && categories.find((c) => c.id === editItem.categoryId) && (
        <ItemFormModal
          key={`e${editItem.id}`}
          category={categories.find((c) => c.id === editItem.categoryId)!}
          item={editItem}
          limited={!isAdmin}
          groups={groupsOf(editItem.categoryId)}
          onClose={() => setEditItem(null)}
          onDone={refresh}
        />
      )}
      {bulkFor && <BulkAddModal key={`b${bulkFor.id}`} category={bulkFor} groups={groupsOf(bulkFor.id)} onClose={() => setBulkFor(null)} onDone={refresh} />}
      {quickFor && (
        <QuickCountModal
          key={`q${quickFor.id}`}
          category={quickFor}
          items={items.filter((i) => i.categoryId === quickFor.id)}
          onClose={() => setQuickFor(null)}
          onDone={refresh}
        />
      )}
      {orderFor && (
        <OrderModal
          key={`o${orderFor.item?.id ?? "new"}`}
          sectionId={section.id}
          items={items}
          categories={categories}
          preselect={orderFor.item}
          existingOrder={orderFor.item ? orders.find((o) => o.itemId === orderFor.item?.id) ?? null : null}
          onClose={() => setOrderFor(null)}
          onDone={refresh}
        />
      )}
      {catForm && <CategoryFormModal key={`cf${catForm.cat?.id ?? "new"}`} sectionId={section.id} category={catForm.cat} onClose={() => setCatForm(null)} onDone={refresh} />}
      {renaming && <SectionRenameModal section={section} onClose={() => setRenaming(false)} onDone={refresh} />}

      <ConfirmModal
        open={!!delItem}
        danger
        title="Ištrinti prekę?"
        confirmLabel="Ištrinti"
        message={<>Prekė <b>{delItem ? itemLabel(delItem) : ""}</b> bus ištrinta kartu su QR kodu. Šio veiksmo atšaukti negalima.</>}
        onClose={() => setDelItem(null)}
        onConfirm={async () => {
          if (!delItem) return;
          try {
            await api(`/api/items/${delItem.id}`, "DELETE");
            toast("Prekė ištrinta");
            setDelItem(null);
            refresh();
          } catch (e) {
            toast(e instanceof Error ? e.message : "Klaida", "err");
          }
        }}
      />
      <ConfirmModal
        open={!!delCat}
        danger
        title="Ištrinti kategoriją?"
        confirmLabel="Ištrinti kategoriją"
        message={
          <>
            Kategorija <b>{delCat?.name}</b> ir visos jos prekės ({items.filter((i) => i.categoryId === delCat?.id).length}) bus ištrintos.
          </>
        }
        onClose={() => setDelCat(null)}
        onConfirm={async () => {
          if (!delCat) return;
          try {
            await api(`/api/categories/${delCat.id}`, "DELETE");
            toast("Kategorija ištrinta");
            setDelCat(null);
            refresh();
          } catch (e) {
            toast(e instanceof Error ? e.message : "Klaida", "err");
          }
        }}
      />
    </ActionsCtx.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Užsakytos medžiagos                                                 */
/* ------------------------------------------------------------------ */
function OrdersPanel({
  orders,
  lowItems,
  onOrderItem,
  onAdd,
  onChanged,
}: {
  orders: OrderDTO[];
  lowItems: ItemDTO[];
  onOrderItem: (item: ItemDTO) => void;
  onAdd: () => void;
  onChanged: () => void;
}) {
  const [receiving, setReceiving] = useState<OrderDTO | null>(null);
  const [qty, setQty] = useState("");
  const [cancelling, setCancelling] = useState<OrderDTO | null>(null);

  async function receive(addToStock: boolean) {
    if (!receiving) return;
    try {
      await api(`/api/orders/${receiving.id}`, "POST", { addToStock, quantity: parseNum(qty) });
      toast(addToStock ? "Gauta ir pridėta prie likučio" : "Pažymėta kaip gauta");
      setReceiving(null);
      onChanged();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    }
  }

  if (orders.length === 0 && lowItems.length === 0) {
    return (
      <section className="flex flex-wrap items-center gap-3 rounded-2xl bg-emerald-50 px-5 py-4 ring-1 ring-emerald-200">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-emerald-500 text-xl text-white">✓</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold text-emerald-900">🚚 Užsakytos medžiagos</h2>
          <p className="text-sm font-medium text-emerald-700">Šiuo metu nėra prekių, kurias reikėtų užsakyti, ar aktyvių užsakymų.</p>
        </div>
        <button className="btn bg-white text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-100" onClick={onAdd}>
          ＋ Pažymėti užsakymą
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-3">
      {lowItems.length > 0 && (
        <section className="overflow-hidden rounded-2xl bg-rose-50 ring-1 ring-rose-300">
          <div className="flex flex-wrap items-center gap-3 border-b border-rose-200 bg-rose-100/70 px-5 py-3">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-rose-900">
              ⚠ Neužsakyta – reikia užsakyti
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-bold text-white">{lowItems.length}</span>
            </h2>
            <button className="btn btn-sm ml-auto bg-white text-rose-800 ring-1 ring-rose-300 hover:bg-rose-100" onClick={onAdd}>＋ Pažymėti kitą užsakymą</button>
          </div>
          <ul className="divide-y divide-rose-100">
            {lowItems.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-rose-950">{itemLabel(item)}</p>
                  <p className="text-sm text-rose-700">Turima: {fmtQty(item.quantity)} {item.unit} · Min. rezervas: {fmtQty(item.minQuantity)} {item.unit}</p>
                </div>
                <button className="btn btn-sm bg-rose-600 text-white hover:bg-rose-700" onClick={() => onOrderItem(item)}>🚚 Užsakyti</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {orders.length > 0 && <section className="overflow-hidden rounded-2xl bg-amber-50 ring-1 ring-amber-300">
      <div className="flex flex-wrap items-center gap-3 border-b border-amber-200 bg-amber-100/70 px-5 py-3">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-amber-900">
          🚚 Užsakytos medžiagos
          <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">{orders.length}</span>
        </h2>
        <button className="btn btn-sm ml-auto bg-white text-amber-800 ring-1 ring-amber-300 hover:bg-amber-50" onClick={onAdd}>
          ＋ Pažymėti užsakymą
        </button>
      </div>
      <ul className="divide-y divide-amber-100">
        {orders.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-bold text-slate-900">
                {o.title} <span className="ml-1 rounded-lg bg-amber-200 px-2 py-0.5 text-sm font-extrabold text-amber-900">{o.quantity > 0 ? `${fmtQty(o.quantity)} ${o.unit}` : "Kiekis nenurodytas"}</span>
              </p>
              <p className="text-sm text-slate-600">
                Užsakė <b>{o.orderedByName}</b> · 📅 {fmtDateTime(o.createdAt)}
                {o.note && <span className="text-slate-500"> · {o.note}</span>}
              </p>
            </div>
            <div className="flex gap-1.5">
              <button className="btn btn-sm bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => { setReceiving(o); setQty(o.quantity > 0 ? fmtQty(o.quantity) : ""); }}>
                ✓ Gauta
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => setCancelling(o)} title="Atšaukti užsakymą">
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>

      <Modal open={!!receiving} onClose={() => setReceiving(null)} title="✓ Užsakymas gautas" size="sm">
        {receiving && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              <b>{receiving.title}</b> · užsakė {receiving.orderedByName}, {fmtDateTime(receiving.createdAt)}
            </p>
            {receiving.itemId && (
              <Field label={`Gautas kiekis (${receiving.unit})`}>
                <input className="input" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
              </Field>
            )}
            <div className="grid gap-2">
              {receiving.itemId && (
                <button className="btn btn-primary py-2.5" onClick={() => receive(true)} disabled={!(parseNum(qty) > 0)}>
                  ✓ Gauta ir pridėti prie likučio
                </button>
              )}
              <button className="btn btn-ghost" onClick={() => receive(false)}>
                Tik pažymėti kaip gautą
              </button>
            </div>
          </div>
        )}
      </Modal>
      </section>}

      <ConfirmModal
        open={!!cancelling}
        danger
        title="Atšaukti užsakymą?"
        confirmLabel="Atšaukti užsakymą"
        message={<>Užsakymas <b>{cancelling?.title}</b> bus pašalintas iš sąrašo.</>}
        onClose={() => setCancelling(null)}
        onConfirm={async () => {
          if (!cancelling) return;
          try {
            await api(`/api/orders/${cancelling.id}`, "DELETE");
            toast("Užsakymas atšauktas");
            setCancelling(null);
            onChanged();
          } catch (e) {
            toast(e instanceof Error ? e.message : "Klaida", "err");
          }
        }}
      />
    </div>
  );
}

function SectionRenameModal({ section, onClose, onDone }: { section: SectionDTO; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(section.name);
  const [icon, setIcon] = useState(section.icon);
  return (
    <Modal
      open
      onClose={onClose}
      title="✏️ Skilties pavadinimas"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Atšaukti
          </button>
          <button
            className="btn btn-primary"
            disabled={!name.trim()}
            onClick={async () => {
              try {
                await api(`/api/sections/${section.id}`, "PATCH", { name, icon });
                toast("Skiltis atnaujinta");
                onDone();
                onClose();
              } catch (e) {
                toast(e instanceof Error ? e.message : "Klaida", "err");
              }
            }}
          >
            Išsaugoti
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Pavadinimas">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Piktograma">
          <div className="flex flex-wrap gap-1.5">
            {ICON_CHOICES.map((ic) => (
              <button
                key={ic}
                type="button"
                onClick={() => setIcon(ic)}
                className={`grid h-10 w-10 place-items-center rounded-xl text-xl ${icon === ic ? "bg-indigo-100 ring-2 ring-indigo-500" : "bg-slate-50 hover:bg-slate-100"}`}
              >
                {ic}
              </button>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  );
}
