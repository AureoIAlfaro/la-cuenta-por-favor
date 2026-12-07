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

export default function Bunting() {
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