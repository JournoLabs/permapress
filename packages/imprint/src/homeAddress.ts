const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/

/**
 * The attested `homeAddress` on a Publication (0361): the author's own site, where the originals of
 * the title's page and its posts' are. Only an https origin on a named host counts, since search
 * engines are sent to it. Returned as an origin, such as `https://words.example.org`, or null.
 */
export function homeAddressFrom(value: unknown): string | null {
  if (typeof value !== 'string') return null
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    return null
  }
  // The href of an origin alone: no sign-in, path, query or hash.
  if (url.protocol !== 'https:' || url.port || url.href !== `${url.origin}/`) return null
  // `URL` takes hosts that name nothing, such as `a..example` and `*.example`.
  const labels = url.hostname.split('.')
  const named =
    url.hostname.length <= 253 &&
    labels.length > 1 &&
    labels.every((label) => LABEL.test(label)) &&
    // No IP address has a last label like this.
    /^[a-z]/.test(labels[labels.length - 1]!)
  return named ? url.origin : null
}

export function homeAddressOf(publication?: Record<string, unknown> | null): string | null {
  return homeAddressFrom(publication?.homeAddress ?? publication?.home_address)
}
