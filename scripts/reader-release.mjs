/**
 * The steps of `.github/workflows/reader-image.yml` that decide something, which publishes the
 * Reader's image and the folder an owner downloads. A published version is never replaced: `push`
 * and `attach` leave alone what is already there if it is the same, and stop if it isn't.
 *
 *   node scripts/reader-release.mjs version <tag>               prints the version a tag names
 *   node scripts/reader-release.mjs previous <version>          prints the one before it, if any
 *   node scripts/reader-release.mjs pack <version> <folder>     the archive an owner downloads
 *   node scripts/reader-release.mjs save <image:tag> <folder>   an image, as it will be pushed
 *   node scripts/reader-release.mjs push <image:version> <folder> <folder>   one per architecture
 *   node scripts/reader-release.mjs attach <version> <archive>  to the version's GitHub release
 *
 * `previous` and `attach` need `gh` and GITHUB_REPOSITORY. `save` and `push` need skopeo. `push`
 * needs GITHUB_ACTOR and GH_TOKEN, and Docker logged in with them.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

const REQUEST_MS = 60_000
/** What an owner downloads. compose.yml names the image, so the Dockerfile stays behind. */
const PACKAGE = ['compose.yml', '.env.example', 'Caddyfile', 'nginx.conf', 'branding']
const PRE_RELEASES = ['alpha', 'beta', 'rc']
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(alpha|beta|rc)(?:\.(0|[1-9]\d*))?)?$/

const archiveName = (version) => `permapress-self-host-${version}.tar.gz`

/** Its output. Throws with what the command wrote to stderr. */
function run(command, args) {
  try {
    return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 })
  } catch (error) {
    throw new Error(`${command} ${args.join(' ')} failed:\n${error.stderr?.trim() || error.message}`)
  }
}

// ---------------------------------------------------------------------------------------------
// Versions

/** A version's parts in the order they count, or undefined for anything else. */
function parts(version) {
  const [, major, minor, patch, stage, number] = VERSION.exec(version) ?? []
  if (major === undefined) return undefined
  const rank = stage ? PRE_RELEASES.indexOf(stage) : PRE_RELEASES.length
  return [major, minor, patch, rank, number ?? 0].map(Number)
}

function compare(a, b) {
  const [left, right] = [parts(a), parts(b)]
  const differs = left.findIndex((part, i) => part !== right[i])
  return differs < 0 ? 0 : left[differs] - right[differs]
}

function versionOf(tag) {
  const version = tag.replace(/^v/, '')
  if (!tag.startsWith('v') || !parts(version)) {
    throw new Error(`${tag} doesn't name a release: v1.2.3, or v1.2.3-rc.1 (alpha, beta or rc).`)
  }
  const { version: carried } = JSON.parse(readFileSync('package.json', 'utf8'))
  if (carried !== version) {
    throw new Error(`${tag} is on a commit whose package.json says ${carried}. Tag with node scripts/release.js tag.`)
  }
  return version
}

/** The highest version below this one whose release has its folder attached. */
function previous(version) {
  const releases = run('gh', [
    ...['api', '--paginate', `repos/${process.env.GITHUB_REPOSITORY}/releases?per_page=100`],
    ...['--jq', '.[] | select(.draft | not) | {tag: .tag_name, assets: [.assets[] | select(.state == "uploaded") | .name]}'],
  ])
  return releases
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .map(({ tag, assets }) => ({ version: tag.replace(/^v/, ''), assets }))
    .filter((release) => parts(release.version) && release.assets.includes(archiveName(release.version)))
    .map((release) => release.version)
    .filter((other) => compare(other, version) < 0)
    .sort(compare)
    .at(-1)
}

// ---------------------------------------------------------------------------------------------
// What is published

/** Unpacks to one name in every version: Compose names an owner's volumes after the folder. */
function pack(version, folder) {
  run('git', [
    ...['archive', '--format=tar.gz', '--prefix=permapress/', `--output=${join(folder, archiveName(version))}`],
    ...['HEAD:deploy/self-host', ...PACKAGE],
  ])
}

