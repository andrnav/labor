import type { NextRequest } from "next/server";
import { eq, max } from "drizzle-orm";
import { db } from "@/db";
import { categories, sections } from "@/db/schema";
import { bad, guard, str } from "@/lib/apiutil";
import { KINDS } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await guard("admin");
  if ("res" in auth) return auth.res;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const sectionId = Number(body?.sectionId);
  const name = str(body?.name, 80);
  if (!sectionId || !name) return bad("Įveskite kategorijos pavadinimą");
  const [sec] = await db.select({ id: sections.id }).from(sections).where(eq(sections.id, sectionId)).limit(1);
  if (!sec) return bad("Skiltis nerasta", 404);
  const kind = KINDS.some((k) => k.value === body?.kind) ? (body?.kind as string) : "standard";
  const [m] = await db.select({ m: max(categories.sortOrder) }).from(categories).where(eq(categories.sectionId, sectionId));
  const [row] = await db
    .insert(categories)
    .values({ sectionId, name, icon: str(body?.icon, 16) || "📦", kind, sortOrder: (m?.m ?? 0) + 1 })
    .returning({ id: categories.id });
  return Response.json({ ok: true, id: row.id });
}
