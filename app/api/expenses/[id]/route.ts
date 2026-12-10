import { NextResponse } from "next/server";
import { deleteExpense } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Borra un gasto del registro. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ok = await deleteExpense(id);
  if (!ok) return NextResponse.json({ error: "Gasto no encontrado" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}