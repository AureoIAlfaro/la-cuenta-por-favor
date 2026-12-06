const PEY_BASE = "https://api.pey.mx";

export class PeyError extends Error {
  constructor(
    public status: number,
    message: string,
    public type?: string
  ) {
    super(message);
  }
}

export type Meta = Record<string, string | number | boolean | null>;

async function peyPost(path: string, body: unknown): Promise<any> {
  const key = process.env.PEY_API_KEY;
  if (!key) throw new Error("PEY_API_KEY no configurada (archivo .env.local)");

  const res = await fetch(PEY_BASE + path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* respuesta no JSON */
  }

  if (!res.ok) {
    throw new PeyError(
      res.status,
      json?.error?.message || text.slice(0, 300) || `HTTP ${res.status}`,
      json?.error?.type
    );
  }
  return json;
}

/**
 * Crea un QR CoDi ABIERTO: amount 0 = "el pagador escribe el monto al escanear".
 * Un QR (con o sin amount) puede pagarse varias veces hasta expirar — la base
 * del cobro colectivo de la mesa. generateImage trae el PNG en base64.
 */
export function createCodiOpenQr(opts: {
  concept: string;
  numRef: string;
  expiration?: number;
  metadata: Meta;
}): Promise<{ id: string; qrString: string; qrImage: string | null }> {
  // Si hay cuenta bancaria registrada bajo la llave, el pago llega a ella
  // explícitamente; si no, Pey usa la cuenta CoDi vinculada a la llave.
  const bankAccountId = process.env.PEY_BANK_ACCOUNT_ID || undefined;
  return peyPost("/codi/qr", {
    amount: 0,
    concept: opts.concept.slice(0, 40),
    expiration: opts.expiration ?? 900,
    numRef: opts.numRef,
    generateImage: true,
    metadata: opts.metadata,
    ...(bankAccountId ? { bankAccountId } : {}),
  });
}

/** Link de pago (tarjeta, Apple Pay, Google Pay) para quien no tiene app bancaria. */
export function createPaymentLink(opts: {
  amount: number;
  successUrl: string;
  backUrl: string;
  clientReferenceId: string;
  metadata?: Meta;
}): Promise<{ id: string; url: string }> {
  return peyPost("/payment-link/create", {
    amount: opts.amount,
    successUrl: opts.successUrl,
    backUrl: opts.backUrl,
    clientReferenceId: opts.clientReferenceId,
    metadata: opts.metadata ?? {},
  });
}

/** numRef de la API de Pey: solo dígitos, 1 a 7 caracteres. */
export function randomNumRef(): string {
  return String(Math.floor(1_000_000 + Math.random() * 9_000_000));
}

export function shortId(): string {
  return Math.random().toString(36).slice(2, 10);
}
