import { sql } from './database.mjs'
import { json } from './club.mjs'

export const maxImage = 8 * 1024 * 1024
export function storeImage(id, name, bytes) {
  const header = Buffer.from(bytes.subarray(0, 12)).toString('latin1')
  const type = header.startsWith('\xff\xd8\xff') ? 'image/jpeg'
    : header.startsWith('\x89PNG\r\n\x1a\n') ? 'image/png'
    : header.startsWith('RIFF') && header.slice(8) === 'WEBP' ? 'image/webp' : null
  if (!type || bytes.length > maxImage) throw Error('Choose a JPG, PNG or WebP file up to 8 MB.')
  const created = Date.now()
  sql.prepare('INSERT INTO club_media (id,name,type,size,created,body) VALUES (?,?,?,?,?,?)')
     .run(id, name, type, bytes.length, created, bytes)
  return { id, name, type, size: bytes.length, created }
}
export function image(id) {
  const file = sql.prepare('SELECT type,body FROM club_media WHERE id=?').get(id)
  if (!file) return new Response(null, {status:404})
  return new Response(file.body, { headers: {
    'Content-Type': file.type, 'Content-Disposition': 'inline', 'Cache-Control': 'public, max-age=86400'
  } })
}
export async function upload(request) {
  const name = (new URL(request.url).searchParams.get('name') || 'Club media').slice(0,140)
  const bytes = new Uint8Array(await request.arrayBuffer())
  try { return json(storeImage(crypto.randomUUID(), name, bytes), 201) }
  catch (err) { if (err.code) throw err; return json({error:err.message}, 400) }
}
