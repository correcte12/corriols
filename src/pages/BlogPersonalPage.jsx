import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { listOutings } from '../lib/outingsStorage'
import './BlogPersonalPage.css'

const ACTIVITY_LABELS = {
  senderisme: 'Senderisme',
  passeig: 'Passeig',
  btt: 'BTT',
}

const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('ca-ES', { day: 'numeric', month: 'long', year: 'numeric' })
    : ''

function OutingCard({ outing }) {
  return (
    <Link to={`/blog-personal/${outing.slug}`} className="bp-card">
      <div className="bp-card-cover">
        {outing.cover_url ? (
          <img src={outing.cover_url} alt={outing.title} loading="lazy" />
        ) : (
          <div className="bp-card-no-cover">Corriols</div>
        )}
        {outing.activity && (
          <span className="bp-card-activity-badge">
            {ACTIVITY_LABELS[outing.activity] || outing.activity}
          </span>
        )}
      </div>
      <div className="bp-card-body">
        <h3 className="bp-card-title">{outing.title}</h3>
        <p className="bp-card-meta">{formatDate(outing.outing_date)}{outing.zone ? ` · ${outing.zone}` : ''}</p>
        <p className="bp-card-stats">
          {outing.distance_km != null && <span>{outing.distance_km} km</span>}
          {outing.elevation_gain != null && <span>{outing.elevation_gain} m+</span>}
        </p>
      </div>
    </Link>
  )
}

export default function BlogPersonalPage() {
  const { isAdmin } = useAuth()
  const [outings, setOutings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activityFilter, setActivityFilter] = useState('all')
  const [zoneFilter, setZoneFilter] = useState('all')
  const [yearFilter, setYearFilter] = useState('all')

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const data = await listOutings({ publishedOnly: true })
        setOutings(data)
      } catch (err) {
        setError(err.message || 'No s\'han pogut carregar les sortides.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const activities = useMemo(
    () => [...new Set(outings.map((o) => o.activity).filter(Boolean))],
    [outings],
  )
  const zones = useMemo(
    () => [...new Set(outings.map((o) => o.zone).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ca')),
    [outings],
  )
  const years = useMemo(
    () => [...new Set(outings.map((o) => o.outing_date?.slice(0, 4)).filter(Boolean))].sort().reverse(),
    [outings],
  )

  const filtered = outings.filter((o) => {
    if (activityFilter !== 'all' && o.activity !== activityFilter) return false
    if (zoneFilter !== 'all' && o.zone !== zoneFilter) return false
    if (yearFilter !== 'all' && o.outing_date?.slice(0, 4) !== yearFilter) return false
    return true
  })

  const empordaOutings = filtered.filter((o) => !o.beyond_emporda)
  const beyondOutings = filtered.filter((o) => o.beyond_emporda)

  return (
    <div className="bp-page">
      <div className="bp-header">
        <p className="bp-section-label">Blog-personal</p>
        <h1 className="bp-title">Les meves sortides</h1>
        <p className="bp-subtitle">Senderisme, passeigs i BTT per l'Empordà i més enllà.</p>
        {isAdmin && (
          <Link to="/admin/blog-personal" className="bp-admin-btn">
            Gestionar sortides
          </Link>
        )}
      </div>

      {outings.length > 0 && (
        <div className="bp-filters">
          <div className="bp-filter-group">
            <button
              className={`bp-filter-btn${activityFilter === 'all' ? ' active' : ''}`}
              onClick={() => setActivityFilter('all')}
            >
              Totes
            </button>
            {activities.map((a) => (
              <button
                key={a}
                className={`bp-filter-btn${activityFilter === a ? ' active' : ''}`}
                onClick={() => setActivityFilter(a)}
              >
                {ACTIVITY_LABELS[a] || a}
              </button>
            ))}
          </div>

          <div className="bp-filter-selects">
            <select value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)} className="bp-select">
              <option value="all">Totes les zones</option>
              {zones.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
            <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="bp-select">
              <option value="all">Tots els anys</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>
      )}

      {loading && <div className="bp-status">Carregant sortides...</div>}
      {!loading && error && <div className="bp-error">{error}</div>}
      {!loading && !error && outings.length === 0 && (
        <div className="bp-status">Encara no hi ha sortides publicades.</div>
      )}

      {!loading && !error && filtered.length === 0 && outings.length > 0 && (
        <div className="bp-status">Cap sortida coincideix amb els filtres.</div>
      )}

      {!loading && !error && empordaOutings.length > 0 && (
        <section className="bp-section">
          <h2 className="bp-section-title">A l'Empordà</h2>
          <div className="bp-grid">
            {empordaOutings.map((o) => <OutingCard key={o.id} outing={o} />)}
          </div>
        </section>
      )}

      {!loading && !error && beyondOutings.length > 0 && (
        <section className="bp-section">
          <h2 className="bp-section-title">Més enllà de l'Empordà</h2>
          <div className="bp-grid">
            {beyondOutings.map((o) => <OutingCard key={o.id} outing={o} />)}
          </div>
        </section>
      )}
    </div>
  )
}
