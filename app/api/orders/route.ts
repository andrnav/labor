import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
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
  const quantity = round3(Math.max(0, numOr(body?.quantity, 1)));
  if (quantity <= 0) return bad("Kiekis turi būti didesnis nei 0");

  await db.insert(orders).values({
    sectionId,
    itemId,
    title,
    quantity,
    unit,
    note: str(body?.note, 500),
    orderedById: auth.user.id,
    orderedByName: auth.user.displayName,
  });
  return Response.json({ ok: true });
}
