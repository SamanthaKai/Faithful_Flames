'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { useDialog } from '@/components/Dialog'

type Tab = 'overview' | 'members' | 'devotions' | 'prayer' | 'testimonies' | 'comments' | 'articles'

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'members', label: 'Members & engagement' },
  { id: 'devotions', label: 'Devotions' },
  { id: 'prayer', label: 'Prayer requests' },
  { id: 'testimonies', label: 'Testimonies' },
  { id: 'comments', label: 'Comments' },
  { id: 'articles', label: 'Articles' },
]

async function api<T = unknown>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`)
  return data as T
}

function useLoad<T>(url: string) {
  const [data, setData] = useState<T | null>(null)
  const reload = useCallback(() => {
    api<T>(url).then(setData).catch((e) => toast.error(e.message))
  }, [url])
  useEffect(reload, [reload])
  return { data, reload }
}

const fmtDate = (iso: string) => new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Kampala' })
const fmtDay = (key: string) => new Date(`${key}T12:00:00+03:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Kampala' })

function Badge({ tone, children }: { tone: 'ember' | 'green' | 'gray' | 'red'; children: React.ReactNode }) {
  const c = {
    ember: 'bg-ember/15 text-ember',
    green: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
    gray: 'bg-lm-border/60 text-lm-muted dark:bg-white/10 dark:text-warm-muted',
    red: 'bg-red-500/15 text-red-700 dark:text-red-400',
  }[tone]
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${c}`}>{children}</span>
}

export function AdminDashboard({ today }: { today: string }) {
  const [tab, setTab] = useState<Tab>('overview')
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <p className="kicker mb-2">Faithful Flames</p>
      <h1 className="font-heading text-3xl font-bold text-lm-text dark:text-warm">Admin</h1>
      <div className="mt-6 flex gap-1 overflow-x-auto border-b border-lm-border dark:border-ember/10" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold ${
              tab === t.id ? 'border-ember text-lm-text dark:text-warm' : 'border-transparent text-lm-muted hover:text-lm-text dark:text-warm-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="py-8">
        {tab === 'overview' && <Overview go={setTab} />}
        {tab === 'members' && <Members />}
        {tab === 'devotions' && <Devotions today={today} />}
        {tab === 'prayer' && <Prayer />}
        {tab === 'testimonies' && <Testimonies />}
        {tab === 'comments' && <Comments />}
        {tab === 'articles' && <Articles />}
      </div>
    </div>
  )
}

// ── Overview ──────────────────────────────────────────────────────────────
type Stats = {
  today: string
  days: { day: string; visitors: number; views: number }[]
  pendingTestimonies: number
  pendingPrayer: number
  openReports: number
  todaysDevotion: { id: string; title: string; isPublished: boolean } | null
}

function Overview({ go }: { go: (t: Tab) => void }) {
  const { data } = useLoad<Stats>('/api/admin/stats')
  if (!data) return <p className="text-sm text-lm-muted">Loading…</p>
  const todayRow = data.days[data.days.length - 1]
  const week = data.days.slice(-7).reduce((s, d) => s + d.visitors, 0)
  const max = Math.max(1, ...data.days.map((d) => d.visitors))

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Visitors today" value={todayRow?.visitors ?? 0} sub={`${todayRow?.views ?? 0} page views`} />
        <Stat label="Visitors, last 7 days" value={week} sub="Unique per day, summed" />
        <Stat label="Waiting for review" value={data.pendingTestimonies + data.pendingPrayer}
          sub={`${data.pendingTestimonies} testimonies · ${data.pendingPrayer} prayer`} onClick={() => go(data.pendingTestimonies ? 'testimonies' : 'prayer')} />
        <Stat label="Reported comments" value={data.openReports} sub="Unresolved" onClick={() => go('comments')} alert={data.openReports > 0} />
      </div>

      <div className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="kicker mb-1">Today ({fmtDay(data.today)})</p>
            {data.todaysDevotion ? (
              <p className="font-semibold text-lm-text dark:text-warm">
                {data.todaysDevotion.title}{' '}
                {data.todaysDevotion.isPublished ? <Badge tone="green">Published</Badge> : <Badge tone="gray">Draft</Badge>}
              </p>
            ) : (
              <p className="font-semibold text-red-700 dark:text-red-400">No devotion for today yet.</p>
            )}
          </div>
          <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => go('devotions')}>Manage devotions</button>
        </div>
      </div>

      <div className="panel p-5">
        <p className="kicker mb-4">Daily visitors (last 14 days, Kampala time)</p>
        <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Bar chart of daily visitors over the last 14 days">
          {data.days.map((d) => (
            <div key={d.day} className="group flex flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[10px] tabular-nums text-lm-muted opacity-0 group-hover:opacity-100 dark:text-warm-muted">{d.visitors}</span>
              <div className="w-full rounded-t bg-ember/80" style={{ height: `${Math.max(2, (d.visitors / max) * 120)}px` }} title={`${fmtDay(d.day)}: ${d.visitors} visitors, ${d.views} views`} />
              <span className="text-[9px] text-lm-muted dark:text-warm-muted">{d.day.slice(8)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, sub, onClick, alert }: { label: string; value: number; sub: string; onClick?: () => void; alert?: boolean }) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp type={onClick ? 'button' : undefined} onClick={onClick} className={`panel p-5 text-left ${onClick ? 'hover:border-ember' : ''}`}>
      <p className="text-xs font-semibold text-lm-muted dark:text-warm-muted">{label}</p>
      <p className={`mt-1 font-heading text-4xl font-bold tabular-nums ${alert ? 'text-red-600' : 'text-lm-text dark:text-warm'}`}>{value}</p>
      <p className="mt-1 text-xs text-lm-muted dark:text-warm-muted">{sub}</p>
    </Comp>
  )
}

// ── Members & engagement ──────────────────────────────────────────────────
type MembersData = {
  summary: {
    members: number; verified: number; activeNow: number; activeToday: number; active7: number; new7: number
    comments7: number; likes7: number; reads7: number; fromBeginning: number; fromLatest: number
  }
  members: {
    id: string; name: string | null; email: string; role: 'USER' | 'ADMIN'; verified: boolean; createdAt: string
    lastSeenAt: string | null; readingPath: string | null; activeNow: boolean
    counts: { comments: number; likes: number; devotionReads: number; prayerRequests: number; prayedFor: number; testimonies: number; bookmarks: number }
  }[]
  devotions: { id: string; title: string; day: string; readers: number; likes: number; comments: number }[]
}

function lastSeen(iso: string | null) {
  if (!iso) return 'Not yet'
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (mins < 15) return 'Active now'
  if (mins < 60) return `${mins}m ago`
  if (mins < 24 * 60) return `${Math.floor(mins / 60)}h ago`
  return fmtDate(iso)
}

function Members() {
  const { data, reload } = useLoad<MembersData>('/api/admin/members')
  const [q, setQ] = useState('')
  if (!data) return <p className="text-sm text-lm-muted">Loading…</p>
  const s = data.summary
  const needle = q.trim().toLowerCase()
  const rows = needle ? data.members.filter((m) => `${m.name ?? ''} ${m.email}`.toLowerCase().includes(needle)) : data.members

  return (
    <div className="space-y-8">
      <p className="text-sm text-lm-muted dark:text-warm-muted">
        Only admins can see this page. Private notes are never shown here.{' '}
        <button type="button" onClick={reload} className="font-semibold text-ember hover:underline">Refresh</button>
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Members" value={s.members} sub={`${s.verified} verified · ${s.new7} new this week`} />
        <Stat label="Active now" value={s.activeNow} sub={`${s.activeToday} today · ${s.active7} in the last 7 days`} />
        <Stat label="Comments & likes, 7 days" value={s.comments7 + s.likes7} sub={`${s.comments7} comments · ${s.likes7} likes`} />
        <Stat label="Devotions opened, 7 days" value={s.reads7} sub={`${s.fromBeginning} reading from the start · ${s.fromLatest} from latest`} />
      </div>

      <div className="panel p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="kicker">Members ({data.members.length})</p>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" aria-label="Search members" className="input !w-full !py-2 text-sm sm:!w-64" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-lm-muted dark:text-warm-muted">
              <tr>
                <th className="py-2 pr-4">Member</th><th className="py-2 pr-4">Last active</th><th className="py-2 pr-4">Joined</th>
                <th className="py-2 pr-3 text-right" title="Devotions opened">Read</th>
                <th className="py-2 pr-3 text-right">Comments</th><th className="py-2 pr-3 text-right" title="Likes given">Likes</th>
                <th className="py-2 pr-3 text-right" title="Prayed for others">Prayed</th>
                <th className="py-2 pr-3 text-right" title="Prayer requests submitted">Requests</th>
                <th className="py-2 pr-3 text-right">Testimonies</th><th className="py-2 text-right">Saved</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-lm-border dark:divide-ember/10">
              {rows.map((m) => (
                <tr key={m.id} className="align-top">
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-lm-text dark:text-warm">
                      {m.name || '(no name)'}{' '}
                      {m.role === 'ADMIN' && <Badge tone="ember">Admin</Badge>}{' '}
                      {!m.verified && <Badge tone="gray">Unverified</Badge>}
                    </p>
                    <p className="text-xs text-lm-muted dark:text-warm-muted">{m.email}</p>
                    {m.readingPath && <p className="text-xs text-lm-muted dark:text-warm-muted">Reading {m.readingPath === 'BEGINNING' ? 'from the first devotion' : 'from the latest'}</p>}
                  </td>
                  <td className="whitespace-nowrap py-3 pr-4">
                    {m.activeNow ? <Badge tone="green">Active now</Badge> : <span className="text-lm-muted dark:text-warm-muted">{lastSeen(m.lastSeenAt)}</span>}
                  </td>
                  <td className="whitespace-nowrap py-3 pr-4 text-lm-muted dark:text-warm-muted">{new Date(m.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  {[m.counts.devotionReads, m.counts.comments, m.counts.likes, m.counts.prayedFor, m.counts.prayerRequests, m.counts.testimonies, m.counts.bookmarks].map((n, i) => (
                    <td key={i} className={`py-3 pr-3 text-right tabular-nums ${n ? 'text-lm-text dark:text-warm' : 'text-lm-muted/60 dark:text-warm-muted/50'}`}>{n}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-6 text-sm text-lm-muted">No members match.</p>}
        </div>
        <p className="mt-3 text-xs text-lm-muted dark:text-warm-muted">&ldquo;Last active&rdquo; is recorded from 10 Nov 2026 onward, so members who haven&rsquo;t visited since show &ldquo;Not yet&rdquo;.</p>
      </div>

      <div className="panel p-5">
        <p className="kicker mb-4">Engagement by devotion</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-lm-muted dark:text-warm-muted">
              <tr><th className="py-2 pr-4">Date</th><th className="py-2 pr-4">Devotion</th><th className="py-2 pr-3 text-right">Readers</th><th className="py-2 pr-3 text-right">Likes</th><th className="py-2 text-right">Comments</th></tr>
            </thead>
            <tbody className="divide-y divide-lm-border dark:divide-ember/10">
              {data.devotions.map((d) => (
                <tr key={d.id}>
                  <td className="whitespace-nowrap py-3 pr-4 text-lm-muted dark:text-warm-muted">{fmtDay(d.day)}</td>
                  <td className="py-3 pr-4 font-semibold text-lm-text dark:text-warm">{d.title}</td>
                  <td className="py-3 pr-3 text-right tabular-nums">{d.readers}</td>
                  <td className="py-3 pr-3 text-right tabular-nums">{d.likes}</td>
                  <td className="py-3 text-right tabular-nums">{d.comments}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.devotions.length === 0 && <p className="py-6 text-sm text-lm-muted">No published devotions yet.</p>}
          <p className="mt-3 text-xs text-lm-muted dark:text-warm-muted">Readers are signed-in members who opened the devotion (counted from 10 Nov 2026 onward).</p>
        </div>
      </div>
    </div>
  )
}

// ── Devotions ─────────────────────────────────────────────────────────────
type Devotion = {
  id: string; title: string; scripture: string; scriptureText: string | null; teaching: string
  application: string | null; prayerPoint: string | null; reflectionQuestion: string | null
  dayKey: string | null; publishedAt: string; isPublished: boolean; commentCount: number
}
const emptyDevotion = (day: string) => ({ dayKey: day, title: '', scripture: '', scriptureText: '', teaching: '', application: '', prayerPoint: '', isPublished: true })

function Devotions({ today }: { today: string }) {
  const { data, reload } = useLoad<Devotion[]>('/api/admin/devotions')
  const dialog = useDialog()
  const [editing, setEditing] = useState<{ id: string | null; form: ReturnType<typeof emptyDevotion> } | null>(null)
  const [busy, setBusy] = useState(false)

  const startNew = () => {
    const taken = new Set((data ?? []).map((d) => d.dayKey))
    let day = today
    for (let i = 0; taken.has(day) && i < 60; i++) day = new Date(new Date(`${day}T12:00:00+03:00`).getTime() + 86_400_000).toISOString().slice(0, 10)
    setEditing({ id: null, form: emptyDevotion(day) })
  }
  const startEdit = (d: Devotion) =>
    setEditing({
      id: d.id,
      form: {
        dayKey: d.dayKey ?? new Date(d.publishedAt).toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' }),
        title: d.title, scripture: d.scripture, scriptureText: d.scriptureText ?? '', teaching: d.teaching,
        application: d.application ?? (d.reflectionQuestion ? `Reflect: ${d.reflectionQuestion}` : ''), prayerPoint: d.prayerPoint ?? '', isPublished: d.isPublished,
      },
    })

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setBusy(true)
    try {
      if (editing.id) await api(`/api/admin/devotions/${editing.id}`, 'PATCH', editing.form)
      else await api('/api/admin/devotions', 'POST', editing.form)
      toast.success(editing.form.isPublished ? 'Devotion saved and published' : 'Draft saved')
      setEditing(null)
      reload()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const togglePublish = async (d: Devotion) => {
    try {
      await api(`/api/admin/devotions/${d.id}`, 'PATCH', { isPublished: !d.isPublished })
      toast.success(d.isPublished ? 'Unpublished' : 'Published')
      reload()
    } catch (err) { toast.error((err as Error).message) }
  }
  const remove = async (d: Devotion) => {
    if (!(await dialog.confirm({ title: 'Delete this devotion?', message: `"${d.title}" will be removed permanently. This cannot be undone.`, confirmLabel: 'Delete', danger: true }))) return
    try { await api(`/api/admin/devotions/${d.id}`, 'DELETE'); toast.success('Deleted'); reload() } catch (err) { toast.error((err as Error).message) }
  }

  if (editing) {
    const f = editing.form
    const set = (k: keyof typeof f, v: string | boolean) => setEditing({ ...editing, form: { ...f, [k]: v } })
    return (
      <form onSubmit={save} className="panel max-w-3xl space-y-5 p-6">
        <h2 className="font-heading text-2xl font-bold text-lm-text dark:text-warm">{editing.id ? 'Edit devotion' : 'New devotion'}</h2>
        <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
          <div>
            <label className="field-label" htmlFor="dv-day">Date (Kampala)</label>
            <input id="dv-day" type="date" required value={f.dayKey} onChange={(e) => set('dayKey', e.target.value)} className="input" />
          </div>
          <div>
            <label className="field-label" htmlFor="dv-title">Title</label>
            <input id="dv-title" required minLength={3} maxLength={140} value={f.title} onChange={(e) => set('title', e.target.value)} className="input" />
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="dv-ref">Bible reference</label>
          <input id="dv-ref" required maxLength={80} value={f.scripture} onChange={(e) => set('scripture', e.target.value)} className="input" placeholder="e.g. Isaiah 43:2 (NIV)" />
        </div>
        <div>
          <label className="field-label" htmlFor="dv-text">Scripture text</label>
          <textarea id="dv-text" required rows={3} maxLength={3000} value={f.scriptureText} onChange={(e) => set('scriptureText', e.target.value)} className="input scripture text-lg" />
        </div>
        <div>
          <label className="field-label" htmlFor="dv-teach">Reflection</label>
          <p className="hint mb-1.5">Leave a blank line between paragraphs.</p>
          <textarea id="dv-teach" required rows={10} maxLength={15000} value={f.teaching} onChange={(e) => set('teaching', e.target.value)} className="input leading-relaxed" />
        </div>
        <div>
          <label className="field-label" htmlFor="dv-app">Practical application <span className="font-normal text-lm-muted dark:text-warm-muted">(optional)</span></label>
          <textarea id="dv-app" rows={3} maxLength={5000} value={f.application} onChange={(e) => set('application', e.target.value)} className="input" />
        </div>
        <div>
          <label className="field-label" htmlFor="dv-pr">Closing prayer <span className="font-normal text-lm-muted dark:text-warm-muted">(optional)</span></label>
          <textarea id="dv-pr" rows={3} maxLength={5000} value={f.prayerPoint} onChange={(e) => set('prayerPoint', e.target.value)} className="input" />
        </div>
        <label className="flex items-center gap-3 text-sm font-semibold text-lm-text dark:text-warm">
          <input type="checkbox" className="check" checked={f.isPublished} onChange={(e) => set('isPublished', e.target.checked)} />
          Published (appears on its date; future dates stay hidden until that day)
        </label>
        <div className="flex gap-3">
          <button type="submit" disabled={busy} className="btn-ember">{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" onClick={() => setEditing(null)} className="btn-ghost">Cancel</button>
        </div>
      </form>
    )
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-lm-muted dark:text-warm-muted">One devotion per day. Discussions stay open for comments and likes.</p>
        <button type="button" onClick={startNew} className="btn-ember !py-2.5 text-xs">+ New devotion</button>
      </div>
      {!data ? <p className="text-sm text-lm-muted">Loading…</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-lm-muted dark:text-warm-muted">
              <tr><th className="py-2 pr-4">Date</th><th className="py-2 pr-4">Devotion</th><th className="py-2 pr-4">Status</th><th className="py-2 pr-4">Comments</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-lm-border dark:divide-ember/10">
              {data.map((d) => {
                const day = d.dayKey ?? new Date(d.publishedAt).toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' })
                return (
                  <tr key={d.id} className="align-top">
                    <td className="whitespace-nowrap py-3 pr-4 text-lm-muted dark:text-warm-muted">{fmtDay(day)}</td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-lm-text dark:text-warm">{d.title}</p>
                      <p className="text-xs text-ember">{d.scripture}</p>
                    </td>
                    <td className="py-3 pr-4 space-x-1">
                      {d.isPublished ? <Badge tone="green">Published</Badge> : <Badge tone="gray">Draft</Badge>}
                      {day === today && <Badge tone="ember">Today</Badge>}
                      {day > today && <Badge tone="gray">Scheduled</Badge>}
                    </td>
                    <td className="py-3 pr-4 tabular-nums">{d.commentCount}</td>
                    <td className="whitespace-nowrap py-3 text-right text-xs font-semibold">
                      <button type="button" onClick={() => startEdit(d)} className="mr-3 text-ember hover:underline">Edit</button>
                      <button type="button" onClick={() => togglePublish(d)} className="mr-3 text-lm-muted hover:underline dark:text-warm-muted">{d.isPublished ? 'Unpublish' : 'Publish'}</button>
                      {d.isPublished && day <= today && <Link href={`/devotions/${d.id}`} className="mr-3 text-lm-muted hover:underline dark:text-warm-muted">View</Link>}
                      {d.commentCount === 0 && <button type="button" onClick={() => remove(d)} className="text-red-600 hover:underline">Delete</button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {data.length === 0 && <p className="py-6 text-sm text-lm-muted">No devotions yet.</p>}
        </div>
      )}
    </div>
  )
}

// ── Prayer ────────────────────────────────────────────────────────────────
type PrayerRow = {
  id: string; name: string | null; content: string; isAnonymous: boolean; isPrivate: boolean; shareConsent: boolean
  status: 'PENDING' | 'APPROVED' | 'ARCHIVED'; createdAt: string; user: { email: string; name: string | null } | null; _count: { prayers: number }
  durationDays: number | null; endsAt: string; ended: boolean; removedAt: string | null; answered: boolean | null; legacyForumPostId: string | null
}
type PrayerFilter = 'PENDING' | 'APPROVED' | 'ARCHIVED' | 'ENDED' | 'REMOVED' | 'ALL'

function prayerBucket(r: PrayerRow): Exclude<PrayerFilter, 'ALL'> {
  if (r.removedAt) return 'REMOVED'
  if (r.status === 'PENDING') return 'PENDING'
  if (r.status === 'ARCHIVED') return 'ARCHIVED'
  return r.ended ? 'ENDED' : 'APPROVED'
}

function Prayer() {
  const { data, reload } = useLoad<PrayerRow[]>('/api/admin/prayer')
  const dialog = useDialog()
  const [filter, setFilter] = useState<PrayerFilter>('PENDING')
  const setStatus = async (id: string, status: PrayerRow['status']) => {
    try { await api(`/api/admin/prayer/${id}`, 'PATCH', { status }); reload() } catch (e) { toast.error((e as Error).message) }
  }
  const remove = async (id: string) => {
    if (!(await dialog.confirm({ title: 'Delete this prayer request?', message: 'It will be removed permanently, along with its prayer count and history. To just take it off the wall, use Archive instead.', confirmLabel: 'Delete', danger: true }))) return
    try { await api(`/api/admin/prayer/${id}`, 'DELETE'); reload() } catch (e) { toast.error((e as Error).message) }
  }
  const rows = (data ?? []).filter((r) => filter === 'ALL' || prayerBucket(r) === filter)
  const count = (b: PrayerFilter) => (data ?? []).filter((r) => prayerBucket(r) === b).length
  const answered = (data ?? []).filter((r) => r.answered === true).length

  return (
    <div>
      <Filter value={filter} onChange={setFilter} options={['PENDING', 'APPROVED', 'ENDED', 'ARCHIVED', 'REMOVED', 'ALL']} counts={data ? {
        PENDING: count('PENDING'), REMOVED: count('REMOVED'),
      } : {}} />
      <p className="mb-5 text-xs text-lm-muted dark:text-warm-muted">
        &ldquo;Approve&rdquo; marks a request as reviewed. It appears on the public wall <strong>only</strong> if the person consented
        to sharing and did not mark it private, and it leaves the wall after the time they chose (counted from approval).
        &ldquo;Ended&rdquo; requests have run their time. &ldquo;Removed&rdquo; requests were taken down by the member and are hidden
        from everyone but admins{answered ? ` (${answered} marked answered)` : ''}.
      </p>
      {!data ? <p className="text-sm text-lm-muted">Loading…</p> : rows.length === 0 ? <p className="text-sm text-lm-muted">Nothing here.</p> : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const bucket = prayerBucket(r)
            const shared = !r.isPrivate && r.shareConsent
            const isPublic = bucket === 'APPROVED' && shared
            return (
              <li key={r.id} className="panel p-5">
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  {r.isPrivate ? <Badge tone="red">Private</Badge> : r.shareConsent ? <Badge tone="ember">May be shared</Badge> : <Badge tone="gray">No consent to share</Badge>}
                  {r.isAnonymous && <Badge tone="gray">Anonymous</Badge>}
                  {isPublic && <Badge tone="green">On public wall</Badge>}
                  {bucket === 'ENDED' && <Badge tone="gray">Ended</Badge>}
                  {r.removedAt && <Badge tone="gray">Removed by member</Badge>}
                  {r.removedAt && (r.answered === true ? <Badge tone="green">Answered</Badge> : r.answered === false ? <Badge tone="ember">Not answered yet</Badge> : <Badge tone="gray">Didn&rsquo;t say</Badge>)}
                  {r.legacyForumPostId && <Badge tone="gray">From old forum</Badge>}
                  <span className="ml-auto text-xs text-lm-muted dark:text-warm-muted">{fmtDate(r.createdAt)}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-lm-text dark:text-warm">{r.content}</p>
                <p className="mt-2 text-xs text-lm-muted dark:text-warm-muted">
                  From {r.name ?? 'no name given'}{r.user ? ` (${r.user.email})` : ' (visitor)'} · prayed for {r._count.prayers}×
                  {shared && !r.removedAt && (
                    r.status === 'PENDING'
                      ? ` · will stay up ${r.durationDays ?? 30} days once approved`
                      : ` · ${r.ended ? 'left' : 'leaves'} the wall ${fmtDate(r.endsAt)}`
                  )}
                  {r.removedAt && ` · removed ${fmtDate(r.removedAt)}`}
                </p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
                  {!r.removedAt && r.status !== 'APPROVED' && <button type="button" onClick={() => setStatus(r.id, 'APPROVED')} className="text-emerald-700 hover:underline dark:text-emerald-400">Approve{r.status === 'ARCHIVED' && shared ? ' (restarts its time on the wall)' : ''}</button>}
                  {!r.removedAt && r.status !== 'ARCHIVED' && <button type="button" onClick={() => setStatus(r.id, 'ARCHIVED')} className="text-lm-muted hover:underline dark:text-warm-muted">Archive{isPublic ? ' (remove from wall)' : ''}</button>}
                  {!r.removedAt && r.status !== 'PENDING' && <button type="button" onClick={() => setStatus(r.id, 'PENDING')} className="text-lm-muted hover:underline dark:text-warm-muted">Back to pending</button>}
                  <button type="button" onClick={() => remove(r.id)} className="text-red-600 hover:underline">Delete</button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// ── Testimonies ───────────────────────────────────────────────────────────
type TestimonyRow = {
  id: string; title: string | null; content: string; displayName: string | null; isAnonymous: boolean
  isApproved: boolean; reviewedAt: string | null; createdAt: string; user: { name: string | null; email: string } | null
}

function Testimonies() {
  const { data, reload } = useLoad<TestimonyRow[]>('/api/admin/testimonies')
  const dialog = useDialog()
  const [filter, setFilter] = useState<'PENDING' | 'PUBLISHED' | 'REJECTED' | 'ALL'>('PENDING')
  const state = (t: TestimonyRow) => (t.isApproved ? 'PUBLISHED' : t.reviewedAt ? 'REJECTED' : 'PENDING')
  const act = async (id: string, action: 'approve' | 'reject' | 'pending') => {
    try { await api(`/api/admin/testimonies/${id}`, 'PATCH', { action }); reload() } catch (e) { toast.error((e as Error).message) }
  }
  const remove = async (id: string) => {
    if (!(await dialog.confirm({ title: 'Delete this testimony?', message: 'It will be removed permanently. To just hide it, use Reject or Unpublish instead.', confirmLabel: 'Delete', danger: true }))) return
    try { await api(`/api/admin/testimonies/${id}`, 'DELETE'); reload() } catch (e) { toast.error((e as Error).message) }
  }
  const rows = (data ?? []).filter((t) => filter === 'ALL' || state(t) === filter)

  return (
    <div>
      <Filter value={filter} onChange={setFilter} options={['PENDING', 'PUBLISHED', 'REJECTED', 'ALL']} counts={data ? { PENDING: data.filter((t) => state(t) === 'PENDING').length } : {}} />
      {!data ? <p className="text-sm text-lm-muted">Loading…</p> : rows.length === 0 ? <p className="text-sm text-lm-muted">Nothing here.</p> : (
        <ul className="space-y-3">
          {rows.map((t) => (
            <li key={t.id} className="panel p-5">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                {state(t) === 'PUBLISHED' ? <Badge tone="green">Published</Badge> : state(t) === 'REJECTED' ? <Badge tone="red">Rejected</Badge> : <Badge tone="ember">Pending</Badge>}
                {t.isAnonymous && <Badge tone="gray">Anonymous</Badge>}
                <span className="ml-auto text-xs text-lm-muted dark:text-warm-muted">{fmtDate(t.createdAt)}</span>
              </div>
              <p className="font-heading text-lg font-bold text-lm-text dark:text-warm">{t.title ?? <em className="font-normal text-lm-muted dark:text-warm-muted">Untitled (older testimony)</em>}</p>
              <details className="mt-1">
                <summary className="cursor-pointer text-sm text-lm-muted dark:text-warm-muted">{t.content.slice(0, 160)}{t.content.length > 160 ? '… (read all)' : ''}</summary>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-lm-text dark:text-warm">{t.content}</p>
              </details>
              <p className="mt-2 text-xs text-lm-muted dark:text-warm-muted">
                Shown as: {t.isAnonymous ? 'Anonymous' : t.displayName || t.user?.name || 'Anonymous'}{t.user ? ` · ${t.user.email}` : ' · visitor'}
              </p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
                {!t.isApproved && <button type="button" onClick={() => act(t.id, 'approve')} className="text-emerald-700 hover:underline dark:text-emerald-400">Approve &amp; publish</button>}
                {state(t) !== 'REJECTED' && <button type="button" onClick={() => act(t.id, 'reject')} className="text-lm-muted hover:underline dark:text-warm-muted">{t.isApproved ? 'Unpublish' : 'Reject'}</button>}
                {state(t) === 'PUBLISHED' && <Link href={`/testimonies/${t.id}`} className="text-lm-muted hover:underline dark:text-warm-muted">View</Link>}
                <button type="button" onClick={() => remove(t.id)} className="text-red-600 hover:underline">Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ── Comments ──────────────────────────────────────────────────────────────
type CommentRow = {
  id: string; content: string; isHidden: boolean; createdAt: string; contentId: string; devotionTitle: string
  user: { name: string | null; email: string }; reports: { reason: string | null; createdAt: string }[]
}

function Comments() {
  const [filter, setFilter] = useState<'reported' | 'recent'>('reported')
  const { data, reload } = useLoad<CommentRow[]>(`/api/admin/comments?filter=${filter}`)
  const moderate = async (id: string, body: { hidden?: boolean; resolve?: true }) => {
    try { await api(`/api/admin/comments/${id}`, 'PATCH', body); toast.success('Updated'); reload() } catch (e) { toast.error((e as Error).message) }
  }
  return (
    <div>
      <div className="mb-5 flex gap-2">
        {(['reported', 'recent'] as const).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} className={`rounded-full px-4 py-1.5 text-xs font-semibold ${filter === f ? 'bg-ember text-on-ember' : 'border border-lm-border text-lm-muted dark:border-ember/20 dark:text-warm-muted'}`}>
            {f === 'reported' ? 'Reported' : 'All recent'}
          </button>
        ))}
      </div>
      {!data ? <p className="text-sm text-lm-muted">Loading…</p> : data.length === 0 ? <p className="text-sm text-lm-muted">{filter === 'reported' ? 'No open reports.' : 'No comments yet.'}</p> : (
        <ul className="space-y-3">
          {data.map((c) => (
            <li key={c.id} className="panel p-5">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                {c.isHidden && <Badge tone="red">Hidden</Badge>}
                {c.reports.length > 0 && <Badge tone="ember">{c.reports.length} report{c.reports.length > 1 ? 's' : ''}</Badge>}
                <Link href={`/devotions/${c.contentId}#discussion`} className="text-xs font-semibold text-ember hover:underline">{c.devotionTitle}</Link>
                <span className="ml-auto text-xs text-lm-muted dark:text-warm-muted">{fmtDate(c.createdAt)}</span>
              </div>
              <p className="whitespace-pre-wrap text-sm text-lm-text dark:text-warm">{c.content}</p>
              <p className="mt-2 text-xs text-lm-muted dark:text-warm-muted">{c.user.name ?? 'No name'} · {c.user.email}</p>
              {c.reports.some((r) => r.reason) && (
                <ul className="mt-2 list-inside list-disc text-xs text-lm-muted dark:text-warm-muted">
                  {c.reports.filter((r) => r.reason).map((r, i) => <li key={i}>&ldquo;{r.reason}&rdquo;</li>)}
                </ul>
              )}
              <div className="mt-3 flex gap-3 text-xs font-semibold">
                <button type="button" onClick={() => moderate(c.id, { hidden: !c.isHidden })} className="text-red-600 hover:underline">{c.isHidden ? 'Unhide' : 'Hide comment'}</button>
                {c.reports.length > 0 && <button type="button" onClick={() => moderate(c.id, { resolve: true })} className="text-lm-muted hover:underline dark:text-warm-muted">Dismiss reports (keep visible)</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ── Articles ──────────────────────────────────────────────────────────────
type ArticleRow = { id: string; title: string; content: string; category: string; isPublished: boolean; publishedAt: string }
const emptyArticle = { title: '', category: '', content: '', isPublished: true }

function Articles() {
  const { data, reload } = useLoad<ArticleRow[]>('/api/admin/articles')
  const dialog = useDialog()
  const [editing, setEditing] = useState<{ id: string | null; form: typeof emptyArticle } | null>(null)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    try {
      if (editing.id) await api(`/api/articles/${editing.id}`, 'PATCH', editing.form)
      else await api('/api/articles', 'POST', editing.form)
      toast.success('Article saved')
      setEditing(null)
      reload()
    } catch (err) { toast.error((err as Error).message) }
  }
  const togglePublish = async (a: ArticleRow) => {
    try { await api(`/api/articles/${a.id}`, 'PATCH', { isPublished: !a.isPublished }); reload() } catch (err) { toast.error((err as Error).message) }
  }
  const remove = async (a: ArticleRow) => {
    if (!(await dialog.confirm({ title: 'Delete this article?', message: `"${a.title}" will be removed permanently, including from members' bookmarks.`, confirmLabel: 'Delete', danger: true }))) return
    try { await api(`/api/articles/${a.id}`, 'DELETE'); reload() } catch (err) { toast.error((err as Error).message) }
  }

  if (editing) {
    const f = editing.form
    return (
      <form onSubmit={save} className="panel max-w-3xl space-y-4 p-6">
        <h2 className="font-heading text-2xl font-bold text-lm-text dark:text-warm">{editing.id ? 'Edit article' : 'New article'}</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
          <div><label className="field-label" htmlFor="ar-t">Title</label><input id="ar-t" required className="input" value={f.title} onChange={(e) => setEditing({ ...editing, form: { ...f, title: e.target.value } })} /></div>
          <div><label className="field-label" htmlFor="ar-c">Category</label><input id="ar-c" required className="input" value={f.category} onChange={(e) => setEditing({ ...editing, form: { ...f, category: e.target.value } })} /></div>
        </div>
        <div>
          <label className="field-label" htmlFor="ar-b">Content</label>
          <p className="hint mb-1.5">Use ## for headings and a blank line between paragraphs.</p>
          <textarea id="ar-b" required rows={14} className="input font-mono text-sm" value={f.content} onChange={(e) => setEditing({ ...editing, form: { ...f, content: e.target.value } })} />
        </div>
        <label className="flex items-center gap-3 text-sm font-semibold text-lm-text dark:text-warm">
          <input type="checkbox" className="check" checked={f.isPublished} onChange={(e) => setEditing({ ...editing, form: { ...f, isPublished: e.target.checked } })} /> Published
        </label>
        <div className="flex gap-3"><button type="submit" className="btn-ember">Save</button><button type="button" onClick={() => setEditing(null)} className="btn-ghost">Cancel</button></div>
      </form>
    )
  }

  return (
    <div>
      <div className="mb-5 flex justify-end"><button type="button" onClick={() => setEditing({ id: null, form: emptyArticle })} className="btn-ember !py-2.5 text-xs">+ New article</button></div>
      {!data ? <p className="text-sm text-lm-muted">Loading…</p> : data.length === 0 ? <p className="text-sm text-lm-muted">No articles.</p> : (
        <ul className="divide-y divide-lm-border dark:divide-ember/10">
          {data.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold text-lm-text dark:text-warm">{a.title} {a.isPublished ? <Badge tone="green">Published</Badge> : <Badge tone="gray">Draft</Badge>}</p>
                <p className="text-xs text-lm-muted dark:text-warm-muted">{a.category}</p>
              </div>
              <div className="flex gap-3 text-xs font-semibold">
                <button type="button" onClick={() => setEditing({ id: a.id, form: { title: a.title, category: a.category, content: a.content, isPublished: a.isPublished } })} className="text-ember hover:underline">Edit</button>
                <button type="button" onClick={() => togglePublish(a)} className="text-lm-muted hover:underline dark:text-warm-muted">{a.isPublished ? 'Unpublish' : 'Publish'}</button>
                <button type="button" onClick={() => remove(a)} className="text-red-600 hover:underline">Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Filter<T extends string>({ value, onChange, options, counts }: { value: T; onChange: (v: T) => void; options: T[]; counts: Partial<Record<T, number>> }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o} type="button" onClick={() => onChange(o)}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${value === o ? 'bg-ember text-on-ember' : 'border border-lm-border text-lm-muted dark:border-ember/20 dark:text-warm-muted'}`}>
          {o.toLowerCase()}{counts[o] ? ` · ${counts[o]}` : ''}
        </button>
      ))}
    </div>
  )
}
