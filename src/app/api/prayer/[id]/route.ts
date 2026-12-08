export const dynamic = 'force-dynamic'
import { prisma } from '@/lib/prisma'
import { fail, isResponse, json, readBody, requireUser } from '@/lib/api'

// DELETE { answered?: true | false } — a member removes their own request.
// It disappears from the wall and from their history; only admins still see it,
// along with whether the member said it was answered (omitted = didn't say).
export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const session = await requireUser()
  if (isResponse(session)) return session
  const { answered } = await readBody(req)
  const result = await prisma.prayerRequest.updateMany({
    where: { id: params.id, userId: session.user.id, removedAt: null },
    data: { removedAt: new Date(), answered: typeof answered === 'boolean' ? answered : null },
  })
  if (result.count === 0) return fail('Prayer request not found.', 404)
  return json({ ok: true })
}
