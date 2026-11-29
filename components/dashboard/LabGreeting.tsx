"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { vilniusClock, vilniusHour, vilniusLongDate } from "@/lib/types";

const WORK_EMOJIS = ["🖨️", "📸", "🧪", "🎞️", "🖼️", "✨", "⚙️", "☕", "📦", "🧴"];

export function LabGreeting({ name }: { name: string }) {
  const [now, setNow] = useState<Date | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setNow(new Date());
    const a = setInterval(() => setNow(new Date()), 20_000);
    const b = setInterval(() => setTick((t) => t + 1), 1800);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, []);

  const h = now ? vilniusHour(now) : 12;
  const greeting = h >= 4 && h < 10 ? "Labas rytas" : h >= 10 && h < 18 ? "Laba diena" : "Labas vakaras";
  const greetIcon = h >= 4 && h < 10 ? "🌅" : h >= 10 && h < 18 ? "☀️" : "🌙";
  const working = h >= 9 && h < 18;

  const bg = !now
    ? "from-slate-700 to-slate-800"
    : working
      ? "from-indigo-600 via-violet-600 to-fuchsia-600"
      : "from-slate-800 via-indigo-950 to-slate-900";

  return (
    <section className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${bg} p-6 text-white shadow-lg transition-colors duration-700 sm:p-7`}>
      <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
      <div className="relative">
        <p className="text-sm font-medium text-white/70">{now ? vilniusLongDate(now) : "\u00A0"}</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {now ? `${greetIcon} ${greeting}, ${name}!` : `Sveiki, ${name}!`}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {now && working && (
            <div className="flex items-center gap-3 rounded-2xl bg-white/15 px-4 py-2.5 backdrop-blur">
              <span className="flex gap-1 text-2xl" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <span key={`${tick}-${i}`} className="anim-pop inline-block" style={{ animationDelay: `${i * 120}ms` }}>
                    {WORK_EMOJIS[(tick * 3 + i) % WORK_EMOJIS.length]}
                  </span>
                ))}
              </span>
              <span className="font-bold">Laboratorija dirba</span>
              <span className="text-sm text-white/70">{vilniusClock(now)} · 9–18 val.</span>
            </div>
          )}
          {now && !working && (
            <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-2.5 backdrop-blur">
              <span className="relative inline-block text-3xl" aria-hidden>
                😴
                <span className="anim-zzz absolute -right-3 -top-2 text-sm font-extrabold text-sky-200">Z</span>
                <span className="anim-zzz absolute -right-6 -top-5 text-xs font-extrabold text-sky-200" style={{ animationDelay: "0.8s" }}>
                  z
                </span>
                <span className="anim-zzz absolute -right-8 -top-8 text-[10px] font-extrabold text-sky-200" style={{ animationDelay: "1.6s" }}>
                  z
                </span>
              </span>
              <span className="pl-3 font-bold">Laboratorija ilsisi</span>
              <span className="text-sm text-white/60">{vilniusClock(now)} · dirbame 9–18 val.</span>
            </div>
          )}
          <Link href="/skenuoti" className="btn bg-white text-indigo-700 shadow hover:bg-indigo-50">
            📷 Skenuoti QR kodą
          </Link>
        </div>
      </div>
    </section>
  );
}
