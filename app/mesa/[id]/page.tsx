"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import ThemeToggle from "@/components/theme-toggle";
import Bunting from "@/components/bunting";
import PapelCorners from "@/components/papel-frame";
import {
  AlertIcon,
  BellIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  CreditCardIcon,
  HelpIcon,
  ReceiptIcon,
  UtensilsIcon,
} from "@/components/icons";
import { lineTotal, money, pct, qrExpired, qtyOf, raised, remaining, tipPaid } from "@/lib/bill-utils";
import type { Bill, MesaItem } from "@/lib/types";

export default function MesaPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [bill, setBill] = useState<Bill | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Propina que el cliente agrega al pagar con tarjeta (0 = sin propina).
  const [tipPct, setTipPct] = useState(0);

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const r = await fetch(`/api/bills/${id}`, { cache: "no-store" });
        if (r.status === 404) {
          if (!stop) setNotFound(true);
          return;
        }
        if (r.ok) {
          const j = await r.json();
          if (!stop) {
            setBill(j.bill);
            setNotFound(false);
          }
        }
      } catch {
        /* reintenta */
      }
    }
    load();
    // Pausa el refresco con la pestaña oculta y sincroniza al volver.
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 2000);
    const onVis = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [id]);

  async function genLink(tip: number) {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/bills/${id}/link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tip }),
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

  if (notFound) {
    return (
      <main className="wrap">
        <div className="card" style={{ maxWidth: 460, margin: "40px auto" }}>
          <div className="body center">
            <HelpIcon size={40} style={{ color: "var(--muted)" }} />
            <p>Cuenta no encontrada. Pide al mesero la liga de tu mesa.</p>
            <Link href="/" className="btn ghost">
              Ir al inicio
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!bill) {
    return (
      <main className="wrap center" style={{ paddingTop: 60 }}>
        <p>Cargando la cuenta…</p>
      </main>
    );
  }

  const rRaised = raised(bill);
  const rRemaining = remaining(bill);
  const rPct = pct(bill);
  const expired = qrExpired(bill);
  const tipAmount = tipPct > 0 ? +((rRemaining * tipPct) / 100).toFixed(2) : 0;
  const fecha = new Date(bill.createdAt * 1000).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Pedidos agrupados por comensal (los que no tienen dueño van a "Mesa").
  const items = bill.items ?? [];
  const byPerson = new Map<string, MesaItem[]>();
  for (const it of items) {
    const k = it.person?.trim() || "Mesa";
    byPerson.set(k, [...(byPerson.get(k) ?? []), it]);
  }
  const guestNames = (bill.people ?? []).map((p) => p.name.trim()).filter(Boolean);
  const blocks = [...new Set([...guestNames, ...byPerson.keys()])];
  const amountOf = (name: string) =>
    (bill.people ?? []).find((p) => p.name.trim() === name)?.amount ?? 0;

  return (
    <>
      <Bunting />
      <main className="wrap" style={{ maxWidth: 680 }}>
      <header className="top">
        <div className="brand">
          <div className="logo">
            <ReceiptIcon size={24} />
          </div>
          <div>
            <h1>La Cuenta Por Favor</h1>
            <p>Mesa {bill.table} · cuenta compartida</p>
          </div>
        </div>
        <div className="header-actions">
          <ThemeToggle />
          <Link href={`/caja/${id}`} className="badge demo" style={{ textDecoration: "none" }}>
            Soy mesero →
          </Link>
        </div>
      </header>

      {err && (
        <div className="notice err">
          <AlertIcon size={16} /> {err}
        </div>
      )}

      {bill.status === "paid" && (
        <div className="ticket">
          <div className="big">
            <CheckCircleIcon size={44} />
          </div>
          <h4>¡Cuenta saldada!</h4>
          <div className="det">
            {money(rRaised)} de {money(bill.total)} · {bill.contributions.length} aportaciones
            <br />
            Gracias por su visita — que la lleven buena.
          </div>
        </div>
      )}

      {/* ---- formato de papel "Mi Pedido" ---- */}
      <div className="order-sheet papel-sheet frame-0">
        <PapelCorners />
        <h2 className="os-title">Mi Pedido</h2>
        <div className="os-meta">
          Cliente: <b>Mesa {bill.table}</b> · {fecha}
        </div>
        <div className="os-meta">Cuenta compartida — cada quien aporta lo suyo</div>

        <div style={{ marginTop: 16 }}>
          <div className="prog-label">
            <span className={"raised" + (rRaised > 0 ? "" : " zero")}>{money(rRaised)} aportados</span>
            <span className="goal">
              {bill.total > 0 ? `faltan ${money(rRemaining)} · ${rPct}%` : "esperando el total de la mesa"}
            </span>
          </div>
          <div className={"progress" + (rPct >= 100 && bill.total > 0 ? " full" : "")}>
            <div className="bar" style={{ width: (bill.total > 0 ? rPct : 0) + "%" }} />
          </div>
        </div>

        {blocks.map((name) => {
          const theirs = byPerson.get(name) ?? [];
          const sub = +theirs.reduce((s, i) => s + lineTotal(i), 0).toFixed(2);
          const account = amountOf(name);
          return (
            <div className="guest-block" key={name}>
              <div className="guest-name">
                <span>{name === "Mesa" ? <><UtensilsIcon size={15} /> Para la mesa</> : name}</span>
                {name !== "Mesa" && (
                  <span className="g-account">su cuenta: {money(account)}</span>
                )}
              </div>
              {theirs.length > 0 ? (
                <table className="os-table">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th>Cant</th>
                      <th>Unitario</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {theirs.map((it, i) => (
                      <tr key={i}>
                        <td>
                          {it.name}
                          {it.delivered ? (
                            <span className="served-tag">
                              <CheckIcon size={11} /> entregado
                            </span>
                          ) : null}
                        </td>
                        <td className="num">{qtyOf(it)}</td>
                        <td className="num">{money(it.price)}</td>
                        <td className="num">{money(lineTotal(it))}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3}>Subtotal</td>
                      <td>{money(sub)}</td>
                    </tr>
                  </tfoot>
                </table>
              ) : (
                <div className="os-empty">
                  {name === "Mesa"
                    ? "Aún no hay pedidos registrados para la mesa."
                    : "Sin pedidos registrados — aporta lo que quieras con CoDi."}
                </div>
              )}
            </div>
          );
        })}

        {blocks.length === 0 && (
          <div className="os-empty" style={{ marginTop: 14 }}>
            El mesero aún no registra a los comensales. Mientras tanto, escanea el QR y aporta lo tuyo.
          </div>
        )}

        {bill.total > 0 && (
          <div className="os-totals">
            <div>
              <span>Total de la mesa</span>
              <b>{money(bill.total)}</b>
            </div>
            <div>
              <span>Recibido</span>
              <b className="ok">{money(rRaised)}</b>
            </div>
            <div>
              <span>Faltan</span>
              <b className={rRemaining > 0 ? "pend" : "ok"}>{money(rRemaining)}</b>
            </div>
          </div>
        )}

        {bill.status === "open" && (
          <div className="center" style={{ marginTop: 18 }}>
            {bill.qr && !expired ? (
              <>
                <div className="qr-frame">
                  {bill.qr.qrImage ? (
                    <img src={`data:image/png;base64,${bill.qr.qrImage}`} alt="QR CoDi de la mesa" />
                  ) : (
                    <div className="ph">QR sin imagen</div>
                  )}
                </div>
                <div style={{ fontSize: 13, color: "var(--muted)", lineHeight: 1.6 }}>
                  Escanea este QR con tu app bancaria y escribe lo que consumiste.
                  <br />
                  El QR admite varios pagos hasta que expire.
                </div>
              </>
            ) : (
              <div className="countdown expired">
                <ClockIcon size={14} /> QR expirado — pídele al mesero que lo reabra
              </div>
            )}

            <div className="btnrow">
              {bill.link ? (
                <div className="link-qr">
                  <div className="qr-frame compact">
                    <QRCodeSVG
                      value={bill.link.url}
                      size={168}
                      bgColor="#ffffff"
                      fgColor="#1a1023"
                      level="M"
                      aria-label="QR con la liga de pago con tarjeta"
                    />
                  </div>
                  <p className="hint center" style={{ margin: "0 0 10px" }}>
                    Escanea el QR para pagar con tarjeta, o usa la liga:
                  </p>
                  <div className="linkbox">
                    <code>{bill.link.url}</code>
                    <a
                      className="lb-btn"
                      href={bill.link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Abrir la liga de pago"
                    >
                      abrir
                    </a>
                    <button
                      aria-label="Copiar link de pago"
                      onClick={() => {
                        if (navigator.clipboard) navigator.clipboard.writeText(bill.link!.url);
                      }}
                    >
                      copiar
                    </button>
                  </div>
                  <div className="notice warn" style={{ margin: "12px 0 0", textAlign: "left" }}>
                    <b>Para el mesero:</b> el que vaya a pagar con tarjeta que pague al último,
                    puesto que no acepta poner el monto manualmente.
                  </div>
                  {bill.link.tip ? (
                    <p className="hint center" style={{ margin: "10px 0 0" }}>
                      Este link incluye la propina de {money(bill.link.tip)} — cobra en total{" "}
                      {money(bill.link.amount)}.
                    </p>
                  ) : null}
                </div>
              ) : null}
              {rRemaining > 0 && (
                <>
                  <div className="tip-box">
                    <div className="tip-title">¿Dejas propina? Elige antes de pagar con tarjeta:</div>
                    <div className="tip-row" role="group" aria-label="Propina">
                      {[0, 5, 10, 15].map((p) => (
                        <button
                          key={p}
                          type="button"
                          className={"tip-pill" + (tipPct === p ? " on" : "")}
                          aria-pressed={tipPct === p}
                          onClick={() => setTipPct(p)}
                        >
                          {p === 0 ? "Sin propina" : `${p}%`}
                        </button>
                      ))}
                    </div>
                    {tipPct > 0 ? (
                      <p className="hint" style={{ margin: "8px 0 0" }}>
                        Propina de {money(tipAmount)} — el link cobrará {money(rRemaining + tipAmount)} (tu saldo + propina).
                      </p>
                    ) : null}
                  </div>
                  <button className="btn gift" disabled={busy} onClick={() => genLink(tipAmount)}>
                    <CreditCardIcon size={16} />{" "}
                    {bill.link ? "Actualizar mi link" : "Pagar mi parte con tarjeta"}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="card mesa-card frame-4">
        <PapelCorners />
        <div className="head">
          <h2>
            <BellIcon size={17} /> Aportaciones
          </h2>
        </div>
        <div className="body" aria-live="polite">
          {bill.contributions.length === 0 ? (
            <div className="empty">Aún no hay aportaciones — ¡échale ganas la primera!</div>
          ) : (
            bill.contributions
              .slice()
              .reverse()
              .map((c) => (
                <div className="contrib" key={c.transactionId}>
                  <span className="who">
                    <span className={"src " + (c.source === "codi" ? "codit" : c.source === "card" ? "cardt" : "casht")}>
                      {c.source === "codi" ? "CoDi" : c.source === "card" ? "Tarjeta" : "Efectivo"}
                    </span>
                    {c.payerHint ?? "comensal"}
                  </span>
                  <span className="amt">+{money(c.amount)}</span>
                </div>
              ))
          )}
          {tipPaid(bill) > 0 && (
            <p className="hint" style={{ margin: "10px 0 0" }}>
              Incluye {money(tipPaid(bill))} de propina — ¡gracias!
            </p>
          )}
        </div>
      </div>

      <footer>
        Cada aportación es una transacción CoDi real con <code>transactionId</code> único.
      </footer>
      </main>
    </>
  );
}
