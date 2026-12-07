/**
 * Florituras de esquina para las tarjetas de mesa (estilo papel picado).
 * Heredan el color del marco vía la variable --fc.
 */
export default function PapelCorners() {
  const bloom = (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="4.8" r="2.4" />
      <circle cx="12" cy="19.2" r="2.4" />
      <circle cx="4.8" cy="12" r="2.4" />
      <circle cx="19.2" cy="12" r="2.4" />
      <circle cx="7" cy="7" r="1.2" />
      <circle cx="17" cy="7" r="1.2" />
      <circle cx="7" cy="17" r="1.2" />
      <circle cx="17" cy="17" r="1.2" />
    </svg>
  );
  return (
    <>
      <span className="frame-corner tl">{bloom}</span>
      <span className="frame-corner tr">{bloom}</span>
      <span className="frame-corner bl">{bloom}</span>
    </>
  );
}