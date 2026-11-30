import type { NextRequest } from "next/server";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { bad, guard, numOr } from "@/lib/apiutil";
import { changeStock, StockError } from "@/lib/stock";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };


// Atnaujinti jau egzistuojantį aktyvų užsakymą. Jį gali koreguoti bet kuris darbuotojas.
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await guard();
  if ("res" in auth) return auth.res;
  const id = Number((await ctx.params).id);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const quantity = Math.round(Math.max(0, numOr(body?.quantity, 0)) * 1000) / 1000;
  if (!Number.isFinite(quantity) || quantity <= 0) return bad("Kiekis turi būti didesnis nei 0");
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) : "";
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(orders)
      .where(and(eq(orders.id, id), isNull(orders.receivedAt)))
      .limit(1);
    if (!current) return bad("Aktyvus užsakymas nerastas", 404);

    if (current.itemId !== null) {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('active_item_order'), ${current.itemId})`);
      const sameItemOrders = await tx.select({ id: orders.id }).from(orders)
        .where(and(eq(orders.itemId, current.itemId), isNull(orders.receivedAt)))
        .orderBy(desc(orders.createdAt), desc(orders.id));
      const duplicateIds = sameItemOrders.filter((row) => row.id !== id).map((row) => row.id);
      if (duplicateIds.length) await tx.delete(orders).where(inArray(orders.id, duplicateIds));
    }

    await tx.update(orders).set({ quantity, note }).where(eq(orders.id, id));
    return Response.json({ ok: true, id, editedBy: auth.user.displayName });
  });
}

// Pažymėti užsakymą kaip gautą (galima iškart pridėti prie likučio)
export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await guard();
  if ("res" in auth) return auth.res;
  const id = Number((await ctx.params).id);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const [o] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!o) return bad("Užsakymas nerastas", 404);
  if (o.receivedAt) return bad("Užsakymas jau pažymėtas kaip gautas", 409);

  if (body.addToStock === true && o.itemId) {
    const qty = numOr(body.quantity, o.quantity);
    if (qty > 0) {
      try {
        await changeStock(o.itemId, auth.user, { kind: "delta", delta: qty }, "receive");
      } catch (e) {
        if (e instanceof StockError) return bad(e.message, e.status);
        throw e;
      }
    }
  }
  await db.update(orders).set({ receivedAt: new Date(), receivedByName: auth.user.displayName }).where(eq(orders.id, id));
  return Response.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const auth = await guard();
  if ("res" in auth) return auth.res;
  const id = Number((await ctx.params).id);
  const [o] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!o) return Response.json({ ok: true });
  await db.delete(orders).where(eq(orders.id, id));
  return Response.json({ ok: true });
}
