import crypto from "crypto";

/**
 * Verificación de firmas Standard Webhooks (las que usa Pey).
 * Firma: HMAC-SHA256(secret, `${webhook-id}.${webhook-timestamp}.${rawBody}`) en base64.
 * Header `webhook-signature` puede traer varias firmas "v1,<base64>" separadas por espacio.
 */
export function verifyStandardWebhook(
  rawBody: string,
  headers: Headers,
  secret: string
): { ok: boolean; reason?: string } {
  const id = headers.get("webhook-id");
  const ts = headers.get("webhook-timestamp");
  const sig = headers.get("webhook-signature");
  if (!id || !ts || !sig) return { ok: false, reason: "faltan headers de webhook" };

  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - Number(ts)) > 300) {
    return { ok: false, reason: "timestamp fuera de tolerancia (replay)" };
  }

  // Spec Standard Webhooks: la clave HMAC es el valor base64-decodeado del
  // secreto tras el prefijo "whsec_".
  const key = secret.startsWith("whsec_")
    ? Buffer.from(secret.slice(6), "base64")
    : Buffer.from(secret);

  const expected = crypto
    .createHmac("sha256", key)
    .update(`${id}.${ts}.${rawBody}`)
    .digest("base64");

  const parts = sig.split(" ").map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    const [ver, val] = part.split(",");
    if (ver === "v1" && val && val.length === expected.length) {
      const a = Buffer.from(val);
      const b = Buffer.from(expected);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) return { ok: true };
    }
  }
  return { ok: false, reason: "firma inválida" };
}
