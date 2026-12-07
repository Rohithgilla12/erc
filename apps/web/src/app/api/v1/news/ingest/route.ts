import { createHash, timingSafeEqual } from 'node:crypto'

import { NextResponse } from 'next/server'
import config from '@payload-config'
import { getPayload } from 'payload'

import { ingestNews } from '@/content/news-ingest'

export const dynamic = 'force-dynamic'

// Hashing first gives equal-length buffers, so the comparison takes the same time whatever was sent.
const digest = (value: string) => createHash('sha256').update(value).digest()

const authorised = (header: string | null, secret: string) => {
  const given = /^Bearer\s+(\S+)$/i.exec(header ?? '')?.[1]
  return given !== undefined && timingSafeEqual(digest(given), digest(secret))
}

/** Called by host cron to file new stories from the feeds as drafts. With no secret configured nobody is authorised. */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.NEWS_INGEST_SECRET
  if (!secret || !authorised(request.headers.get('authorization'), secret)) {
    return NextResponse.json({ error: 'unauthorised' }, { status: 401 })
  }
  return NextResponse.json(await ingestNews(await getPayload({ config })))
}
