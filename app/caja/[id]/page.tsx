"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import ThemeToggle from "@/components/theme-toggle";
import Bunting from "@/components/bunting";
import PapelCorners from "@/components/papel-frame";
import {
  AlertIcon,
  BanknoteIcon,
  BellIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  CreditCardIcon,
  HelpIcon,
  PlusIcon,
  PrinterIcon,
  ReceiptIcon,
  RefreshIcon,
  SaveIcon,
  SmartphoneIcon,
  TrashIcon,
  UsersIcon,
  UtensilsIcon,
  XIcon,
} from "@/components/icons";
import { itemsSum, lineTotal, money, pct, peopleSum, qrExpired, raised, remaining, tipPaid } from "@/lib/bill-utils";
import type { Bill } from "@/lib/types";

function mmss(s: number) {
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return `${m}:${String(ss).padStart(2, "0")}`;
}
function statusBadge(bill: Bill) {
  if (bill.status === "paid") return <span className="badge paid">Saldada <CheckIcon size={12} /></span>;
  if (bill.status === "closed") return <span className="badge closed">Cerrada</span>;
  return <span className="badge open">Abierta</span>;
}

type PersonRow = { key: number; name: string; amount: string };
type ItemRow = {
  key: number;
  name: string;
  qty: string;
  price: string;
  person: string;
  appliedTo: string;
  appliedAmount: number;
  delivered: boolean;
};
let rowKey = 0;
const nextKey = () => ++rowKey;

/** Unidades de una fila local (vacío/inválido = 1). */
function rowQty(qty: string): number {
  const q = Math.floor(Number(qty));
  return Number.isFinite(q) && q >= 1 ? q : 1;
}

/** Suma/resta `delta` al monto del comensal `name` (la primera coincidencia). */
function bumpPerson(rows: PersonRow[], name: string, delta: number): PersonRow[] {
  if (!name || !delta) return rows;
  const idx = rows.findIndex((p) => p.name.trim() === name);
  if (idx === -1) return rows;
  const next = rows.slice();
  const cur = Number(next[idx].amount) || 0;
  next[idx] = { ...next[idx], amount: String(+((cur + delta).toFixed(2))) };
  return next;
}

