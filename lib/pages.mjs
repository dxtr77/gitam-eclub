import { readFileSync } from 'node:fs'
import { root, origin } from './config.mjs'
import { readClub, visible } from './club.mjs'

const club = readFileSync(root + 'views/club.html','utf8')
const office = readFileSync(root + 'views/office.html','utf8')
const escape = text => String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const title = 'Entrepreneurs Club — GITAM Visakhapatnam'

function html(body, {name = title, meta = '', script = '', admin = false, status = 200} = {}) {
  return new Response(`<!doctype html><html lang="en"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(name)}</title><link rel="icon" href="/assets/mark.svg">
  <link rel="stylesheet" href="/style.css">
  ${admin ? '<meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="/office.css">' : ''}
  ${meta}</head><body>${body}${script ? '<script defer src="/'+script+'"></script>' : ''}</body></html>`,
  {status,headers:{'Content-Type':'text/html; charset=utf-8'}})
}

export function adminPage(signedIn, error = '', status = 200) {
  const options = {admin:true,name:'Club office | GITAM',status}
  if (signedIn) return html(office,{...options,script:'office.js'})
  return html(`<main class="login"><section><a href="/" class="brand"><img src="/assets/mark.svg" alt="">Entrepreneurs<br>Club</a>
  <h2>Club office<span>.</span></h2>
  <form action="/login" method="post">
  <label for="password">Admin password</label>
  <input type="password" name="password" id="password" autocomplete="current-password" required maxlength="256">
  ${error ? '<p role="alert">'+escape(error)+'</p>' : ''}
  <button type="submit" class="btn lime">Sign in</button></form>
  <a class="backhome" href="/">Return to website</a></section></main>`,options)
}
export function missing() {
  return html('<main class="wrap block"><h1>Page not found.</h1><a class="btn dark" href="/">Back to home</a></main>',{status:404})
}
export async function publicPage(path, preview = false) {
  const slug = path.startsWith('/events/') ? path.slice(8) : ''
  const view = path === '/links' ? 'links' : ''
  const data = (await readClub()).doc
  const doc = preview ? data : visible(data)
  if (!preview && doc.settings.maintenance) return html(`<main class="wrap block"><img width="56" alt="" src="/assets/mark.svg">
    <h1>Back soon.</h1><p>${escape(doc.settings.maintenanceText || 'The club website is being updated.')}</p></main>`)
  const event = slug && doc.events.find(row => row.slug === slug)
  if (slug && !event) return missing()
  const name = event ? event.title + ' | E-Club GITAM' : title
  const description = escape((event?.description || doc.settings.intro || '').slice(0,175))
  const image = escape(origin + (event?.image || doc.settings.hero || '/assets/stage.webp'))
  const meta = preview ? '<meta name="robots" content="noindex,nofollow">' :
   `<meta name="description" content="${description}"><meta property="og:title" content="${escape(name)}">
    <meta property="og:description" content="${description}"><meta property="og:image" content="${image}">
    <meta property="og:url" content="${escape(origin+path)}"><meta name="twitter:card" content="summary_large_image">`
  const state = escape(JSON.stringify({doc,slug,view,preview}))
  return html(`<div id="club-state" hidden data-config="${state}"></div><div id="club-root">${club}</div>`,
     {name,meta,script:'app.js'})
}
