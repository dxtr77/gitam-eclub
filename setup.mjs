import { randomBytes, scryptSync } from 'node:crypto'
import { existsSync, renameSync, writeFileSync } from 'node:fs'
import { credentials, origin } from './lib/config.mjs'

if (existsSync(credentials) && !process.argv.includes('--reset')) {
  console.error('Already configured. To rotate the password, stop the server and run node setup.mjs --reset.')
  process.exit(1)
}
const password = randomBytes(24).toString('base64url')
const salt = randomBytes(16).toString('hex')
const hash = scryptSync(password, salt, 64).toString('hex')
const tmp = credentials + '.' + randomBytes(8).toString('hex')
writeFileSync(tmp, JSON.stringify({ salt, hash }), { flag: 'wx', mode: 0o600 })
renameSync(tmp, credentials)
console.log('Admin URL     ' + origin + '/admin')
console.log('Password      ' + password)
console.log('Save this password in your password manager. It is displayed only once.')
