"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, Avatar, ConfirmModal, Modal, toast } from "@/components/ui";
import { fmtDate, type UserDTO } from "@/lib/types";

export function StaffManager({ users, meId }: { users: UserDTO[]; meId: number }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"worker" | "admin">("worker");
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<UserDTO | null>(null);
  const [reset, setReset] = useState<UserDTO | null>(null);
  const [newPw, setNewPw] = useState("");

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/users", "POST", { displayName, username, password, role });
      toast(`Sukurta: ${displayName}`);
      setDisplayName("");
      setUsername("");
      setPassword("");
      setRole("worker");
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Klaida", "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <section className="card p-5 lg:col-span-2">
        <h2 className="mb-4 text-base font-extrabold text-slate-900">➕ Naujas darbuotojas</h2>
        <form onSubmit={create} className="space-y-3">
          <div>
            <label className="label">Vardas (rodomas sistemoje)</label>
            <input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="pvz. Jonas" required />
          </div>
          <div>
            <label className="label">Prisijungimo vardas</label>
            <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="pvz. jonas" autoCapitalize="none" required />
          </div>
          <div>
            <label className="label">Slaptažodis (min. 6 simboliai)</label>
            <input className="input" type="text" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" required />
          </div>
          <div>
            <label className="label">Rolė</label>
            <select className="input" value={role} onChange={(e) => setRole(e.target.value as "worker" | "admin")}>
              <option value="worker">Darbuotojas (koreguoja likučius, skenuoja)</option>
              <option value="admin">Administratorius (viskas)</option>
            </select>
          </div>
          <button className="btn btn-primary w-full" disabled={busy}>
            Sukurti paskyrą
          </button>
        </form>
      </section>

      <section className="card p-5 lg:col-span-3">
        <h2 className="mb-4 text-base font-extrabold text-slate-900">👥 Vartotojai ({users.length})</h2>
        <ul className="divide-y divide-slate-100">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 py-3">
              <Avatar name={u.displayName} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-slate-900">
                  {u.displayName} {u.id === meId && <span className="text-xs font-semibold text-slate-400">(jūs)</span>}
                </p>
                <p className="truncate text-xs text-slate-500">
                  @{u.username} · sukurta {fmtDate(u.createdAt)}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${u.role === "admin" ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-600"}`}>
                {u.role === "admin" ? "Admin" : "Darbuotojas"}
              </span>
              {u.id !== meId && (
                <div className="flex gap-1.5">
                  <button className="btn btn-soft btn-sm" onClick={() => { setReset(u); setNewPw(""); }} title="Naujas slaptažodis">
                    🔑
                  </button>
                  <button className="btn btn-soft btn-sm hover:!bg-red-100" onClick={() => setDel(u)} title="Ištrinti">
                    🗑️
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <ConfirmModal
        open={!!del}
        danger
        title="Ištrinti vartotoją?"
        confirmLabel="Ištrinti"
        message={<>Vartotojas <b>{del?.displayName}</b> bus pašalintas ir nebegalės prisijungti. Jo atlikti veiksmai istorijoje liks.</>}
        onClose={() => setDel(null)}
        onConfirm={async () => {
          if (!del) return;
          try {
            await api(`/api/users/${del.id}`, "DELETE");
            toast("Vartotojas ištrintas");
            setDel(null);
            router.refresh();
          } catch (e) {
            toast(e instanceof Error ? e.message : "Klaida", "err");
          }
        }}
      />

      <Modal
        open={!!reset}
        onClose={() => setReset(null)}
        title={`🔑 Naujas slaptažodis: ${reset?.displayName ?? ""}`}
        size="sm"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setReset(null)}>
              Atšaukti
            </button>
            <button
              className="btn btn-primary"
              disabled={newPw.length < 6}
              onClick={async () => {
                if (!reset) return;
                try {
                  await api(`/api/users/${reset.id}`, "PATCH", { password: newPw });
                  toast("Slaptažodis pakeistas");
                  setReset(null);
                } catch (e) {
                  toast(e instanceof Error ? e.message : "Klaida", "err");
                }
              }}
            >
              Išsaugoti
            </button>
          </>
        }
      >
        <label className="label">Naujas slaptažodis (min. 6 simboliai)</label>
        <input className="input" value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="off" />
      </Modal>
    </div>
  );
}
