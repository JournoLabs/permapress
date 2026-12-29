import type { APIRoute } from 'astro'

/** Which build is running. It reads nothing, so it answers while the network doesn't. */
export const GET: APIRoute = () =>
  Response.json(import.meta.env.OWN_SERVER_BUILD, { headers: { 'Cache-Control': 'no-store' } })
