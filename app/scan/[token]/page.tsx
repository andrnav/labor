import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { items } from "@/db/schema";
import { ScanResult } from "@/components/ScanResult";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ScanLandingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  // QR nuoroda atidaroma telefono kamera – pirmiausia patikriname prisijungimą
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/scan/${token}`)}`);

  const [item] = await db.select({ id: items.id, enabled: items.qrEnabled }).from(items).where(eq(items.qrToken, token)).limit(1);

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-6">
      <div className="mx-auto mb-5 flex max-w-md items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-extrabold text-slate-900">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white">📦</span> Sandėlis
        </Link>
        <span className="text-sm font-semibold text-slate-500">👤 {user.displayName}</span>
      </div>
      {!item || !item.enabled ? (
        <div className="card mx-auto max-w-md space-y-3 p-8 text-center">
          <span className="text-5xl">🤷</span>
          <p className="text-lg font-extrabold text-slate-900">QR kodas neaktyvus</p>
          <p className="text-sm text-slate-500">Prekė nerasta arba jai QR skenavimas išjungtas.</p>
          <Link href="/" className="btn btn-primary">
            Į apžvalgą
          </Link>
        </div>
      ) : (
        <ScanResult token={token} userName={user.displayName} />
      )}
    </main>
  );
}
