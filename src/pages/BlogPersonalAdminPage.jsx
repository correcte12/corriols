import { useEffect, useState, useRef } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ArticleEditor from '../components/blog/ArticleEditor'
import { uploadBlogImage, slugify } from '../lib/blogStorage'
import {
  listOutings,
  getOutingById,
  createOuting,
  updateOuting,
  deleteOuting,
  setOutingPublished,
  listOutingPhotos,
  addOutingPhoto,
  deleteOutingPhoto,
} from '../lib/outingsStorage'
import './BlogAdminPage.css'

const todayStr = () => new Date().toISOString().slice(0, 10)

const EMPTY_FORM = {
  id: null,
  title: '',
  slug: '',
  outing_date: todayStr(),
  activity: 'senderisme',
  distance_km: '',
  elevation_gain: '',
  zone: '',
  beyond_emporda: false,
  wikiloc_url: '',
  body: '',
  cover_url: '',
  published: false,
  published_at: '',
}

export default function BlogPersonalAdminPage() {
  const { isAdmin, loading: authLoading } = useAuth()

  const [outings, setOutings] = useState([])
  const [loadingList, setLoadingList] = useState(true)
  const [form, setForm] = useState(EMPTY_FORM)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [photos, setPhotos] = useState([])
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const coverInputRef = useRef(null)
  const photoInputRef = useRef(null)

  const loadOutings = async () => {
    setLoadingList(true)
    try {
      const data = await listOutings({ publishedOnly: false })
      setOutings(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingList(false)
    }
  }

  useEffect(() => {
    if (isAdmin) loadOutings()
  }, [isAdmin])

  if (authLoading) return null
  if (!isAdmin) return <Navigate to="/login" replace />

  const flashSuccess = (msg) => {
    setSuccess(msg)
    setTimeout(() => setSuccess(''), 3000)
  }

  const startNew = () => {
    setForm({ ...EMPTY_FORM, published_at: todayStr() })
    setPhotos([])
    setEditing(true)
    setError('')
  }

  const startEdit = async (outing) => {
    setError('')
    try {
      const full = await getOutingById(outing.id)
      setForm({
        id: full.id,
        title: full.title || '',
        slug: full.slug || '',
        outing_date: full.outing_date || todayStr(),
        activity: full.activity || 'senderisme',
        distance_km: full.distance_km ?? '',
        elevation_gain: full.elevation_gain ?? '',
        zone: full.zone || '',
        beyond_emporda: full.beyond_emporda || false,
        wikiloc_url: full.wikiloc_url || '',
        body: full.body || '',
        cover_url: full.cover_url || '',
        published: full.published || false,
        published_at: (full.published_at || full.created_at || '').slice(0, 10),
      })
      const photoData = await listOutingPhotos(full.id)
      setPhotos(photoData)
      setEditing(true)
    } catch (err) {
      setError(err.message)
    }
  }

  const cancelEdit = () => {
    setEditing(false)
    setForm(EMPTY_FORM)
    setPhotos([])
  }

  const updateField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const handleCoverFile = async (file) => {
    if (!file) return
    setUploadingCover(true)
    setError('')
    try {
      const { url } = await uploadBlogImage(file)
      updateField('cover_url', url)
    } catch (err) {
      setError(err.message)
    } finally {
      setUploadingCover(false)
    }
  }

  const handlePhotoFiles = async (files) => {
    if (!files?.length || !form.id) return
    setUploadingPhoto(true)
    setError('')
    try {
      for (const file of files) {
        const photo = await addOutingPhoto(form.id, file)
        setPhotos((prev) => [...prev, photo])
      }
      flashSuccess('Fotos afegides.')
    } catch (err) {
      setError(err.message)
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleDeletePhoto = async (photo) => {
    if (!window.confirm('Eliminar aquesta foto?')) return
    setError('')
    try {
      await deleteOutingPhoto(photo)
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
    } catch (err) {
      setError(err.message)
    }
  }

  const handleSave = async (publishOverride) => {
    if (!form.title.trim()) {
      setError('El títol és obligatori.')
      return
    }
    setSaving(true)
    setError('')
    const payload = { ...form, published: publishOverride ?? form.published }
    try {
      if (form.id) {
        await updateOuting(form.id, payload)
        flashSuccess('Sortida desada.')
      } else {
        const created = await createOuting(payload)
        setForm((prev) => ({ ...prev, id: created.id, slug: created.slug }))
        flashSuccess('Sortida creada. Ja pots afegir-hi fotos.')
      }
      if (publishOverride !== undefined) updateField('published', publishOverride)
      await loadOutings()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleTogglePublish = async (outing) => {
    setError('')
    try {
      await setOutingPublished(outing.id, !outing.published)
      await loadOutings()
      if (form.id === outing.id) updateField('published', !outing.published)
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDelete = async (outing) => {
    if (!window.confirm(`Eliminar la sortida "${outing.title}"?`)) return
    setError('')
    try {
      await deleteOuting(outing.id)
      if (form.id === outing.id) cancelEdit()
      await loadOutings()
      flashSuccess('Sortida eliminada.')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className={`badmin-page${editing ? ' badmin-page--editing' : ''}`}>
      <div className="badmin-header">
        <Link to="/blog-personal" className="badmin-back-link">← Blog-personal</Link>
        <p className="badmin-section-label">Administració</p>
        <h1 className="badmin-title">Gestionar sortides</h1>
      </div>

      {error && (
        <div className="badmin-alert badmin-alert-error">
          <span>{error}</span>
          <button onClick={() => setError('')} className="badmin-alert-close">×</button>
        </div>
      )}
      {success && <div className="badmin-alert badmin-alert-success">{success}</div>}

      {!editing ? (
        <div className="badmin-list-view">
          <div className="badmin-list-toolbar">
            <h2 className="badmin-card-title">Sortides ({outings.length})</h2>
            <button onClick={startNew} className="badmin-btn badmin-btn-primary">
              + Nova sortida
            </button>
          </div>
          <div className="badmin-card">
            {loadingList ? (
              <p className="badmin-muted">Carregant...</p>
            ) : outings.length === 0 ? (
              <p className="badmin-muted">Encara no hi ha sortides. Crea la primera.</p>
            ) : (
              <ul className="badmin-list">
                {outings.map((o) => (
                  <li key={o.id} className="badmin-list-item">
                    <div className="badmin-list-main" onClick={() => startEdit(o)}>
                      <p className="badmin-list-title">{o.title}</p>
                      <span className={`badmin-badge${o.published ? ' badmin-badge--pub' : ''}`}>
                        {o.published ? 'Publicada' : 'Esborrany'}
                      </span>
                    </div>
                    <div className="badmin-list-actions">
                      <button onClick={() => startEdit(o)} className="badmin-btn-icon" title="Editar">✎</button>
                      <button
                        onClick={() => handleTogglePublish(o)}
                        className="badmin-btn-icon"
                        title={o.published ? 'Despublicar' : 'Publicar'}
                      >
                        {o.published ? '⏸' : '▲'}
                      </button>
                      <button onClick={() => handleDelete(o)} className="badmin-btn-icon badmin-btn-danger" title="Eliminar">×</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <div className="badmin-editor-view">
          <div className="badmin-editor-bar">
            <button onClick={cancelEdit} className="badmin-btn badmin-btn-muted">← Tornar a la llista</button>
            <div className="badmin-editor-bar-actions">
              <span className={`badmin-badge${form.published ? ' badmin-badge--pub' : ''}`}>
                {form.published ? 'Publicada' : 'Esborrany'}
              </span>
              <button onClick={() => handleSave(false)} disabled={saving} className="badmin-btn badmin-btn-secondary">
                {saving ? 'Desant...' : 'Desar esborrany'}
              </button>
              <button onClick={() => handleSave(true)} disabled={saving} className="badmin-btn badmin-btn-primary">
                {saving ? 'Desant...' : form.published ? 'Desar i publicar' : 'Publicar'}
              </button>
            </div>
          </div>

          <div className="badmin-editor-grid">
            <div className="badmin-editor-main">
              <input
                type="text"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="Títol de la sortida"
                className="badmin-title-input"
              />
              {form.title && !form.id && (
                <p className="badmin-slug-preview">Slug: <code>{slugify(form.slug || form.title)}</code></p>
              )}

              <ArticleEditor value={form.body} onChange={(html) => updateField('body', html)} onError={setError} />

              <div className="badmin-card" style={{ marginTop: '20px' }}>
                <h3 className="badmin-card-title">Galeria de fotos</h3>
                {!form.id ? (
                  <p className="badmin-muted">Desa primer la sortida (com a esborrany) per poder afegir fotos.</p>
                ) : (
                  <>
                    {photos.length > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '8px', marginBottom: '12px' }}>
                        {photos.map((p) => (
                          <div key={p.id} style={{ position: 'relative' }}>
                            <img src={p.url} alt="" style={{ width: '100%', aspectRatio: '1/1', objectFit: 'cover', borderRadius: '8px', display: 'block' }} />
                            <button
                              onClick={() => handleDeletePhoto(p)}
                              className="badmin-btn-icon badmin-btn-danger"
                              style={{ position: 'absolute', top: 2, right: 2, background: 'rgba(255,255,255,0.9)' }}
                              title="Eliminar"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      onClick={() => photoInputRef.current?.click()}
                      className="badmin-btn badmin-btn-secondary"
                      disabled={uploadingPhoto}
                    >
                      {uploadingPhoto ? 'Pujant...' : '+ Afegir fotos'}
                    </button>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        handlePhotoFiles(Array.from(e.target.files || []))
                        e.target.value = ''
                      }}
                    />
                  </>
                )}
              </div>
            </div>

            <aside className="badmin-editor-side">
              <div className="badmin-card">
                <h3 className="badmin-card-title">Dades de la sortida</h3>
                <div className="badmin-field">
                  <label>Data</label>
                  <input
                    type="date"
                    value={form.outing_date}
                    onChange={(e) => updateField('outing_date', e.target.value)}
                    className="badmin-input"
                  />
                </div>
                <div className="badmin-field">
                  <label>Activitat</label>
                  <select
                    value={form.activity}
                    onChange={(e) => updateField('activity', e.target.value)}
                    className="badmin-input"
                  >
                    <option value="senderisme">Senderisme</option>
                    <option value="passeig">Passeig</option>
                    <option value="btt">BTT</option>
                  </select>
                </div>
                <div className="badmin-field">
                  <label>Km</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.distance_km}
                    onChange={(e) => updateField('distance_km', e.target.value)}
                    className="badmin-input"
                  />
                </div>
                <div className="badmin-field">
                  <label>Desnivell positiu (m)</label>
                  <input
                    type="number"
                    value={form.elevation_gain}
                    onChange={(e) => updateField('elevation_gain', e.target.value)}
                    className="badmin-input"
                  />
                </div>
                <div className="badmin-field">
                  <label>Zona</label>
                  <input
                    type="text"
                    value={form.zone}
                    onChange={(e) => updateField('zone', e.target.value)}
                    placeholder="Ex: Alt Empordà, Pirineus..."
                    className="badmin-input"
                  />
                </div>
                <div className="badmin-field" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="checkbox"
                    id="beyond_emporda"
                    checked={form.beyond_emporda}
                    onChange={(e) => updateField('beyond_emporda', e.target.checked)}
                  />
                  <label htmlFor="beyond_emporda" style={{ margin: 0 }}>Més enllà de l'Empordà</label>
                </div>
                <div className="badmin-field">
                  <label>URL de Wikiloc</label>
                  <input
                    type="url"
                    value={form.wikiloc_url}
                    onChange={(e) => updateField('wikiloc_url', e.target.value)}
                    placeholder="https://ca.wikiloc.com/..."
                    className="badmin-input"
                  />
                </div>
              </div>

              <div className="badmin-card">
                <h3 className="badmin-card-title">Data de publicació</h3>
                <input
                  type="date"
                  value={form.published_at}
                  onChange={(e) => updateField('published_at', e.target.value)}
                  className="badmin-input"
                />
              </div>

              <div className="badmin-card">
                <h3 className="badmin-card-title">Portada</h3>
                {form.cover_url ? (
                  <div className="badmin-cover-preview">
                    <img src={form.cover_url} alt="Portada" />
                    <button onClick={() => updateField('cover_url', '')} className="badmin-btn-icon badmin-btn-danger" title="Treure portada">×</button>
                  </div>
                ) : (
                  <button
                    onClick={() => coverInputRef.current?.click()}
                    className="badmin-btn badmin-btn-secondary badmin-btn-full"
                    disabled={uploadingCover}
                  >
                    {uploadingCover ? 'Pujant...' : 'Pujar portada'}
                  </button>
                )}
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    handleCoverFile(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </div>
            </aside>
          </div>
        </div>
      )}
    </div>
  )
}
