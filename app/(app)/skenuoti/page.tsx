import { Scanner } from "@/components/Scanner";

export const dynamic = "force-dynamic";

export default function ScanPage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold text-slate-900">📷 QR kodų skenavimas</h1>
      <Scanner />
    </div>
  );
}
