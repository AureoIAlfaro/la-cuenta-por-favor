import Link from "next/link";
import ThemeToggle from "@/components/theme-toggle";
import { ChefHatIcon, ReceiptIcon } from "@/components/icons";

// ---- Papel picado (banderines con calados reales) ----
// Tile SVG determinístico que se repite horizontalmente vía background.
// Los motivos son recortes (fill-rule evenodd) → el fondo se ve a través,
// así funciona igual en modo claro y oscuro.

const PP = {
  sky: "#00a8cc",
  yellow: "#ffb703",
  rosa: "#d6246e",
  orange: "#f77f00",
  green: "#5aa424",
  purple: "#8e4fbf",
};

/** Círculo como subtraza (para calados con evenodd). */
function circ(cx: number, cy: number, r: number): string {
  return `M${cx - r},${cy}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`;
}

/** Contorno de la bandera (120 de ancho, cuelga de y=16) según su borde inferior. */
function banner(edge: "scallop" | "point" | "shield"): string {
  if (edge === "scallop") return "M0,16H120V104" + "a10,10 0 0 1-20,0".repeat(6) + "Z";
  if (edge === "point") return "M0,16H120V96L60,124L0,96Z";
  return "M0,16H120V86Q120,122 60,122Q0,122 0,86Z";
}

/** Motivos: devuelven subtraza de calado (se unen a la path de la bandera). */
const MOTIFS: Record<string, () => string> = {
  // Flor de 8 pétalos + centro.
  flor: () => {
    let d = "";
    for (let k = 0; k < 8; k++) {
      const a = (Math.PI / 4) * k;
      d += circ(60 + 22 * Math.cos(a), 58 + 22 * Math.sin(a), 8);
    }
    return d + circ(60, 58, 5) + circ(60, 24, 2.5) + circ(28, 92, 2.5) + circ(92, 92, 2.5);
  },
  // Calavera: cráneo calado + puntos de adorno alrededor.
  calavera: () =>
    circ(60, 56, 20) + circ(60, 24, 2.5) + circ(46, 28, 2.5) + circ(74, 28, 2.5) + circ(26, 60, 2.5) + circ(94, 60, 2.5),
  // Corazón con puntitos.
  corazon: () =>
    "M60,80C42,64 36,50 46,42C54,36 60,44 60,50C60,44 66,36 74,42C84,50 78,64 60,80Z" +
    circ(32, 34, 2.5) + circ(88, 34, 2.5) + circ(60, 92, 2.5),
  // Pájaro en vuelo: cuerpo de rombo, alas abiertas y cabeza.
  pajaro: () =>
    "M60,36L70,58L60,80L50,58Z" +
    "M50,52L22,36L44,62Z" +
    "M70,52L98,36L76,62Z" +
    circ(60, 26, 4) + circ(60, 90, 2.5),
  // Cactus: tronco + brazos + piedritas.
  cactus: () =>
    "M54,88V36a6,6 0 0 1 12,0V88Z" +
    "M40,48h8v14h6v8H40Z" +
    "M80,40h-8v14h-6v8h14Z" +
    circ(44, 96, 2.5) + circ(76, 96, 2.5),
  // Estrella de 4 puntas + esquinas.
  estrella: () =>
    "M60,32L67,51L86,58L67,65L60,84L53,65L34,58L53,51Z" +
    circ(36, 34, 2.5) + circ(84, 34, 2.5) + circ(36, 88, 2.5) + circ(84, 88, 2.5),
};

/** Partes SÓLIDAS de la calavera (ojos y nariz en el color de la bandera). */
function calaveraRasgo(): string {
  return (
    '<circle cx="52" cy="54" r="5"/><circle cx="68" cy="54" r="5"/>' +
    '<path d="M60,62l4,7h-8Z"/>'
  );
}

type FlagDef = { color: string; edge: "scallop" | "point" | "shield"; motif: keyof typeof MOTIFS };

const FLAGS: FlagDef[] = [
  { color: PP.sky, edge: "scallop", motif: "calavera" },
  { color: PP.yellow, edge: "point", motif: "flor" },
  { color: PP.rosa, edge: "shield", motif: "corazon" },
  { color: PP.orange, edge: "scallop", motif: "pajaro" },
  { color: PP.green, edge: "point", motif: "cactus" },
  { color: PP.purple, edge: "shield", motif: "estrella" },
];

function buildTile(): string {
  const W = 120;
  const GAP = 24;
  const PITCH = W + GAP;
  const tileW = PITCH * FLAGS.length;
  let body = "";
  FLAGS.forEach((f, i) => {
    const x = i * PITCH + GAP / 2;
    const cut = banner(f.edge) + MOTIFS[f.motif]();
    body += `<g transform="translate(${x},0)">`;
    body += `<path d="${cut}" fill="${f.color}" fill-rule="evenodd" opacity="0.95"/>`;
    if (f.motif === "calavera") body += `<g fill="${f.color}">${calaveraRasgo()}</g>`;
    body += `</g>`;
  });
  // Cordel con doble curva simétrica (el tile empalma sin quiebre).
  const string = `<path d="M0,10Q${tileW / 4},26 ${tileW / 2},10Q${(3 * tileW) / 4},26 ${tileW},10" stroke="#b9905f" stroke-width="2.5" fill="none"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tileW} 150" width="${tileW}" height="150">` +
    string +
    body +
    `</svg>`
  );
}

function Bunting() {
  return (
    <div
      className="bunting"
      aria-hidden="true"
      style={{
        height: 108,
        backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(buildTile())}")`,
        backgroundRepeat: "repeat-x",
        backgroundSize: "auto 100%",
        backgroundPosition: "center top",
      }}
    />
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
