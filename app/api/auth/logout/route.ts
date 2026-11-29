import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { destroySession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const userId = await destroySession();
  if (userId) {
    await db.update(users).set({ inLab: false, inLabSince: null }).where(eq(users.id, userId));
  }
  return Response.json({ ok: true });
}
