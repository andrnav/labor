import type { NextRequest } from "next/server";
import { bad, cleanPieces, guard, numOr } from "@/lib/apiutil";
import { changeStock, StockError, type StockOp } from "@/lib/stock";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await guard();
  if ("res" in auth) return auth.res;
  const id = Number((await ctx.params).id);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return bad("Neteisingi duomenys");

  if ("rollDiameterCm" in body) {
    const diameter = numOr(body.rollDiameterCm, NaN);
    if (!Number.isFinite(diameter) || diameter <= 0) return bad("Įveskite teisingą rulono skersmenį");
    const { db } = await import("@/db");
    const { items } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    const [row] = await db.select().from(items).where(eq(items.id, id)).limit(1);
    if (!row) return bad("Prekė nerasta", 404);
    const meta = { ...row.meta, rollCurrentDiameterCm: diameter };
    const full = Number(meta.rollFullDiameterCm || 0);
    const tube = Number(meta.rollTubeDiameterCm || 0);
    if (!(full > tube && tube > 0 && diameter >= tube && diameter <= full)) return bad("Skersmuo turi būti tarp tūbos ir pilno rulono skersmens");
    const quantity = Math.max(0, Math.min(100, ((diameter ** 2 - tube ** 2) / (full ** 2 - tube ** 2)) * 100));
    await db.update(items).set({ quantity, meta, updatedAt: new Date() }).where(eq(items.id, id));
    return Response.json({ ok: true, quantity });
  }

  let op: StockOp;
  let type: "adjust" | "set" = "adjust";
  if (Array.isArray(body.pieces)) {
    op = { kind: "pieces", pieces: cleanPieces(body.pieces), resetAdjust: body.resetAdjust === true };
    type = "set";
  } else if ("set" in body) {
    const v = numOr(body.set, NaN);
    if (!Number.isFinite(v)) return bad("Neteisinga reikšmė");
    op = { kind: "set", value: v };
    type = "set";
  } else {
    const d = numOr(body.delta, NaN);
    if (!Number.isFinite(d) || d === 0) return bad("Neteisinga reikšmė");
    op = { kind: "delta", delta: d };
  }

  try {
    const r = await changeStock(id, auth.user, op, type);
    return Response.json({ ok: true, quantity: r.after, delta: r.delta });
  } catch (e) {
    if (e instanceof StockError) return bad(e.message, e.status);
    throw e;
  }
}
