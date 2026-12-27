// Injecta <title>/<meta> (Open Graph + Twitter Card) per a cada sortida del
// Blog-personal, perquè compartir-la (WhatsApp, Facebook...) i Google mostrin
// el títol i la foto reals, sense dependre que el navegador executi el JS del SPA.
//
// Registrat a netlify.toml per a les rutes /blog-personal/*. Necessita les
// variables d'entorn SUPABASE_URL i SUPABASE_ANON_KEY configurades al
// Netlify Dashboard (Site settings → Environment variables) — poden tenir
// els mateixos valors que VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY, ja que
// la clau anon és pública (surt igualment al bundle del navegador).
import { HTMLRewriter } from 'https://ghuc.cc/worker-tools/html-rewriter/index.ts'

const SITE_NAME = "Corriols de l'Empordà · Blog-personal"
const FALLBACK_IMAGE_PATH = '/logo.png'

const stripHtml = (html) => (html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const escapeAttr = (s) =>
  (s || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

export default async (request, context) => {
  const response = await context.next()

  const url = new URL(request.url)
  const segments = url.pathname.split('/').filter(Boolean)
  const slug = segments[1] // ['blog-personal', ':slug']
  if (!slug) return response

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!supabaseUrl || !supabaseAnonKey) return response

  let outing = null
  try {
    const apiUrl =
      `${supabaseUrl}/rest/v1/outings` +
      `?select=title,body,cover_url&slug=eq.${encodeURIComponent(slug)}&published=is.true&limit=1`
    const res = await fetch(apiUrl, {
      headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` },
    })
    if (res.ok) {
      const rows = await res.json()
      outing = rows?.[0] || null
    }
  } catch {
    return response
  }

  if (!outing) return response

  const title = `${outing.title} · Corriols de l'Empordà`
  const description = stripHtml(outing.body).slice(0, 160) || SITE_NAME
  const image = outing.cover_url || `${url.origin}${FALLBACK_IMAGE_PATH}`
  const pageUrl = url.href

  const setMetaContent = (content) => ({
    element(el) {
      el.setAttribute('content', content)
    },
  })

  let titleTextReplaced = false

  const rewriter = new HTMLRewriter()
    .on('title', {
      text(t) {
        if (!titleTextReplaced) {
          t.replace(title)
          titleTextReplaced = true
        } else if (t.text) {
          t.remove()
        }
      },
    })
    .on('meta[property="og:title"]', setMetaContent(title))
    .on('meta[property="og:description"]', setMetaContent(description))
    .on('meta[property="og:image"]', setMetaContent(image))
    .on('meta[property="og:url"]', setMetaContent(pageUrl))
    .on('meta[name="description"]', setMetaContent(description))
    .on('meta[name="twitter:title"]', setMetaContent(title))
    .on('meta[name="twitter:description"]', setMetaContent(description))
    .on('meta[name="twitter:image"]', setMetaContent(image))
    .on('head', {
      element(el) {
        // Afegeix les etiquetes que no existien a l'index.html original
        // (les .on() anteriors només actualitzen les que ja hi són).
        el.append(
          `
          <meta name="description" content="${escapeAttr(description)}">
          <meta property="og:title" content="${escapeAttr(title)}">
          <meta property="og:description" content="${escapeAttr(description)}">
          <meta property="og:image" content="${escapeAttr(image)}">
          <meta property="og:url" content="${escapeAttr(pageUrl)}">
          <meta property="og:type" content="article">
          <meta name="twitter:card" content="summary_large_image">
          <meta name="twitter:title" content="${escapeAttr(title)}">
          <meta name="twitter:description" content="${escapeAttr(description)}">
          <meta name="twitter:image" content="${escapeAttr(image)}">
          `,
          { html: true },
        )
      },
    })

  return rewriter.transform(response)
}
