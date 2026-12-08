'use client'

import { useState } from 'react'
import { useSession } from 'next-auth/react'

export function PrayerForm() {
  const { data: session } = useSession()
  const [form, setForm] = useState({ name: '', content: '', isAnonymous: false, isPrivate: false, shareConsent: false, durationDays: 30, website: '' })
  const [startedAt] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState<null | 'public' | 'private'>(null)

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const res = await fetch('/api/prayer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, startedAt }),
    })
    setBusy(false)
    if (!res.ok) {
      const d = await res.json().catch(() => ({}))
      return setError(d.error ?? 'Something went wrong. Please try again.')
    }
    setSent(form.isPrivate || !form.shareConsent ? 'private' : 'public')
    setForm({ name: '', content: '', isAnonymous: false, isPrivate: false, shareConsent: false, durationDays: 30, website: '' })
  }

  if (sent) {
    return (
      <div className="panel p-8 text-center" role="status">
        <p className="kicker mb-3">Received</p>
        <h3 className="font-heading text-2xl font-bold text-lm-text dark:text-warm">We are carrying this with you.</h3>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-lm-muted dark:text-warm-muted">
          {sent === 'private'
            ? 'Your request is private. Only the Faithful Flames prayer team will see it.'
            : 'Once a moderator has looked at it, your request will appear on the prayer wall so others can pray too.'}
        </p>
        <button type="button" onClick={() => setSent(null)} className="btn-ghost mt-6">Share another request</button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="panel space-y-5 p-6 md:p-8">
      <div>
        <label htmlFor="pr-content" className="field-label">How can we pray for you?</label>
        <textarea
          id="pr-content"
          required
          minLength={5}
          maxLength={2000}
          rows={5}
          value={form.content}
          onChange={(e) => set('content', e.target.value)}
          className="input resize-y leading-relaxed"
          placeholder="Share as much or as little as you like. Please avoid full names, phone numbers or other private details about others."
        />
      </div>

      <div>
        <label htmlFor="pr-name" className="field-label">Your first name <span className="font-normal text-lm-muted dark:text-warm-muted">(optional)</span></label>
        <input
          id="pr-name"
          maxLength={60}
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          className="input"
          placeholder={session?.user?.name ?? 'e.g. Grace'}
        />
      </div>

      {/* Honeypot: hidden from people, tempting to bots */}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={(e) => set('website', e.target.value)} />

      <fieldset className="space-y-3 rounded-xl border border-lm-border p-4 dark:border-ember/10">
        <legend className="px-1 text-sm font-semibold text-lm-text dark:text-warm">Who may see this?</legend>
        <label className="flex gap-3 text-sm text-lm-text dark:text-warm">
          <input
            type="checkbox"
            className="check"
            checked={form.isPrivate}
            onChange={(e) => setForm((f) => ({ ...f, isPrivate: e.target.checked, shareConsent: e.target.checked ? false : f.shareConsent }))}
          />
          <span>
            <strong>Keep it private.</strong>
            <span className="hint block">Only the prayer team will see it. It will never appear on the website.</span>
          </span>
        </label>
        <label className={`flex gap-3 text-sm text-lm-text dark:text-warm ${form.isPrivate ? 'opacity-40' : ''}`}>
          <input type="checkbox" className="check" disabled={form.isPrivate} checked={form.shareConsent} onChange={(e) => set('shareConsent', e.target.checked)} />
          <span>
            <strong>Yes, share it on the prayer wall</strong> so others can pray.
            <span className="hint block">A moderator reviews every request before it appears.</span>
          </span>
        </label>
        <label className={`flex gap-3 text-sm text-lm-text dark:text-warm ${form.isPrivate || !form.shareConsent ? 'opacity-40' : ''}`}>
          <input type="checkbox" className="check" disabled={form.isPrivate || !form.shareConsent} checked={form.isAnonymous} onChange={(e) => set('isAnonymous', e.target.checked)} />
          <span>Post it anonymously (your name is not shown)</span>
        </label>
        {!form.isPrivate && form.shareConsent && (
          <div className="pl-8">
            <p id="pr-days" className="text-sm font-semibold text-lm-text dark:text-warm">How long should it stay on the wall?</p>
            <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="pr-days">
              {[7, 14, 30].map((d) => (
                <label
                  key={d}
                  className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ember ${
                    form.durationDays === d
                      ? 'border-ember bg-ember/10 text-ember'
                      : 'border-lm-border text-lm-muted hover:border-ember dark:border-ember/20 dark:text-warm-muted'
                  }`}
                >
                  <input type="radio" name="pr-days" className="sr-only" checked={form.durationDays === d} onChange={() => set('durationDays', d)} />
                  {d === 7 ? '1 week' : d === 14 ? '2 weeks' : '30 days'}
                </label>
              ))}
            </div>
            <span className="hint mt-2 block">Counted from when it appears. Signed in? You can take it down sooner from your bookmarks &amp; notes page.</span>
          </div>
        )}
      </fieldset>

      {error && <p className="text-sm font-medium text-red-600 dark:text-red-400" role="alert">{error}</p>}

      <button type="submit" disabled={busy || form.content.trim().length < 5} className="btn-ember w-full sm:w-auto">
        {busy ? 'Sending…' : 'Send my request'}
      </button>
    </form>
  )
}
