// One-time migration from the original club dashboard. Run with the server stopped.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sql } from './lib/database.mjs'
import { validate, commit, readClub } from './lib/club.mjs'
import { storeImage, maxImage } from './lib/media.mjs'

const source = 'https://gitam-entrepreneurs-club-vizag.plushfoal256.chatgpt.site'
const [filename, ...flags] = process.argv.slice(2)
const local = flags.find(x => x.startsWith('--media-dir='))?.slice('--media-dir='.length)
if (!filename || filename.startsWith('--')) {
  console.error('Usage: node import.mjs club-content.json [--media-dir=folder] [--replace]')
  process.exit(1)
}
async function readImage(id) {
  if (local) return readFileSync(join(local,id))
  const response = await fetch(source + '/media/' + id,{redirect:'error',signal:AbortSignal.timeout(25000)})
  if (!response.ok) throw Error('Could not retrieve image ' + id + ' (HTTP ' + response.status + ').')
  const chunks = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    if (size > maxImage) throw Error('Image exceeds 8 MB.')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
try {
  const doc = validate(JSON.parse(readFileSync(filename,'utf8')))
  const images = new Set()
  const visit = value => {
    if (typeof value === 'string' && /^\/media\/[a-f0-9-]{36}$/.test(value)) images.add(value.slice(7))
    else if (value && typeof value === 'object') Object.values(value).forEach(visit)
  }
  visit(doc)
  sql.exec('BEGIN IMMEDIATE')
  const {revision} = await readClub()
  if (revision && !flags.includes('--replace')) throw Error('Existing edits found. Back up your data and use --replace to overwrite website content.')
  let added = 0
  for (const id of images) {
    if (sql.prepare('SELECT 1 FROM club_media WHERE id=?').get(id)) continue
    storeImage(id,'Imported ' + id,await readImage(id))
    added++
  }
  if (!await commit(revision,doc)) throw Error('Content changed during import.')
  sql.exec('COMMIT')
  console.log('Content imported. Added ' + added + ' images. Review /admin/preview after starting the server.')
} catch (err) {
  if (sql.isTransaction) sql.exec('ROLLBACK')
  console.error('Import cancelled. ' + err.message)
  process.exitCode = 1
} finally { sql.close() }
