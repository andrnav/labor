import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { AnimatedIcon } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/";
  const user = await getCurrentUser();
  if (user) redirect(next);

  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-4 py-10">
      <div className="pointer-events-none absolute inset-0 opacity-30">
        <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-pink-400 blur-3xl" />
        <div className="absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-sky-400 blur-3xl" />
      </div>
      <div className="relative w-full max-w-sm">
        <div className="mb-5 flex items-center justify-center gap-3 text-white">
          <AnimatedIcon icon="📷" className="text-4xl" delay={0} />
          <AnimatedIcon icon="🧪" className="text-4xl" delay={0.6} />
          <AnimatedIcon icon="🖼️" className="text-4xl" delay={1.2} />
          <AnimatedIcon icon="☕" className="text-4xl" delay={1.8} />
        </div>
        <div className="card p-7 shadow-2xl">
          <h1 className="text-2xl font-extrabold text-slate-900">Sandėlio sistema</h1>
          <p className="mb-5 mt-1 text-sm text-slate-500">Prisijunkite, kad galėtumėte tvarkyti likučius.</p>
          <LoginForm next={next} />
        </div>
      </div>
    </main>
  );
}
