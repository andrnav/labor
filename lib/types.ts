// Bendri tipai ir pagalbinės funkcijos (saugu naudoti ir serveryje, ir naršyklėje)

export type Kind = "standard" | "paper" | "chemistry" | "ink" | "area" | "roll";

export const KINDS: { value: Kind; label: string; hint: string }[] = [
  { value: "standard", label: "Įprastos prekės", hint: "Kiekis + minimalus rezervas" },
  { value: "paper", label: "Foto popierius", hint: "Paviršiai × pločiai, spalvinami stulpeliai" },
  { value: "chemistry", label: "Foto chemija", hint: "Likutis rodomas bakais" },
  { value: "ink", label: "Rašalas", hint: "Likutis procentais (0–100+), užpildomas indas" },
  { value: "area", label: "Pagrindai (plotas)", hint: "Plokščių dalys sumuojamos į m²" },
  { value: "roll", label: "Rulonai", hint: "Likutis pagal rulono skersmenį, procentais ir m²" },
];

export type Piece = { n: number; w: number; h: number }; // kiekis, plotis cm, aukštis cm

export type ItemMeta = {
  width?: number; // foto popieriaus plotis, cm
  sheetW?: number; // pilnos plokštės plotis, cm
  sheetH?: number; // pilnos plokštės aukštis, cm
  pieces?: Piece[];
  rollWidthCm?: number;
  rollFullLengthM?: number;
  rollFullDiameterCm?: number;
  rollTubeDiameterCm?: number;
  rollCurrentDiameterCm?: number;
};

export type ItemDTO = {
  id: number;
  categoryId: number;
  groupName: string | null;
  name: string;
  description: string;
  notes: string;
  code: string;
  unit: string;
  quantity: number;
  minQuantity: number;
  qrEnabled: boolean;
  qrStep: number;
  qrToken: string;
  color: string | null;
  preset: string | null;
  meta: ItemMeta;
};

export type SectionDTO = { id: number; slug: string; name: string; icon: string; sortOrder: number };

export type CategoryDTO = {
  id: number;
  sectionId: number;
  name: string;
  icon: string;
  kind: Kind;
  sortOrder: number;
};

export type OrderDTO = {
  id: number;
  sectionId: number;
  sectionName?: string;
  sectionSlug?: string;
  sectionIcon?: string;
  itemId: number | null;
  title: string;
  quantity: number;
  unit: string;
  note: string;
  orderedByName: string;
  createdAt: string;
};

export type MovementDTO = {
  id: number;
  itemName: string;
  userName: string;
  delta: number;
  quantityAfter: number;
  unit: string;
  type: string;
  undone: boolean;
  createdAt: string;
};

export type PresenceDTO = {
  online: { id: number; name: string; role: string }[];
  inLab: { id: number; name: string; since: string | null }[];
};

export type UserDTO = {
  id: number;
  username: string;
  displayName: string;
  role: "admin" | "worker";
  createdAt: string;
};

export type Preset = { label: string; short: string; main: string; soft: string; border: string; dark: string };

export const PRESETS: Record<string, Preset> = {
  // Foto popieriaus paviršiai
  silk: { label: "Silk", short: "SILK", main: "#f472b6", soft: "#fdf2f8", border: "#f9a8d4", dark: "#9d174d" },
  lustre: { label: "Lustre", short: "LUSTRE", main: "#60a5fa", soft: "#eff6ff", border: "#93c5fd", dark: "#1e40af" },
  glossy: { label: "Glossy", short: "GLOSSY", main: "#34d399", soft: "#ecfdf5", border: "#6ee7b7", dark: "#065f46" },
  // Foto chemija
  cd: { label: "CD Developer", short: "CD", main: "#2563eb", soft: "#eff6ff", border: "#93c5fd", dark: "#1e3a8a" },
  bf: { label: "BF Bleach-Fix", short: "BF", main: "#ec4899", soft: "#fdf2f8", border: "#f9a8d4", dark: "#9d174d" },
  stb: { label: "STB Stabilizer", short: "STB", main: "#facc15", soft: "#fefce8", border: "#fde047", dark: "#854d0e" },
};

