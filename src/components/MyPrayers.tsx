'use client'

import { useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import type { MyPrayer } from '@/lib/prayer'

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Kampala' })

function stateLine(p: MyPrayer) {
  switch (p.state) {
    case 'live': return `On the prayer wall until ${day(p.until!)}`
    case 'review': return `Waiting for a moderator · will stay up ${p.durationDays} days once it appears`
    case 'kept': return p.isPrivate ? 'Private · only the prayer team sees it' : 'Not shared · only the prayer team sees it'
    case 'ended': return p.until ? `Left the prayer wall on ${day(p.until)}` : 'Ended'
  }
}

export function MyPrayers({ prayers: initial }: { prayers: MyPrayer[] }) {
  const [prayers, setPrayers] = useState(initial)
  const current = prayers.filter((p) => p.state !== 'ended')
  const past = prayers.filter((p) => p.state === 'ended')

  if (prayers.length === 0) {
    return (
      <p className="mt-3 text-sm text-lm-muted dark:text-warm-muted">
        Requests you share while signed in will be gathered here, with how many people prayed.{' '}
        <Link href="/prayer" className="font-semibold text-ember hover:underline">Share a prayer request →</Link>
      </p>
    )
  }

  const drop = (id: string) => setPrayers((ps) => ps.filter((p) => p.id !== id))
  return (
    <div className="mt-4 space-y-8">
      {current.length > 0 && (
        <ul className="space-y-4">{current.map((p) => <Item key={p.id} p={p} onRemoved={drop} />)}</ul>
      )}
      {past.length > 0 && (
        <div>
          <h3 className="kicker mb-3">Past requests</h3>
          <ul className="space-y-4">{past.map((p) => <Item key={p.id} p={p} onRemoved={drop} />)}</ul>
        </div>
      )}
    </div>
  )
}

function Item({ p, onRemoved }: { p: MyPrayer; onRemoved: (id: string) => void }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  const remove = async (answered: boolean | null) => {
    setBusy(true)
    const res = await fetch(`/api/prayer/${p.id}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(answered === null ? {} : { answered }),
    })
    setBusy(false)
    if (!res.ok) return toast.error('Could not remove it. Please try again.')
    toast.success(answered ? 'Removed. Praise God for His answer!' : 'Removed.')
    onRemoved(p.id)
  }

  return (
    <li className={`panel p-5 ${p.state === 'ended' ? 'opacity-80' : ''}`}>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-lm-text dark:text-warm/90">{p.content}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-lm-muted dark:text-warm-muted">
        <span>
          Shared {day(p.createdAt)} · {stateLine(p)}
        </span>
        <span className="font-semibold text-lm-text dark:text-warm">
          {p.prayedCount === 0 ? 'No one has marked it prayed yet' : `${p.prayedCount} ${p.prayedCount === 1 ? 'person' : 'people'} prayed`}
        </span>
      </div>

      {!asking ? (
        <button type="button" onClick={() => setAsking(true)} className="mt-3 text-xs font-semibold text-lm-muted hover:text-ember hover:underline dark:text-warm-muted">
          Remove this request
        </button>
      ) : (
        <div className="mt-4 rounded-xl border border-lm-border p-4 dark:border-ember/15" role="group" aria-labelledby={`ans-${p.id}`}>
          <p id={`ans-${p.id}`} className="text-sm font-semibold text-lm-text dark:text-warm">Has God answered this prayer?</p>
          <p className="hint mt-1">
            {p.state === 'live' ? 'It will come off the prayer wall and out of this list.' : 'It will be taken out of this list.'} Only the
            prayer team will still see it, with your answer.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => remove(true)} className="btn-ember !px-4 !py-2 text-xs">Yes, He answered</button>
            <button type="button" disabled={busy} onClick={() => remove(false)} className="btn-ghost !px-4 !py-2 text-xs">Not yet</button>
            <button type="button" disabled={busy} onClick={() => remove(null)} className="btn-ghost !px-4 !py-2 text-xs">Rather not say</button>
            <button type="button" disabled={busy} onClick={() => setAsking(false)} className="px-2 text-xs font-semibold text-lm-muted hover:underline dark:text-warm-muted">
              Cancel
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
