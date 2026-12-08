import { NextResponse } from "next/server";
import { createBill, deleteBill, getBill, saveBill } from "@/lib/store";
import { createCodiOpenQr, randomNumRef, shortId } from "@/lib/pey";
import { pct, raised, remaining } from "@/lib/bill-utils";
import type { Bill, MesaItem, MesaPerson } from "@/lib/types";

export const dynamic = "force-dynamic";

const QR_TTL = 3600;

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const bill = await getBill(id);
  if (!bill) {
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
  }
  return NextResponse.json({
    bill,
    raised: raised(bill),
    remaining: remaining(bill),
    pct: pct(bill),
  });
}

function clampAmount(v: any): number | null {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
  return +n.toFixed(2);
}

function sanitizePeople(input: any): MesaPerson[] | null {
  if (!Array.isArray(input)) return null;
  const out: MesaPerson[] = [];
  for (const p of input.slice(0, 30)) {
    const name = String(p?.name ?? "").trim().slice(0, 30);
    const amount = clampAmount(p?.amount);
    if (!name || amount === null) return null;
    out.push({ name, amount });
  }
  return out;
}

function sanitizeItems(input: any): MesaItem[] | null {
  if (!Array.isArray(input)) return null;
  const out: MesaItem[] = [];
  for (const it of input.slice(0, 100)) {
    const name = String(it?.name ?? "").trim().slice(0, 60);
    const price = clampAmount(it?.price);
    if (!name || price === null) return null;
    const person = it?.person ? String(it.person).trim().slice(0, 30) : undefined;
    out.push({ name, price, ...(person ? { person } : {}) });
  }
  return out;
}

/** PATCH: el mesero actualiza comensales (quién consumió cuánto) y pedidos. */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const bill = await getBill(id);
  if (!bill) {
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
  }
  if (bill.status === "closed") {
    return NextResponse.json({ error: "La mesa ya está cerrada" }, { status: 409 });
  }

  if (body.people !== undefined) {
    const people = sanitizePeople(body.people);
    if (!people) {
      return NextResponse.json(
        { error: "Comensales inválidos: cada uno necesita nombre y monto (0–100,000)" },
        { status: 400 }
      );
    }
    bill.people = people;
    // El total de la mesa es la suma de lo que consumió cada comensal.
    if (people.length > 0) {
      bill.total = +people.reduce((s, p) => s + p.amount, 0).toFixed(2);
    }
  }

  if (body.items !== undefined) {
    const items = sanitizeItems(body.items);
    if (!items) {
      return NextResponse.json(
        { error: "Pedidos inválidos: cada ítem necesita nombre y precio" },
        { status: 400 }
      );
    }
    bill.items = items;
  }

  await saveBill(bill);
  return NextResponse.json({
    bill,
    raised: raised(bill),
    remaining: remaining(bill),
    pct: pct(bill),
  });
}

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    /* sin body */
  }
  const bill = await getBill(id);
  if (!bill) {
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
  }

  if (body.action === "close") {
    bill.status = "closed";
    await saveBill(bill);
    return NextResponse.json({ bill });
  }

  /**
   * "reset": la mesa ya se saldó/cerró y llegan nuevos clientes.
   * Se borra la anterior (contribuciones incluidas, para que ningún webhook
   * viejo pueda volver a sumar) y se crea una nueva con el mismo nombre y QR fresco.
   */
  if (body.action === "reset") {
    const fresh: Bill = {
      id: shortId(),
      table: bill.table,
      total: 0,
      status: "open",
      createdAt: Math.floor(Date.now() / 1000),
      people: [],
      items: [],
      qr: null,
      link: null,
      contributions: [],
    };
    await createBill(fresh);
    await deleteBill(id);
    try {
      const qr = await createCodiOpenQr({
        concept: `Mesa ${fresh.table} · La Cuenta Por Favor`,
        numRef: randomNumRef(),
        expiration: QR_TTL,
        metadata: { billId: fresh.id, table: fresh.table, app: "la-cuenta-por-favor" },
      });
      fresh.qr = {
        qrId: qr.id,
        qrImage: qr.qrImage ?? null,
        expiresAt: Math.floor(Date.now() / 1000) + QR_TTL,
      };
      await saveBill(fresh);
    } catch (e: any) {
      return NextResponse.json(
        { bill: fresh, qrError: e.message ?? "Error al crear el QR" },
        { status: 201 }
      );
    }
    return NextResponse.json({ bill: fresh, reset: true }, { status: 201 });
  }

  return NextResponse.json({ error: "Acción desconocida" }, { status: 400 });
}

/** Borrar la mesa por completo (libera el número para otros clientes). */
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const ok = await deleteBill(id);
  if (!ok) {
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
