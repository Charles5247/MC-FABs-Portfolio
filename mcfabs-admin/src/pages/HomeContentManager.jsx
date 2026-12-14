import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import StatusBanner from '../components/StatusBanner'

const fields = [
  ['hero_title', 'Hero heading'],
  ['hero_emphasis', 'Hero italic line'],
  ['hero_intro', 'Hero introduction'],
  ['hero_image_url', 'Hero portrait URL (leave empty for bundled photo)'],
  ['about_title', 'About heading'],
  ['about_body', 'About paragraphs (separate with a blank line)'],
  ['about_image_url', 'About portrait URL (leave empty for bundled photo)'],
]

export default function HomeContentManager() {
  const [values, setValues] = useState({})
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    supabase.from('site_content').select('key, value').then(({ data, error }) => {
      if (error) setStatus({ type: 'error', message: error.message })
      else setValues(Object.fromEntries(data.map(({ key, value }) => [key, value])))
    })
  }, [])

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    const rows = fields.map(([key]) => ({ key, value: values[key] ?? '' }))
    const { error } = await supabase.from('site_content').upsert(rows)
    setBusy(false)
    setStatus(error ? { type: 'error', message: error.message } : { type: 'success', message: 'Home content saved. Refresh the public site to see changes.' })
  }

  async function uploadPortrait(key, file) {
    if (!file) return
    setBusy(true)
    const path = `portraits/${Date.now()}-${file.name}`
    const { error } = await supabase.storage.from('media').upload(path, file)
    if (error) setStatus({ type: 'error', message: error.message })
    else {
      const { data } = supabase.storage.from('media').getPublicUrl(path)
      setValues(current => ({ ...current, [key]: data.publicUrl }))
      setStatus({ type: 'success', message: 'Portrait uploaded. Save content to publish it.' })
    }
    setBusy(false)
  }

  return <div>
    <h1 className="font-display text-3xl text-ink">Home content</h1>
    <p className="mt-2 text-sm text-ink/70">Edit the main headings, text, and portraits. Image links must be public; for Drive files, allow anyone with the link to view.</p>
    <StatusBanner status={status} />
    <form onSubmit={save} className="mt-6 max-w-2xl space-y-4 border border-ink/15 bg-white p-5">
      {fields.map(([key, label]) => <div key={key}><label className="block text-sm font-medium">{label}
        {key === 'about_body'
          ? <textarea className="mt-1 block min-h-40 w-full border p-2 font-normal" value={values[key] ?? ''} onChange={e => setValues({ ...values, [key]: e.target.value })} />
          : <input className="mt-1 block w-full border p-2 font-normal" type={key.endsWith('_url') ? 'url' : 'text'} value={values[key] ?? ''} onChange={e => setValues({ ...values, [key]: e.target.value })} />}
      </label>{key.endsWith('_url') && <label className="mt-2 block text-xs text-ink/70">Or upload a portrait
        <input type="file" accept="image/*" className="mt-1 block" onChange={e => uploadPortrait(key, e.target.files?.[0])} />
      </label>}</div>)}
      <button disabled={busy} className="bg-marquee-pink px-5 py-2 text-white disabled:opacity-60">{busy ? 'Saving…' : 'Save content'}</button>
    </form>
  </div>
}
