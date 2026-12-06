export type Contribution = {
  transactionId: string;
  amount: number;
  source: "codi" | "card";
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
  amount: number;
  status: string;
};

export type BillStatus = "open" | "paid" | "closed";

/** Comensal de la mesa: nombre + cuánto consumió (manual, lo anota el mesero). */
export type MesaPerson = {
  name: string;
  amount: number; // MXN
};

/** Pedido libre registrado en la mesa: ítem + precio + (opcional) a quién se le asignó. */
export type MesaItem = {
  name: string;
  price: number; // MXN
  person?: string;
};

export type Bill = {
  id: string;
  table: string;
  total: number; // MXN — si hay people, es la suma de sus montos
  status: BillStatus;
  createdAt: number;
  people: MesaPerson[];
  items: MesaItem[];
  qr: BillQr | null;
  link: BillLink | null;
  contributions: Contribution[];
};
