import './WikilocEmbed.css'

// Incrusta el mapa de Wikiloc d'una ruta a partir de la seva URL normal
// (p.ex. https://ca.wikiloc.com/rutes-senderisme/nom-de-la-ruta-123456789).
//
// NOTA: el format de l'iframe d'incrustació de Wikiloc no s'ha pogut verificar
// contra la pàgina d'ajuda oficial en el moment d'escriure això (bloqueig 403).
// S'usa `embedv2.do?id=<ID>`, el patró més citat per integracions de tercers.
// Si en provar-ho al navegador no es veu el mapa, substitueix WIKILOC_EMBED_BASE
// pel codi exacte que dona Wikiloc a "Compartir → Insertar mapa" per a aquesta ruta.
const WIKILOC_EMBED_BASE = 'https://es.wikiloc.com/wikiloc/embedv2.do'

const extractTrailId = (wikilocUrl) => {
  if (!wikilocUrl) return null
  const match = wikilocUrl.match(/(\d+)\/?$/)
  return match ? match[1] : null
}

export default function WikilocEmbed({ wikilocUrl }) {
  if (!wikilocUrl) return null

  const trailId = extractTrailId(wikilocUrl)

  return (
    <div className="wikiloc-embed">
      {trailId ? (
        <iframe
          src={`${WIKILOC_EMBED_BASE}?id=${trailId}`}
          title="Mapa de la ruta a Wikiloc"
          className="wikiloc-embed-frame"
          loading="lazy"
          allow="geolocation"
        />
      ) : null}
      <a
        href={wikilocUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="wikiloc-embed-link"
      >
        Veure la ruta completa a Wikiloc ↗
      </a>
    </div>
  )
}