export default function MesaDetallePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  // Estado del servidor (se refresca solo): pagos, QR, estado.
  const [server, setServer] = useState<{ bill: Bill; raised: number; remaining: number; pct: number } | null>(null);
  const [notFound, setNotFound] = useState(false);

  // Editores locales (los controla el mesero; se guardan con PATCH).
  const [people, setPeople] = useState<PersonRow[]>([]);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const initialized = useRef(false);

  // Efectivo recibido en la mesa (lo anota el mesero; no pasa por Pey).
  const [cashAmount, setCashAmount] = useState("");
  const [cashPayer, setCashPayer] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/bills/${id}`, { cache: "no-store" });
      if (r.status === 404) {
        setNotFound(true);
        return;
      }
      if (r.ok) {
        const j = await r.json();
        setServer(j);
        if (!initialized.current) {
          initialized.current = true;
          setPeople(
            (j.bill.people ?? []).length
              ? j.bill.people.map((p: any) => ({ key: nextKey(), name: p.name, amount: String(p.amount) }))
              : [{ key: nextKey(), name: "", amount: "" }]
          );
          setItems(
            (j.bill.items ?? []).map((i: any) => {
              const q = Math.max(1, Math.floor(Number(i.qty)) || 1);
              return {
                key: nextKey(),
                name: i.name,
                qty: String(q),
                price: String(i.price),
                person: i.person ?? "",
                appliedTo: i.person ?? "",
                appliedAmount: +(q * (Number(i.price) || 0)).toFixed(2),
                delivered: i.delivered === true,
              };
            })
          );
        }
      }
    } catch {
      /* reintenta */
    }
  }, [id]);

  useEffect(() => {
    // Al cambiar de mesa (p. ej. tras reiniciar) se recargan los editores.
    initialized.current = false;
    setServer(null);
    setPeople([]);
    setItems([]);
    setDirty(false);
  }, [id]);

  useEffect(() => {
    load();
    // Pausa el refresco con la pestaña oculta y sincroniza al volver.
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 2500);
    const onVis = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  const editable = !!server && server.bill.status === "open";

  /* ---- pedidos: al asignar/cambiar persona, unidades o precio, el monto
     (unidades × precio) se refleja automático en la cuenta de ese comensal ---- */
  function changeItemPerson(key: number, newPerson: string) {
    const it = items.find((x) => x.key === key);
    if (!it) return;
    const line = rowQty(it.qty) * (Number(it.price) || 0);
    let nextPeople = people;
    if (it.appliedTo) nextPeople = bumpPerson(nextPeople, it.appliedTo, -(it.appliedAmount || 0));
    if (newPerson) nextPeople = bumpPerson(nextPeople, newPerson, line);
    setPeople(nextPeople);
    setItems(items.map((x) => (x.key === key ? { ...x, person: newPerson, appliedTo: newPerson, appliedAmount: line } : x)));
    setDirty(true);
  }

  function changeItemPrice(key: number, value: string) {
    const it = items.find((x) => x.key === key);
    if (!it) return;
    const newP = Number(value) || 0;
    const line = +(rowQty(it.qty) * newP).toFixed(2);
    const delta = line - (it.appliedAmount || 0);
    if (it.appliedTo && delta) setPeople(bumpPerson(people, it.appliedTo, delta));
    setItems(items.map((x) => (x.key === key ? { ...x, price: value, appliedAmount: line } : x)));
    setDirty(true);
  }

  function changeItemQty(key: number, value: string) {
    const it = items.find((x) => x.key === key);
    if (!it) return;
    const line = +(rowQty(value) * (Number(it.price) || 0)).toFixed(2);
    const delta = line - (it.appliedAmount || 0);
    if (it.appliedTo && delta) setPeople(bumpPerson(people, it.appliedTo, delta));
    setItems(items.map((x) => (x.key === key ? { ...x, qty: value, appliedAmount: line } : x)));
    setDirty(true);
  }

  /** Marca/desmarca el platillo como entregado (se le muestra al cliente). */
  function toggleDelivered(key: number) {
    setItems(items.map((x) => (x.key === key ? { ...x, delivered: !x.delivered } : x)));
    setDirty(true);
  }

  function removeItem(key: number) {
    const it = items.find((x) => x.key === key);
    if (it && it.appliedTo && it.appliedAmount) setPeople(bumpPerson(people, it.appliedTo, -(it.appliedAmount || 0)));
    setItems(items.filter((x) => x.key !== key));
    setDirty(true);
  }

  async function save() {
    if (!server) return;
    setSaving(true);
    setErr(null);
    try {
      const cleanPeople = people
        .filter((p) => p.name.trim() || p.amount.trim())
        .map((p) => ({ name: p.name.trim(), amount: Number(p.amount) || 0 }));
      const cleanItems = items
        .filter((i) => i.name.trim() || i.price.trim())
        .map((i) => ({
          name: i.name.trim(),
          qty: rowQty(i.qty),
          price: Number(i.price) || 0,
          ...(i.person ? { person: i.person } : {}),
          ...(i.delivered ? { delivered: true } : {}),
        }));
      const r = await fetch(`/api/bills/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ people: cleanPeople, items: cleanItems }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Error al guardar");
      setServer(j);
      setDirty(false);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1600);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function act(path: string) {
    if (!server) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/bills/${server.bill.id}/${path}`, { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Error");
      setServer((s) => (s ? { ...s, bill: j.bill } : s));
      await load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function closeBill() {
    if (!server) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/bills/${server.bill.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close" }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Error");
      setServer((s) => (s ? { ...s, bill: j.bill } : s));
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  /** Registra un pago en efectivo recibido en la mesa (baja del faltante). */
  async function addCash() {
    if (!server) return;
    const amount = Number(cashAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setErr("Escribe cuánto recibiste en efectivo");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/bills/${server.bill.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cash", amount, payer: cashPayer }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Error");
      setCashAmount("");
      setCashPayer("");
      await load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  /** Reinicia la mesa saldada/cerrada: archiva la anterior y abre una nueva con el mismo nombre. */
  async function resetMesa() {
    if (!server) return;
    if (!confirm(`¿Reiniciar la Mesa ${server.bill.table} para nuevos clientes?\n\nSe archivará la cuenta actual y se abrirá una mesa limpia con QR nuevo.`)) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/bills/${server.bill.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Error");
      router.push(`/caja/${j.bill.id}`);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteMesa() {
    if (!server) return;
    if (!confirm(`¿Borrar la Mesa ${server.bill.table} definitivamente?\n\nSe elimina la cuenta y sus aportaciones. No se puede deshacer.`)) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/bills/${server.bill.id}`, { method: "DELETE" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j.error || "Error");
      }
      router.push("/caja");
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (notFound) {
    return (
      <>
        <Bunting />
        <main className="wrap">
          <div className="card" style={{ maxWidth: 460, margin: "40px auto" }}>
            <div className="body center">
              <HelpIcon size={40} style={{ color: "var(--muted)" }} />
              <p>Mesa no encontrada.</p>
              <Link href="/caja" className="btn ghost">
                Ir a mis mesas
              </Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  if (!server) {
    return (
      <>
        <Bunting />
        <main className="wrap center" style={{ paddingTop: 60 }}>
          <p>Cargando la mesa…</p>
        </main>
      </>
    );
  }

  const bill = server.bill;
  const localTotal = +peopleSum({ ...bill, people: people.filter((p) => p.name.trim() || p.amount.trim()).map((p) => ({ name: p.name, amount: Number(p.amount) || 0 })) } as Bill).toFixed(2);
  const localItems = +itemsSum({ ...bill, items: items.filter((i) => i.name.trim() || i.price.trim()).map((i) => ({ name: i.name, qty: rowQty(i.qty), price: Number(i.price) || 0 })) } as Bill).toFixed(2);
  const expired = qrExpired(bill);
  const leftSec = bill.qr ? Math.max(0, bill.qr.expiresAt - Math.floor(Date.now() / 1000)) : 0;
  const names = people.map((p) => p.name.trim()).filter(Boolean);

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
            <h1>Mesa {bill.table}</h1>
            <p>Anota quién consumió cuánto, genera el QR y vigila los pagos</p>
          </div>
        </div>
        <div className="header-actions">
          <ThemeToggle />
          <Link href="/caja" className="badge demo" style={{ textDecoration: "none" }}>
            ← Mis mesas
          </Link>
        </div>
      </header>

      {err && (
        <div className="notice err">
          <AlertIcon size={16} /> {err}
        </div>
      )}
      {savedFlash && (
        <div className="notice ok" role="status" aria-live="polite">
          <SaveIcon size={16} /> Guardado — la cuenta quedó en {money(localTotal)}.
        </div>
      )}

      <div className="grid2">
        <div>
          {/* ---- Comensales ---- */}
          <div className="card mesa-card frame-0">
            <PapelCorners />
            <div className="head">
              <h2>
                <UsersIcon size={17} /> ¿Quién consumió qué?
              </h2>
              {statusBadge(bill)}
            </div>
            <div className="body">
              {people.length === 0 && (
                <div className="empty">Agrega a los comensales de la mesa y cuánto consumió cada uno.</div>
              )}
              {people.map((p, idx) => (
                <div className="editor-row" key={p.key}>
                  <input
                    aria-label={`Nombre del comensal ${idx + 1}`}
                    value={p.name}
                    disabled={!editable}
                    placeholder={`Comensal ${idx + 1}`}
                    onChange={(e) => {
                      setDirty(true);
                      setPeople(people.map((x) => (x.key === p.key ? { ...x, name: e.target.value } : x)));
                    }}
                  />
                  <input
                    aria-label={`Monto consumido por ${p.name || `comensal ${idx + 1}`}`}
                    value={p.amount}
                    disabled={!editable}
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="$ 0"
                    className="amount"
                    onChange={(e) => {
                      setDirty(true);
                      setPeople(people.map((x) => (x.key === p.key ? { ...x, amount: e.target.value } : x)));
                    }}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Quitar comensal ${p.name || idx + 1}`}
                    disabled={!editable}
                    onClick={() => {
                      setDirty(true);
                      setPeople(people.filter((x) => x.key !== p.key));
                    }}
                  >
                    <XIcon size={14} />
                  </button>
                </div>
              ))}
              {editable && (
                <>
                  <button
                    type="button"
                    className="btn ghost small block"
                    style={{ marginTop: 10 }}
                    onClick={() => setPeople([...people, { key: nextKey(), name: "", amount: "" }])}
                  >
                    <PlusIcon size={15} /> Agregar comensal
                  </button>
                  <div className="editor-total">
                    <span>Total de la cuenta</span>
                    <b>{money(localTotal)}</b>
                  </div>
                </>
              )}
              <div className="btnrow">
                <button className="btn gift" disabled={!editable || saving || !dirty} onClick={save}>
                  {saving ? "Guardando…" : dirty ? <><SaveIcon size={15} /> Guardar cuenta</> : <><CheckIcon size={15} /> Guardado</>}
                </button>
              </div>
            </div>
          </div>

          {/* ---- Pedidos ---- */}
          <div className="card mesa-card frame-1">
            <PapelCorners />
            <div className="head">
              <h2>
                <UtensilsIcon size={17} /> Pedidos de la mesa
              </h2>
              <span className="badge closed">opcional</span>
            </div>
            <div className="body">
              <p className="hint">
                Registra platillo, unidades y costo unitario. Al asignar un pedido a una persona,
                su monto se suma automático a su cuenta; el check marca el platillo como entregado.
                El total de la mesa lo manda lo anotado en comensales.
              </p>
              {items.map((it, idx) => (
                <div className="editor-row item-row" key={it.key}>
                  <input
                    aria-label={`Platillo ${idx + 1}`}
                    value={it.name}
                    disabled={!editable}
                    placeholder="Ej. Tacos al pastor"
                    className="item-name"
                    onChange={(e) => {
                      setDirty(true);
                      setItems(items.map((x) => (x.key === it.key ? { ...x, name: e.target.value } : x)));
                    }}
                  />
                  <input
                    aria-label={`Unidades del platillo ${idx + 1}`}
                    value={it.qty}
                    disabled={!editable}
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    placeholder="1"
                    className="amount qty"
                    onChange={(e) => changeItemQty(it.key, e.target.value)}
                  />
                  <input
                    aria-label={`Costo unitario del platillo ${idx + 1}`}
                    value={it.price}
                    disabled={!editable}
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="$"
                    className="amount"
                    onChange={(e) => changeItemPrice(it.key, e.target.value)}
                  />
                  <span className="item-line">
                    {money(lineTotal({ qty: rowQty(it.qty), price: Number(it.price) || 0 }))}
                  </span>
                  <div className="row-end">
                    <select
                      aria-label={`¿A quién se le asigna el platillo ${idx + 1}?`}
                      value={it.person}
                      disabled={!editable}
                      onChange={(e) => changeItemPerson(it.key, e.target.value)}
                    >
                      <option value="">¿de quién?</option>
                      {names.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className={"icon-btn check" + (it.delivered ? " on" : "")}
                      aria-label={
                        it.delivered
                          ? `Quitar la marca de entregado del platillo ${idx + 1}`
                          : `Marcar el platillo ${idx + 1} como entregado`
                      }
                      aria-pressed={it.delivered}
                      title={it.delivered ? "Entregado" : "Marcar como entregado"}
                      disabled={!editable}
                      onClick={() => toggleDelivered(it.key)}
                    >
                      <CheckIcon size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Quitar platillo ${idx + 1}`}
                      disabled={!editable}
                      onClick={() => removeItem(it.key)}
                    >
                      <XIcon size={14} />
                    </button>
                  </div>
                </div>
              ))}
              {editable && (
                <button
                  type="button"
                  className="btn ghost small block"
                  style={{ marginTop: 10 }}
                  onClick={() => setItems([...items, { key: nextKey(), name: "", qty: "1", price: "", person: "", appliedTo: "", appliedAmount: 0, delivered: false }])}
                >
                  <PlusIcon size={15} /> Agregar platillo
                </button>
              )}
              {items.length > 0 && (
                <div className="editor-total">
                  <span>Suma de pedidos</span>
                  <b>{money(localItems)}</b>
                </div>
              )}
            </div>
          </div>
        </div>

        <aside>
          {/* ---- Cobro ---- */}
          <div className="card mesa-card frame-2">
            <PapelCorners />
            <div className="head">
              <h2>
                <BanknoteIcon size={17} /> Cobro
              </h2>
            </div>
            <div className="body">
              <div className="prog-label">
                <span className={"raised" + (server.raised > 0 ? "" : " zero")}>{money(server.raised)} recibidos</span>
                <span className="goal">
                  {bill.total > 0 ? `faltan ${money(server.remaining)} · ${server.pct}%` : "guarda la cuenta para fijar el total"}
                </span>
              </div>
              <div className={"progress" + (server.pct >= 100 && bill.total > 0 ? " full" : "")}>
                <div className="bar" style={{ width: (bill.total > 0 ? server.pct : 0) + "%" }} />
              </div>

              {tipPaid(bill) > 0 && (
                <p className="hint" style={{ margin: "10px 0 0" }}>
                  Propina recibida: <b style={{ color: "var(--gift-ink)" }}>{money(tipPaid(bill))}</b>{" "}
                  — lo que se pagó por encima del total de la cuenta.
                </p>
              )}

              {bill.status === "paid" && (
                <div className="notice ok" style={{ marginTop: 14 }}>
                  <CheckCircleIcon size={16} /> Cuenta saldada: {money(server.raised)} de {money(bill.total)}.
                </div>
              )}
              {bill.status === "closed" && (
                <div className="notice info" style={{ marginTop: 14 }}>
                  Mesa cerrada.
                </div>
              )}

              <div className="center" style={{ marginTop: 14 }}>
                {bill.qr && !expired && bill.status !== "closed" ? (
                  <>
                    <div className="qr-frame">
                      {bill.qr.qrImage ? (
                        <img src={`data:image/png;base64,${bill.qr.qrImage}`} alt={`QR CoDi de la mesa ${bill.table}`} />
                      ) : (
                        <div className="ph">QR sin imagen</div>
                      )}
                    </div>
                    <div className="countdown">
                      <ClockIcon size={14} /> QR válido {mmss(leftSec)}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>
                      QR abierto: cada comensal escribe lo que aporta. Admite N pagos.
                    </div>
                  </>
                ) : (
                  <>
                    <div className="countdown expired">
                      <ClockIcon size={14} /> QR expirado
                    </div>
                    <button
                      className="btn ghost small"
                      disabled={busy || bill.status === "closed"}
                      onClick={() => act("qr")}
                    >
                      <RefreshIcon size={15} /> Reabrir QR
                    </button>
                  </>
                )}
              </div>

              {bill.link && (
                <div className="linkbox">
                  <code>{bill.link.url}</code>
                  <button
                    aria-label="Copiar link de pago"
                    onClick={() => navigator.clipboard?.writeText(bill.link!.url)}
                  >
                    copiar
                  </button>
                </div>
              )}
              {bill.link?.tip ? (
                <p className="hint" style={{ margin: "8px 0 0" }}>
                  El link incluye la propina que eligió el cliente ({money(bill.link.tip)}): cobra{" "}
                  {money(bill.link.amount)}.
                </p>
              ) : null}
              <div className="btnrow two">
                <button
                  className="btn ghost"
                  disabled={busy || bill.total <= 0 || bill.status === "closed"}
                  onClick={() => act("link")}
                >
                  {bill.link ? <><RefreshIcon size={15} /> Link por saldo</> : <><CreditCardIcon size={15} /> Link tarjeta</>}
                </button>
                <Link href={`/mesa/${bill.id}`} className="btn primary">
                  <SmartphoneIcon size={15} /> Vista cliente
                </Link>
              </div>

              {bill.status === "open" && (
                <div className="cash-box">
                  <div className="cash-title">
                    <BanknoteIcon size={15} /> Efectivo recibido en la mesa
                  </div>
                  <div className="editor-row">
                    <input
                      aria-label="Monto en efectivo recibido"
                      value={cashAmount}
                      type="number"
                      min="0.01"
                      step="0.01"
                      inputMode="decimal"
                      placeholder="$ recibido"
                      className="amount"
                      onChange={(e) => setCashAmount(e.target.value)}
                    />
                    <input
                      aria-label="¿Quién pagó en efectivo? (opcional)"
                      value={cashPayer}
                      placeholder="¿Quién paga? (opcional)"
                      onChange={(e) => setCashPayer(e.target.value)}
                    />
                    <button
                      className="btn gift small"
                      disabled={busy || !(Number(cashAmount) > 0)}
                      onClick={addCash}
                    >
                      <PlusIcon size={15} /> Registrar
                    </button>
                  </div>
                  <p className="hint" style={{ margin: "8px 0 0" }}>
                    Anota lo que se pagó en efectivo: baja del faltante igual que CoDi y puede
                    saldar la cuenta.
                  </p>
                </div>
              )}

              <div className="btnrow">
                <Link href={`/caja/${bill.id}/recibo`} target="_blank" rel="noopener noreferrer" className="btn ghost small block">
                  <PrinterIcon size={15} /> Imprimir recibo
                </Link>
              </div>
              {bill.status === "open" && bill.total > 0 && server.pct >= 100 && (
                <div className="btnrow">
                  <button className="btn success" disabled={busy} onClick={closeBill}>
                    Cerrar mesa
                  </button>
                </div>
              )}
              {bill.status === "paid" && (
                <div className="btnrow">
                  <button className="btn success" disabled={busy} onClick={resetMesa}>
                    <RefreshIcon size={15} /> Reiniciar para nuevos clientes
                  </button>
                  <p className="hint center" style={{ margin: "4px 0 0" }}>
                    Archiva esta cuenta y abre la misma mesa limpia, con QR nuevo.
                  </p>
                </div>
              )}
              <div className="btnrow">
                <button className="btn danger-ghost small block" disabled={busy} onClick={deleteMesa}>
                  <TrashIcon size={15} /> Borrar mesa
                </button>
              </div>
            </div>
          </div>

          {/* ---- Aportaciones ---- */}
          <div className="card mesa-card frame-3">
            <PapelCorners />
            <div className="head">
              <h2>
                <BellIcon size={17} /> Aportaciones en vivo
              </h2>
            </div>
            <div className="body" aria-live="polite">
              {bill.contributions.length === 0 ? (
                <div className="empty">
                  Esperando la primera aportación…
                  <br />
                  Escanea el QR con la app bancaria.
                </div>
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
            </div>
          </div>
        </aside>
      </div>

      <footer>
        Mesa {bill.table} · el QR y el link cobran directo a la CLABE del restaurante vía Pey.
      </footer>
      </main>
    </>
  );
}
