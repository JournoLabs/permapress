import type { VercelRequest, VercelResponse } from '@vercel/node'
import { proxyBillingRequest } from '../_lib/proxy.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  await proxyBillingRequest(req, res)
}
