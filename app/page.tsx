import Link from "next/link";
import ThemeToggle from "@/components/theme-toggle";
import { CheckIcon, ChefHatIcon, ReceiptIcon } from "@/components/icons";
import Bunting from "@/components/bunting";

// El ticket vivo: aportaciones que llegan, barra que se llena y sello "SALDADA".
function LiveReceipt() {
  const rows: Array<[string, string, string]> = [
    ["Ana", "+$60.00", "0.4s"],
    ["Luis", "+$50.00", "1.0s"],
    ["Sofía", "+$80.00", "1.6s"],
    ["Diego", "+$50.00", "2.2s"],
  ];
  return (
    <div className="receipt-zone">
      <div className="receipt" aria-hidden="true">
        <div className="r-head">LA CUENTA POR FAVOR</div>
        <div className="r-sub">
          Mesa 5 · 4 comensales ·{" "}
          <span className="r-live">
            <span className="dot" />
            en vivo
          </span>
        </div>
        <div className="r-sep" />
        {rows.map(([who, amt, d]) => (
          <div className="r-row plus" key={who} style={{ "--d": d } as React.CSSProperties}>
            <span>{who}</span>
            <b>{amt}</b>
          </div>
        ))}
        <div className="r-sep" />
        <div className="r-row total">
          <span>Total de la mesa</span>
          <b>$240.00</b>
        </div>
        <div className="r-progress">
          <div className="r-fill" />
        </div>
        <div className="r-stamp">SALDADA <CheckIcon size={15} /></div>
        <div className="r-foot">¡Gracias por su visita, Vuelva pronto!</div>
        <div className="r-barcode" />
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <div>
      <Bunting />
      <main className="wrap">
        <header className="top">
          <div className="brand">
            <div className="logo">
              <ReceiptIcon size={24} />
            </div>
            <div>
              <h1>La Cuenta Por Favor</h1>
              <p>Divide la cuenta de tu mesa con un solo QR CoDi</p>
            </div>
          </div>
          <div className="header-actions">
            <ThemeToggle />
            <span className="badge demo">Hackatón México · API de Pey</span>
          </div>
        </header>

        <section className="hero2">
          <div>
            <h2>¿Quién paga hoy?</h2>
            <p className="lead">
              Un QR por mesa. Cada comensal aporta lo suyo desde su app bancaria — o paga con tarjeta
              desde un link — y la cuenta <b>se cierra sola</b> cuando la suma llega al total.
            </p>
            <div className="hero-ctas">
              <Link href="/caja" className="btn gift">
                <ChefHatIcon size={18} /> Abrir la vista de caja
              </Link>
            </div>
            <p className="hero-note">
              Pagos CoDi reales vía la API de Pey: transferencia directa de Banxico a la CLABE del
              restaurante, sin concentrar fondos.
            </p>
          </div>
          <LiveReceipt />
        </section>

        <p className="folk-line">Un QR. Todos pagan.</p>

        <div className="steps">
          <div className="step">
            <div className="num">1</div>
            <b>El mesero abre la mesa</b>
            <span>
              Anota quién consumió cuánto y la mesa tiene un <code>QR CoDi abierto</code> (sin monto
              fijo) vía <code>POST /codi/qr</code>.
            </span>
          </div>
          <div className="step">
            <div className="num">2</div>
            <b>Cada quien aporta lo suyo</b>
            <span>
              Escanean el mismo QR desde su app bancaria. Cada pago llega por webhook{" "}
              <code>codi.qr.payment_received</code> y suma en vivo.
            </span>
          </div>
          <div className="step">
            <div className="num">3</div>
            <b>La cuenta se cierra sola</b>
            <span>
              ¿Quién no tiene banco? <code>payment link</code> con tarjeta. Cuando la suma llega al
              total, estado <b>Saldada</b> — idempotente, sin doble cobro.
            </span>
          </div>
        </div>

        <footer>
          Demo del Hackatón México — construida con la API de Pey (CoDi + payment links).
          <br />
          Cada aportación es una transacción real con <code>transactionId</code> único: un webhook
          repetido nunca suma doble.
        </footer>
      </main>
    </div>
  );
}
