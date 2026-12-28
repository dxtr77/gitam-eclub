import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { promisify } from 'node:util'
import { credentials, secure } from './config.mjs'

if (!existsSync(credentials)) throw Error('Run node setup.mjs before starting the server.')
const { salt, hash } = JSON.parse(readFileSync(credentials, 'utf8'))
const derive = promisify(scrypt)
const sessions = new Map()
const lifetime = 8 * 60 * 60
const key = secure ? '__Host-club' : 'club'
const cookie = (token, age) => key + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + age + (secure ? '; Secure' : '')
function token(request) {
  const pair = (request.headers.get('cookie') || '').split(';').map(x => x.trim()).find(x => x.startsWith(key + '='))
  return pair?.slice(key.length + 1)
}
export function authorized(request) {
  return (sessions.get(token(request)) || 0) > Date.now()
}
export async function login(password) {
  if (!password || password.length > 256) return null
  const bytes = await derive(password, salt, 64)
  if (!timingSafeEqual(bytes, Buffer.from(hash, 'hex'))) return null
  for (const [id, until] of sessions) if (until <= Date.now()) sessions.delete(id)
  const id = randomBytes(32).toString('hex')
  sessions.set(id, Date.now() + lifetime * 1000)
  return cookie(id, lifetime)
}
export function logout(request) {
  sessions.delete(token(request))
  return cookie('', 0)
}
