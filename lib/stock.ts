import { eq } from "drizzle-orm";
import { db } from "@/db";
import { items, movements } from "@/db/schema";
import { itemLabel, round3, sumPieces, type Piece } from "@/lib/types";

export class StockError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export type StockOp =
  | { kind: "delta"; delta: number; clamp?: boolean }
  | { kind: "set"; value: number }
  | { kind: "pieces"; pieces: Piece[]; resetAdjust: boolean };

export async function changeStock(
  itemId: number,
  user: { id: number; displayName: string },
  op: StockOp,
  type: "adjust" | "set" | "scan" | "receive" | "undo",
) {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(items).where(eq(items.id, itemId)).for("update");
    if (!row) throw new StockError("Prekė nerasta", 404);
    const before = row.quantity;
    let after: number;
    let meta = row.meta;

    if (op.kind === "delta") {
      after = round3(before + op.delta);
      if (after < 0) {
        if (op.clamp) after = 0;
        else throw new StockError("Likutis negali būti mažesnis nei 0");
      }
    } else if (op.kind === "set") {
      if (op.value < 0) throw new StockError("Likutis negali būti neigiamas");
      after = round3(op.value);
    } else {
      const adjust = op.resetAdjust ? 0 : round3(before - sumPieces(row.meta.pieces));
      after = Math.max(0, round3(sumPieces(op.pieces) + adjust));
      meta = { ...row.meta, pieces: op.pieces };
    }

    await tx.update(items).set({ quantity: after, meta, updatedAt: new Date() }).where(eq(items.id, itemId));
    const delta = round3(after - before);
    const [mv] = await tx
      .insert(movements)
      .values({
        itemId,
        itemName: itemLabel(row),
        userId: user.id,
        userName: user.displayName,
        delta,
        quantityAfter: after,
        unit: row.unit,
        type,
      })
      .returning({ id: movements.id });
    return { item: { ...row, quantity: after, meta }, before, after, delta, movementId: mv.id };
  });
}
