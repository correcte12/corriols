import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { useAuth } from '../context/AuthContext'
import { getOutingBySlug, listOutingPhotos } from '../lib/outingsStorage'
import WikilocEmbed from '../components/outings/WikilocEmbed'
import './OutingPage.css'

const ACTIVITY_LABELS = {
  senderisme: 'Senderisme',
  passeig: 'Passeig',
  btt: 'BTT',
}

const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('ca-ES', { day: 'numeric', month: 'long', year: 'numeric' })
    : ''

export default function OutingPage() {
  const { slug } = useParams()
  const { isAdmin } = useAuth()
  const [outing, setOuting] = useState(null)
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const data = await getOutingBySlug(slug)
        if (!data || (!data.published && !isAdmin)) {
          setError('Aquesta sortida no existeix o no està disponible.')
        } else {
          setOuting(data)
          const photoData = await listOutingPhotos(data.id)
          setPhotos(photoData)
        }
      } catch (err) {
        setError(err.message || 'No s\'ha pogut carregar la sortida.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [slug, isAdmin])

  if (loading) return <div className="outing-page"><div className="outing-status">Carregant...</div></div>

  if (error) {
    return (
      <div className="outing-page">
        <div className="outing-error">{error}</div>
        <Link to="/blog-personal" className="outing-back-link">← Tornar al Blog-personal</Link>
      </div>
    )
  }

  const safeHtml = DOMPurify.sanitize(outing.body || '', { ADD_ATTR: ['target', 'rel'] })

  return (
    <article className="outing-page">
      <Link to="/blog-personal" className="outing-back-link">← Tornar al Blog-personal</Link>

      {!outing.published && (
        <div className="outing-draft-notice">Esborrany — només tu el pots veure.</div>
      )}

      <header className="outing-head">
        <h1 className="outing-title">{outing.title}</h1>
        <div className="outing-meta">
          {outing.activity && <span className="outing-badge">{ACTIVITY_LABELS[outing.activity] || outing.activity}</span>}
          <span>{formatDate(outing.outing_date)}</span>
          {outing.zone && <span>{outing.zone}</span>}
        </div>
        <div className="outing-stats">
          {outing.distance_km != null && <span>{outing.distance_km} km</span>}
          {outing.elevation_gain != null && <span>{outing.elevation_gain} m+</span>}
        </div>
      </header>

      {outing.cover_url && (
        <img src={outing.cover_url} alt={outing.title} className="outing-cover" />
      )}

      {outing.wikiloc_url && <WikilocEmbed wikilocUrl={outing.wikiloc_url} />}

      {outing.body && (
        <div className="outing-body" dangerouslySetInnerHTML={{ __html: safeHtml }} />
      )}

      {photos.length > 0 && (
        <div className="outing-gallery">
          {photos.map((p) => (
            <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" className="outing-gallery-item">
              <img src={p.url} alt="" loading="lazy" />
            </a>
          ))}
        </div>
      )}
    </article>
  )
}
