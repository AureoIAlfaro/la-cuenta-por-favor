"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ThemeToggle from "@/components/theme-toggle";
import { pct, qrExpired, raised, remaining } from "@/lib/bill-utils";
import type { Bill } from "@/lib/types";

function money(n: number) {
  return "$" + n.toLocaleString("es-MX", { maximumFractionDigits: 2 });
}
function mmss(s: number) {
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return `${m}:${String(ss).padStart(2, "0")}`;
}
function statusBadge(bill: Bill) {
  if (bill.status === "paid") return <span className="badge paid">Saldada ✓</span>;
  if (bill.status === "closed") return <span className="badge closed">Cerrada</span>;
  return <span className="badge open">Abierta</span>;
}

export default function CajaPage() {
  const [bill, setBill] = useState<Bill | null>(null);
  const [table, setTable] = useState("5");
  const [total, setTotal] = useState("240");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (id: string) => {
    try {
      const r = await fetch(`/api/bills/${id}`, { cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        setBill(j.bill);
      }
    } catch {
      /* error de red: reintenta en el siguiente tick */
    }
  }, []);

  useEffect(() => {
    if (!bill) return;
    const t = setInterval(() => load(bill.id), 2000);
    return () => clearInterval(t);
  }, [bill?.id, load]);

  async function createBillAction() {
    setBusy(true);
    setErr(null);
    setNotice(null);
    try {
      const r = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table, total: Number(total) }),
      });
      const j = await r.json();
      if (!j.bill) throw new Error(j.error || "No se pudo crear la cuenta");
      setBill(j.bill);
      if (j.qrError)
        setNotice("Cuenta creada, pero el QR falló: " + j.qrError + " — usa «Reabrir QR».");
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function act(path: string) {
    if (!bill) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/bills/${bill.id}/${path}`, { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Error");
      setBill(j.bill);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function closeBill() {
    if (!bill) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/bills/${bill.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close" }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Error");
      setBill(j.bill);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  function copy(url: string) {
    if (navigator.clipboard) navigator.clipboard.writeText(url);
  }

  const rRaised = bill ? raised(bill) : 0;
  const rRemaining = bill ? remaining(bill) : 0;
  const rPct = bill ? pct(bill) : 0;
  const expired = bill ? qrExpired(bill) : false;
  const leftSec = bill?.qr
    ? Math.max(0, bill.qr.expiresAt - Math.floor(Date.now() / 1000))
    : 0;

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">
          <div className="logo">🧾</div>
          <div>
            <h1>La Cuenta Por Favor — Caja</h1>
            <p>Crea la cuenta de la mesa y vigila los pagos en vivo</p>
          </div>
        </div>
        <div className="header-actions">
          <ThemeToggle />
          <Link href="/" className="badge demo" style={{ textDecoration: "none" }}>
            ← Inicio
          </Link>
        </div>
      </header>

      {err && <div className="notice err">⚠️ {err}</div>}
      {notice && <div className="notice warn">{notice}</div>}

      {!bill ? (
        <div className="card" style={{ maxWidth: 460, margin: "30px auto" }}>
          <div className="head">
            <h2>🍽️ Nueva cuenta</h2>
          </div>
          <div className="body">
            <div className="field">
              <label>Mesa</label>
              <input value={table} onChange={(e) => setTable(e.target.value)} placeholder="Ej. 5" />
            </div>
            <div className="field">
              <label>Total de la cuenta (MXN)</label>
              <input
                type="number"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
              />
            </div>
            <button className="btn gift" disabled={busy} onClick={createBillAction}>
              {busy ? "Creando…" : "Crear cuenta + QR CoDi"}
            </button>
            <div className="notice info" style={{ marginTop: 14 }}>
              Se genera un QR CoDi <b>abierto</b> (amount 0): cada comensal aporta lo suyo y el QR
              admite varios pagos hasta expirar.
            </div>
          </div>
        </div>
      ) : (
        <div className="grid2">
          <div>
            <div className="card">
              <div className="head">
                <h2>🪑 Mesa {bill.table}</h2>
                {statusBadge(bill)}
              </div>
              <div className="body">
                <div className="prog-label">
                  <span className="raised">{money(rRaised)} recibidos</span>
                  <span className="goal">
                    faltan {money(rRemaining)} · {rPct}%
                  </span>
                </div>
                <div className={"progress" + (rPct >= 100 ? " full" : "")}>
                  <div className="bar" style={{ width: rPct + "%" }} />
                </div>

                {bill.status === "paid" && (
                  <div className="notice ok" style={{ marginTop: 14 }}>
                    ✅ Cuenta saldada: {money(rRaised)} de {money(bill.total)}.
                  </div>
                )}
                {bill.status === "closed" && (
                  <div className="notice info" style={{ marginTop: 14 }}>
                    Cuenta cerrada por caja.
                  </div>
                )}

                <div className="center" style={{ marginTop: 16 }}>
                  {bill.qr && !expired && bill.status !== "closed" ? (
                    <>
                      <div className="qr-frame">
                        {bill.qr.qrImage ? (
                          <img
                            src={`data:image/png;base64,${bill.qr.qrImage}`}
                            alt="QR CoDi de la cuenta"
                          />
                        ) : (
                          <div className="ph">QR sin imagen</div>
                        )}
                      </div>
                      <div className="countdown">⏳ QR válido {mmss(leftSec)}</div>
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>
                        QR abierto: cada comensal escribe el monto que aporta. Admite N pagos.
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="countdown expired">⌛ QR expirado</div>
                      <div>
                        <button
                          className="btn ghost small"
                          disabled={busy || bill.status === "closed"}
                          onClick={() => act("qr")}
                        >
                          🔄 Reabrir QR
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="head">
                <h2>💳 Link de pago (tarjeta)</h2>
              </div>
              <div className="body">
                {bill.link ? (
                  <div className="linkbox">
                    <code>{bill.link.url}</code>
                    <button aria-label="Copiar link de pago" onClick={() => copy(bill.link!.url)}>copiar</button>
                  </div>
                ) : (
                  <div className="notice info">
                    Para quien no tiene app bancaria: genera un link por el saldo restante (
                    {money(rRemaining)}).
                  </div>
                )}
                <button
                  className="btn ghost block"
                  disabled={busy || rRemaining <= 0 || bill.status === "closed"}
                  onClick={() => act("link")}
                >
                  {bill.link ? "🔄 Actualizar link por el saldo" : "Generar link por el saldo"}
                </button>
              </div>
            </div>
          </div>

          <aside>
            <div className="card">
              <div className="head">
                <h2>🧾 Resumen</h2>
              </div>
              <div className="body">
                <div className="totrow">
                  <span className="k">Total</span>
                  <span className="v">{money(bill.total)}</span>
                </div>
                <div className="totrow">
                  <span className="k">Recibido</span>
                  <span className="v">{money(rRaised)}</span>
                </div>
                <div className="totrow total">
                  <span className="k">Saldo</span>
                  <span className="v">{money(rRemaining)}</span>
                </div>
                <div className="totrow">
                  <span className="k">Aportaciones</span>
                  <span className="v">{bill.contributions.length}</span>
                </div>
                <div className="btnrow">
                  <Link href={`/mesa/${bill.id}`} className="btn primary">
                    📱 Ver vista del cliente
                  </Link>
                  {bill.status === "open" && rPct >= 100 && (
                    <button className="btn success" disabled={busy} onClick={closeBill}>
                      Cerrar cuenta
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="head">
                <h2>🔔 Aportaciones en vivo</h2>
              </div>
              <div className="body">
                {bill.contributions.length === 0 ? (
                  <div className="empty">
                    Esperando la primera aportación…
                    <br />
                    Escanea el QR con tu app bancaria.
                  </div>
                ) : (
                  bill.contributions
                    .slice()
                    .reverse()
                    .map((c) => (
                      <div className="contrib" key={c.transactionId}>
                        <span className="who">
                          <span
                            className={"src " + (c.source === "codi" ? "codit" : "cardt")}
                          >
                            {c.source === "codi" ? "CoDi" : "Tarjeta"}
                          </span>
                          {c.payerHint ?? "comensal"}
                        </span>
                        <span className="amt">+{money(c.amount)}</span>
                      </div>
                    ))
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      <footer>
        La Cuenta Por Favor — demo del Hackatón México. Webhooks reales vía{" "}
        <code>/api/webhooks/pey</code> con firma Standard Webhooks e idempotencia por{" "}
        <code>transactionId</code>.
      </footer>
    </div>
  );
}
