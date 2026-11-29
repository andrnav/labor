import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { bad, guard, numOr } from "@/lib/apiutil";
import { changeStock, StockError } from "@/lib/stock";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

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
  if (auth.user.role !== "admin" && o.orderedById !== auth.user.id) {
    return bad("Užsakymą gali atšaukti tik jį sukūręs asmuo arba administratorius", 403);
  }
  await db.delete(orders).where(eq(orders.id, id));
  return Response.json({ ok: true });
}
