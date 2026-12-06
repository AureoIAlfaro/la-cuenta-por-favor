import { NextResponse } from "next/server";
import { createBill, saveBill } from "@/lib/store";
import { createCodiOpenQr, randomNumRef, shortId } from "@/lib/pey";
import type { Bill } from "@/lib/types";

export const dynamic = "force-dynamic";

const QR_TTL = 900; // 15 minutos; el QR abierto admite N pagos hasta expirar

export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const table = String(body.table ?? "").trim().slice(0, 12);
  const total = Number(body.total);
  if (!table) {
    return NextResponse.json({ error: "Falta el número de mesa" }, { status: 400 });
  }
  if (!Number.isFinite(total) || total <= 0 || total > 100000) {
    return NextResponse.json(
      { error: "Total inválido: debe ser mayor a 0" },
      { status: 400 }
    );
  }

  const bill: Bill = {
    id: shortId(),
    table,
    total,
    status: "open",
    createdAt: Math.floor(Date.now() / 1000),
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
    // La cuenta quedó creada; el QR se puede reintentar desde la caja.
    return NextResponse.json(
      { bill, qrError: e.message ?? "Error al crear el QR" },
      { status: 201 }
    );
  }

  return NextResponse.json({ bill }, { status: 201 });
}
