/**
 * Carimbo do Guará: texto girando em volta, estrela parada no centro.
 * Versão em SVG para a base do dashboard; para usar o carimbo oficial, troque este componente
 * por <Image src="/icons/logo/logoCarimbo1.png" .../>.
 * `texto` e `estrela` recebem uma cor cada (a estrela ganha uma cópia deslocada, como tinta fora de registro).
 */
export function Carimbo({
  texto = "var(--papel)",
  estrela = "var(--papel)",
  fora = "var(--tinta)",
  className,
}: {
  texto?: string;
  estrela?: string;
  fora?: string;
  className?: string;
}) {
  const anel = "carimbo-anel";
  const estrelaPath =
    "M180 112 C185 156 204 175 248 180 C204 185 185 204 180 248 C175 204 156 185 112 180 C156 175 175 156 180 112 Z";

  return (
    <svg viewBox="0 0 360 360" className={className} aria-hidden="true" role="presentation">
      <defs>
        <path id={anel} d="M180 180 m-125 0 a125 125 0 1 1 250 0 a125 125 0 1 1 -250 0" />
      </defs>

      <circle cx="180" cy="180" r="172" fill="none" stroke={texto} strokeWidth="3" />
      <circle cx="180" cy="180" r="92" fill="none" stroke={texto} strokeWidth="3" />

      <g className="carimbo-gira">
        <text fill={texto} fontSize="17.5" fontWeight="800" style={{ fontVariationSettings: '"wdth" 125' }}>
          <textPath href={`#${anel}`} textLength="775" lengthAdjust="spacing">
            GUARÁ ESTÚDIO • ARTE, DESIGN &amp; TECNOLOGIA • SERIGRAFIA •
          </textPath>
        </text>
      </g>

      <path d={estrelaPath} fill={fora} transform="translate(7 7)" />
      <path d={estrelaPath} fill={estrela} />
    </svg>
  );
}
