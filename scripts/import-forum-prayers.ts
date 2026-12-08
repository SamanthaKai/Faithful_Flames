/**
 * Copy the old forum "Prayer Requests" posts into the prayer-request history.
 *
 *   npm run import:forum-prayers            dry run: shows what would be copied, changes nothing
 *   npm run import:forum-prayers -- --apply copy them
 *
 * Each post becomes a PRIVATE, already-ended prayer request (the authors never chose
 * the new sharing options, so nothing is ever put on the public wall). The author
 * sees it under "Past requests" on their bookmarks & notes page; admins see it in
 * /admin → Prayer requests, tagged "From old forum". Old "I prayed" marks are copied
 * so the prayed counts carry over. The forum posts themselves are left untouched,
 * and running this again skips posts that were already copied.
 *
 * Runs against whatever DATABASE_URL is in your environment / .env (normally production).
 */
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const apply = process.argv.includes('--apply')

async function main() {
  const posts = await prisma.forumPost.findMany({
    where: { topic: 'PRAYER_REQUESTS' },
    orderBy: { createdAt: 'asc' },
    include: { user: { select: { name: true, email: true } }, prayerRecords: { select: { userId: true, createdAt: true } } },
  })
  const done = new Set(
    (await prisma.prayerRequest.findMany({ where: { legacyForumPostId: { not: null } }, select: { legacyForumPostId: true } }))
      .map((r) => r.legacyForumPostId!),
  )
  const todo = posts.filter((p) => !done.has(p.id))

  console.log(`Old forum prayer posts: ${posts.length} · already copied: ${posts.length - todo.length} · to copy: ${todo.length}`)
  for (const p of todo) {
    console.log(`  ${p.createdAt.toISOString().slice(0, 10)}  ${p.user.email}  "${p.title.slice(0, 60)}"  (${p.prayerRecords.length} prayed)`)
  }
  if (!apply) {
    console.log(todo.length ? '\nDry run: nothing changed. Run with -- --apply to copy them.' : '\nNothing to do.')
    return
  }

  let copied = 0
  for (const p of todo) {
    const title = p.title.trim()
    const body = p.content.trim()
    const content = title && !body.startsWith(title) ? `${title}\n\n${body}` : body
    await prisma.$transaction(async (tx) => {
      const req = await tx.prayerRequest.create({
        data: {
          userId: p.userId,
          name: p.user.name,
          content,
          isPrivate: true,
          shareConsent: false,
          status: 'ARCHIVED',
          createdAt: p.createdAt,
          expiresAt: p.createdAt, // already ended: history only
          legacyForumPostId: p.id,
        },
      })
      if (p.prayerRecords.length) {
        await tx.prayerRequestPrayer.createMany({
          data: p.prayerRecords.map((r) => ({ userId: r.userId, requestId: req.id, createdAt: r.createdAt })),
          skipDuplicates: true,
        })
      }
    })
    copied++
  }
  console.log(`\nCopied ${copied} post(s). The original forum posts were not changed.`)
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
