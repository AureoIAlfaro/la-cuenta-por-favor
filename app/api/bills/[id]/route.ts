import { NextResponse } from "next/server";
import { getBill, saveBill } from "@/lib/store";
import { pct, raised, remaining } from "@/lib/bill-utils";

export const dynamic = "force-dynamic";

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

export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    /* sin body */
  }
  if (body.action !== "close") {
    return NextResponse.json({ error: "Acción desconocida" }, { status: 400 });
  }
  const bill = await getBill(id);
  if (!bill) {
    return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
  }
  bill.status = "closed";
  await saveBill(bill);
  return NextResponse.json({ bill });
}
