import { NextResponse } from "next/server";
import { getBill, saveBill } from "@/lib/store";
import { createCodiOpenQr, randomNumRef } from "@/lib/pey";

export const dynamic = "force-dynamic";

const QR_TTL = 3600;

type Ctx = { params: Promise<{ id: string }> };

/** Crea (o reabre, si expiró) el QR abierto de la cuenta. Las aportaciones previas se conservan. */
export async function POST(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const bill = await getBill(id);
  if (!bill) {
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
  }
  if (bill.status === "closed") {
    return NextResponse.json({ error: "La cuenta está cerrada" }, { status: 400 });
  }

  try {
    const qr = await createCodiOpenQr({
      concept: `Mesa ${bill.table} · La Cuenta Por Favor`,
      numRef: randomNumRef(),
      expiration: QR_TTL,
      metadata: { billId: bill.id, table: bill.table, app: "la-cuenta-por-favor" },
    });
    bill.qr = {
      qrId: qr.id,
      qrImage: qr.qrImage ?? null,
      expiresAt: Math.floor(Date.now() / 1000) + QR_TTL,
    };
    await saveBill(bill);
    return NextResponse.json({ bill });
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message ?? "Error al crear el QR" },
      { status: 502 }
    );
  }
}