/**
 * An image as the registry will hold it, so its digest is settled before anything is pushed. It
 * stays in Docker's own format: skopeo drops the health check from an OCI image, and compose.yml
 * waits for that.
 */
function save(image, folder) {
  const scratch = mkdtempSync(join(tmpdir(), 'reader-release-'))
  try {
    const tar = join(scratch, 'image.tar')
    run('docker', ['save', '--output', tar, image])
    run('skopeo', ['copy', '--dest-compress', `docker-archive:${tar}`, `dir:${folder}`])
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
  const saved = readSaved(folder)
  console.log(`${saved.architecture}: ${saved.digest}`)
}

function readSaved(folder) {
  const bytes = readFileSync(join(folder, 'manifest.json'))
  const config = JSON.parse(readFileSync(join(folder, JSON.parse(bytes).config.digest.replace('sha256:', '')), 'utf8'))
  if (!config.config.Healthcheck) throw new Error(`The image in ${folder} has no health check.`)
  return {
    folder,
    digest: `sha256:${createHash('sha256').update(bytes).digest('hex')}`,
    architecture: config.architecture,
    version: config.config.Labels['org.opencontainers.image.version'],
  }
}

// ---------------------------------------------------------------------------------------------
// The registry

/**
 * A manifest, or undefined when the registry says it has none by that name. Any other answer
 * throws, since it doesn't tell.
 */
async function manifest(image, reference) {
  const [host, ...path] = image.split('/')
  const name = path.join('/')
  // As Docker does, HTTP on this machine only.
  const url = `${/^(localhost|127\.0\.0\.1):/.test(host) ? 'http' : 'https'}://${host}/v2/${name}/manifests/${reference}`
  const ask = (headers) =>
    fetch(url, {
      headers: {
        Accept: [
          'application/vnd.oci.image.index.v1+json',
          'application/vnd.docker.distribution.manifest.list.v2+json',
          'application/vnd.oci.image.manifest.v1+json',
          'application/vnd.docker.distribution.manifest.v2+json',
        ].join(', '),
        ...headers,
      },
      signal: AbortSignal.timeout(REQUEST_MS),
    })
  let response = await ask({})
  if (response.status === 401) response = await ask({ Authorization: `Bearer ${await token(response, name)}` })
  const body = await response.text()
  if (response.ok) return JSON.parse(body)
  // A registry says MANIFEST_UNKNOWN too for one it holds in a type Accept leaves out. Only its message tells.
  if (response.status === 404 && /"NAME_UNKNOWN"|"message": ?"manifest unknown"/.test(body)) return undefined
  throw new Error(`Can't tell whether ${image} has ${reference}: ${response.status} ${body.slice(0, 300)}`)
}

/** For pushing too: that is the access the answer has to be true for. */
async function token(response, name) {
  const challenge = response.headers.get('www-authenticate') ?? ''
  const [, realm] = /^Bearer .*?realm="([^"]+)"/i.exec(challenge) ?? []
  const [, service] = /service="([^"]+)"/.exec(challenge) ?? []
  if (!realm) throw new Error(`The registry asks for access in a way this doesn't know: ${challenge}`)
  const login = Buffer.from(`${process.env.GITHUB_ACTOR}:${process.env.GH_TOKEN}`).toString('base64')
  const query = new URLSearchParams({ service, scope: `repository:${name}:pull,push` })
  const answer = await fetch(`${realm}?${query}`, {
    headers: { Authorization: `Basic ${login}` },
    signal: AbortSignal.timeout(REQUEST_MS),
  })
  const given = answer.ok && (await answer.json()).token
  if (!given) throw new Error(`The registry gave no access to ${name}: ${answer.status}`)
  return given
}

/** Whether the version is these images already. Throws if it is anything else. */
async function isPublished(image, version, saved) {
  const found = await manifest(image, version)
  if (!found) return false
  const digests = (list) => list.map(({ digest }) => digest).sort().join(' ')
  if (digests(found.manifests ?? []) === digests(saved)) return true
  throw new Error(`${image}:${version} is already published, and isn't what this run built. Release a new version.`)
}

/**
 * Sends both images by digest, which gives them no tag, then names the two together. The version
 * exists only from that last step, so a run that ends before it can be repeated.
 */
