import { NextResponse } from "next/server";
import { getBill, saveBill } from "@/lib/store";
import { createPaymentLink } from "@/lib/pey";
import { remaining } from "@/lib/bill-utils";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Link de pago por el SALDO restante (tarjeta, Apple Pay, Google Pay),
 * para el comensal que no tiene app bancaria con CoDi.
 * Acepta `tip` (pesos): el cliente puede agregar propina; el link cobra saldo + propina.
 */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const bill = await getBill(id);
  if (!bill) {
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
  }
  if (bill.status === "closed") {
    return NextResponse.json({ error: "La cuenta está cerrada" }, { status: 400 });
  }

  let tip = 0;
  try {
    const body: any = await req.json();
    const t = Number(body?.tip ?? 0);
    if (Number.isFinite(t) && t > 0) tip = Math.min(+t.toFixed(2), 100000);
  } catch {
    /* sin body = sin propina */
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "");
  if (!appUrl.startsWith("https://")) {
    return NextResponse.json(
      {
        error:
          "Los links de pago de Pey exigen HTTPS. Despliega en Vercel y define NEXT_PUBLIC_APP_URL con la URL pública.",
      },
      { status: 400 }
    );
  }

  const rem = remaining(bill);
  if (rem <= 0) {
    return NextResponse.json({ error: "La cuenta ya está saldada" }, { status: 400 });
  }

  try {
    const amount = +(rem + tip).toFixed(2);
    const link = await createPaymentLink({
      amount,
      successUrl: `${appUrl}/mesa/${bill.id}`,
      backUrl: `${appUrl}/mesa/${bill.id}`,
      clientReferenceId: bill.id,
      metadata: { billId: bill.id, app: "la-cuenta-por-favor", ...(tip ? { tip } : {}) },
    });
    bill.link = { linkId: link.id, url: link.url, amount, status: "CREATED", ...(tip ? { tip } : {}) };
    await saveBill(bill);
    return NextResponse.json({ bill });
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message ?? "Error al crear el link de pago" },
      { status: 502 }
    );
  }
}
