import { ANONYMOUS, canAccess, hasAcceptedDisclaimer, type DownloadableResource } from '@erc/domain'
import type { NextRequest } from 'next/server'

import { DISCLAIMER_COOKIE } from '@/content/consent'
import { getPlans } from '@/content/plans'
import { downloadFilename, findDownload } from '@/content/resources'

const notFound = () => new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } })

/** A plan's PDF carries the plan's advice, so it sits behind the same disclaimer, accepted on the plan's page. */
const planPageFor = async (resource: DownloadableResource): Promise<string | null> => {
  const plan = (await getPlans()).find((candidate) => candidate.pdf?.slug === resource.slug)
  if (plan) return `/plans/${plan.slug}`
  return resource.category === 'plan-pdf' ? '/plans' : null
}

/**
 * The only public way to a downloadable file. Phase 3 reads the viewer from the member session and changes what
 * `canAccess` allows; this URL, and every link to it, stays the same.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const download = await findDownload((await params).slug)
  if (!download) return notFound()
  const { resource } = download
  // Answering 404 rather than 403 keeps a refused file indistinguishable from a missing one.
  if (!canAccess(ANONYMOUS, resource.access)) return notFound()
  if (!hasAcceptedDisclaimer(request.cookies.get(DISCLAIMER_COOKIE)?.value)) {
    const gate = await planPageFor(resource)
    // Relative, so the redirect stays on the host the reader used.
    if (gate) return new Response(null, { status: 303, headers: { location: `${gate}#read-first`, 'cache-control': 'private, no-cache' } })
  }
  const file = await download.open()
  return new Response(file.body, {
    headers: {
      'content-type': resource.file.mimeType,
      ...(file.bytes === null ? {} : { 'content-length': String(file.bytes) }),
      'content-disposition': `attachment; filename="${downloadFilename(resource)}"`,
      'x-content-type-options': 'nosniff',
      // Never stored by Cloudflare or another shared cache, so a file that later becomes paid cannot linger there.
      'cache-control': 'private, no-cache',
    },
  })
}