export const PAPER_PRESETS = ["silk", "lustre", "glossy"] as const;
export const CHEM_PRESETS = ["cd", "bf", "stb"] as const;

export const ITEM_COLORS: { key: string; hex: string; name: string }[] = [
  { key: "red", hex: "#ef4444", name: "Raudona" },
  { key: "orange", hex: "#f97316", name: "Oranžinė" },
  { key: "yellow", hex: "#eab308", name: "Geltona" },
  { key: "green", hex: "#22c55e", name: "Žalia" },
  { key: "teal", hex: "#14b8a6", name: "Žalsvai mėlyna" },
  { key: "sky", hex: "#0ea5e9", name: "Žydra" },
  { key: "blue", hex: "#3b82f6", name: "Mėlyna" },
  { key: "violet", hex: "#8b5cf6", name: "Violetinė" },
  { key: "pink", hex: "#ec4899", name: "Rožinė" },
  { key: "brown", hex: "#a16207", name: "Ruda" },
  { key: "gray", hex: "#64748b", name: "Pilka" },
  { key: "black", hex: "#0f172a", name: "Juoda" },
];

export function colorHex(key: string | null | undefined): string | null {
  if (!key) return null;
  return ITEM_COLORS.find((c) => c.key === key)?.hex ?? null;
}

export const ICON_CHOICES = [
  "📷", "📸", "🎞️", "📜", "🧪", "⚗️", "🧴", "🧻", "🖋️", "🖨️", "💧", "☕",
  "🥤", "📄", "🗂️", "📁", "🖼️", "🪵", "🟫", "🏠", "🪞", "📦", "🧰", "🧵",
  "✂️", "🔖", "📏", "🏷️", "🧽", "🔧", "🛒", "⭐", "🎨", "🖌️", "📐", "🔩",
];

export const UNIT_SUGGESTIONS = ["vnt.", "rul.", "pak.", "dėž.", "m", "m²", "l", "kg", "bak.", "%", "kompl."];

export const MOVEMENT_LABELS: Record<string, string> = {
  adjust: "Pakoregavo",
  set: "Nustatė likutį",
  scan: "Nuskenavo QR",
  receive: "Gavo užsakymą",
  undo: "Atšaukė skenavimą",
};

export const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function fmtQty(n: number): string {
  return String(round3(n)).replace(".", ",");
}

export function fmtSigned(n: number): string {
  const r = round3(n);
  return (r > 0 ? "+" : r < 0 ? "−" : "") + fmtQty(Math.abs(r));
}

export function isLow(i: { quantity: number; minQuantity: number }): boolean {
  return i.minQuantity > 0 && i.quantity < i.minQuantity;
}

export function isUnused(i: { quantity: number; minQuantity: number }): boolean {
  return i.quantity === 0 && i.minQuantity === 0;
}

export function itemLabel(i: { name: string; groupName: string | null }): string {
  if (i.groupName && !i.name.toLowerCase().startsWith(i.groupName.toLowerCase())) {
    return `${i.groupName} · ${i.name}`;
  }
  return i.name;
}

export const pieceArea = (p: Piece) => (p.n * p.w * p.h) / 10000;
export const sumPieces = (ps: Piece[] | undefined) => round3((ps ?? []).reduce((s, p) => s + pieceArea(p), 0));

export function fmtDateTime(iso: string): string {
  return new Intl.DateTimeFormat("lt-LT", {
    timeZone: "Europe/Vilnius",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

export function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("lt-LT", {
    timeZone: "Europe/Vilnius",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function vilniusHour(d: Date): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Vilnius", hour: "2-digit", hourCycle: "h23" }).format(d),
  );
}

export function vilniusClock(d: Date): string {
  return new Intl.DateTimeFormat("lt-LT", {
    timeZone: "Europe/Vilnius",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
}

export function vilniusLongDate(d: Date): string {
  return new Intl.DateTimeFormat("lt-LT", {
    timeZone: "Europe/Vilnius",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(d);
}
