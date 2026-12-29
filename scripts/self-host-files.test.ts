// The folder an owner downloads (deploy/self-host): what .env.example lists, and how the
// services are locked down. `check:self-host` runs it, which needs Docker.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { OWNER_SETTINGS, UNLISTED_SETTINGS } from '../apps/reader/site-settings.mjs'

const read = (name: string) => readFileSync(new URL(`../deploy/self-host/${name}`, import.meta.url), 'utf8')

type Service = {
  image: string
  privileged?: boolean
  read_only?: boolean
  cap_drop?: string[]
  cap_add?: string[]
  security_opt?: string[]
  restart?: string
  logging?: { options?: Record<string, string> }
}
const services = () => Object.entries((Bun.YAML.parse(read('compose.yml')) as { services: Record<string, Service> }).services)

test('.env.example lists the settings an owner sets, and no other SITE_* name', () => {
  const example = read('.env.example')
  // Each on a line of its own, set or commented out.
  const listed = [...example.matchAll(/^(?:# )?(SITE_[A-Z_]+)=/gm)].map((match) => match[1])
  // The compose file sets the branding folder.
  const wanted = OWNER_SETTINGS.filter((name) => name !== 'SITE_BRANDING_DIR')
  expect(listed.sort()).toEqual([...wanted].sort())
  const named = new Set(example.match(/SITE_[A-Z_]+/g))
  expect([...named].filter((name) => !wanted.includes(name))).toEqual([])
  expect(UNLISTED_SETTINGS.filter((name) => named.has(name))).toEqual([])
})

test('no service is privileged, has the Docker socket or runs a latest image', () => {
  expect(read('compose.yml')).not.toContain('docker.sock')
  for (const [name, service] of services()) {
    expect(service.privileged, name).toBeUndefined()
    // A tag, or one the owner must give.
    expect(service.image, name).toMatch(/:(\d[\w.-]*|\$\{PERMAPRESS_VERSION:\?[^}]*\})$/)
    expect(service.image, name).not.toContain('latest')
  }
})

test('every service is read-only, without capabilities, restarted and kept to 30 MB of logs', () => {
  expect(services().map(([name]) => name).sort()).toEqual(['http', 'https', 'pages', 'reader'])
  for (const [name, service] of services()) {
    expect(service.read_only, name).toBe(true)
    expect(service.cap_drop, name).toEqual(['ALL'])
    expect(service.security_opt, name).toEqual(['no-new-privileges:true'])
    expect(service.restart, name).toBe('unless-stopped')
    expect(service.logging?.options, name).toEqual({ 'max-size': '10m', 'max-file': '3' })
  }
})

test('only Caddy is given a capability back, the one to listen on a low port', () => {
  const added = services().flatMap(([name, service]) => (service.cap_add ? [[name, service.cap_add]] : []))
  expect(added.sort()).toEqual([
    ['http', ['NET_BIND_SERVICE']],
    ['https', ['NET_BIND_SERVICE']],
  ])
})
