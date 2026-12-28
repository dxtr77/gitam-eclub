import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve, join } from 'node:path'

export const root = fileURLToPath(new URL('../', import.meta.url))
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'))
process.umask(0o077)
export const dataDir = resolve(root, process.env.DATA_DIR || 'data')
mkdirSync(dataDir, { recursive: true, mode: 0o700 })
export const credentials = join(dataDir, 'admin.json')
export const host = process.env.HOST || '127.0.0.1'
export const port = Number(process.env.PORT || 3080)
const url = new URL(process.env.SITE_URL || 'http://localhost:' + port)
if (url.pathname !== '/' || url.search || url.hash || url.username || url.password ||
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)))) {
  throw Error('Use a complete HTTPS origin for SITE_URL or HTTP on localhost.')
}
export const origin = url.origin
export const secure = url.protocol === 'https:'
