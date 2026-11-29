import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { items } from "@/db/schema";
import { bad, cleanColor, cleanMeta, guard, numOr, str } from "@/lib/apiutil";
import { PRESETS, round3 } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await guard();
  if ("res" in auth) return auth.res;
  const { user } = auth;
  const id = Number((await ctx.params).id);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return bad("Neteisingi duomenys");
  const [row] = await db.select().from(items).where(eq(items.id, id)).limit(1);
  if (!row) return bad("Prekė nerasta", 404);

  const patch: Partial<typeof items.$inferInsert> = { updatedAt: new Date() };
  // Darbuotojai gali keisti tik pastabas ir spalvą
  if ("notes" in body) patch.notes = str(body.notes, 2000);
  if ("color" in body) patch.color = cleanColor(body.color);

  if (user.role === "admin") {
    const name = str(body.name, 200);
    if (name) patch.name = name;
    if ("groupName" in body) patch.groupName = str(body.groupName, 200) || null;
    if ("description" in body) patch.description = str(body.description, 500);
    if ("code" in body) patch.code = str(body.code, 100);
    if ("unit" in body) patch.unit = str(body.unit, 20) || row.unit;
    if ("minQuantity" in body) patch.minQuantity = round3(Math.max(0, numOr(body.minQuantity, row.minQuantity)));
    if ("qrEnabled" in body) patch.qrEnabled = body.qrEnabled === true;
    if ("qrStep" in body) {
      const step = numOr(body.qrStep, row.qrStep);
      patch.qrStep = step > 0 ? round3(step) : row.qrStep;
    }
    if ("preset" in body) {
      patch.preset = typeof body.preset === "string" && PRESETS[body.preset] ? body.preset : null;
    }
    if ("meta" in body) {
      const incoming = cleanMeta(body.meta);
      patch.meta = { ...row.meta, ...incoming };
    }
  }

  await db.update(items).set(patch).where(eq(items.id, id));
  return Response.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const auth = await guard("admin");
  if ("res" in auth) return auth.res;
  const id = Number((await ctx.params).id);
  await db.delete(items).where(eq(items.id, id));
  return Response.json({ ok: true });
}
