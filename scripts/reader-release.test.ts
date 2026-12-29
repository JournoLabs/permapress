// The steps of the Reader's release that decide something, against a registry on loopback and
// stand-ins for gh, skopeo and docker. What they publish can't be taken back, so the cases are the
// ones where a run is repeated, or an answer doesn't tell.
import { afterEach, beforeEach, expect, setDefaultTimeout, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const SCRIPT = join(import.meta.dir, 'reader-release.mjs')
const sha256 = (bytes: string) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`

// Each starts a few processes, which is slow on a loaded machine.
setDefaultTimeout(60_000)

let dir: string
let env: Record<string, string>

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'reader-release-test-'))
  mkdirSync(join(dir, 'bin'))
  env = {
    PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
    HOME: dir,
    DIR: dir,
    GITHUB_REPOSITORY: 'o/r',
    GITHUB_ACTOR: 'someone',
    GH_TOKEN: 'let-me-in',
  }
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

/** A command that writes its arguments to a log, then runs `body`. */
const command = (name: string, body: string) => {
  writeFileSync(join(dir, 'bin', name), `#!/usr/bin/env bash\necho "${name} $*" >> "$DIR/log"\n${body}\n`)
  chmodSync(join(dir, 'bin', name), 0o755)
}
const log = () => (existsSync(join(dir, 'log')) ? readFileSync(join(dir, 'log'), 'utf8').trim().split('\n') : [])

async function run(...args: string[]) {
  const child = Bun.spawn(['node', SCRIPT, ...args], { env, cwd: join(import.meta.dir, '..'), stdout: 'pipe', stderr: 'pipe' })
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, out: out.trim(), err: err.trim() }
}

test('a tag names a release only by the version its commit carries', async () => {
  const { version } = JSON.parse(readFileSync(join(import.meta.dir, '../package.json'), 'utf8')) as { version: string }
  expect(await run('version', `v${version}`)).toEqual({ code: 0, out: version, err: '' })
  expect((await run('version', 'v999.0.0')).err).toContain(`package.json says ${version}`)
  for (const tag of [version, 'v1', 'v1.2', 'v01.2.3', 'v1.2.3-preview', 'v1.2.3+1', 'v1.2.3;id', 'v$(id)', 'v1.2.3\nx=1']) {
    const { code, out, err } = await run('version', tag)
    expect([tag, code, out]).toEqual([tag, 1, ''])
    expect(err).toContain("doesn't name a release")
  }
})

test('the previous release is the highest one below that has its folder', async () => {
  const release = (version: string, assets = [`permapress-self-host-${version}.tar.gz`]) =>
    JSON.stringify({ tag: `v${version}`, assets })
  const releases = ['1.10.0', '1.9.0', '1.9.1-rc.10', '1.9.1-rc.9', '2.0.0', '0.9.0']
  writeFileSync(
    join(dir, 'releases'),
    [...releases.map((v) => release(v)), release('1.9.5', ['Permapress.dmg']), '{"tag":"nightly","assets":[]}'].join('\n'),
  )
  command('gh', 'cat "$DIR/releases"')
  for (const [version, expected] of [
    ['1.10.1', '1.10.0'],
    ['1.10.0', '1.9.1-rc.10'],
    ['1.9.1', '1.9.1-rc.10'],
    ['1.9.1-beta', '1.9.0'],
    ['0.9.0', ''],
  ]) {
    expect(await run('previous', version)).toEqual({ code: 0, out: expected, err: '' })
  }
  command('gh', ':')
  expect(await run('previous', '1.0.0')).toEqual({ code: 0, out: '', err: '' })
  command('gh', 'echo "HTTP 502" >&2; exit 1')
  const failed = await run('previous', '1.0.0')
  expect([failed.code, failed.out]).toEqual([1, ''])
  expect(failed.err).toContain('HTTP 502')
})

test('the archive is every file of the folder but what builds the image, under one name', async () => {
  expect((await run('pack', '1.2.3', dir)).err).toBe('')
  const list = Bun.spawnSync(['tar', '-tzf', join(dir, 'permapress-self-host-1.2.3.tar.gz')]).stdout.toString()
  const tracked = Bun.spawnSync(['git', 'ls-tree', '-r', '--name-only', 'HEAD:deploy/self-host'], {
    cwd: join(import.meta.dir, '..'),
  }).stdout.toString()
  const files = tracked.trim().split('\n').filter((file) => !file.startsWith('Dockerfile'))
  expect(files).toContain('compose.yml')
  expect(list.trim().split('\n').filter((file) => !file.endsWith('/')).sort()).toEqual(files.map((file) => `permapress/${file}`).sort())
  expect(list).toContain('permapress/branding/')
})

