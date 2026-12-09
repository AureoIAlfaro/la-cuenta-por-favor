"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import ThemeToggle from "@/components/theme-toggle";
import Bunting from "@/components/bunting";
import PapelCorners from "@/components/papel-frame";
import {
  AlertIcon,
  CheckIcon,
  ClockIcon,
  HistoryIcon,
  PlusIcon,
  ReceiptIcon,
  TrashIcon,
  UsersIcon,
  UtensilsIcon,
} from "@/components/icons";
import { money, pct, raised } from "@/lib/bill-utils";
import type { Bill } from "@/lib/types";

function statusBadge(bill: Bill) {
  if (bill.status === "paid") return <span className="badge paid">Saldada <CheckIcon size={12} /></span>;
  if (bill.status === "closed") return <span className="badge closed">Cerrada</span>;
  return <span className="badge open">Abierta</span>;
}
function timeAgo(ts: number) {
  const s = Math.max(0, Math.floor(Date.now() / 1000) - ts);
  if (s < 60) return "hace instantes";
  const m = Math.floor(s / 60);
  if (m < 60) return `hace ${m} min`;
  return `hace ${Math.floor(m / 60)} h`;
}

export default function MesasPage() {
  const router = useRouter();
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/bills", { cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        setBills(j.bills ?? []);
      }
    } catch {
      /* reintenta en el siguiente tick */
    }
  }, []);

  useEffect(() => {
    load();
    // Pausa el refresco con la pestaña oculta y sincroniza al volver.
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 4000);
    const onVis = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  async function createMesa(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setNotice(null);
    try {
      const r = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table: name.trim() }),
      });
      const j = await r.json();
      if (!j.bill) throw new Error(j.error || "No se pudo crear la mesa");
      if (j.qrError) setNotice("Mesa creada, pero el QR falló: " + j.qrError + " — reábrelo desde el detalle.");
      router.push(`/caja/${j.bill.id}`);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  const activas = (bills ?? []).filter((b) => b.status !== "closed");
  const cerradas = (bills ?? []).filter((b) => b.status === "closed");

  async function delMesa(b: Bill) {
    if (!confirm(`¿Borrar la Mesa ${b.table} definitivamente?\n\nSe elimina la cuenta y sus aportaciones.`)) return;
    try {
      const r = await fetch(`/api/bills/${b.id}`, { method: "DELETE" });
      if (!r.ok) throw new Error("No se pudo borrar");
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <>
      <Bunting />
      <main className="wrap">
      <header className="top">
        <div className="brand">
          <div className="logo">
            <ReceiptIcon size={24} />
          </div>
          <div>
            <h1>La Cuenta Por Favor — Caja</h1>
            <p>Tus mesas del servicio: abre una, anota lo que consumió cada quien y cobra con CoDi</p>
          </div>
        </div>
        <div className="header-actions">
          <ThemeToggle />
          <Link href="/historial" className="badge demo" style={{ textDecoration: "none" }}>
            <HistoryIcon size={13} /> Historial
          </Link>
          <Link href="/" className="badge demo" style={{ textDecoration: "none" }}>
            ← Inicio
          </Link>
        </div>
      </header>

      {err && (
        <div className="notice err">
          <AlertIcon size={16} /> {err}
        </div>
      )}
      {notice && <div className="notice warn">{notice}</div>}

      <form className="card new-mesa" onSubmit={createMesa}>
        <div className="body row">
          <input
            aria-label="Nombre o número de la mesa"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Mesa 5"
            maxLength={12}
            required
          />
          <button className="btn gift" disabled={busy || !name.trim()} type="submit">
            {busy ? "Abriendo…" : <><PlusIcon size={16} /> Abrir mesa</>}
          </button>
        </div>
      </form>

      {bills === null ? (
        <div className="empty" style={{ paddingTop: 40 }}>
          Cargando mesas…
        </div>
      ) : activas.length === 0 && cerradas.length === 0 ? (
        <div className="empty" style={{ paddingTop: 40 }}>
          Aún no hay mesas. Abre la primera
        </div>
      ) : (
        <>
          <div className="mesas-grid">
            {activas.map((b, i) => {
              const rRaised = raised(b);
              const rPct = pct(b);
              return (
                <div className={"card mesa-card frame-" + (i % 5)} key={b.id}>
                  <PapelCorners />
                  <Link href={`/caja/${b.id}`} className="mesa-link" aria-label={`Abrir ${b.table}`}>
                    <div className="head">
                      <h2>
                        <UtensilsIcon size={16} /> <span className="t-name">{b.table}</span>
                      </h2>
                      {statusBadge(b)}
                    </div>
                    <div className="body">
                      <div className="prog-label">
                        <span className={"raised" + (rRaised > 0 ? "" : " zero")}>{money(rRaised)}</span>
                        <span className="goal">
                          {b.total > 0 ? `de ${money(b.total)} · ${rPct}%` : "sin total aún"}
                        </span>
                      </div>
                      <div className={"progress" + (rPct >= 100 && b.total > 0 ? " full" : "")}>
                        <div className="bar" style={{ width: (b.total > 0 ? rPct : 0) + "%" }} />
                      </div>
                      <div className="mesa-meta">
                        <span>
                          <UsersIcon size={14} /> {b.people.length}{" "}
                          {b.people.length === 1 ? "comensal" : "comensales"}
                        </span>
                        <span>
                          <ReceiptIcon size={14} /> {b.contributions.length} pagos
                        </span>
                        <span>
                          <ClockIcon size={14} /> {timeAgo(b.createdAt)}
                        </span>
                      </div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    className="icon-btn mesa-del"
                    aria-label={`Borrar ${b.table}`}
                    onClick={() => delMesa(b)}
                  >
                    <TrashIcon size={15} />
                  </button>
                </div>
              );
            })}
          </div>

          {cerradas.length > 0 && (
            <>
              <h3 className="section-title">Cerradas</h3>
              <div className="mesas-grid dim">
                {cerradas.map((b, i) => (
                  <div className={"card mesa-card frame-" + (i % 5)} key={b.id}>
                    <PapelCorners />
                    <Link href={`/caja/${b.id}`} className="mesa-link" aria-label={`Abrir ${b.table}`}>
                      <div className="head">
                        <h2>
                          <UtensilsIcon size={16} /> <span className="t-name">{b.table}</span>
                        </h2>
                        {statusBadge(b)}
                      </div>
                      <div className="body">
                        <div className="mesa-meta">
                          <span>{money(raised(b))} recibidos</span>
                          <span>{b.contributions.length} pagos</span>
                        </div>
                      </div>
                    </Link>
                    <button
                      type="button"
                      className="icon-btn mesa-del"
                      aria-label={`Borrar ${b.table}`}
                      onClick={() => delMesa(b)}
                    >
                      <TrashIcon size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <footer>
        Cada mesa tiene su QR CoDi abierto y su link de tarjeta. Las aportaciones llegan por webhook en
        vivo con idempotencia por <code>transactionId</code>.
      </footer>
      </main>
    </>
  );
}
