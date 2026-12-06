# 🧾 La Cuenta Por Favor

**Divide la cuenta de tu mesa con un solo QR CoDi.** Cada comensal aporta lo que consumió desde su
app bancaria (o paga con tarjeta vía payment link) y la cuenta se cierra sola cuando la suma llega
al total. Proyecto para el **Hackatón México** construido con la API de **Pey** (CoDi + payment
links + webhooks).

## Cómo funciona

1. **Caja** crea la cuenta de la mesa → el backend llama `POST /codi/qr` con `amount: 0`
   (**QR abierto**: el pagador escribe el monto al escanear) y `metadata.billId`.
2. Cada comensal escanea el **mismo QR** y aporta lo suyo. Un QR de Pey admite **N pagos** hasta
   expirar. Cada pago dispara el webhook `codi.qr.payment_received` con su `transactionId`.
3. Quien no tiene app bancaria recibe un **payment link** (`POST /payment-link/create`) por el
   saldo restante: tarjeta, Apple Pay o Google Pay.
4. El backend suma las aportaciones (**idempotente**: un `transactionId` repetido no suma doble) y
   marca la cuenta como `paid` al llegar al total.

## Estructura

```
app/
  page.tsx            landing
  caja/page.tsx       vista mesero (crear cuenta, QR, progreso, links)
  mesa/[id]/page.tsx  vista cliente (progreso en vivo, QR, link de tarjeta)
  api/bills/          crear cuenta
  api/bills/[id]/     estado + cerrar cuenta
  api/bills/[id]/qr/  crear/reabrir QR abierto
  api/bills/[id]/link/ payment link por el saldo
  api/webhooks/pey/   webhooks con firma Standard Webhooks + idempotencia
lib/
  pey.ts      cliente API de Pey
  store.ts    almacén (memoria o Postgres vía DATABASE_URL)
  webhook.ts  verificación de firmas
  bill-utils.ts
```

## Correr en local

```bash
npm install
cp .env.example .env.local   # y pon tu PEY_API_KEY
npm run dev
```

Variables:

| Variable | Descripción |
|---|---|
| `PEY_API_KEY` | Llave del portal.pey.mx (Desarrollador) |
| `PEY_WEBHOOK_SECRET` | Secreto del webhook (engrane de la API key en el portal) |
| `NEXT_PUBLIC_APP_URL` | URL pública https (necesaria para payment links) |
| `DATABASE_URL` | Opcional: Postgres (Supabase/Neon). Sin ella, usa memoria |

## Webhooks

En portal.pey.mx > Desarrollador > engrane de tu API key, configura la URL:
`https://TU-APP/api/webhooks/pey` y guarda el secreto en `PEY_WEBHOOK_SECRET`.
En local, usa un túnel (ngrok/localtunnel) para que Pey pueda llegar.

## Despliegue (Vercel)

1. Sube el repo a GitHub.
2. Importa el repo en Vercel.
3. Variables de entorno: `PEY_API_KEY`, `PEY_WEBHOOK_SECRET`, `NEXT_PUBLIC_APP_URL` (la URL de
   Vercel), `DATABASE_URL` opcional.
4. Configura el webhook en el portal con la URL de Vercel.

## Notas de la API de Pey

- `amount: 0` en `/codi/qr` = QR abierto (el pagador escribe el monto).
- `numRef` solo acepta dígitos (1–7); el id de cuenta viaja en `metadata.billId` y regresa en el
  webhook como `metadata.externalMetadata.billId`.
- `generateImage: true` devuelve el QR como PNG en base64.
- Firmas de webhooks: Standard Webhooks (`webhook-id`, `webhook-timestamp`, `webhook-signature`).
