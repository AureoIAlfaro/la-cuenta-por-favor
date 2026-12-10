import { NextResponse } from "next/server";
import { addExpense, listExpenses } from "@/lib/store";
import { shortId } from "@/lib/pey";

export const dynamic = "force-dynamic";

/** Listado de gastos del negocio (dashboard). */
export async function GET() {
  const expenses = await listExpenses();
  return NextResponse.json({ expenses });
}

/** Registra un gasto anotado a mano por el dueño (no pasa por Pey). */
export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const concept = String(body.concept ?? "").trim().slice(0, 80);
  if (!concept) {
    return NextResponse.json({ error: "Falta el concepto del gasto" }, { status: 400 });
  }
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
    return NextResponse.json(
      { error: "Monto inválido: debe ser mayor a 0" },
      { status: 400 }
    );
  }
  // Fecha opcional (unix segundos); por defecto, hoy.
  const date =
    Number.isFinite(Number(body.date)) && Number(body.date) > 0
      ? Math.floor(Number(body.date))
      : Math.floor(Date.now() / 1000);

  const expense = { id: shortId(), concept, amount: +amount.toFixed(2), date };
  await addExpense(expense);
  return NextResponse.json({ expense }, { status: 201 });
}