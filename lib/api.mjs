import { sql } from './database.mjs'
import { readClub, json, validate, sameSite, commit, visible } from './club.mjs'
import fields from './fields.json' with {type:'json'}
import { upload } from './media.mjs'
import { POST as count } from './count.mjs'
import { authorized } from './auth.mjs'

const bad = (error, status = 400) => json({error}, status)
const topics = ['General enquiry','Joining the club','Events','Partnerships','Speaking at an event','Startup pitch']
async function contact(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return bad('Unsupported submission.')
  const raw = await request.text()
  if (raw.length > 15000) return bad('Message too long.', 413)
  const body = JSON.parse(raw)
  const [name,email,topic,content] = ['name','email','topic','content'].map(key =>
    typeof body?.[key] === 'string' ? body[key].trim() : '')
  if (!name || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || !topics.includes(topic) || content.length < 5 || content.length > 6000)
    return bad('Check the name, email address, subject and message.')
  sql.prepare('INSERT INTO messages (id,created_at,name,email,topic,content) VALUES (?,?,?,?,?,?)')
     .run(crypto.randomUUID(),Date.now(),name,email,topic,content)
  return json({ok:true},201)
}

function inbox(params) {
  const before = Number(params.get('before') || Number.MAX_SAFE_INTEGER)
  const status = params.get('status') || 'All'
  if (!Number.isSafeInteger(before)) return bad('Invalid page.')
  const rows = sql.prepare(`SELECT id,created_at AS createdAt,name,email,topic,content,status FROM messages
    WHERE created_at < ? AND (?='All' OR (?='Pitches' AND topic='Startup pitch') OR status=?)
    ORDER BY created_at DESC LIMIT 26`).all(before,status,status,status)
  return json({items:rows.slice(0,25), next:rows.length>25 ? rows[24].createdAt : null})
}

export async function api(request) {
  const {pathname,searchParams} = new URL(request.url)
  const action = request.method + ' ' + pathname
  if (action === 'POST /api/contact') return contact(request)
  if (action === 'POST /api/count') return count(request)
  if (action === 'GET /api/teams') {
    const published = visible((await readClub()).doc)
    return json({team:published.team || [],members:published.members || []})
  }
  if (!authorized(request) || (request.method !== 'GET' && !sameSite(request))) return bad('Sign in at /admin to continue.',403)
  switch (action) {
    case 'GET /api/contact': return inbox(searchParams)
    case 'POST /api/upload': return upload(request)
    case 'GET /api/admin': {
      const {doc,revision} = await readClub()
      const media = sql.prepare('SELECT id,name,type,size,created FROM club_media ORDER BY created DESC').all()
      const metrics = sql.prepare('SELECT * FROM club_metrics ORDER BY visits DESC').all()
      const counts = sql.prepare('SELECT status,count(*) AS total FROM messages GROUP BY status').all()
      return json({doc,revision,media,metrics,counts,fields})
    }
    case 'PUT /api/admin': {
      const input = await request.json()
      let doc
      try { doc = validate(input?.doc) } catch (err) { return bad(err.message) }
      if (JSON.stringify(doc).length > 750000) return bad('Content is too large.',413)
      if (searchParams.get('validate') === '1') return json({doc})
      const revision = input.revision
      if (!Number.isSafeInteger(revision) || revision < 0) return bad('Invalid revision.')
      if (!(await commit(revision,doc))) return bad('A newer edit exists. Save a backup and reload before saving.',409)
      return json({revision:revision+1,doc})
    }
    case 'PATCH /api/admin': {
      const body = await request.json()
      if (typeof body?.id !== 'string' || !['Unread','Read','Replied','Archived'].includes(body.status)) return bad('Invalid status.')
      return json({ok:!!sql.prepare('UPDATE messages SET status=? WHERE id=?').run(body.status,body.id).changes})
    }
    default: return bad('Unknown route.',404)
  }
}
