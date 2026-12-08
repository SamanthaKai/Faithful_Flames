export const dynamic = 'force-dynamic'
import { prisma } from '@/lib/prisma'
import { isResponse, json, requireAdmin } from '@/lib/api'
import { effectiveExpiry } from '@/lib/prayer'

// Admin only: every request, including private ones and ones members removed.
// endsAt = when it leaves (or left) the wall; ended = that time has passed.
export async function GET() {
  const session = await requireAdmin()
  if (isResponse(session)) return session
  const requests = await prisma.prayerRequest.findMany({
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: { user: { select: { email: true, name: true } }, _count: { select: { prayers: true } } },
  })
  const now = new Date()
  return json(
    requests.map((r) => {
      const endsAt = effectiveExpiry(r)
      return { ...r, endsAt, ended: r.status !== 'PENDING' && endsAt <= now }
    }),
  )
}
