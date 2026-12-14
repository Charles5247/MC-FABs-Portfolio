import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import StatusBanner from '../components/StatusBanner'
import { MEDIA_BUCKET, mediaTitle, uploadMedia } from '../lib/mediaUpload'

const empty = { type: 'events', title: '', subtitle: '', category: '', duration: '', thumbnail: '', video_url: '', highlight: '', sort_order: 0 }
const fields = ['title', 'subtitle', 'category', 'duration', 'thumbnail', 'video_url', 'highlight']

export default function VideoManager() {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [editing, setEditing] = useState(null)
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const [batchFiles, setBatchFiles] = useState([])
  const [batchType, setBatchType] = useState('events')
  const [batchProgress, setBatchProgress] = useState('')
  const [batchErrors, setBatchErrors] = useState([])
  const [batchInputKey, setBatchInputKey] = useState(0)

  async function load() {
    const { data, error } = await supabase.from('video_reels').select('*').order('type').order('sort_order')
    if (error) setStatus({ type: 'error', message: error.message })
    else setItems(data || [])
  }
  useEffect(() => { load() }, [])

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    const payload = { ...form, sort_order: Number(form.sort_order) || 0 }
    const { error } = editing
      ? await supabase.from('video_reels').update(payload).eq('id', editing)
      : await supabase.from('video_reels').insert(payload)
    setBusy(false)
    if (error) return setStatus({ type: 'error', message: error.message })
    setForm(empty)
    setEditing(null)
    setStatus({ type: 'success', message: 'Video saved.' })
    load()
  }

  async function remove(item) {
    if (!window.confirm(`Delete “${item.title}” from the site?`)) return
    const { error } = await supabase.from('video_reels').delete().eq('id', item.id)
    if (error) setStatus({ type: 'error', message: error.message })
    else { setStatus({ type: 'success', message: 'Video removed.' }); load() }
  }

  async function uploadBatch(event) {
    event.preventDefault()
    if (!batchFiles.length) return
    setBusy(true)
    setBatchErrors([])
    const failures = []
    let added = 0
    const nextOrder = Math.max(-1, ...items.filter(item => item.type === batchType).map(item => item.sort_order)) + 1
    for (const [index, file] of batchFiles.entries()) {
      if (!file.type.startsWith('video/')) {
        failures.push(`${file.name}: not a video`)
        continue
      }
      setBatchProgress(`${index + 1}/${batchFiles.length}: ${file.name}`)
      try {
        const uploaded = await uploadMedia(file, 'videos', percent => setBatchProgress(`${index + 1}/${batchFiles.length}: ${file.name} ${percent}%`))
        const { error } = await supabase.from('video_reels').insert({
          type: batchType,
          title: mediaTitle(file),
          video_url: uploaded.url,
          sort_order: nextOrder + index,
        })
        if (error) {
          await supabase.storage.from(MEDIA_BUCKET).remove([uploaded.path])
          throw error
        }
        added += 1
      } catch (error) {
        failures.push(`${file.name}: ${error.message}`)
      }
    }
    setBatchFiles([])
    setBatchInputKey(key => key + 1)
    setBatchProgress('')
    setBatchErrors(failures)
    setStatus({ type: failures.length ? 'error' : 'success', message: `${added} video${added === 1 ? '' : 's'} added; ${failures.length} failed.` })
    setBusy(false)
    load()
  }

  return <div>
    <h1 className="font-display text-3xl text-ink">Video reels</h1>
    <p className="mt-2 text-sm text-ink/70">Paste a shareable Google Drive video link, YouTube link, Vimeo link, or direct video URL. Drive files must allow anyone with the link to view.</p>
    <StatusBanner status={status} />
    <form onSubmit={uploadBatch} className="mt-6 max-w-2xl space-y-3 border border-ink/15 bg-white p-5">
      <h2 className="font-display text-xl">Upload multiple videos</h2>
      <p className="text-sm text-ink/70">Select several MP4 or WebM files. Each becomes a reel; its file name becomes the title. Large files use resumable uploads. Edit titles and thumbnails afterward.</p>
      <label className="block text-sm">Section
        <select value={batchType} onChange={event => setBatchType(event.target.value)} className="mt-1 block w-full border p-2"><option value="events">Events</option><option value="masterclass">Masterclass</option></select>
      </label>
      <input key={batchInputKey} type="file" accept="video/*" multiple required onChange={event => setBatchFiles(Array.from(event.target.files || []))} className="block w-full text-sm" />
      <p className="text-sm">{batchFiles.length} selected</p>
      <button disabled={busy || !batchFiles.length} className="bg-marquee-pink px-5 py-2 text-white disabled:opacity-60">Upload videos</button>
      {batchProgress && <p role="status" className="text-sm">{batchProgress}</p>}
      {batchErrors.length > 0 && <ul className="text-sm text-marquee-pink">{batchErrors.map(error => <li key={error}>{error}</li>)}</ul>}
    </form>
    <form onSubmit={save} className="mt-6 grid max-w-2xl gap-3 border border-ink/15 bg-white p-5 sm:grid-cols-2">
      <label className="text-sm">Section
        <select className="mt-1 block w-full border p-2" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
          <option value="events">Events</option><option value="masterclass">Masterclass</option>
        </select>
      </label>
      <label className="text-sm">Order
        <input className="mt-1 block w-full border p-2" type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: e.target.value })} />
      </label>
      {fields.map(field => <label key={field} className="text-sm">
        {field.replaceAll('_', ' ')}
        <input className="mt-1 block w-full border p-2" type={field.includes('url') || field === 'thumbnail' ? 'url' : 'text'} required={field === 'title'} value={form[field]} onChange={e => setForm({ ...form, [field]: e.target.value })} />
      </label>)}
      <div className="flex gap-3 sm:col-span-2">
        <button disabled={busy} className="bg-marquee-pink px-5 py-2 text-white disabled:opacity-60">{editing ? 'Save changes' : 'Add video'}</button>
        {editing && <button type="button" onClick={() => { setEditing(null); setForm(empty) }} className="border border-ink/20 px-5 py-2">Cancel</button>}
      </div>
    </form>
    <div className="mt-8 grid gap-3 sm:grid-cols-2">
      {items.map(item => <div key={item.id} className="border border-ink/15 bg-white p-4">
        <p className="eyebrow text-marquee-pink">{item.type}</p><h2 className="mt-1 font-display text-xl">{item.title}</h2>
        <p className="mt-1 break-all text-xs text-ink/60">{item.video_url || 'No video URL yet'}</p>
        <div className="mt-3 flex gap-3 text-sm"><button onClick={() => { setEditing(item.id); setForm(Object.fromEntries(Object.keys(empty).map(key => [key, item[key] ?? empty[key]]))); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="text-ink underline">Edit</button><button onClick={() => remove(item)} className="text-marquee-pink underline">Delete</button></div>
      </div>)}
    </div>
  </div>
}
