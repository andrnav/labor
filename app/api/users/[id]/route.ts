import type { NextRequest } from "next/server";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { bad, guard, str } from "@/lib/apiutil";
import { hashPassword, verifyPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await guard();
  if ("res" in auth) return auth.res;
  const { user } = auth;
  const id = Number((await ctx.params).id);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const self = id === user.id;
  if (!self && user.role !== "admin") return bad("Nepakanka teisių", 403);

  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target) return bad("Vartotojas nerastas", 404);

  const patch: Partial<typeof users.$inferInsert> = {};
  if (typeof body?.password === "string") {
    if (body.password.length < 6) return bad("Naujas slaptažodis turi būti bent 6 simbolių");
    if (self) {
      const current = typeof body.currentPassword === "string" ? body.currentPassword : "";
      if (!verifyPassword(current, target.passwordHash)) return bad("Dabartinis slaptažodis neteisingas");
    }
    patch.passwordHash = hashPassword(body.password);
    patch.mustChangePassword = false;
  }
  if (user.role === "admin" && typeof body?.displayName === "string") {
    const name = str(body.displayName, 80);
    if (name) patch.displayName = name;
  }
  if (Object.keys(patch).length === 0) return bad("Nėra ką keisti");
  await db.update(users).set(patch).where(eq(users.id, id));
  return Response.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const auth = await guard("admin");
  if ("res" in auth) return auth.res;
  const id = Number((await ctx.params).id);
  if (id === auth.user.id) return bad("Savęs ištrinti negalima");
  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target) return bad("Vartotojas nerastas", 404);
  if (target.role === "admin") {
    const [{ c }] = await db.select({ c: count() }).from(users).where(eq(users.role, "admin"));
    if (c <= 1) return bad("Negalima ištrinti paskutinio administratoriaus");
  }
  await db.delete(users).where(eq(users.id, id));
  return Response.json({ ok: true });
}
