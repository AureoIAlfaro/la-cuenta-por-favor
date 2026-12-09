import type { Bill } from "./types";

/** Monta monetario en pesos mexicanos: $1,234.5 */
export function money(n: number): string {
  return "$" + n.toLocaleString("es-MX", { maximumFractionDigits: 2 });
}

export function raised(b: Bill): number {
  return +b.contributions.reduce((s, c) => s + c.amount, 0).toFixed(2);
}

/** Suma de lo que consumió cada comensal (0 si el mesero aún no anota gente). */
export function peopleSum(b: Bill): number {
  return +((b.people ?? []).reduce((s, p) => s + (Number(p.amount) || 0), 0)).toFixed(2);
}

/** Unidades de un ítem (los ítems antiguos no traen qty: cuentan como 1). */
export function qtyOf(it: { qty?: number }): number {
  const q = Number(it?.qty);
  return Number.isFinite(q) && q >= 1 ? Math.floor(q) : 1;
}

/** Importe de la línea de un pedido: unidades × costo unitario. */
export function lineTotal(it: { qty?: number; price: number }): number {
  return +(qtyOf(it) * (Number(it.price) || 0)).toFixed(2);
}

/** Suma de los pedidos registrados (informativo; el total lo manda la gente). */
export function itemsSum(b: Bill): number {
  return +((b.items ?? []).reduce((s, i) => s + lineTotal(i), 0)).toFixed(2);
}

export function remaining(b: Bill): number {
  return Math.max(0, +(b.total - raised(b)).toFixed(2));
}

/**
 * Propina realmente recibida: todo lo que se pagó por encima del total de la
 * cuenta (típico en el QR abierto de CoDi, donde el cliente puede pagar de más).
 */
export function tipPaid(b: Bill): number {
  return +Math.max(0, +(raised(b) - b.total).toFixed(2)).toFixed(2);
}

export function pct(b: Bill): number {
  if (b.total <= 0) return 0;
  return Math.min(100, Math.round((raised(b) / b.total) * 100));
}

export function qrExpired(b: Bill): boolean {
  return !!b.qr && Math.floor(Date.now() / 1000) > b.qr.expiresAt;
}

export function maskClabe(clabe?: string): string | undefined {
  if (!clabe) return undefined;
  return "banco ****" + String(clabe).slice(-4);
}
