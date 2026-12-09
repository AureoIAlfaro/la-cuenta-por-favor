"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HelpIcon, PrinterIcon } from "@/components/icons";
import { lineTotal, money, qtyOf, raised } from "@/lib/bill-utils";
import type { Bill, MesaItem } from "@/lib/types";

function timeOf(ts: number) {
  return new Date(ts * 1000).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
}
function dateOf(ts: number) {
  return new Date(ts * 1000).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
}
function srcLabel(s: string) {
  return s === "codi" ? "CoDi" : s === "card" ? "Tarjeta" : "Efectivo";
}

export default function ReciboPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [bill, setBill] = useState<Bill | null>(null);
  const [notFound, setNotFound] = useState(false);
  const autoPrinted = useRef(false);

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
            // Al abrir el recibo, salta directo al diálogo de impresión
            // (salvo que la URL traiga ?noprint, p. ej. para pruebas).
            if (!autoPrinted.current && !window.location.search.includes("noprint")) {
              autoPrinted.current = true;
              setTimeout(() => window.print(), 500);
            }
          }
        }
      } catch {
        /* reintenta */
      }
    }
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 4000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [id]);

  if (notFound) {
    return (
      <main className="wrap" style={{ maxWidth: 460, paddingTop: 40 }}>
        <div className="body center">
          <HelpIcon size={40} style={{ color: "var(--muted)" }} />
          <p>Cuenta no encontrada.</p>
          <Link href="/caja" className="btn ghost">
            Ir a mis mesas
          </Link>
        </div>
      </main>
    );
  }

  if (!bill) {
    return (
      <main className="wrap center" style={{ paddingTop: 60 }}>
        <p>Preparando el recibo…</p>
      </main>
    );
  }

  // Pedidos agrupados por comensal (los que no tienen dueño van a "Mesa").
  const items = bill.items ?? [];
  const byPerson = new Map<string, MesaItem[]>();
  for (const it of items) {
    const k = it.person?.trim() || "Mesa";
    byPerson.set(k, [...(byPerson.get(k) ?? []), it]);
  }
  const guestNames = (bill.people ?? []).map((p) => p.name.trim()).filter(Boolean);
  const blocks = [...new Set([...guestNames, ...byPerson.keys()])];
  const rRaised = raised(bill);
  const tip = bill.link?.tip ?? 0;

  return (
    <main className="wrap">
      <div className="rcp-toolbar no-print">
        <Link href={`/caja/${bill.id}`} className="btn ghost small">
          ← Volver a la mesa
        </Link>
        <button className="btn primary small" onClick={() => window.print()}>
          <PrinterIcon size={15} /> Imprimir
        </button>
      </div>

      <div className="rcp-sheet" role="document" aria-label={`Recibo de la mesa ${bill.table}`}>
        <div className={"rcp-stamp " + bill.status}>
          {bill.status === "paid" ? "SALDADA" : bill.status === "closed" ? "CERRADA" : "ABIERTA"}
        </div>
        <div className="rcp-brand">La Cuenta Por Favor</div>
        <div className="rcp-sub">
          Mesa {bill.table} · {dateOf(bill.closedAt ?? bill.createdAt)}
        </div>

        <hr className="rcp-dash" />

        {blocks.length > 0 && items.length > 0 && (
          <>
            <div className="rcp-sec">Pedidos</div>
            {blocks.map((name) => {
              const theirs = byPerson.get(name) ?? [];
              if (theirs.length === 0) return null;
              return (
                <div key={name}>
                  <div className="rcp-guest">{name === "Mesa" ? "Para la mesa" : name}</div>
                  {theirs.map((it, i) => (
                    <div className="rcp-row" key={i}>
                      <span>
                        {qtyOf(it)}× {it.name}
                      </span>
                      <span>{money(lineTotal(it))}</span>
                    </div>
                  ))}
                </div>
              );
            })}
            <hr className="rcp-dash" />
          </>
        )}

        {bill.total > 0 && (
          <div className="rcp-total">
            <span>Total de la cuenta</span>
            <span>{money(bill.total)}</span>
          </div>
        )}

        <div className="rcp-sec" style={{ marginTop: bill.total > 0 ? 14 : 0 }}>
          Pagos recibidos
        </div>
        {bill.contributions.length === 0 ? (
          <div className="rcp-row">
            <span className="mut">Sin aportaciones aún</span>
            <span>{money(0)}</span>
          </div>
        ) : (
          bill.contributions.map((c) => (
            <div className="rcp-row" key={c.transactionId}>
              <span className="mut">
                {timeOf(c.date)} · {srcLabel(c.source)}
                {c.payerHint ? ` · ${c.payerHint}` : ""}
              </span>
              <span>+{money(c.amount)}</span>
            </div>
          ))
        )}

        {tip > 0 && (
          <div className="rcp-row">
            <span className="mut">Propina agregada al pagar con tarjeta</span>
            <span>{money(tip)}</span>
          </div>
        )}

        <div className="rcp-total" style={{ borderTopStyle: "dashed" }}>
          <span>Recibido</span>
          <span>{money(rRaised)}</span>
        </div>
        {rRaised < bill.total && (
          <div className="rcp-row">
            <span className="mut">Faltante</span>
            <span>{money(bill.total - rRaised)}</span>
          </div>
        )}

        <div className="rcp-thanks">¡Gracias por su visita — que la lleven buena!</div>
        <div className="rcp-foot">
          Pagos vía CoDi y tarjeta directos a la CLABE del restaurante (Pey).
          <br />
          Cuenta {bill.id} · {dateOf(bill.createdAt)} {timeOf(bill.createdAt)}
        </div>
      </div>
    </main>
  );
}