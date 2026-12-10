"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ThemeToggle from "@/components/theme-toggle";
import Bunting from "@/components/bunting";
import { AlertIcon, BanknoteIcon, DownloadIcon, HistoryIcon, PrinterIcon, ReceiptIcon, TrashIcon } from "@/components/icons";
import { money, raised, tipPaid } from "@/lib/bill-utils";
import type { Bill } from "@/lib/types";

function stamp(ts: number) {
  return new Date(ts * 1000).toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Desglose de aportaciones por medio de pago. */
function bySource(bill: Bill) {
  const out = { codi: 0, card: 0, cash: 0 };
  for (const c of bill.contributions) out[c.source] += c.amount;
  return out;
}

/** Exporta el historial a CSV (se genera en el navegador, sin servidor). */
function exportCsv(rows: Bill[]) {
  const head = [
    "cuenta",
    "mesa",
    "estado",
    "apertura",
    "cierre",
    "total",
    "recaudado",
    "codi",
    "tarjeta",
    "efectivo",
    "propina",
    "num_pagos",
  ];
  const fmt = (ts: number) => new Date(ts * 1000).toISOString();
  const lines = rows.map((b) => {
    const s = bySource(b);
    return [
      b.id,
      b.table,
      b.status,
      fmt(b.createdAt),
      b.closedAt ? fmt(b.closedAt) : "",
      b.total.toFixed(2),
      raised(b).toFixed(2),
      s.codi.toFixed(2),
      s.card.toFixed(2),
      s.cash.toFixed(2),
      tipPaid(b).toFixed(2),
      String(b.contributions.length),
    ];
  });
  const csv = [head, ...lines]
    .map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `historial-la-cuenta-por-favor-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function HistorialPage() {
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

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

  /** Borra una cuenta del historial (contribuciones incluidas). */
  async function delCuenta(b: Bill) {
    if (
      !confirm(
        `¿Borrar la cuenta de la Mesa ${b.table} definitivamente?\n\nSe elimina del historial junto con sus aportaciones. No se puede deshacer.`
      )
    )
      return;
    setErr(null);
    try {
      const r = await fetch(`/api/bills/${b.id}`, { method: "DELETE" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error || "No se pudo borrar");
      }
      await load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 5000);
    return () => clearInterval(t);
  }, [load]);

  const cerradas = (bills ?? []).filter((b) => b.status !== "open");
  const ventas = +cerradas.reduce((s, b) => s + b.total, 0).toFixed(2);
  const cobrado = +cerradas.reduce((s, b) => s + raised(b), 0).toFixed(2);
  const propinas = +cerradas.reduce((s, b) => s + tipPaid(b), 0).toFixed(2);
  const pagos = cerradas.reduce((s, b) => s + b.contributions.length, 0);

  return (
    <>
      <Bunting />
      <main className="wrap">
        <header className="top">
          <div className="brand">
            <div className="logo">
              <HistoryIcon size={24} />
            </div>
            <div>
              <h1>Historial del negocio</h1>
              <p>Cuentas saldadas y cerradas: cuánto se vendió, cuánto se cobró y cómo se pagó</p>
            </div>
          </div>
          <div className="header-actions">
            <ThemeToggle />
            <Link href="/dashboard" className="badge demo" style={{ textDecoration: "none" }}>
              <BanknoteIcon size={13} /> Dashboard
            </Link>
            <Link href="/caja" className="badge demo" style={{ textDecoration: "none" }}>
              ← Caja
            </Link>
          </div>
        </header>

        {err ? (
          <div className="notice err" style={{ marginBottom: 14 }}>
            <AlertIcon size={16} /> {err}
          </div>
        ) : null}

        {bills === null ? (
          <div className="empty" style={{ paddingTop: 40 }}>
            Cargando historial…
          </div>
        ) : cerradas.length === 0 ? (
          <div className="empty" style={{ paddingTop: 40 }}>
            Aún no hay cuentas cerradas. Aquí aparecerán las mesas a mesure que se salden.
          </div>
        ) : (
          <>
            <div className="hist-stats">
              <div className="card hist-stat">
                <span>Cuentas cerradas</span>
                <b>{cerradas.length}</b>
              </div>
              <div className="card hist-stat">
                <span>Vendido</span>
                <b>{money(ventas)}</b>
              </div>
              <div className="card hist-stat">
                <span>Cobrado</span>
                <b style={{ color: "var(--success-ink)" }}>{money(cobrado)}</b>
              </div>
              <div className="card hist-stat">
                <span>Propinas · {pagos} pagos</span>
                <b style={{ color: "var(--primary-ink)" }}>{money(propinas)}</b>
              </div>
            </div>

            <div className="card">
              <div
                className="head"
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}
              >
                <h2>
                  <ReceiptIcon size={17} /> Cuentas
                </h2>
                <button className="btn ghost small" onClick={() => exportCsv(cerradas)}>
                  <DownloadIcon size={15} /> Exportar CSV
                </button>
              </div>
              <div className="body" style={{ overflowX: "auto" }}>
                <table className="hist-table">
                  <thead>
                    <tr>
                      <th>Cuándo</th>
                      <th>Mesa</th>
                      <th>Estado</th>
                      <th className="num">Total</th>
                      <th className="num">Recaudado</th>
                      <th>Cómo pagó</th>
                      <th className="num">Propina</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {cerradas.map((b) => {
                      const s = bySource(b);
                      return (
                        <tr key={b.id}>
                          <td>{stamp(b.closedAt ?? b.createdAt)}</td>
                          <td>
                            <b>{b.table}</b>
                          </td>
                          <td>
                            <span className={"badge " + (b.status === "paid" ? "paid" : "closed")}>
                              {b.status === "paid" ? "Saldada" : "Cerrada"}
                            </span>
                          </td>
                          <td className="num">{money(b.total)}</td>
                          <td className="num">{money(raised(b))}</td>
                          <td>
                            <div className="hist-methods">
                              {s.codi > 0 && <span className="src codit">CoDi {money(s.codi)}</span>}
                              {s.card > 0 && <span className="src cardt">Tarjeta {money(s.card)}</span>}
                              {s.cash > 0 && <span className="src casht">Efectivo {money(s.cash)}</span>}
                              {b.contributions.length === 0 && <span className="mut">sin pagos</span>}
                            </div>
                          </td>
                          <td className="num">{tipPaid(b) > 0 ? money(tipPaid(b)) : "—"}</td>
                          <td className="num">
                            <Link
                              href={`/caja/${b.id}`}
                              className="icon-btn"
                              aria-label={`Ver la cuenta de la mesa ${b.table}`}
                              title="Ver cuenta"
                            >
                              <ReceiptIcon size={14} />
                            </Link>{" "}
                            <Link
                              href={`/caja/${b.id}/recibo`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="icon-btn"
                              aria-label={`Imprimir recibo de la mesa ${b.table}`}
                              title="Imprimir recibo"
                            >
                              <PrinterIcon size={14} />
                            </Link>{" "}
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Borrar la cuenta de la mesa ${b.table} del historial`}
                              title="Borrar del historial"
                              onClick={() => delCuenta(b)}
                            >
                              <TrashIcon size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        <footer>
          El historial conserva las cuentas archivadas al reiniciar cada mesa. Al reiniciar una mesa se
          archiva su cuenta y se abre una nueva con QR fresco.
        </footer>
      </main>
    </>
  );
}