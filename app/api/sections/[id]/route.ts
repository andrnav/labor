import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sections } from "@/db/schema";
import { bad, guard, str } from "@/lib/apiutil";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await guard("admin");
  if ("res" in auth) return auth.res;
  const id = Number((await ctx.params).id);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const patch: Partial<typeof sections.$inferInsert> = {};
  const name = str(body?.name, 80);
  if (name) patch.name = name;
  const icon = str(body?.icon, 16);
  if (icon) patch.icon = icon;
  if (Object.keys(patch).length === 0) return bad("Nėra ką keisti");
  await db.update(sections).set(patch).where(eq(sections.id, id));
  return Response.json({ ok: true });
}
