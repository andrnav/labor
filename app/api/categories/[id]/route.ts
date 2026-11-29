import type { NextRequest } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { bad, guard, str } from "@/lib/apiutil";
import { KINDS } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await guard("admin");
  if ("res" in auth) return auth.res;
  const id = Number((await ctx.params).id);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const [cat] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  if (!cat) return bad("Kategorija nerasta", 404);

  if (body?.move === "up" || body?.move === "down") {
    const siblings = await db
      .select()
      .from(categories)
      .where(eq(categories.sectionId, cat.sectionId))
      .orderBy(asc(categories.sortOrder), asc(categories.id));
    const idx = siblings.findIndex((s) => s.id === id);
    const j = body.move === "up" ? idx - 1 : idx + 1;
    if (idx >= 0 && j >= 0 && j < siblings.length) {
      [siblings[idx], siblings[j]] = [siblings[j], siblings[idx]];
      await db.transaction(async (tx) => {
        for (let i = 0; i < siblings.length; i++) {
          await tx.update(categories).set({ sortOrder: i + 1 }).where(eq(categories.id, siblings[i].id));
        }
      });
    }
    return Response.json({ ok: true });
  }

  const patch: Partial<typeof categories.$inferInsert> = {};
  const name = str(body?.name, 80);
  if (name) patch.name = name;
  const icon = str(body?.icon, 16);
  if (icon) patch.icon = icon;
  if (KINDS.some((k) => k.value === body?.kind)) patch.kind = body?.kind as string;
  if (Object.keys(patch).length === 0) return bad("Nėra ką keisti");
  await db.update(categories).set(patch).where(eq(categories.id, id));
  return Response.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const auth = await guard("admin");
  if ("res" in auth) return auth.res;
  const id = Number((await ctx.params).id);
  await db.delete(categories).where(eq(categories.id, id));
  return Response.json({ ok: true });
}
