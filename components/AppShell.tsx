"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api, Avatar, Modal, toast } from "@/components/ui";

type ShellUser = { id: number; displayName: string; role: "admin" | "worker"; mustChangePassword: boolean };
type ShellSection = { slug: string; name: string; icon: string };

export function AppShell({
  user,
  sections,
  children,
}: {
  user: ShellUser;
  sections: ShellSection[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // „Širdies plakimas“ – kad kiti matytų, jog esate prisijungę
  useEffect(() => {
    const ping = () =>
      fetch("/api/presence", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(
        () => {},
      );
    const t = setInterval(ping, 60_000);
    return () => clearInterval(t);
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const linkCls = (href: string) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
      active ? "bg-white/15 text-white" : "text-slate-300 hover:bg-white/10 hover:text-white"
    }`;
  };

  const nav = (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-4 pt-5">
        <Link href="/" className="flex items-center gap-2 text-white">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-500 text-lg">📦</span>
          <span className="text-lg font-extrabold tracking-tight">Laboratorija</span>
        </Link>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
        <Link href="/" className={linkCls("/")}>
          <span className="w-6 text-center text-lg">📊</span> Apžvalga
        </Link>
        <p className="px-3 pb-1 pt-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Skiltys</p>
        {sections.map((s) => (
          <Link key={s.slug} href={`/s/${s.slug}`} className={linkCls(`/s/${s.slug}`)}>
            <span className="w-6 text-center text-lg">{s.icon}</span> {s.name}
          </Link>
        ))}
        <p className="px-3 pb-1 pt-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">Įrankiai</p>
        <Link href="/skenuoti" className={linkCls("/skenuoti")}>
          <span className="w-6 text-center text-lg">📷</span> Skenuoti QR
        </Link>
        {user.role === "admin" && (
          <Link href="/darbuotojai" className={linkCls("/darbuotojai")}>
            <span className="w-6 text-center text-lg">👥</span> Darbuotojai
          </Link>
        )}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-2.5">
          <Avatar name={user.displayName} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{user.displayName}</p>
            <p className="text-xs text-slate-400">{user.role === "admin" ? "Administratorius" : "Darbuotojas"}</p>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={() => setPwOpen(true)} className="btn btn-sm bg-white/10 text-slate-200 hover:bg-white/20">
            🔑 Slaptažodis
          </button>
          <button onClick={logout} className="btn btn-sm bg-white/10 text-slate-200 hover:bg-white/20">
            ⎋ Atsijungti
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-slate-900 lg:block">{nav}</aside>

      {/* Mobilus viršus */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-slate-900 px-4 py-3 text-white lg:hidden">
        <Link href="/" className="flex items-center gap-2 font-extrabold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500">📦</span> Laboratorija
        </Link>
        <button onClick={() => setOpen(true)} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold">
          ☰ Meniu
        </button>
      </header>
      {open && (
        <div className="anim-fade fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-slate-900/60" />
          <aside className="anim-slide-up absolute inset-y-0 left-0 w-72 max-w-[85%] bg-slate-900" onClick={(e) => e.stopPropagation()}>
            {nav}
          </aside>
        </div>
      )}

      {user.mustChangePassword && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-100 px-4 py-2 text-sm font-medium text-amber-900">
          <span>⚠️ Naudojate pradinį slaptažodį. Pakeiskite jį saugumo sumetimais.</span>
          <button className="btn btn-sm bg-amber-600 text-white hover:bg-amber-700" onClick={() => setPwOpen(true)}>
            Keisti slaptažodį
          </button>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pt-8">{children}</main>

      {/* Greito skenavimo mygtukas mobiliesiems */}
      <Link
        href="/skenuoti"
        className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-xl shadow-indigo-600/40 active:scale-95 lg:hidden"
      >
        📷 Skenuoti
      </Link>

      <PasswordModal open={pwOpen} onClose={() => setPwOpen(false)} userId={user.id} onDone={() => router.refresh()} />
    </div>
  );
}

function PasswordModal({
  open,
  onClose,
  userId,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  userId: number;
  onDone: () => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (next !== again) return toast("Nauji slaptažodžiai nesutampa", "err");
    setBusy(true);
    try {
      await api(`/api/users/${userId}`, "PATCH", { password: next, currentPassword: current });
      toast("Slaptažodis pakeistas");
      setCurrent("");
      setNext("");
      setAgain("");
      onDone();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Klaida", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="🔑 Keisti slaptažodį"
      size="sm"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Atšaukti
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy || !current || next.length < 6}>
            Išsaugoti
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div>
          <label className="label">Dabartinis slaptažodis</label>
          <input type="password" className="input" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </div>
        <div>
          <label className="label">Naujas slaptažodis (min. 6 simboliai)</label>
          <input type="password" className="input" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </div>
        <div>
          <label className="label">Pakartokite naują slaptažodį</label>
          <input type="password" className="input" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
        </div>
      </div>
    </Modal>
  );
}
