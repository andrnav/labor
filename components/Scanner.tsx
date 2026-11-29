"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";

type Status = "idle" | "starting" | "scanning" | "error";

export function Scanner() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const doneRef = useRef(false);
  const lastBadRef = useRef(0);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [warn, setWarn] = useState("");

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const handleCode = useCallback(
    (text: string) => {
      let path = "";
      try {
        path = new URL(text, window.location.origin).pathname;
      } catch {
        path = "";
      }
      const m = path.match(/^\/scan\/([A-Za-z0-9_-]+)$/);
      if (m) {
        doneRef.current = true;
        if (navigator.vibrate) navigator.vibrate(80);
        stop();
        router.push(`/scan/${m[1]}`);
        return true;
      }
      const now = Date.now();
      if (now - lastBadRef.current > 1500) {
        lastBadRef.current = now;
        setWarn("Tai ne sandėlio sistemos QR kodas.");
        setTimeout(() => setWarn(""), 2500);
      }
      return false;
    },
    [router, stop],
  );

  const loop = useCallback(() => {
    const v = videoRef.current;
    const c = canvasRef.current;
    if (!v || !c || doneRef.current) return;
    if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
      const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
      c.width = Math.round(v.videoWidth * scale);
      c.height = Math.round(v.videoHeight * scale);
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(v, 0, 0, c.width, c.height);
        const img = ctx.getImageData(0, 0, c.width, c.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        if (code?.data && handleCode(code.data)) return;
      }
    }
    rafRef.current = requestAnimationFrame(loop);
  }, [handleCode]);

  const start = useCallback(async () => {
    setError("");
    setStatus("starting");
    doneRef.current = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Ši naršyklė arba ryšys (be HTTPS) neleidžia naudoti kameros. Naudokite telefono kameros programėlę – nuskenavę QR atsidarys nuoroda.");
      setStatus("error");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (!v) return;
      v.srcObject = stream;
      await v.play();
      setStatus("scanning");
      rafRef.current = requestAnimationFrame(loop);
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setError(
        name === "NotAllowedError"
          ? "Kameros prieiga atmesta. Leiskite naudoti kamerą naršyklės nustatymuose ir bandykite dar kartą."
          : "Nepavyko įjungti kameros. Patikrinkite, ar jos nenaudoja kita programa.",
      );
      setStatus("error");
    }
  }, [loop]);

  useEffect(() => {
    start();
    return () => {
      doneRef.current = true;
      stop();
    };
  }, [start, stop]);

  return (
    <div className="mx-auto max-w-md">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-3xl bg-slate-900 shadow-xl sm:aspect-square">
        <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
        <canvas ref={canvasRef} className="hidden" />

        {status === "scanning" && (
          <>
            <div className="pointer-events-none absolute inset-[14%] rounded-3xl border-4 border-white/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]">
              <span className="absolute -left-1 -top-1 h-8 w-8 rounded-tl-2xl border-l-4 border-t-4 border-emerald-400" />
              <span className="absolute -right-1 -top-1 h-8 w-8 rounded-tr-2xl border-r-4 border-t-4 border-emerald-400" />
              <span className="absolute -bottom-1 -left-1 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-emerald-400" />
              <span className="absolute -bottom-1 -right-1 h-8 w-8 rounded-br-2xl border-b-4 border-r-4 border-emerald-400" />
              <span className="anim-scanline absolute inset-x-3 h-0.5 rounded bg-emerald-400 shadow-[0_0_12px_2px_rgba(52,211,153,0.9)]" />
            </div>
            <p className="absolute inset-x-0 bottom-4 text-center text-sm font-semibold text-white drop-shadow">
              Nukreipkite kamerą į QR kodą
            </p>
          </>
        )}

        {(status === "starting" || status === "idle") && (
          <div className="absolute inset-0 grid place-items-center text-white">
            <p className="animate-pulse text-sm font-semibold">📷 Jungiama kamera…</p>
          </div>
        )}

        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-white">
            <span className="text-5xl">🚫</span>
            <p className="text-sm font-medium text-white/90">{error}</p>
            <button onClick={start} className="btn bg-white text-slate-900 hover:bg-slate-100">
              Bandyti dar kartą
            </button>
          </div>
        )}
      </div>

      {warn && <p className="mt-3 rounded-xl bg-amber-100 px-3 py-2 text-center text-sm font-semibold text-amber-800">{warn}</p>}

      <div className="card mt-4 p-4 text-sm text-slate-600">
        <p className="font-bold text-slate-800">Kaip tai veikia?</p>
        <p className="mt-1">
          Nuskenavus prekės QR kodą, atidaroma nuoroda, patikrinamas jūsų prisijungimas ir automatiškai nuskaičiuojamas
          nustatytas kiekis. Tą patį galite padaryti ir su įprasta telefono kamera.
        </p>
      </div>
    </div>
  );
}
