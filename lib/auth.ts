import crypto from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { ensureSeeded } from "@/lib/seed";

export const SESSION_COOKIE = "sandelis_sid";
const SESSION_DAYS = 30;

export type AuthUser = {
  id: number;
  username: string;
  displayName: string;
  role: "admin" | "worker";
  mustChangePassword: boolean;
  inLab: boolean;
};

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export async function createSession(userId: number, secure: boolean) {
  const token = crypto.randomBytes(32).toString("hex");
  await db.insert(sessions).values({
    id: sha(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400 * 1000),
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function destroySession(): Promise<number | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  let userId: number | null = null;
  if (token) {
    const rows = await db.delete(sessions).where(eq(sessions.id, sha(token))).returning({ userId: sessions.userId });
    userId = rows[0]?.userId ?? null;
  }
  store.delete(SESSION_COOKIE);
  return userId;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  await ensureSeeded();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const sid = sha(token);
  const rows = await db
    .select({
      lastSeen: sessions.lastSeenAt,
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      mustChangePassword: users.mustChangePassword,
      inLab: users.inLab,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sid), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const r = rows[0];
  if (!r) return null;
  if (Date.now() - r.lastSeen.getTime() > 30_000) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, sid));
  }
  return {
    id: r.id,
    username: r.username,
    displayName: r.displayName,
    role: r.role === "admin" ? "admin" : "worker",
    mustChangePassword: r.mustChangePassword,
    inLab: r.inLab,
  };
}
