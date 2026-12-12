# La Cuenta Por Favor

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
   saldo restante: tarjeta, Apple Pay o Google Pay. El cliente puede agregar propina
   (0/5/10/15%) y el link cobra saldo + propina.
4. El mesero puede registrar **pagos en efectivo** recibidos en la mesa (no pasan por Pey; bajan
   del faltante igual que cualquier aportación).
5. El backend suma las aportaciones (**idempotente**: un `transactionId` repetido no suma doble) y
   marca la cuenta como `paid` al llegar al total. Lo pagado **por encima del total cuenta como
   propina** recibida.
6. Los pedidos se registran con platillo, unidades, costo unitario y comensal asignado; cada
   platillo puede marcarse como **entregado** (se le muestra al cliente).
7. Al **reiniciar** una mesa saldada, su cuenta se **archiva** (queda `closed` en el historial con
   sus aportaciones) y se abre una mesa limpia con QR nuevo. Las cerradas viven solo en
   `/historial`, no en el tablero de caja.
8. Cada cuenta tiene **recibo imprimible** (`/caja/[id]/recibo`). El **historial** muestra las
   cuentas saldadas/cerradas con desglose por medio de pago (CoDi/tarjeta/efectivo), permite
   exportar CSV y borrar cuentas. El **dashboard** resume vendido/cobrado/propinas, registra
   **gastos** manuales del negocio y calcula la utilidad neta (cobrado − gastos).

## Estructura

```
app/
  page.tsx            landing
  caja/page.tsx       tablero de mesas activas (vista mesero)
  caja/[id]/page.tsx  detalle de mesa: comensales, pedidos, cobro, efectivo, recibo
  caja/[id]/recibo/   recibo imprimible de la cuenta
  mesa/[id]/page.tsx  vista cliente (progreso en vivo, QR, link de tarjeta con propina)
  historial/page.tsx  cuentas saldadas/cerradas: desglose por medio, CSV, borrar
  dashboard/page.tsx  resumen del negocio: vendido/cobrado/propinas, gastos, utilidad neta
  api/bills/          crear cuenta y listar mesas
  api/bills/[id]/     estado, guardar pedidos, efectivo, cerrar, reiniciar, borrar
  api/bills/[id]/qr/  crear/reabrir QR abierto
  api/bills/[id]/link/ payment link por el saldo (+ propina elegida por el cliente)
  api/expenses/       gastos manuales del negocio (listar/registrar/borrar)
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
# En PowerShell (Windows): Copy-Item .env.example .env.local
npm run dev
```

Variables:

| Variable | Descripción |
|---|---|
| `PEY_API_KEY` | Llave del portal.pey.mx (Desarrollador) |
| `PEY_BANK_ACCOUNT_ID` | Opcional: id de la cuenta/CLABE destino bajo la llave (POST /bank-account). Si se omite, se usa la cuenta vinculada en el portal |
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
3. Variables de entorno: `PEY_API_KEY`, `PEY_BANK_ACCOUNT_ID` (opcional), `PEY_WEBHOOK_SECRET`,
   `NEXT_PUBLIC_APP_URL` (la URL de Vercel), `DATABASE_URL` opcional.
4. Configura el webhook en el portal con la URL de Vercel.

## Notas de la API de Pey

- `amount: 0` en `/codi/qr` = QR abierto (el pagador escribe el monto).
- `numRef` solo acepta dígitos (1–7); el id de cuenta viaja en `metadata.billId` y regresa en el
  webhook como `metadata.externalMetadata.billId`.
- `generateImage: true` devuelve el QR como PNG en base64.
- Firmas de webhooks: Standard Webhooks (`webhook-id`, `webhook-timestamp`, `webhook-signature`).
