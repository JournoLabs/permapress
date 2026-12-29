import type { APIRoute } from 'astro'
import { brandingResponse, siteBranding } from '../../lib/branding'
import { siteConfig } from '../../lib/siteConfig'

export const prerender = false

/** A site's own logo and icon (`SITE_BRANDING_DIR`). */
export const GET: APIRoute = ({ params }) => brandingResponse(params.file, siteBranding(siteConfig()))
