import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, items } from "@/db/schema";
import { bad, cleanColor, cleanMeta, guard, numOr, str } from "@/lib/apiutil";
import { PRESETS, round3 } from "@/lib/types";

export const dynamic = "force-dynamic";

function buildRow(raw: Record<string, unknown>, categoryId: number): typeof items.$inferInsert | null {
  const name = str(raw.name, 200);
  if (!name) return null;
  const step = numOr(raw.qrStep, 1);
  return {
    categoryId,
    name,
    groupName: str(raw.groupName, 200) || null,
    description: str(raw.description, 500),
    notes: str(raw.notes, 2000),
    code: str(raw.code, 100) || `P-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
    unit: str(raw.unit, 20) || "vnt.",
    quantity: round3(Math.max(0, numOr(raw.quantity, 0))),
    minQuantity: round3(Math.max(0, numOr(raw.minQuantity, 0))),
    qrEnabled: raw.qrEnabled === true,
    qrStep: step > 0 ? round3(step) : 1,
    qrToken: crypto.randomBytes(8).toString("base64url"),
    color: cleanColor(raw.color),
    preset: typeof raw.preset === "string" && PRESETS[raw.preset] ? raw.preset : null,
    meta: cleanMeta(raw.meta),
  };
}

export async function POST(req: NextRequest) {
  const auth = await guard("admin");
  if ("res" in auth) return auth.res;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const categoryId = Number(body?.categoryId);
  const list = Array.isArray(body?.items) ? (body?.items as Record<string, unknown>[]) : [];
  if (!categoryId || list.length === 0) return bad("Trūksta duomenų");
  const [cat] = await db.select({ id: categories.id }).from(categories).where(eq(categories.id, categoryId)).limit(1);
  if (!cat) return bad("Kategorija nerasta", 404);

  const rows = list
    .slice(0, 300)
    .map((r) => buildRow(r, categoryId))
    .filter((r): r is typeof items.$inferInsert => r !== null);
  if (rows.length === 0) return bad("Įveskite bent vieną pavadinimą");
  await db.insert(items).values(rows);
  return Response.json({ ok: true, created: rows.length });
}
