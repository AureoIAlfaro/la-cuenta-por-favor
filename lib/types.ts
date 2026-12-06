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

export type Bill = {
  id: string;
  table: string;
  total: number; // MXN
  status: BillStatus;
  createdAt: number;
  qr: BillQr | null;
  link: BillLink | null;
  contributions: Contribution[];
};
