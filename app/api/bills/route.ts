import { NextResponse } from "next/server";
import { createBill, listBills, saveBill } from "@/lib/store";
import { createCodiOpenQr, randomNumRef, shortId } from "@/lib/pey";
import type { Bill } from "@/lib/types";

export const dynamic = "force-dynamic";

const QR_TTL = 900; // 15 minutos; el QR abierto admite N pagos hasta expirar

/** Listado para el tablero "Mis mesas". */
export async function GET() {
  const bills = await listBills();
  return NextResponse.json({ bills });
}

export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const table = String(body.table ?? "").trim().slice(0, 12);
  if (!table) {
    return NextResponse.json({ error: "Falta el nombre de la mesa" }, { status: 400 });
  }
  // El total puede llegar tarde: se calcula de lo que consumió cada comensal.
  const total = body.total === undefined || body.total === null ? 0 : Number(body.total);
  if (!Number.isFinite(total) || total < 0 || total > 100000) {
    return NextResponse.json(
      { error: "Total inválido: debe estar entre 0 y 100,000" },
      { status: 400 }
    );
  }

  const bill: Bill = {
    id: shortId(),
    table,
    total,
    status: "open",
    createdAt: Math.floor(Date.now() / 1000),
    people: [],
    items: [],
    qr: null,
    link: null,
    contributions: [],
  };
  await createBill(bill);

  // QR abierto automático: amount 0 = el pagador escribe el monto al escanear
  try {
    const qr = await createCodiOpenQr({
      concept: `Mesa ${table} · La Cuenta Por Favor`,
      numRef: randomNumRef(),
      expiration: QR_TTL,
      metadata: { billId: bill.id, table, app: "la-cuenta-por-favor" },
    });
    bill.qr = {
      qrId: qr.id,
      qrImage: qr.qrImage ?? null,
      expiresAt: Math.floor(Date.now() / 1000) + QR_TTL,
    };
    await saveBill(bill);
  } catch (e: any) {
    // La mesa quedó creada; el QR se puede reintentar desde el detalle.
    return NextResponse.json(
      { bill, qrError: e.message ?? "Error al crear el QR" },
      { status: 201 }
    );
  }

  return NextResponse.json({ bill }, { status: 201 });
}
