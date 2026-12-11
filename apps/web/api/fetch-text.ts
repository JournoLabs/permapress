import type { VercelRequest, VercelResponse } from '@vercel/node'
import { proxyBillingRequest } from './_lib/proxy.js'

// Import-from-URL's page fetch runs on the API, which connects only to public addresses.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  await proxyBillingRequest(req, res)
}
