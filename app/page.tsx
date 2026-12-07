import Link from "next/link";
import ThemeToggle from "@/components/theme-toggle";
import { ChefHatIcon, ReceiptIcon } from "@/components/icons";

// Banderín de papel picado (determinístico, se renderiza en servidor).
const FLAG_COLORS = ["#e4007c", "#ffb703", "#2bb673", "#ff6b35", "#9b5de5"];
function Bunting() {
  const n = 15;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const x = (1200 / n) * i;
    const y = 10 + 26 * Math.abs(Math.sin((Math.PI * x * 3.5) / 1200));
    return { x, y };
  });
  const path = "M" + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L");
  return (
    <svg
      className="bunting"
      viewBox="0 0 1200 92"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="none"
      style={{ height: 72 }}
    >
      <path className="string" d={path} />
      {pts.slice(0, n).map((p, i) => {
        const x = p.x + 1200 / n / 2;
        const y = p.y + 2;
        return (
          <polygon
            key={i}
            className="flag"
            fill={FLAG_COLORS[i % FLAG_COLORS.length]}
            points={`${x - 15},${y} ${x + 15},${y} ${x},${y + 34}`}
          />
        );
      })}
    </svg>
  );
}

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
        <div className="r-stamp">SALDADA ✓</div>
        <div className="r-foot">Gracias — que la lleven buena</div>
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
              ¿Quien no tiene banco? <code>payment link</code> con tarjeta. Cuando la suma llega al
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
