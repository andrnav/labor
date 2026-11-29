import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { bad, guard, str } from "@/lib/apiutil";
import { hashPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await guard("admin");
  if ("res" in auth) return auth.res;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const displayName = str(body?.displayName, 80);
  const username = str(body?.username, 40).toLowerCase();
  const password = typeof body?.password === "string" ? body.password : "";
  const role = body?.role === "admin" ? "admin" : "worker";

  if (!displayName) return bad("Įveskite darbuotojo vardą");
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    return bad("Prisijungimo vardas: 3–40 simbolių (lotyniškos raidės, skaičiai, . _ -)");
  }
  if (password.length < 6) return bad("Slaptažodis turi būti bent 6 simbolių");

  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
  if (exists) return bad("Toks prisijungimo vardas jau naudojamas");

  await db.insert(users).values({ displayName, username, passwordHash: hashPassword(password), role });
  return Response.json({ ok: true });
}
