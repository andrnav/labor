import { getCurrentUser, type AuthUser } from "@/lib/auth";
import { ITEM_COLORS, type ItemMeta, type Piece } from "@/lib/types";

export const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function guard(role?: "admin"): Promise<{ user: AuthUser } | { res: Response }> {
  const user = await getCurrentUser();
  if (!user) return { res: bad("Reikia prisijungti", 401) };
  if (role === "admin" && user.role !== "admin") {
    return { res: bad("Šį veiksmą gali atlikti tik administratorius", 403) };
  }
  return { user };
}

export const str = (v: unknown, max = 500): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function numOr(v: unknown, d: number): number {
  const n = typeof v === "string" ? Number(v.replace(",", ".")) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : d;
}

export function cleanColor(v: unknown): string | null {
  return typeof v === "string" && ITEM_COLORS.some((c) => c.key === v) ? v : null;
}

export function cleanPieces(v: unknown): Piece[] {
  if (!Array.isArray(v)) return [];
  const out: Piece[] = [];
  for (const p of v.slice(0, 100)) {
    const r = p as Record<string, unknown>;
    const n = numOr(r?.n, 0);
    const w = numOr(r?.w, 0);
    const h = numOr(r?.h, 0);
    if (n > 0 && w > 0 && h > 0) out.push({ n, w, h });
  }
  return out;
}

export function cleanMeta(v: unknown): ItemMeta {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const meta: ItemMeta = {};
  const width = numOr(r.width, 0);
  if (width > 0) meta.width = width;
  const sw = numOr(r.sheetW, 0);
  const sh = numOr(r.sheetH, 0);
  if (sw > 0) meta.sheetW = sw;
  if (sh > 0) meta.sheetH = sh;
  if (Array.isArray(r.pieces)) meta.pieces = cleanPieces(r.pieces);
  for (const key of ["rollWidthCm", "rollFullLengthM", "rollFullDiameterCm", "rollTubeDiameterCm", "rollCurrentDiameterCm"] as const) {
    const n = numOr(r[key], 0);
    if (n > 0) meta[key] = n;
  }
  return meta;
}