async function push(reference, folders) {
  const [, image, version] = /^(.+):([^:/]+)$/.exec(reference) ?? []
  const saved = folders.map(readSaved)
  const architectures = saved.map(({ architecture }) => architecture).sort().join(' ')
  if (architectures !== 'amd64 arm64') throw new Error(`Expected one amd64 and one arm64 image, not ${architectures}.`)
  const other = saved.find((one) => one.version !== version)
  if (other) throw new Error(`The ${other.architecture} image was built as ${other.version}, not ${version}.`)

  if (await isPublished(image, version, saved)) {
    console.log(`${reference} is already published, with these images.`)
    return
  }
  for (const { folder, digest, architecture } of saved) {
    run('skopeo', ['copy', '--preserve-digests', `dir:${folder}`, `docker://${image}@${digest}`])
    // GitHub's registry says "unknown" for what a token may not read, too. Reading back what was
    // sent shows that the next "unknown" means the version is free.
    if (!(await manifest(image, digest))) throw new Error(`Can't read back the ${architecture} image from ${image}.`)
  }
  if (!(await isPublished(image, version, saved))) {
    run('docker', [
      ...['buildx', 'imagetools', 'create', '--tag', reference],
      ...saved.map(({ digest }) => `${image}@${digest}`),
    ])
  }
  if (!(await isPublished(image, version, saved))) throw new Error(`${reference} isn't there after publishing it.`)
  console.log(`Published ${reference}`)
}

// ---------------------------------------------------------------------------------------------
// The GitHub release

function attach(version, archive) {
  const tag = `v${version}`
  const repo = ['--repo', process.env.GITHUB_REPOSITORY]
  /** Finds a draft too, which the desktop workflow's is until its files are up. */
  const view = () => {
    try {
      return JSON.parse(run('gh', ['release', 'view', tag, ...repo, '--json', 'assets']))
    } catch (error) {
      if (/release not found/.test(error.message)) return undefined
      throw error
    }
  }
  let release = view()
  if (!release) {
    try {
      run('gh', [
        ...['release', 'create', tag, ...repo, '--verify-tag', '--title', `Permapress ${tag}`],
        ...['--notes', `\`${archiveName(version)}\` is the folder for running the Reader on your own server.`],
        ...(version.includes('-') ? ['--prerelease'] : []),
      ])
    } catch (error) {
      // The desktop workflow can have made it since.
      release = view()
      if (!release) throw error
    }
    release ??= view()
  }
  const name = basename(archive)
  const there = release?.assets.find((asset) => asset.name === name)
  if (there?.state === 'uploaded') {
    const digest = `sha256:${createHash('sha256').update(readFileSync(archive)).digest('hex')}`
    if (there.digest !== digest) throw new Error(`${tag} has another ${name} already. Release a new version.`)
    console.log(`${name} is already attached to ${tag}.`)
    return
  }
  // What an upload that broke off left behind was never offered to anyone, so it can be replaced.
  run('gh', ['release', 'upload', tag, archive, ...repo, ...(there ? ['--clobber'] : [])])
  console.log(`Attached ${name} to ${tag}`)
}

const commands = {
  version: { takes: 1, run: (tag) => console.log(versionOf(tag)) },
  previous: { takes: 1, run: (version) => console.log(previous(version) ?? '') },
  pack: { takes: 2, run: pack },
  save: { takes: 2, run: save },
  push: { takes: 3, run: (reference, ...folders) => push(reference, folders) },
  attach: { takes: 2, run: attach },
}

const [name, ...args] = process.argv.slice(2)
const command = Object.hasOwn(commands, name ?? '') ? commands[name] : undefined
if (command?.takes !== args.length || args.includes('')) {
  console.error(`Usage: reader-release.mjs ${Object.keys(commands).join('|')} …, as its first lines say.`)
  process.exit(1)
}
try {
  await command.run(...args)
} catch (error) {
  // fetch says only that it failed, and why in `cause`.
  console.error([error.message, error.cause?.message].filter(Boolean).join(': '))
  process.exit(1)
}