// ---------------------------------------------------------------------------------------------
// push

/** An image as `save` leaves it. */
function saved(architecture: string, version = '1.2.3') {
  const folder = join(dir, `${architecture}-${version}`)
  mkdirSync(folder)
  const config = JSON.stringify({
    architecture,
    config: { Healthcheck: { Test: ['CMD', 'true'] }, Labels: { 'org.opencontainers.image.version': version } },
  })
  writeFileSync(join(folder, sha256(config).replace('sha256:', '')), config)
  const manifest = JSON.stringify({ config: { digest: sha256(config) } })
  writeFileSync(join(folder, 'manifest.json'), manifest)
  return { folder, digest: sha256(manifest) }
}

/**
 * A registry that asks for a token, holding `tags` and whatever the stand-in for skopeo sent. The
 * stand-in for buildx names what it is told to. `answer` replaces an answer.
 */
async function withRegistry(
  { tags = {}, answer }: { tags?: Record<string, string[]>; answer?: (reference: string, accept: string) => Response | undefined },
  body: (image: string) => Promise<void>,
) {
  command('skopeo', 'echo "${@: -1}" | sed "s/.*@//" >> "$DIR/sent"')
  command('docker', 'printf "%s\\n" "${@:6}" | sed "s/.*@//" > "$DIR/named"')
  const lines = (name: string) =>
    existsSync(join(dir, name)) ? readFileSync(join(dir, name), 'utf8').trim().split('\n') : undefined
  const unknown = () => Response.json({ errors: [{ code: 'MANIFEST_UNKNOWN', message: 'manifest unknown' }] }, { status: 404 })
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch(request) {
      const url = new URL(request.url)
      if (url.pathname === '/token') {
        const login = request.headers.get('authorization') === `Basic ${btoa('someone:let-me-in')}`
        const scope = url.searchParams.get('scope') === 'repository:o/reader:pull,push'
        return login && scope ? Response.json({ token: 'granted' }) : new Response('denied', { status: 403 })
      }
      if (request.headers.get('authorization') !== 'Bearer granted') {
        const challenge = `Bearer realm="${url.origin}/token",service="here",scope="repository:x:pull"`
        return new Response('', { status: 401, headers: { 'www-authenticate': challenge } })
      }
      const reference = url.pathname.replace('/v2/o/reader/manifests/', '')
      const replaced = answer?.(reference, request.headers.get('accept') ?? '')
      if (replaced) return replaced
      if (reference.startsWith('sha256:')) return lines('sent')?.includes(reference) ? Response.json({}) : unknown()
      const digests = tags[reference] ?? lines('named')
      return digests ? Response.json({ manifests: digests.map((digest) => ({ digest })) }) : unknown()
    },
  })
  try {
    await body(`127.0.0.1:${server.port}/o/reader`)
  } finally {
    await server.stop(true)
  }
}

test('a new version is sent by digest, and named last', async () => {
  const [amd, arm] = [saved('amd64'), saved('arm64')]
  await withRegistry({}, async (image) => {
    const first = await run('push', `${image}:1.2.3`, amd.folder, arm.folder)
    expect([first.code, first.err]).toEqual([0, ''])
    expect(log()).toEqual([
      `skopeo copy --preserve-digests dir:${amd.folder} docker://${image}@${amd.digest}`,
      `skopeo copy --preserve-digests dir:${arm.folder} docker://${image}@${arm.digest}`,
      `docker buildx imagetools create --tag ${image}:1.2.3 ${image}@${amd.digest} ${image}@${arm.digest}`,
    ])
    // Run again, as when attaching the folder failed.
    rmSync(join(dir, 'log'))
    const again = await run('push', `${image}:1.2.3`, amd.folder, arm.folder)
    expect([again.code, again.err]).toEqual([0, ''])
    expect(again.out).toContain('already published')
    expect(log()).toEqual([])
  })
})

