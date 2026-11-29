import crypto from "node:crypto";
import { count } from "drizzle-orm";
import { db } from "@/db";
import { categories, items, sections, users } from "@/db/schema";
import { hashPassword } from "@/lib/password";

type ItemInsert = typeof items.$inferInsert;

const tok = () => crypto.randomBytes(8).toString("base64url");
const comma = (n: number) => String(n).replace(".", ",");

function mk(categoryId: number, name: string, o: Partial<ItemInsert> = {}): ItemInsert {
  return {
    categoryId,
    name,
    description: "",
    code: "",
    unit: "vnt.",
    quantity: 0,
    minQuantity: 0,
    qrToken: tok(),
    ...o,
  };
}

export function ensureSeeded(): Promise<void> {
  const g = globalThis as typeof globalThis & { __sandelisSeed?: Promise<void> };
  if (!g.__sandelisSeed) {
    g.__sandelisSeed = seed().catch((e) => {
      g.__sandelisSeed = undefined;
      throw e;
    });
  }
  return g.__sandelisSeed;
}

async function seed() {
  const [u] = await db.select({ c: count() }).from(users);
  if (u.c === 0) {
    await db.insert(users).values({
      username: "admin",
      displayName: "Administratorius",
      passwordHash: hashPassword(process.env.ADMIN_PASSWORD || "admin123"),
      role: "admin",
      mustChangePassword: !process.env.ADMIN_PASSWORD,
    });
  }

  const [s] = await db.select({ c: count() }).from(sections);
  if (s.c > 0) return;

  const secRows = await db
    .insert(sections)
    .values([
      { slug: "foto", name: "Foto medžiagos", icon: "📷", sortOrder: 1 },
      { slug: "placiaformate", name: "Plačiaformatė spauda", icon: "🖨️", sortOrder: 2 },
      { slug: "sublimacija", name: "Sublimacija", icon: "☕", sortOrder: 3 },
      { slug: "poremiai", name: "Poremiai", icon: "🗂️", sortOrder: 4 },
      { slug: "reminimas", name: "Rėminimas", icon: "🖼️", sortOrder: 5 },
      { slug: "wall-decor", name: "Wall decor", icon: "🏠", sortOrder: 6 },
      { slug: "kita", name: "Kita", icon: "📦", sortOrder: 7 },
    ])
    .returning();
  const sec = (slug: string) => secRows.find((r) => r.slug === slug)!.id;

  const catRows = await db
    .insert(categories)
    .values([
      { sectionId: sec("foto"), name: "Foto popierius", icon: "📜", kind: "paper", sortOrder: 1 },
      { sectionId: sec("foto"), name: "Foto chemija", icon: "🧪", kind: "chemistry", sortOrder: 2 },
      { sectionId: sec("foto"), name: "Kita", icon: "📦", kind: "standard", sortOrder: 3 },
      { sectionId: sec("placiaformate"), name: "Rulonai", icon: "🧻", kind: "standard", sortOrder: 1 },
      { sectionId: sec("placiaformate"), name: "Rašalas", icon: "🖋️", kind: "ink", sortOrder: 2 },
      { sectionId: sec("placiaformate"), name: "Kita", icon: "📦", kind: "standard", sortOrder: 3 },
      { sectionId: sec("sublimacija"), name: "Puodeliai", icon: "☕", kind: "standard", sortOrder: 1 },
      { sectionId: sec("sublimacija"), name: "Sublimacinis popierius", icon: "📄", kind: "standard", sortOrder: 2 },
      { sectionId: sec("poremiai"), name: "Poremiai", icon: "🗂️", kind: "standard", sortOrder: 1 },
      { sectionId: sec("reminimas"), name: "Pagrindai", icon: "🟫", kind: "area", sortOrder: 1 },
      { sectionId: sec("reminimas"), name: "Kita", icon: "📦", kind: "standard", sortOrder: 2 },
      { sectionId: sec("wall-decor"), name: "Rėmeliai", icon: "🖼️", kind: "standard", sortOrder: 1 },
      { sectionId: sec("wall-decor"), name: "Kita", icon: "📦", kind: "standard", sortOrder: 2 },
      { sectionId: sec("kita"), name: "Kita", icon: "📦", kind: "standard", sortOrder: 1 },
    ])
    .returning();
  const cat = (slug: string, name: string) =>
    catRows.find((c) => c.sectionId === sec(slug) && c.name === name)!.id;

  const rows: ItemInsert[] = [];

  // --- Foto popierius: 3 paviršiai × 3 pločiai
  const paperCat = cat("foto", "Foto popierius");
  const surfaces: [string, string, number[]][] = [
    ["silk", "Silk", [8, 6, 3]],
    ["lustre", "Lustre", [5, 9, 2]],
    ["glossy", "Glossy", [4, 2, 6]],
  ];
  const widths = [12.7, 15.2, 30.5];
  for (const [key, label, qtys] of surfaces) {
    widths.forEach((w, i) => {
      rows.push(
        mk(paperCat, `${label} ${comma(w)} cm`, {
          groupName: label,
          preset: key,
          unit: "rul.",
          description: `Fotopopierius, ${label.toLowerCase()} paviršius, ${comma(w)} cm pločio ritinys`,
          code: `FP-${key.toUpperCase()}-${String(w).replace(".", "")}`,
          quantity: qtys[i],
          minQuantity: 3,
          qrEnabled: true,
          qrStep: 1,
          meta: { width: w },
        }),
      );
    });
  }

  // --- Foto chemija (bakais)
  const chemCat = cat("foto", "Foto chemija");
  rows.push(
    mk(chemCat, "CD Developer", { preset: "cd", unit: "bak.", code: "CHEM-CD", quantity: 2.5, minQuantity: 1, description: "Spalvinis developeris" }),
    mk(chemCat, "BF Bleach-Fix", { preset: "bf", unit: "bak.", code: "CHEM-BF", quantity: 1.1, minQuantity: 1, description: "Baliklis + fiksažas" }),
    mk(chemCat, "STB Stabilizer", { preset: "stb", unit: "bak.", code: "CHEM-STB", quantity: 3.3, minQuantity: 1, description: "Stabilizatorius (mažesni bakai)" }),
  );

  // --- Foto kita
  const fotoKita = cat("foto", "Kita");
  rows.push(
    mk(fotoKita, "Foto vokeliai 10×15", { code: "FK-VOK-1015", quantity: 420, minQuantity: 150, unit: "vnt.", description: "Nuotraukų išdavimo vokeliai", color: "sky" }),
    mk(fotoKita, "Negatyvų rankovės", { code: "FK-NEG", quantity: 35, minQuantity: 50, unit: "pak.", description: "Pakuotė po 100 vnt.", color: "orange" }),
    mk(fotoKita, "Pirštinės (nitrilinės)", { code: "FK-PIR", quantity: 6, minQuantity: 2, unit: "dėž.", description: "Darbui su chemija" }),
  );

  // --- Plačiaformatė
  const rulonai = cat("placiaformate", "Rulonai");
  rows.push(
    mk(rulonai, "Matinis popierius 610 mm", { code: "PL-MAT-610", quantity: 7, minQuantity: 3, unit: "rul.", description: "30 m ritinys", qrEnabled: true, qrStep: 1 }),
    mk(rulonai, "Blizgus popierius 914 mm", { code: "PL-BLI-914", quantity: 2, minQuantity: 3, unit: "rul.", description: "30 m ritinys", qrEnabled: true, qrStep: 1 }),
    mk(rulonai, "Canvas 1067 mm", { code: "PL-CAN-1067", quantity: 4, minQuantity: 2, unit: "rul.", description: "Drobė spaudai", color: "brown" }),
  );
  const ink = cat("placiaformate", "Rašalas");
  rows.push(
    mk(ink, "Cyan", { code: "INK-C", unit: "%", quantity: 82, minQuantity: 20, color: "sky", qrEnabled: true, qrStep: 5 }),
    mk(ink, "Magenta", { code: "INK-M", unit: "%", quantity: 25, minQuantity: 20, color: "pink", qrEnabled: true, qrStep: 5 }),
    mk(ink, "Yellow", { code: "INK-Y", unit: "%", quantity: 115, minQuantity: 20, color: "yellow", qrEnabled: true, qrStep: 5 }),
    mk(ink, "Black", { code: "INK-K", unit: "%", quantity: 64, minQuantity: 20, color: "black", qrEnabled: true, qrStep: 5 }),
  );
  const plKita = cat("placiaformate", "Kita");
  rows.push(
    mk(plKita, "Priežiūros bakelis (maintenance tank)", { code: "PL-MT", quantity: 3, minQuantity: 1, description: "Naudotam rašalui" }),
    mk(plKita, "Valymo komplektas", { code: "PL-VAL", quantity: 5, minQuantity: 2, unit: "kompl." }),
  );

  // --- Sublimacija
  const puod = cat("sublimacija", "Puodeliai");
  rows.push(
    mk(puod, "Puodelis baltas 330 ml", { code: "SUB-PUO-330", quantity: 144, minQuantity: 48, description: "Klasikinis sublimacinis", qrEnabled: true, qrStep: 1, color: "gray" }),
    mk(puod, "Puodelis magiškas juodas", { code: "SUB-PUO-MAG", quantity: 36, minQuantity: 48, description: "Keičia spalvą nuo karščio", qrEnabled: true, qrStep: 1, color: "black" }),
    mk(puod, "Puodelis su spalvota vidumi (raudonas)", { code: "SUB-PUO-RED", quantity: 60, minQuantity: 24, color: "red" }),
  );
  const subPop = cat("sublimacija", "Sublimacinis popierius");
  rows.push(
    mk(subPop, "Sublimacinis popierius A4", { code: "SUB-A4", quantity: 8, minQuantity: 3, unit: "pak.", description: "Pakuotė po 100 lapų", qrEnabled: true, qrStep: 1 }),
    mk(subPop, "Sublimacinis popierius A3", { code: "SUB-A3", quantity: 4, minQuantity: 2, unit: "pak.", description: "Pakuotė po 100 lapų" }),
    mk(subPop, "Sublimacinis ritinys 610 mm", { code: "SUB-R610", quantity: 2, minQuantity: 1, unit: "rul." }),
  );

  // --- Poremiai (pavyzdžiai)
  const por = cat("poremiai", "Poremiai");
  rows.push(
    mk(por, "Poremis 10×15 cm", { code: "POR-1015", quantity: 120, minQuantity: 40, description: "Pavyzdinė prekė – galite ištrinti" }),
    mk(por, "Poremis 13×18 cm", { code: "POR-1318", quantity: 80, minQuantity: 40 }),
    mk(por, "Poremis 20×30 cm", { code: "POR-2030", quantity: 25, minQuantity: 30 }),
  );

  // --- Rėminimas
  const pag = cat("reminimas", "Pagrindai");
  rows.push(
    mk(pag, "PVC plokštė 3 mm", {
      code: "PAG-PVC3",
      unit: "m²",
      quantity: 18,
      minQuantity: 6,
      description: "Pilna plokštė 200×300 cm",
      color: "teal",
      meta: {
        sheetW: 200,
        sheetH: 300,
        pieces: [
          { n: 2, w: 200, h: 300 },
          { n: 4, w: 100, h: 150 },
        ],
      },
    }),
    mk(pag, "Kapa plokštė 5 mm", {
      code: "PAG-KAPA5",
      unit: "m²",
      quantity: 7,
      minQuantity: 3,
      description: "Pilna plokštė 100×140 cm",
      color: "violet",
      meta: { sheetW: 100, sheetH: 140, pieces: [{ n: 5, w: 100, h: 140 }] },
    }),
  );
  const remKita = cat("reminimas", "Kita");
  rows.push(
    mk(remKita, "Rėmų kampai (metaliniai)", { code: "REM-KAMP", quantity: 200, minQuantity: 80 }),
    mk(remKita, "Dvipusė lipni juosta", { code: "REM-JUOSTA", quantity: 9, minQuantity: 4, unit: "rul." }),
  );

  // --- Wall decor: rėmeliai su dydžių variantais
  const frames = cat("wall-decor", "Rėmeliai");
  const frameDefs: [string, string, string, string[]][] = [
    ["Juodas rėmelis", "JUO", "black", ["21×30 cm", "30×40 cm", "40×50 cm", "50×70 cm"]],
    ["Baltas rėmelis", "BAL", "gray", ["21×30 cm", "30×40 cm", "50×70 cm"]],
    ["Ąžuolo rėmelis", "AZU", "brown", ["30×40 cm", "40×50 cm"]],
  ];
  for (const [group, code, color, sizes] of frameDefs) {
    sizes.forEach((size, i) => {
      rows.push(
        mk(frames, size, {
          groupName: group,
          code: `RM-${code}-${size.replace(/[^0-9]/g, "")}`,
          color,
          quantity: [14, 9, 6, 3][i] ?? 5,
          minQuantity: 5,
          qrEnabled: i === 0,
        }),
      );
    });
  }
  const wallKita = cat("wall-decor", "Kita");
  rows.push(mk(wallKita, "Sienų kabliukai", { code: "WD-KAB", quantity: 150, minQuantity: 50, unit: "kompl." }));

  // --- Kita
  const kita = cat("kita", "Kita");
  rows.push(
    mk(kita, "Pakavimo dėžės (vidutinės)", { code: "K-DEZ-M", quantity: 40, minQuantity: 15 }),
    mk(kita, "Lipni pakavimo juosta", { code: "K-JUOSTA", quantity: 12, minQuantity: 6, unit: "rul." }),
    mk(kita, "Burbulinė plėvelė", { code: "K-PLEV", quantity: 2, minQuantity: 2, unit: "rul.", description: "50 m ritinys" }),
  );

  await db.insert(items).values(rows);
}
