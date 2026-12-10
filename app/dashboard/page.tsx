"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ThemeToggle from "@/components/theme-toggle";
import Bunting from "@/components/bunting";
import { BanknoteIcon, HistoryIcon, PlusIcon, ReceiptIcon, TrashIcon } from "@/components/icons";
import { money, raised, tipPaid } from "@/lib/bill-utils";
import type { Bill, Expense } from "@/lib/types";

function dayOf(ts: number) {
  return new Date(ts * 1000).toLocaleDateString("es-MX", { day: "2-digit", month: "short" });
}

export default function DashboardPage() {
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // Formulario de gasto nuevo.
  const [concept, setConcept] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(""); // "" = hoy
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [rb, re] = await Promise.all([
        fetch("/api/bills", { cache: "no-store" }),
        fetch("/api/expenses", { cache: "no-store" }),
      ]);
      if (rb.ok) setBills((await rb.json()).bills ?? []);
      if (re.ok) setExpenses((await re.json()).expenses ?? []);
    } catch {
      /* reintenta en el siguiente tick */
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 5000);
    return () => clearInterval(t);
  }, [load]);

  async function addGasto() {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const body: any = { concept, amount: Number(amount) };
      if (date) {
        // Mediodía local para que el día no se corra por la zona horaria.
        const [y, m, d] = date.split("-").map(Number);
        body.date = Math.floor(new Date(y, m - 1, d, 12).getTime() / 1000);
      }
      const r = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error || "No se pudo registrar el gasto");
      }
      setConcept("");
      setAmount("");
      setDate("");
      await load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function delGasto(e: Expense) {
    if (!confirm(`¿Borrar el gasto "${e.concept}" (${money(e.amount)})?`)) return;
    setErr(null);
    try {
      const r = await fetch(`/api/expenses/${e.id}`, { method: "DELETE" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error || "No se pudo borrar");
      }
      await load();
    } catch (ex: any) {
      setErr(ex.message);
    }
  }

  const loaded = bills !== null && expenses !== null;
  const cobrado = loaded ? +bills!.reduce((s, b) => s + raised(b), 0).toFixed(2) : 0;
  const vendido = loaded ? +bills!.reduce((s, b) => s + b.total, 0).toFixed(2) : 0;
  const propinas = loaded ? +bills!.reduce((s, b) => s + tipPaid(b), 0).toFixed(2) : 0;
  const gastos = loaded ? +expenses!.reduce((s, e) => s + e.amount, 0).toFixed(2) : 0;
  const utilidad = +(cobrado - gastos).toFixed(2);

  return (
    <>
      <Bunting />
      <main className="wrap">
        <header className="top">
          <div className="brand">
            <div className="logo">
              <BanknoteIcon size={24} />
            </div>
            <div>
              <h1>Dashboard del negocio</h1>
              <p>Lo que entró por las cuentas, lo que se gastó y cuánto quedó — en un solo vistazo</p>
            </div>
          </div>
          <div className="header-actions">
            <ThemeToggle />
            <Link href="/historial" className="badge demo" style={{ textDecoration: "none" }}>
              <HistoryIcon size={13} /> Historial
            </Link>
            <Link href="/caja" className="badge demo" style={{ textDecoration: "none" }}>
              ← Caja
            </Link>
          </div>
        </header>

        {err ? (
          <div className="notice err" style={{ marginBottom: 14 }}>
            {err}
          </div>
        ) : null}

        {!loaded ? (
          <div className="empty" style={{ paddingTop: 40 }}>
            Cargando el dashboard…
          </div>
        ) : (
          <>
            <div className="hist-stats">
              <div className="card hist-stat">
                <span>Vendido en cuentas</span>
                <b>{money(vendido)}</b>
              </div>
              <div className="card hist-stat">
                <span>Cobrado (CoDi + tarjeta + efectivo)</span>
                <b style={{ color: "var(--success-ink)" }}>{money(cobrado)}</b>
              </div>
              <div className="card hist-stat">
                <span>Propinas</span>
                <b style={{ color: "var(--primary-ink)" }}>{money(propinas)}</b>
              </div>
              <div className="card hist-stat">
                <span>Gastos registrados</span>
                <b style={{ color: "var(--danger-ink)" }}>{money(gastos)}</b>
              </div>
            </div>

            <div
              className="card"
              style={{
                marginBottom: 18,
                border: "2px solid " + (utilidad >= 0 ? "var(--success-line)" : "var(--danger-line)"),
              }}
            >
              <div
                className="body"
                style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}
              >
                <div>
                  <div style={{ fontSize: 13, color: "var(--muted)" }}>
                    Utilidad neta — cobrado menos gastos
                  </div>
                  <div
                    style={{
                      fontFamily: "var(--font-display)",
                      fontSize: 30,
                      fontWeight: 700,
                      fontVariantNumeric: "tabular-nums",
                      color: utilidad >= 0 ? "var(--success-ink)" : "var(--danger-ink)",
                    }}
                  >
                    {money(utilidad)}
                  </div>
                </div>
                <p className="hint" style={{ margin: 0, maxWidth: 380 }}>
                  Los cobros entran sin comisiones directos a la CLABE del restaurante; aquí solo se
                  descuenta lo que el dueño anota como gasto.
                </p>
              </div>
            </div>

            <div className="card">
              <div className="head">
                <h2>
                  <ReceiptIcon size={17} /> Registrar un gasto
                </h2>
              </div>
              <div className="body">
                <div className="editor-row" style={{ flexWrap: "wrap" }}>
                  <input
                    aria-label="Concepto del gasto"
                    value={concept}
                    placeholder="¿En qué se gastó? (mercancía, gas, servicio…)"
                    style={{ flex: "1 1 200px" }}
                    onChange={(e) => setConcept(e.target.value)}
                  />
                  <input
                    aria-label="Monto del gasto"
                    value={amount}
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="$ monto"
                    className="amount"
                    onChange={(e) => setAmount(e.target.value)}
                  />
                  <input
                    aria-label="Fecha del gasto (opcional, hoy por defecto)"
                    value={date}
                    type="date"
                    onChange={(e) => setDate(e.target.value)}
                  />
                  <button
                    className="btn gift small"
                    disabled={busy || !concept.trim() || !(Number(amount) > 0)}
                    onClick={addGasto}
                  >
                    <PlusIcon size={15} /> Registrar
                  </button>
                </div>
                <p className="hint" style={{ margin: "8px 0 0" }}>
                  Anotación manual del dueño: mercancía, servicios y otros egresos. No pasa por Pey ni
                  por CoDi — solo para saber cuánto quedó de verdad.
                </p>
              </div>
            </div>

            <div className="card" style={{ marginTop: 18 }}>
              <div className="head">
                <h2>
                  <BanknoteIcon size={17} /> Gastos registrados
                </h2>
              </div>
              <div className="body" style={{ overflowX: "auto" }}>
                {expenses!.length === 0 ? (
                  <div className="empty">Aún no hay gastos anotados.</div>
                ) : (
                  <table className="hist-table">
                    <thead>
                      <tr>
                        <th>Cuándo</th>
                        <th>Concepto</th>
                        <th className="num">Monto</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenses!.map((e) => (
                        <tr key={e.id}>
                          <td>{dayOf(e.date)}</td>
                          <td>{e.concept}</td>
                          <td className="num" style={{ color: "var(--danger-ink)" }}>
                            −{money(e.amount)}
                          </td>
                          <td className="num">
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Borrar el gasto ${e.concept}`}
                              title="Borrar gasto"
                              onClick={() => delGasto(e)}
                            >
                              <TrashIcon size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        )}

        <footer>
          Dashboard del negocio: resumen de cuentas + gastos anotados a mano. Las cuentas detalladas
          viven en el historial.
        </footer>
      </main>
    </>
  );
}