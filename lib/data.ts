import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { categories, items, movements, orders, sections, sessions, users } from "@/db/schema";
import {
  isLow,
  type CategoryDTO,
  type ItemDTO,
  type Kind,
  type MovementDTO,
  type OrderDTO,
  type PresenceDTO,
  type SectionDTO,
  type UserDTO,
} from "@/lib/types";

type ItemRow = typeof items.$inferSelect;

export function toItemDTO(r: ItemRow): ItemDTO {
  return {
    id: r.id,
    categoryId: r.categoryId,
    groupName: r.groupName,
    name: r.name,
    description: r.description,
    notes: r.notes,
    code: r.code,
    unit: r.unit,
    quantity: r.quantity,
    minQuantity: r.minQuantity,
    qrEnabled: r.qrEnabled,
    qrStep: r.qrStep,
    qrToken: r.qrToken,
    color: r.color,
    preset: r.preset,
    meta: r.meta ?? {},
  };
}

const KIND_SET = new Set<string>(["standard", "paper", "chemistry", "ink", "area"]);
export const asKind = (k: string): Kind => (KIND_SET.has(k) ? (k as Kind) : "standard");

export async function getSections(): Promise<SectionDTO[]> {
  return db.select().from(sections).orderBy(asc(sections.sortOrder), asc(sections.id));
}

function toOrderDTO(
  o: typeof orders.$inferSelect,
  s?: { name: string; slug: string; icon: string },
): OrderDTO {
  return {
    id: o.id,
    sectionId: o.sectionId,
    sectionName: s?.name,
    sectionSlug: s?.slug,
    sectionIcon: s?.icon,
    itemId: o.itemId,
    title: o.title,
    quantity: o.quantity,
    unit: o.unit,
    note: o.note,
    orderedByName: o.orderedByName,
    createdAt: o.createdAt.toISOString(),
  };
}

export async function getSectionData(slug: string) {
  const [section] = await db.select().from(sections).where(eq(sections.slug, slug)).limit(1);
  if (!section) return null;
  const cats = await db
    .select()
    .from(categories)
    .where(eq(categories.sectionId, section.id))
    .orderBy(asc(categories.sortOrder), asc(categories.id));
  const catIds = cats.map((c) => c.id);
  const itemRows = catIds.length ? await db.select().from(items).where(inArray(items.categoryId, catIds)) : [];
  const orderRows = await db
    .select()
    .from(orders)
    .where(and(eq(orders.sectionId, section.id), isNull(orders.receivedAt)))
    .orderBy(desc(orders.createdAt));
  const categoryDTOs: CategoryDTO[] = cats.map((c) => ({
    id: c.id,
    sectionId: c.sectionId,
    name: c.name,
    icon: c.icon,
    kind: asKind(c.kind),
    sortOrder: c.sortOrder,
  }));
  return {
    section: section as SectionDTO,
    categories: categoryDTOs,
    items: itemRows.map(toItemDTO),
    orders: orderRows.map((o) => toOrderDTO(o)),
  };
}

export async function getPresence(): Promise<PresenceDTO> {
  const since = new Date(Date.now() - 3 * 60 * 1000);
  const online = await db
    .selectDistinct({ id: users.id, name: users.displayName, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(gt(sessions.lastSeenAt, since))
    .orderBy(asc(users.displayName));
  const labRows = await db
    .select({ id: users.id, name: users.displayName, since: users.inLabSince })
    .from(users)
    .where(and(eq(users.inLab, true), gt(users.inLabSince, new Date(Date.now() - 16 * 3600 * 1000))))
    .orderBy(asc(users.inLabSince));
  return {
    online,
    inLab: labRows.map((r) => ({ id: r.id, name: r.name, since: r.since ? r.since.toISOString() : null })),
  };
}

export async function getDashboardData() {
  const secs = await getSections();
  const itemRows = await db
    .select({
      item: items,
      sectionId: categories.sectionId,
      categoryName: categories.name,
    })
    .from(items)
    .innerJoin(categories, eq(items.categoryId, categories.id));
  const orderRows = await db
    .select({ o: orders, s: { name: sections.name, slug: sections.slug, icon: sections.icon } })
    .from(orders)
    .innerJoin(sections, eq(orders.sectionId, sections.id))
    .where(isNull(orders.receivedAt))
    .orderBy(desc(orders.createdAt));
  const recentRows = await db.select().from(movements).orderBy(desc(movements.createdAt)).limit(12);

  const stats: Record<number, { items: number; low: number; orders: number }> = {};
  for (const s of secs) stats[s.id] = { items: 0, low: 0, orders: 0 };
  const lowItems: {
    id: number;
    name: string;
    quantity: number;
    minQuantity: number;
    unit: string;
    sectionSlug: string;
    sectionName: string;
    categoryName: string;
  }[] = [];
  for (const r of itemRows) {
    const st = stats[r.sectionId];
    if (!st) continue;
    st.items += 1;
    if (isLow(r.item)) {
      st.low += 1;
      const sec = secs.find((s) => s.id === r.sectionId)!;
      lowItems.push({
        id: r.item.id,
        name: r.item.groupName && !r.item.name.toLowerCase().startsWith(r.item.groupName.toLowerCase())
          ? `${r.item.groupName} · ${r.item.name}`
          : r.item.name,
        quantity: r.item.quantity,
        minQuantity: r.item.minQuantity,
        unit: r.item.unit,
        sectionSlug: sec.slug,
        sectionName: sec.name,
        categoryName: r.categoryName,
      });
    }
  }
  for (const r of orderRows) {
    if (stats[r.o.sectionId]) stats[r.o.sectionId].orders += 1;
  }
  lowItems.sort((a, b) => a.quantity / a.minQuantity - b.quantity / b.minQuantity);

  const recent: MovementDTO[] = recentRows.map((m) => ({
    id: m.id,
    itemName: m.itemName,
    userName: m.userName,
    delta: m.delta,
    quantityAfter: m.quantityAfter,
    unit: m.unit,
    type: m.type,
    undone: m.undone,
    createdAt: m.createdAt.toISOString(),
  }));

  return {
    sections: secs,
    stats,
    lowItems,
    orders: orderRows.map((r) => toOrderDTO(r.o, r.s)),
    recent,
  };
}

export async function getUsers(): Promise<UserDTO[]> {
  const rows = await db.select().from(users).orderBy(asc(users.role), asc(users.displayName));
  return rows.map((u) => ({
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role === "admin" ? "admin" : "worker",
    createdAt: u.createdAt.toISOString(),
  }));
}
