import type { VercelRequest, VercelResponse } from '@vercel/node'
import { proxyBillingRequest } from './_lib/proxy.js'

// Bare `/api/notifications` (GET and PUT): a `[...path]` function needs a segment after the prefix.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  await proxyBillingRequest(req, res)
}
