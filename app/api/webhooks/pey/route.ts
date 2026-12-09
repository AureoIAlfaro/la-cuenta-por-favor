import { NextResponse } from "next/server";
import { verifyStandardWebhook } from "@/lib/webhook";
import {
  addContribution,
  findBillByLinkId,
  findBillByQrId,
  getBill,
  saveBill,
} from "@/lib/store";
import { maskClabe, raised } from "@/lib/bill-utils";

export const dynamic = "force-dynamic";

/**
 * Endpoint de webhooks de Pey (Standard Webhooks).
 * 1. Verifica la firma con el secreto del portal (body crudo, no parseado).
 * 2. codi.qr.payment_received      -> suma una aportación CoDi.
 * 3. payment_link.status_updated   -> suma aportaciones con tarjeta.
 * Idempotencia: cada transactionId se inserta una sola vez.
 */
export async function POST(req: Request) {
  const raw = await req.text();

  const secret = process.env.PEY_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "PEY_WEBHOOK_SECRET no configurado" },
      { status: 500 }
    );
  }

  const v = verifyStandardWebhook(raw, req.headers, secret);
  if (!v.ok) {
    return NextResponse.json({ error: v.reason }, { status: 401 });
  }

  let p: any;
  try {
    p = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  if (p.type === "codi.qr.payment_received") {
    const extBillId = p.metadata?.externalMetadata?.billId;
    let bill = extBillId ? await getBill(extBillId) : null;
    if (!bill && p.codiQrId) bill = await findBillByQrId(p.codiQrId);
    if (!bill) return NextResponse.json({ ignored: true, reason: "bill no encontrado" });

    const added = await addContribution(bill.id, {
      transactionId: p.transactionId,
      amount: Number(p.amount),
      source: "codi",
      payerHint: maskClabe(p.metadata?.clabe),
      date: p.datePaid ?? Math.floor(Date.now() / 1000),
    });

    if (added) {
      const fresh = await getBill(bill.id);
      if (fresh && fresh.status === "open" && fresh.total > 0 && raised(fresh) >= fresh.total) {
        fresh.status = "paid";
        fresh.closedAt = Math.floor(Date.now() / 1000);
        await saveBill(fresh);
      }
    }
    return NextResponse.json({ added, transactionId: p.transactionId });
  }

  if (p.type === "payment_link.status_updated") {
    let bill = p.clientReferenceId ? await getBill(p.clientReferenceId) : null;
    if (!bill && p.paymentLinkId) bill = await findBillByLinkId(p.paymentLinkId);
    if (!bill) return NextResponse.json({ ignored: true, reason: "bill no encontrado" });

    for (const t of p.transactions ?? []) {
      await addContribution(bill.id, {
        transactionId: t.transactionId,
        amount: Number(t.amount),
        source: "card",
        payerHint: t.paymentMethod ? `tarjeta · ${t.paymentMethod}` : "tarjeta",
        date: t.datePaid ?? Math.floor(Date.now() / 1000),
      });
    }

    const fresh = await getBill(bill.id);
    if (fresh) {
      if (p.status === "PAID" && fresh.status === "open" && fresh.total > 0 && raised(fresh) >= fresh.total) {
        fresh.status = "paid";
        fresh.closedAt = Math.floor(Date.now() / 1000);
      }
      if (fresh.link) fresh.link.status = p.status;
      await saveBill(fresh);
    }
    return NextResponse.json({ ok: true, status: p.status });
  }

  // bank-account.updated u otros eventos: ignorar silenciosamente
  return NextResponse.json({ ignored: true, type: p.type });
}