test('a run that ended between the two images starts over', async () => {
  const [amd, arm] = [saved('amd64'), saved('arm64')]
  await withRegistry({}, async (image) => {
    command('skopeo', '[[ "$*" == *arm64* ]] && { echo "connection reset" >&2; exit 1; }; echo "${@: -1}" | sed "s/.*@//" >> "$DIR/sent"')
    const broken = await run('push', `${image}:1.2.3`, amd.folder, arm.folder)
    expect(broken.code).toBe(1)
    expect(broken.err).toContain('connection reset')
    expect(log().filter((line) => line.startsWith('docker'))).toEqual([])
    command('skopeo', 'echo "${@: -1}" | sed "s/.*@//" >> "$DIR/sent"')
    expect((await run('push', `${image}:1.2.3`, amd.folder, arm.folder)).code).toBe(0)
  })
})

test('a version that is published as something else is left alone', async () => {
  const [amd, arm] = [saved('amd64'), saved('arm64')]
  for (const digests of [[amd.digest, sha256('other')], [amd.digest], []]) {
    await withRegistry({ tags: { '1.2.3': digests } }, async (image) => {
      const { code, err } = await run('push', `${image}:1.2.3`, amd.folder, arm.folder)
      expect(code).toBe(1)
      expect(err).toContain('already published')
      expect(log()).toEqual([])
    })
  }
})

test('nothing is sent when the registry does not say whether it has the version', async () => {
  const [amd, arm] = [saved('amd64'), saved('arm64')]
  for (const answer of [
    () => new Response('unavailable', { status: 503 }),
    () => Response.json({ errors: [{ code: 'DENIED' }] }, { status: 403 }),
    () => new Response('<h1>Not found</h1>', { status: 404 }),
  ]) {
    await withRegistry({ answer }, async (image) => {
      const { code, err } = await run('push', `${image}:1.2.3`, amd.folder, arm.folder)
      expect(code).toBe(1)
      expect(err).toContain("Can't tell")
      expect(log()).toEqual([])
    })
  }
  env.GH_TOKEN = 'wrong'
  await withRegistry({}, async (image) => {
    const { code, err } = await run('push', `${image}:1.2.3`, amd.folder, arm.folder)
    expect(code).toBe(1)
    expect(err).toContain('no access')
    expect(log()).toEqual([])
  })
})

test('a version that holds a manifest of a type not asked for is not free', async () => {
  const [amd, arm] = [saved('amd64'), saved('arm64')]
  // As registry:2 and ghcr.io answer when Accept leaves out the type of what they hold.
  const type = 'application/vnd.oci.image.manifest.v1+json'
  const hidden = 'OCI manifest found, but accept header does not support OCI manifests'
  for (const [holds, error] of [
    [type, 'already published'],
    ['application/vnd.example.other+json', "Can't tell"],
  ]) {
    const answer = (_: string, accept: string) =>
      accept.split(', ').includes(holds)
        ? Response.json({ mediaType: holds, config: {}, layers: [] })
        : Response.json({ errors: [{ code: 'MANIFEST_UNKNOWN', message: hidden }] }, { status: 404 })
    await withRegistry({ answer }, async (image) => {
      const { code, err } = await run('push', `${image}:1.2.3`, amd.folder, arm.folder)
      expect(code).toBe(1)
      expect(err).toContain(error)
      expect(log()).toEqual([])
    })
  }
})

test('the version is not named when what was sent cannot be read back', async () => {
  const [amd, arm] = [saved('amd64'), saved('arm64')]
  const answer = () => Response.json({ errors: [{ code: 'MANIFEST_UNKNOWN', message: 'manifest unknown' }] }, { status: 404 })
  await withRegistry({ answer }, async (image) => {
    const { code, err } = await run('push', `${image}:1.2.3`, amd.folder, arm.folder)
    expect(code).toBe(1)
    expect(err).toContain("Can't read back")
    expect(log().filter((line) => line.startsWith('docker'))).toEqual([])
  })
})

test('images of another version, or twice of one architecture, are not sent', async () => {
  const [amd, arm, old] = [saved('amd64'), saved('arm64'), saved('arm64', '1.2.2')]
  await withRegistry({}, async (image) => {
    expect((await run('push', `${image}:1.2.3`, amd.folder, old.folder)).err).toContain('built as 1.2.2')
    expect((await run('push', `${image}:1.2.3`, arm.folder, arm.folder)).err).toContain('one amd64 and one arm64')
    expect(log()).toEqual([])
  })
})

// ---------------------------------------------------------------------------------------------
// attach

