export type Contribution = {
  transactionId: string;
  amount: number;
  /** codi = QR CoDi, card = link de tarjeta, cash = efectivo anotado por el mesero. */
  source: "codi" | "card" | "cash";
  payerHint?: string;
  date: number; // unix segundos
};

export type BillQr = {
  qrId: string; // IDC asignado por Banxico
  qrImage: string | null; // PNG en base64
  expiresAt: number; // unix segundos
};

export type BillLink = {
  linkId: string;
  url: string;
  amount: number; // saldo + propina elegida por el cliente
  status: string;
  /** Propina que el cliente eligió agregar al pagar (0 = sin propina). */
  tip?: number;
};

export type BillStatus = "open" | "paid" | "closed";

/** Comensal de la mesa: nombre + cuánto consumió (manual, lo anota el mesero). */
export type MesaPerson = {
  name: string;
  amount: number; // MXN
};

/** Pedido de la mesa: platillo + unidades + costo unitario + (opcional) a quién se le asignó. */
export type MesaItem = {
  name: string;
  qty: number; // unidades (los ítems viejos se leen como 1)
  price: number; // MXN unitario; el importe de la línea es qty × price
  person?: string;
  /** El mesero marcó el platillo como entregado (se le muestra al cliente). */
  delivered?: boolean;
};

export type Bill = {
  id: string;
  table: string;
  total: number; // MXN — si hay people, es la suma de sus montos
  status: BillStatus;
  createdAt: number;
  /** Cuándo se saldó o cerró la cuenta (para el historial del negocio). */
  closedAt?: number;
  people: MesaPerson[];
  items: MesaItem[];
  qr: BillQr | null;
  link: BillLink | null;
  contributions: Contribution[];
};

/** Gasto del negocio (mercancía, servicios, etc.) — lo anota el dueño a mano; no pasa por Pey. */
export type Expense = {
  id: string;
  concept: string;
  amount: number; // MXN
  date: number; // unix segundos
};
