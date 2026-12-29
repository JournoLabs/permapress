/** What the API's `/api/auth/payload` answers, and `/api/auth/login` takes back with its signature. */
export type LoginPayload = {
  domain: string
  address: string
  statement?: string
  uri?: string
  version: string
  chain_id?: string
  nonce: string
  issued_at: string
  expiration_time: string
  invalid_before?: string
  resources?: string[]
}

/**
 * The EIP-4361 message a wallet signs to log in. The API rebuilds it from the payload
 * (`create_login_message` in `permapress_api/billing/siwe.py`) and reads the signer from the two, so
 * every byte has to match, the empty lines around a missing statement included.
 */
export function createLoginMessage(payload: LoginPayload): string {
  const { statement } = payload
  const lines = [
    `${payload.domain} wants you to sign in with your Ethereum account:`,
    payload.address,
    '',
    statement ?? '',
  ]
  if (statement) lines.push('')
  if (payload.uri) lines.push(`URI: ${payload.uri}`)
  lines.push(`Version: ${payload.version}`)
  if (payload.chain_id) lines.push(`Chain ID: ${payload.chain_id}`)
  lines.push(`Nonce: ${payload.nonce}`)
  lines.push(`Issued At: ${payload.issued_at}`)
  lines.push(`Expiration Time: ${payload.expiration_time}`)
  if (payload.invalid_before) lines.push(`Not Before: ${payload.invalid_before}`)
  if (payload.resources) lines.push('Resources:', ...payload.resources.map((r) => `- ${r}`))
  return lines.join('\n')
}