/** gh, with a release once `$DIR/release` exists. `create` is what making one does. */
const gh = (create: string) =>
  command(
    'gh',
    `case "$2" in
  view) if [ -f "$DIR/release" ]; then cat "$DIR/release"; else echo "release not found" >&2; exit 1; fi ;;
  create) ${create} ;;
esac`,
  )
const NONE = '{"assets":[]}'
const steps = () => log().map((line) => line.split(' ')[2])

function archive() {
  const file = join(dir, 'permapress-self-host-1.2.3.tar.gz')
  writeFileSync(file, 'the folder')
  return file
}
const release = (asset?: object) =>
  writeFileSync(join(dir, 'release'), JSON.stringify({ assets: asset ? [{ name: 'permapress-self-host-1.2.3.tar.gz', ...asset }] : [] }))

test('the folder is attached to the release the desktop workflow made, or to a new one', async () => {
  const file = archive()
  release()
  gh('exit 1')
  expect((await run('attach', '1.2.3', file)).code).toBe(0)
  expect(steps()).toEqual(['view', 'upload'])

  rmSync(join(dir, 'log'))
  rmSync(join(dir, 'release'))
  gh(`echo '${NONE}' > "$DIR/release"`)
  expect((await run('attach', '1.2.3', file)).code).toBe(0)
  expect(steps()).toEqual(['view', 'create', 'view', 'upload'])
  expect(log()[1]).toContain('--verify-tag')
  expect(log()[1]).not.toContain('--prerelease')
})

test('a release made at the same moment is used', async () => {
  gh(`echo '${NONE}' > "$DIR/release"; echo "a release with the same tag name already exists" >&2; exit 1`)
  expect((await run('attach', '1.2.3', archive())).code).toBe(0)
  expect(steps()).toEqual(['view', 'create', 'view', 'upload'])
})

test('no release is made when it is not known whether there is one', async () => {
  command('gh', 'echo "HTTP 502" >&2; exit 1')
  const { code, err } = await run('attach', '1.2.3', archive())
  expect(code).toBe(1)
  expect(err).toContain('HTTP 502')
  expect(steps()).toEqual(['view'])
})

test('a folder already attached is kept, and only a broken-off upload is replaced', async () => {
  const file = archive()
  gh('exit 1')
  release({ state: 'uploaded', digest: sha256('the folder') })
  expect((await run('attach', '1.2.3', file)).out).toContain('already attached')
  release({ state: 'uploaded', digest: sha256('another') })
  expect((await run('attach', '1.2.3', file)).err).toContain('has another')
  expect(steps()).toEqual(['view', 'view'])
  release({ state: 'starter' })
  expect((await run('attach', '1.2.3', file)).code).toBe(0)
  expect(log().at(-1)).toContain('--clobber')
})

// ---------------------------------------------------------------------------------------------
// check-reader-image-all

test('the three checks of an image all run and print, and any that fails is named', async () => {
  // The limit, then the command.
  command('timeout', '[ "$1" = 5m ] && shift && exec "$@"')
  command('bun', 'echo "output of $2"; [ "$2" != "${FAIL:-}" ] || exit "$CODE"')
  const all = async (...args: string[]) => {
    const child = Bun.spawn([join(import.meta.dir, 'check-reader-image-all'), ...args], { env, stdout: 'pipe', stderr: 'pipe' })
    const [out, code] = await Promise.all([new Response(child.stdout).text(), child.exited])
    return { out, code }
  }
  const checks = ['reader-image', 'page-cache', 'self-host']
  const printed = checks.map((check) => `::group::check:${check}\noutput of check:${check}\n::endgroup::\n`).join('')

  expect(await all('reader:1', '--from', '/old folder', '0.9.0')).toEqual({ code: 0, out: printed })
  expect(log().filter((line) => line.startsWith('bun')).sort()).toEqual([
    'bun run check:page-cache',
    'bun run check:reader-image reader:1',
    'bun run check:self-host reader:1 --from /old folder 0.9.0',
  ])
  for (const [i, check] of checks.entries()) {
    env.FAIL = `check:${check}`
    env.CODE = String(3 + i)
    const error = `::error::Failed: ${check} (exit ${3 + i}). Exit 124 is the time limit.\n`
    expect(await all('reader:1')).toEqual({ code: 1, out: printed + error })
  }
  expect((await all()).code).not.toBe(0)
})
