import { createServer } from 'node:http'
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { root, port, host, origin } from './lib/config.mjs'
import { api } from './lib/api.mjs'
import { authorized, login, logout } from './lib/auth.mjs'
import { json } from './lib/club.mjs'
import { adminPage, missing, publicPage } from './lib/pages.mjs'
import { image, maxImage } from './lib/media.mjs'

const types = {'.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp',
  '.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain'}
const assets = new Map()
for (const name of readdirSync(join(root,'public'),{recursive:true})) {
  const type = types[extname(name)]
  if (type) assets.set('/' + name.replaceAll('\\','/'), {type, bytes:readFileSync(join(root,'public',name))})
}

// Single server process. Only trust Caddy's replacement client address on a private upstream.
const limits = new Map()
function limited(ip, path, max) {
  const key = ip + '|' + path
  const now = Date.now()
  let bucket = limits.get(key)
  if (!bucket || now >= bucket.until) {
    if (limits.size >= 10000) limits.delete(limits.keys().next().value)
    bucket = {count:0, until:now + 60000}
    limits.set(key,bucket)
  }
  return ++bucket.count > max
}
function redirect(cookie) {
  return new Response(null,{status:303,headers:{Location:'/admin','Set-Cookie':cookie}})
}
async function route(req) {
  const {method,headers} = req
  const url = new URL(origin + req.url)
  const path = url.pathname
  if (url.origin !== origin || !req.url.startsWith('/')) return missing()
  const read = method === 'GET' || method === 'HEAD'
  if (read && assets.has(path)) {
    const {bytes,type} = assets.get(path)
    return new Response(bytes,{headers:{'Content-Type':type,'Cache-Control':'public, max-age=0, must-revalidate'}})
  }
  if (!read && !['POST','PUT','PATCH'].includes(method)) return json({error:'Unsupported method.'},405)
  let body
  if (!read) {
    if ((headers.origin && headers.origin !== origin) || ['same-site','cross-site'].includes(headers['sec-fetch-site']))
      return json({error:'Check the configured SITE_URL.'},403)
    const ip = process.env.TRUST_PROXY === '1' && headers['x-real-ip'] || req.socket.remoteAddress
    const max = path === '/login' ? 8 : path === '/api/contact' ? 12 : path === '/api/count' ? 180 : 0
    if (max && limited(ip,path,max)) return path === '/login' ?
      adminPage(false,'Too many attempts. Try again in a minute.',429) : json({error:'Try again in a minute.'},429)
    const limit = path === '/api/upload' ? maxImage : path === '/api/admin' ? 3000000 : path === '/api/contact' ? 60000 : 4096
    if (+headers['content-length'] > limit) return json({error:'Request too large.'},413)
    let size = 0
    const chunks = []
    for await (const chunk of req) {
      size += chunk.length
      if (size > limit) return json({error:'Request too large.'},413)
      chunks.push(chunk)
    }
    body = Buffer.concat(chunks)
  }
  const request = new Request(url,{method:read ? 'GET' : method,headers,body})
  if (path.startsWith('/api/')) return api(request)
  if (method === 'POST' && path === '/login') {
    const password = new URLSearchParams(body.toString()).get('password')
    const cookie = await login(password)
    return cookie ? redirect(cookie) : adminPage(false,'Incorrect password. Try again.',401)
  }
  if (method === 'POST' && path === '/logout') return redirect(logout(request))
  if (!read) return missing()
  if (path === '/admin' || path === '/admin/') return adminPage(authorized(request))
  if (path === '/admin/preview') return authorized(request) ? publicPage(path,true) : missing()
  if (/^\/media\/[a-f0-9-]{36}$/.test(path)) return image(path.slice(7))
  if (path === '/' || path === '/links' || /^\/events\/[a-z0-9-]+$/.test(path)) return publicPage(path)
  return missing()
}

const server = createServer(async (req,res) => {
  let response
  try { response = await route(req) }
  catch (err) {
    if (err instanceof SyntaxError) response = json({error:'Invalid JSON.'},400)
    else {
      console.error(err.message)
      response = json({error:'Server error.'},500)
    }
  }
  res.writeHead(response.status,{
    'Cache-Control':'no-store, private', 'X-Content-Type-Options':'nosniff',
    'X-Frame-Options':'DENY', 'Referrer-Policy':'strict-origin-when-cross-origin',
    'Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    ...Object.fromEntries(response.headers)
  })
  if (req.method === 'HEAD' || !response.body) res.end()
  else res.end(Buffer.from(await response.arrayBuffer()))
})
server.listen(port, host, () => console.log('Club website running at ' + origin))
