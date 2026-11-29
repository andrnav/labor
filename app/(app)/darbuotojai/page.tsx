import Link from "next/link";
import { StaffManager } from "@/components/StaffManager";
import { getCurrentUser } from "@/lib/auth";
import { getUsers } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const user = (await getCurrentUser())!;
  if (user.role !== "admin") {
    return (
      <div className="card mx-auto max-w-md space-y-3 p-8 text-center">
        <span className="text-5xl">🔒</span>
        <p className="text-lg font-extrabold">Tik administratoriui</p>
        <Link href="/" className="btn btn-primary">
          Į apžvalgą
        </Link>
      </div>
    );
  }
  const users = await getUsers();
  return (
    <div>
      <h1 className="mb-1 text-2xl font-extrabold text-slate-900">👥 Darbuotojai</h1>
      <p className="mb-5 text-sm text-slate-500">Kurkite ir šalinkite darbuotojų paskyras. Darbuotojai gali koreguoti likučius ir skenuoti QR kodus.</p>
      <StaffManager users={users} meId={user.id} />
    </div>
  );
}
