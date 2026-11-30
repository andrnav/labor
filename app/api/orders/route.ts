import type { NextRequest } from "next/server";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, items, orders, sections } from "@/db/schema";
import { bad, guard, numOr, str } from "@/lib/apiutil";
import { itemLabel, round3 } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await guard();
  if ("res" in auth) return auth.res;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const sectionId = Number(body?.sectionId);
  if (!sectionId) return bad("Trūksta skilties");
  const [sec] = await db.select({ id: sections.id }).from(sections).where(eq(sections.id, sectionId)).limit(1);
  if (!sec) return bad("Skiltis nerasta", 404);

  let title = str(body?.title, 200);
  let unit = str(body?.unit, 20);
  let itemId: number | null = null;
  const rawItemId = Number(body?.itemId);
  if (rawItemId) {
    const [r] = await db
      .select({ item: items, sectionId: categories.sectionId })
      .from(items)
      .innerJoin(categories, eq(items.categoryId, categories.id))
      .where(eq(items.id, rawItemId))
      .limit(1);
    if (!r || r.sectionId !== sectionId) return bad("Prekė nerasta šioje skiltyje", 404);
    itemId = r.item.id;
    title = itemLabel(r.item);
    unit = r.item.unit;
  }
  if (!title) return bad("Įveskite, ką užsakėte");
  // Kiekis neprivalomas: 0 reiškia, kad tikslus kiekis bus įvestas gavimo metu.
  const quantity = round3(Math.max(0, numOr(body?.quantity, 0)));

  const note = str(body?.note, 500);

  // Užrakiname konkrečios prekės užsakymą, kad du darbuotojai vienu metu
  // negalėtų sukurti dviejų aktyvių tos pačios prekės užsakymų.
  if (itemId !== null) {
    return db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('active_item_order'), ${itemId})`);
      const existing = await tx
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.itemId, itemId), isNull(orders.receivedAt)))
        .orderBy(desc(orders.createdAt), desc(orders.id));

      if (existing.length) {
        const keepId = existing[0].id;
        await tx.update(orders).set({ quantity, note }).where(eq(orders.id, keepId));
        const duplicateIds = existing.slice(1).map((row) => row.id);
        if (duplicateIds.length) await tx.delete(orders).where(inArray(orders.id, duplicateIds));
        return Response.json({ ok: true, updated: true, id: keepId, duplicatesRemoved: duplicateIds.length });
      }

      const [created] = await tx.insert(orders).values({
        sectionId, itemId, title, quantity, unit, note,
        orderedById: auth.user.id,
        orderedByName: auth.user.displayName,
      }).returning({ id: orders.id });
      return Response.json({ ok: true, updated: false, id: created.id });
    });
  }

  await db.insert(orders).values({
    sectionId, itemId, title, quantity, unit, note,
    orderedById: auth.user.id,
    orderedByName: auth.user.displayName,
  });
  return Response.json({ ok: true, updated: false });
}
