import type { NextRequest } from "next/server";
import { eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { createSession } from "@/lib/auth";
import { bad, str } from "@/lib/apiutil";
import { verifyPassword } from "@/lib/password";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  await ensureSeeded();
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const username = str(body?.username, 100).toLowerCase();
  const password = typeof body?.password === "string" ? body.password : "";
  if (!username || !password) return bad("Įveskite vartotojo vardą ir slaptažodį");

  const [u] = await db.select().from(users).where(eq(users.username, username)).limit(1);
  if (!u || !verifyPassword(password, u.passwordHash)) {
    await new Promise((r) => setTimeout(r, 500));
    return bad("Neteisingas vartotojo vardas arba slaptažodis", 401);
  }

  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  const secure = req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
  await createSession(u.id, secure);
  return Response.json({ ok: true });
}
