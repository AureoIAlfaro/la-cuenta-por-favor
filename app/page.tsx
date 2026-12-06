import Link from "next/link";
import ThemeToggle from "@/components/theme-toggle";

export default function Home() {
  return (
    <div className="wrap">
      <header className="top">
        <div className="brand">
          <div className="logo">🧾</div>
          <div>
            <h1>La Cuenta Por Favor</h1>
            <p>Divide la cuenta de tu mesa con un solo QR CoDi</p>
          </div>
        </div>
        <div className="header-actions">
          <ThemeToggle />
          <span className="badge demo">
            <span className="dot" /> Hackatón México · API de Pey
          </span>
        </div>
      </header>

      <section className="hero">
        <div className="big">🧾</div>
        <h2>Una mesa. Una cuenta. Todos pagan como puedan.</h2>
        <p className="lead">
          El mesero genera <b>un QR CoDi abierto</b> para la cuenta de la mesa. Cada comensal escanea y
          aporta lo que consumió — o paga con tarjeta desde un link — y la cuenta se cierra sola cuando
          la suma llega al total. Sin cálculos, sin peleos, sin esperar al mesero.
        </p>
      </section>

      <div className="steps">
        <div className="step">
          <div className="num">1</div>
          <b>El mesero abre la mesa</b>
          <span>
            Anota quién consumió cuánto y la mesa tiene un <code>QR CoDi abierto</code> (sin monto fijo) vía{" "}
            <code>POST /codi/qr</code>.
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
            ¿Quien no tiene banco? <code>payment link</code> con tarjeta. Cuando la suma llega al total,
            estado <b>PAGADA</b> — idempotente, sin doble cobro.
          </span>
        </div>
      </div>

      <div className="center">
        <Link href="/caja" className="btn gift" style={{ maxWidth: 340 }}>
          👨‍🍳 Abrir la vista de caja
        </Link>
      </div>

      <footer>
        Demo del Hackatón México — construida con la API de Pey (CoDi + payment links).
        <br />
        Cada aportación es una transacción real con <code>transactionId</code> único: un webhook repetido
        nunca suma doble.
      </footer>
    </div>
  );
}
