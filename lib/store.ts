import type { Bill, Contribution, Expense } from "./types";

/**
 * Almacén de datos.
 * - Por defecto: en memoria (suficiente y robusto para el demo del hackatón).
 * - Si DATABASE_URL está definida: Postgres (Supabase/Neon) con idempotencia
 *   a nivel de base de datos (UNIQUE en transaction_id).
 */

const g = globalThis as unknown as { __lcfBills?: Map<string, Bill>; __lcfExpenses?: Map<string, Expense> };
const mem: Map<string, Bill> = g.__lcfBills ?? (g.__lcfBills = new Map());
const memExpenses: Map<string, Expense> = g.__lcfExpenses ?? (g.__lcfExpenses = new Map());

const usePg = !!process.env.DATABASE_URL;
let pool: any = null;

async function pgPool() {
  if (!pool) {
    const { Pool } = await import("pg");
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
    await pool.query(`
      CREATE TABLE IF NOT EXISTS bills (
        id text PRIMARY KEY,
        table_name text NOT NULL,
        total numeric NOT NULL,
        status text NOT NULL,
        created_at bigint NOT NULL,
        qr jsonb,
        link jsonb
      );
      ALTER TABLE bills ADD COLUMN IF NOT EXISTS people jsonb NOT NULL DEFAULT '[]';
      ALTER TABLE bills ADD COLUMN IF NOT EXISTS items jsonb NOT NULL DEFAULT '[]';
      ALTER TABLE bills ADD COLUMN IF NOT EXISTS closed_at bigint;
      CREATE TABLE IF NOT EXISTS contributions (
        id BIGSERIAL PRIMARY KEY,
        bill_id text NOT NULL REFERENCES bills(id),
        transaction_id text NOT NULL UNIQUE,
        amount numeric NOT NULL,
        source text NOT NULL,
        payer_hint text,
        paid_at bigint NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_contrib_bill ON contributions(bill_id);
      CREATE TABLE IF NOT EXISTS expenses (
        id text PRIMARY KEY,
        concept text NOT NULL,
        amount numeric NOT NULL,
        date bigint NOT NULL
      );
    `);
  }
  return pool;
}

export async function createBill(bill: Bill): Promise<void> {
  if (usePg) {
    const db = await pgPool();
    await db.query(
      "INSERT INTO bills (id, table_name, total, status, created_at, qr, link, people, items) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [bill.id, bill.table, bill.total, bill.status, bill.createdAt, JSON.stringify(bill.qr), JSON.stringify(bill.link), JSON.stringify(bill.people ?? []), JSON.stringify(bill.items ?? [])]
    );
    return;
  }
  mem.set(bill.id, bill);
}

export async function saveBill(bill: Bill): Promise<void> {
  if (usePg) {
    const db = await pgPool();
    await db.query(
      "UPDATE bills SET status=$2, qr=$3, link=$4, total=$5, people=$6, items=$7, closed_at=$8 WHERE id=$1",
      [bill.id, bill.status, JSON.stringify(bill.qr), JSON.stringify(bill.link), bill.total, JSON.stringify(bill.people ?? []), JSON.stringify(bill.items ?? []), bill.closedAt ?? null]
    );
    return;
  }
  mem.set(bill.id, bill);
}

export async function getBill(id: string): Promise<Bill | null> {
  if (usePg) {
    const db = await pgPool();
    const r = await db.query("SELECT * FROM bills WHERE id=$1", [id]);
    if (!r.rowCount) return null;
    const row = r.rows[0];
    const contribs = await db.query(
      "SELECT * FROM contributions WHERE bill_id=$1 ORDER BY paid_at ASC, id ASC",
      [id]
    );
    return {
      id: row.id,
      table: row.table_name,
      total: Number(row.total),
      status: row.status,
      createdAt: Number(row.created_at),
      closedAt: row.closed_at != null ? Number(row.closed_at) : undefined,
      people: Array.isArray(row.people) ? row.people : [],
      items: Array.isArray(row.items) ? row.items : [],
      qr: row.qr ?? null,
      link: row.link ?? null,
      contributions: contribs.rows.map((c: any) => ({
        transactionId: c.transaction_id,
        amount: Number(c.amount),
        source: c.source,
        payerHint: c.payer_hint ?? undefined,
        date: Number(c.paid_at),
      })),
    };
  }
  return mem.get(id) ?? null;
}

export async function listBills(): Promise<Bill[]> {
  if (usePg) {
    const db = await pgPool();
    const r = await db.query("SELECT id FROM bills ORDER BY created_at DESC LIMIT 50");
    const bills = await Promise.all(r.rows.map((x: any) => getBill(x.id)));
    return bills.filter((b): b is Bill => !!b);
  }
  return [...mem.values()].sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Idempotencia: devuelve true solo si el transactionId era NUEVO.
 * Un webhook repetido (misma transacción) devuelve false y no suma doble.
 */
export async function addContribution(billId: string, c: Contribution): Promise<boolean> {
  if (usePg) {
    const db = await pgPool();
    const r = await db.query(
      `INSERT INTO contributions (bill_id, transaction_id, amount, source, payer_hint, paid_at)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (transaction_id) DO NOTHING`,
      [billId, c.transactionId, c.amount, c.source, c.payerHint ?? null, c.date]
    );
    return r.rowCount > 0;
  }
  const bill = mem.get(billId);
  if (!bill) return false;
  if (bill.contributions.some((x) => x.transactionId === c.transactionId)) return false;
  bill.contributions.push(c);
  return true;
}

export async function deleteBill(id: string): Promise<boolean> {
  if (usePg) {
    const db = await pgPool();
    await db.query("DELETE FROM contributions WHERE bill_id=$1", [id]);
    const r = await db.query("DELETE FROM bills WHERE id=$1", [id]);
    return r.rowCount > 0;
  }
  return mem.delete(id);
}

export async function findBillByQrId(qrId: string): Promise<Bill | null> {
  const all = await listBills();
  return all.find((b) => b.qr?.qrId === qrId) ?? null;
}

export async function findBillByLinkId(linkId: string): Promise<Bill | null> {
  const all = await listBills();
  return all.find((b) => b.link?.linkId === linkId) ?? null;
}

/* ---------- gastos del negocio (dashboard) ---------- */

export async function listExpenses(): Promise<Expense[]> {
  if (usePg) {
    const db = await pgPool();
    const r = await db.query("SELECT * FROM expenses ORDER BY date DESC, id DESC");
    return r.rows.map((x: any) => ({
      id: x.id,
      concept: x.concept,
      amount: Number(x.amount),
      date: Number(x.date),
    }));
  }
  return [...memExpenses.values()].sort((a, b) => b.date - a.date);
}

export async function addExpense(e: Expense): Promise<void> {
  if (usePg) {
    const db = await pgPool();
    await db.query(
      "INSERT INTO expenses (id, concept, amount, date) VALUES ($1,$2,$3,$4)",
      [e.id, e.concept, e.amount, e.date]
    );
    return;
  }
  memExpenses.set(e.id, e);
}

export async function deleteExpense(id: string): Promise<boolean> {
  if (usePg) {
    const db = await pgPool();
    const r = await db.query("DELETE FROM expenses WHERE id=$1", [id]);
    return r.rowCount > 0;
  }
  return memExpenses.delete(id);
}
