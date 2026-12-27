import { supabase } from './supabase'
import { slugify, uploadBlogImage } from './blogStorage'

const TABLE = 'outings'
const PHOTOS_TABLE = 'outing_photos'

const LIST_FIELDS =
  'id, title, slug, outing_date, activity, distance_km, elevation_gain, zone, beyond_emporda, wikiloc_url, cover_url, published, published_at, created_at'

const mapError = (action, error) =>
  new Error(`${action}: ${error?.message || 'Error desconegut de Supabase.'}`)

// Llista de sortides. Per defecte només publicades (vista pública).
export const listOutings = async ({ publishedOnly = true } = {}) => {
  let query = supabase
    .from(TABLE)
    .select(LIST_FIELDS)
    .order('outing_date', { ascending: false })

  if (publishedOnly) query = query.eq('published', true)

  const { data, error } = await query
  if (error) throw mapError('No s\'han pogut carregar les sortides', error)
  return data || []
}

export const getOutingBySlug = async (slug) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw mapError('No s\'ha pogut carregar la sortida', error)
  return data
}

export const getOutingById = async (id) => {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw mapError('No s\'ha pogut carregar la sortida', error)
  return data
}

const ensureUniqueSlug = async (baseSlug, ignoreId = null) => {
  const base = baseSlug || `sortida-${Date.now()}`
  let candidate = base
  let suffix = 2
  // eslint-disable-next-line no-constant-condition
  while (true) {
    let query = supabase.from(TABLE).select('id').eq('slug', candidate)
    if (ignoreId) query = query.neq('id', ignoreId)
    const { data, error } = await query.maybeSingle()
    if (error) throw mapError('No s\'ha pogut validar el slug', error)
    if (!data) return candidate
    candidate = `${base}-${suffix}`
    suffix += 1
  }
}

const buildPayload = (payload) => ({
  title: payload.title,
  outing_date: payload.outing_date || null,
  activity: payload.activity || null,
  distance_km: payload.distance_km === '' ? null : payload.distance_km,
  elevation_gain: payload.elevation_gain === '' ? null : payload.elevation_gain,
  zone: payload.zone || null,
  beyond_emporda: payload.beyond_emporda ?? false,
  wikiloc_url: payload.wikiloc_url || null,
  body: payload.body || '',
  cover_url: payload.cover_url || null,
  published: payload.published ?? false,
  published_at: payload.published_at || null,
})

export const createOuting = async (payload) => {
  const baseSlug = slugify(payload.slug || payload.title)
  const slug = await ensureUniqueSlug(baseSlug)

  const { data, error } = await supabase
    .from(TABLE)
    .insert({ ...buildPayload(payload), slug })
    .select(LIST_FIELDS)
    .single()

  if (error) throw mapError('No s\'ha pogut crear la sortida', error)
  return data
}

export const updateOuting = async (id, payload) => {
  const updates = { ...buildPayload(payload), updated_at: new Date().toISOString() }

  if (payload.slug) {
    updates.slug = await ensureUniqueSlug(slugify(payload.slug), id)
  }

  const { data, error } = await supabase
    .from(TABLE)
    .update(updates)
    .eq('id', id)
    .select(LIST_FIELDS)
    .single()

  if (error) throw mapError('No s\'ha pogut desar la sortida', error)
  return data
}

export const setOutingPublished = async (id, published) => {
  const { data, error } = await supabase
    .from(TABLE)
    .update({ published, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(LIST_FIELDS)
    .single()
  if (error) throw mapError('No s\'ha pogut canviar l\'estat de publicació', error)
  return data
}

export const deleteOuting = async (id) => {
  const { error } = await supabase.from(TABLE).delete().eq('id', id)
  if (error) throw mapError('No s\'ha pogut eliminar la sortida', error)
}

// ─── Galeria de fotos d'una sortida ────────────────────────────────────────
// Reutilitza el bucket "blog" i l'optimitzador WebP via uploadBlogImage().

export const listOutingPhotos = async (outingId) => {
  const { data, error } = await supabase
    .from(PHOTOS_TABLE)
    .select('*')
    .eq('outing_id', outingId)
    .order('created_at', { ascending: true })
  if (error) throw mapError('No s\'han pogut carregar les fotos', error)
  return data || []
}

export const addOutingPhoto = async (outingId, file) => {
  const { url, path } = await uploadBlogImage(file)
  const { data, error } = await supabase
    .from(PHOTOS_TABLE)
    .insert({ outing_id: outingId, url, path })
    .select()
    .single()
  if (error) throw mapError('No s\'ha pogut desar la foto', error)
  return data
}

export const deleteOutingPhoto = async (photo) => {
  const { error: storageError } = await supabase.storage
    .from('blog')
    .remove([photo.path])
  if (storageError) console.warn('No s\'ha pogut esborrar el fitxer del Storage:', storageError)

  const { error } = await supabase.from(PHOTOS_TABLE).delete().eq('id', photo.id)
  if (error) throw mapError('No s\'ha pogut eliminar la foto', error)
}
