import type { NextRequest } from "next/server";
import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { items, movements } from "@/db/schema";
import { bad, guard } from "@/lib/apiutil";
import { changeStock, StockError } from "@/lib/stock";
import { itemLabel } from "@/lib/types";

export const dynamic = "force-dynamic";

const itemPayload = (i: typeof items.$inferSelect) => ({
  id: i.id,
  name: itemLabel(i),
  code: i.code,
  unit: i.unit,
  quantity: i.quantity,
  minQuantity: i.minQuantity,
});

export async function POST(req: NextRequest) {
  const auth = await guard();
  if ("res" in auth) return auth.res;
  const { user } = auth;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;

  try {
    // Atšaukti paskutinį skenavimą
    if (typeof body?.undo === "number") {
      const [m] = await db.select().from(movements).where(eq(movements.id, body.undo)).limit(1);
      if (!m || m.type !== "scan" || m.userId !== user.id || m.undone || !m.itemId) {
        return bad("Šio skenavimo atšaukti negalima");
      }
      if (Date.now() - m.createdAt.getTime() > 15 * 60 * 1000) return bad("Atšaukti galima tik per 15 min.");
      const r = await changeStock(m.itemId, user, { kind: "delta", delta: -m.delta }, "undo");
      await db.update(movements).set({ undone: true }).where(eq(movements.id, m.id));
      return Response.json({ ok: true, item: itemPayload(r.item) });
    }

    const token = typeof body?.token === "string" ? body.token : "";
    if (!token) return bad("Trūksta QR kodo");
    const [item] = await db.select().from(items).where(eq(items.qrToken, token)).limit(1);
    if (!item || !item.qrEnabled) return bad("QR kodas neaktyvus arba prekė nebeegzistuoja", 404);

    // Apsauga nuo dvigubo nuskaitymo (pvz. perkrovus puslapį)
    const [recent] = await db
      .select()
      .from(movements)
      .where(
        and(
          eq(movements.itemId, item.id),
          eq(movements.userId, user.id),
          eq(movements.type, "scan"),
          eq(movements.undone, false),
          gt(movements.createdAt, new Date(Date.now() - 4000)),
        ),
      )
      .orderBy(desc(movements.createdAt))
      .limit(1);
    if (recent) {
      return Response.json({
        ok: true,
        duplicate: true,
        movementId: recent.id,
        delta: recent.delta,
        item: { ...itemPayload(item), quantity: item.quantity },
      });
    }

    if (item.quantity <= 0) {
      return Response.json({ error: "Likutis jau yra 0 – nėra ką nuskaičiuoti", item: itemPayload(item) }, { status: 409 });
    }

    const r = await changeStock(item.id, user, { kind: "delta", delta: -item.qrStep, clamp: true }, "scan");
    return Response.json({
      ok: true,
      duplicate: false,
      movementId: r.movementId,
      delta: r.delta,
      item: itemPayload(r.item),
    });
  } catch (e) {
    if (e instanceof StockError) return bad(e.message, e.status);
    throw e;
  }
}
