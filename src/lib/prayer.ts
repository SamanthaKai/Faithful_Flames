import type { Prisma } from '@prisma/client'
import { prisma } from './prisma'

/** Choices offered on the form for how long a request stays on the wall. */
export const PRAYER_DURATIONS = [7, 14, 30] as const
export const DEFAULT_PRAYER_DAYS = 30
const DAY_MS = 86_400_000

export const prayerDays = (v: unknown): number =>
  PRAYER_DURATIONS.includes(v as (typeof PRAYER_DURATIONS)[number]) ? (v as number) : DEFAULT_PRAYER_DAYS

/** When an approved request leaves the wall: approval time + the chosen number of days. */
export const expiryFrom = (approvedAt: Date, days: number | null) => new Date(approvedAt.getTime() + (days ?? DEFAULT_PRAYER_DAYS) * DAY_MS)

/** Still within its time on the wall? (Rows without expiresAt predate it: 30 days from creation.) */
export function stillActiveWhere(now = new Date()): Prisma.PrayerRequestWhereInput {
  return {
    OR: [
      { expiresAt: { gt: now } },
      { expiresAt: null, createdAt: { gt: new Date(now.getTime() - DEFAULT_PRAYER_DAYS * DAY_MS) } },
    ],
  }
}

/** expiresAt once approved; before that (or for older rows), creation + the chosen days. */
export function effectiveExpiry(r: { expiresAt: Date | null; createdAt: Date; durationDays: number | null }): Date {
  return r.expiresAt ?? expiryFrom(r.createdAt, r.durationDays)
}

/**
 * The only filter under which a prayer request may ever be shown publicly:
 * approved by an admin, not marked private, shared with explicit consent,
 * not removed by its author, and not yet expired. Every public query must use this.
 */
export function publicPrayerWhere(now = new Date()): Prisma.PrayerRequestWhereInput {
  return {
    status: 'APPROVED',
    isPrivate: false,
    shareConsent: true,
    removedAt: null,
    ...stillActiveWhere(now),
  }
}

export type PublicPrayer = {
  id: string
  name: string | null
  content: string
  createdAt: string
  prayedCount: number
  hasPrayed: boolean
}

export async function getPublicPrayers(viewerId: string | null, take = 30): Promise<PublicPrayer[]> {
  const rows = await prisma.prayerRequest.findMany({
    where: publicPrayerWhere(),
    orderBy: { createdAt: 'desc' },
    take,
    select: {
      id: true,
      name: true,
      isAnonymous: true,
      content: true,
      createdAt: true,
      _count: { select: { prayers: true } },
      ...(viewerId ? { prayers: { where: { userId: viewerId }, select: { id: true } } } : {}),
    },
  })
  return rows.map((r) => ({
    id: r.id,
    name: r.isAnonymous ? null : r.name,
    content: r.content,
    createdAt: r.createdAt.toISOString(),
    prayedCount: r._count.prayers,
    hasPrayed: 'prayers' in r && Array.isArray(r.prayers) && r.prayers.length > 0,
  }))
}

export type MyPrayer = {
  id: string
  content: string
  createdAt: string
  prayedCount: number
  /** live = on the wall now; review = waiting for a moderator; kept = private or not shared; ended = its time is up */
  state: 'live' | 'review' | 'kept' | 'ended'
  isPrivate: boolean
  /** When it leaves (live) or left (ended) the wall; null while waiting or for private requests. */
  until: string | null
  durationDays: number
}

/** A member's own requests (not the ones they removed), newest first. */
export async function getMyPrayers(userId: string): Promise<MyPrayer[]> {
  const now = new Date()
  const rows = await prisma.prayerRequest.findMany({
    where: { userId, removedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 200,
    select: {
      id: true, content: true, createdAt: true, status: true, isPrivate: true, shareConsent: true,
      expiresAt: true, durationDays: true, _count: { select: { prayers: true } },
    },
  })
  return rows.map((r) => {
    const expiry = effectiveExpiry(r)
    const shared = !r.isPrivate && r.shareConsent
    let state: MyPrayer['state']
    if (r.status === 'ARCHIVED') state = 'ended'
    else if (shared && r.status === 'PENDING') state = 'review' // the clock hasn't started yet
    else if (expiry <= now) state = 'ended'
    else state = shared ? 'live' : 'kept'
    return {
      id: r.id,
      content: r.content,
      createdAt: r.createdAt.toISOString(),
      prayedCount: r._count.prayers,
      state,
      isPrivate: r.isPrivate,
      until: shared && r.status === 'APPROVED' ? expiry.toISOString() : null,
      durationDays: r.durationDays ?? DEFAULT_PRAYER_DAYS,
    }
  })
}
