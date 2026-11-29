import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { guard } from "@/lib/apiutil";
import { getPresence } from "@/lib/data";

export const dynamic = "force-dynamic";

// Širdies plakimas + (neprivaloma) buvimo laboratorijoje perjungimas
export async function POST(req: NextRequest) {
  const auth = await guard();
  if ("res" in auth) return auth.res;
  const body = (await req.json().catch(() => ({}))) as { inLab?: unknown };
  if (typeof body.inLab === "boolean") {
    await db
      .update(users)
      .set({ inLab: body.inLab, inLabSince: body.inLab ? new Date() : null })
      .where(eq(users.id, auth.user.id));
  }
  return Response.json(await getPresence());
}
