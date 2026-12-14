import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import StatusBanner from '../components/StatusBanner'
import { MEDIA_BUCKET, mediaTitle, uploadMedia } from '../lib/mediaUpload'

const BUCKET = MEDIA_BUCKET

export default function GalleryManager() {
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState(null)
  const [file, setFile] = useState(null)
  const [imageUrl, setImageUrl] = useState('')
  const [editing, setEditing] = useState(null)
  const [caption, setCaption] = useState('')
  const [altText, setAltText] = useState('')
  const [tags, setTags] = useState('general')
  const [uploading, setUploading] = useState(false)
  const [batchFiles, setBatchFiles] = useState([])
  const [batchProgress, setBatchProgress] = useState('')
  const [batchErrors, setBatchErrors] = useState([])
  const [batchInputKey, setBatchInputKey] = useState(0)

  const load = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('gallery_images')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })
    if (error) setStatus({ type: 'error', message: error.message })
    else setImages(data ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!file && !imageUrl.trim()) return
    setUploading(true)
    setStatus(null)
    try {
      let url = imageUrl.trim()
      if (file) {
        const path = `gallery/${Date.now()}-${file.name}`
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file)
        if (uploadError) throw uploadError
        const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path)
        url = pub.publicUrl
      }

      const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean)
      const payload = {
        image_url: url,
        caption,
        alt_text: altText,
        tags: tagList.length ? tagList : ['general'],
        sort_order: editing ? images.find(img => img.id === editing)?.sort_order ?? 0 : images.length,
      }
      const { error: insertError } = editing
        ? await supabase.from('gallery_images').update(payload).eq('id', editing)
        : await supabase.from('gallery_images').insert(payload)
      if (insertError) throw insertError

      setStatus({ type: 'success', message: editing ? 'Image updated.' : 'Image added to the gallery.' })
      setFile(null)
      setImageUrl('')
      setEditing(null)
      setCaption('')
      setAltText('')
      setTags('general')
      load()
    } catch (err) {
      setStatus({ type: 'error', message: err.message })
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this image from the gallery? This cannot be undone.')) return
    const { error } = await supabase.from('gallery_images').delete().eq('id', id)
    if (error) setStatus({ type: 'error', message: error.message })
    else {
      setStatus({ type: 'success', message: 'Image deleted.' })
      load()
    }
  }

  const handleBatchUpload = async (event) => {
    event.preventDefault()
    if (!batchFiles.length) return
    setUploading(true)
    setBatchErrors([])
    const failures = []
    let added = 0
    const tagList = tags.split(',').map(tag => tag.trim()).filter(Boolean)
    for (const [index, batchFile] of batchFiles.entries()) {
      if (!batchFile.type.startsWith('image/')) {
        failures.push(`${batchFile.name}: not an image`)
        continue
      }
      setBatchProgress(`${index + 1}/${batchFiles.length}: ${batchFile.name}`)
      try {
        const uploaded = await uploadMedia(batchFile, 'gallery', percent => setBatchProgress(`${index + 1}/${batchFiles.length}: ${batchFile.name} ${percent}%`))
        const title = mediaTitle(batchFile)
        const { error } = await supabase.from('gallery_images').insert({
          image_url: uploaded.url,
          caption: title,
          alt_text: title,
          tags: tagList.length ? tagList : ['general'],
          sort_order: images.length + index,
        })
        if (error) {
          await supabase.storage.from(BUCKET).remove([uploaded.path])
          throw error
        }
        added += 1
      } catch (error) {
        failures.push(`${batchFile.name}: ${error.message}`)
      }
    }
    setBatchFiles([])
    setBatchInputKey(key => key + 1)
    setBatchProgress('')
    setBatchErrors(failures)
    setStatus({ type: failures.length ? 'error' : 'success', message: `${added} photo${added === 1 ? '' : 's'} added; ${failures.length} failed.` })
    setUploading(false)
    load()
  }

  const move = async (index, direction) => {
    const newIndex = index + direction
    if (newIndex < 0 || newIndex >= images.length) return
    const a = images[index]
    const b = images[newIndex]
    await supabase.from('gallery_images').update({ sort_order: b.sort_order }).eq('id', a.id)
    await supabase.from('gallery_images').update({ sort_order: a.sort_order }).eq('id', b.id)
    load()
  }

  return (
    <div>
      <h1 className="font-display text-3xl text-ink">Gallery</h1>
      <StatusBanner status={status} />

      <form onSubmit={handleBatchUpload} className="mt-4 max-w-lg space-y-3 border border-ink/10 bg-white p-4">
        <h2 className="font-display text-xl">Upload multiple photos</h2>
        <p className="text-sm text-ink/70">Choose several photos at once. File names become captions and alt text; edit each photo afterward if needed. Tags come from the field below.</p>
        <input key={batchInputKey} type="file" accept="image/*" multiple required onChange={event => setBatchFiles(Array.from(event.target.files || []))} className="block w-full text-sm" />
        <label className="block text-sm">Tags for this batch (comma separated)
          <input type="text" value={tags} onChange={event => setTags(event.target.value)} className="mt-1 block w-full border border-ink/20 px-3 py-2" />
        </label>
        <p className="text-sm">{batchFiles.length} selected</p>
        <button type="submit" disabled={uploading || !batchFiles.length} className="rounded-sm bg-marquee-pink px-5 py-2.5 font-semibold text-white disabled:opacity-60">Upload photos</button>
        {batchProgress && <p role="status" className="text-sm">{batchProgress}</p>}
        {batchErrors.length > 0 && <ul className="text-sm text-marquee-pink">{batchErrors.map(error => <li key={error}>{error}</li>)}</ul>}
      </form>

      <form onSubmit={handleUpload} className="mt-4 max-w-lg space-y-3 border border-ink/10 bg-white p-4">
        <p className="text-sm text-ink/70">Upload a file or paste a public image URL. For Google Drive, set the file to anyone with the link and use its direct image URL.</p>
        <div>
          <label className="eyebrow block text-ink/70">Image file</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm"
          />
        </div>
        <div>
          <label className="eyebrow block text-ink/70" htmlFor="gallery-image-url">Image URL</label>
          <input id="gallery-image-url" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="mt-1 w-full border border-ink/20 px-3 py-2" />
        </div>
        <div>
          <label className="eyebrow block text-ink/70">Caption (optional)</label>
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="mt-1 w-full border border-ink/20 px-3 py-2"
          />
        </div>
        <div>
          <label className="eyebrow block text-ink/70">Alt text (required for accessibility)</label>
          <input
            type="text"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            required
            className="mt-1 w-full border border-ink/20 px-3 py-2"
          />
        </div>
        <div>
          <label className="eyebrow block text-ink/70">Tags (comma-separated, e.g. general, masterclass)</label>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            className="mt-1 w-full border border-ink/20 px-3 py-2"
          />
        </div>
        <button
          type="submit"
          disabled={uploading}
          className="rounded-sm bg-marquee-pink px-5 py-2.5 font-semibold text-paper disabled:opacity-60"
        >
          {uploading ? 'Saving\u2026' : editing ? 'Save Image' : 'Add Image'}
        </button>
        {editing && <button type="button" className="ml-2 border border-ink/20 px-5 py-2.5" onClick={() => { setEditing(null); setImageUrl(''); setFile(null); setCaption(''); setAltText(''); setTags('general') }}>Cancel</button>}
      </form>

      <h2 className="mt-8 font-display text-xl text-ink">Current Images ({images.length})</h2>
      {loading ? (
        <p className="mt-3 text-ink/60">Loading&hellip;</p>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {images.map((img, i) => (
            <div key={img.id} className="border border-ink/10 bg-white p-3">
              <img src={img.image_url} alt={img.alt_text} className="aspect-square w-full object-cover" />
              <p className="mt-2 text-xs text-ink/60">{img.caption}</p>
              <p className="text-xs text-ink/40">tags: {(img.tags || []).join(', ')}</p>
              <div className="mt-2 flex gap-2 text-xs">
                <button onClick={() => { setEditing(img.id); setImageUrl(img.image_url); setCaption(img.caption || ''); setAltText(img.alt_text || ''); setTags((img.tags || []).join(', ')); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="border border-ink/20 px-2 py-1">Edit</button>
                <button onClick={() => move(i, -1)} className="border border-ink/20 px-2 py-1">↑</button>
                <button onClick={() => move(i, 1)} className="border border-ink/20 px-2 py-1">↓</button>
                <button
                  onClick={() => handleDelete(img.id)}
                  className="border border-marquee-pink/40 px-2 py-1 text-marquee-pink"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
