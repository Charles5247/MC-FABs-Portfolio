import * as tus from 'tus-js-client'
import { supabase } from './supabase'

export const MEDIA_BUCKET = 'media'
const RESUMABLE_THRESHOLD = 6 * 1024 * 1024

export function mediaTitle(file) {
  return file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
}

export async function uploadMedia(file, folder, onProgress = () => {}) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
  const path = `${folder}/${crypto.randomUUID()}-${safeName}`
  if (file.size > RESUMABLE_THRESHOLD) {
    const { data: { session }, error } = await supabase.auth.getSession()
    if (error || !session) throw new Error('Sign in again before uploading media.')
    const projectUrl = new URL(import.meta.env.VITE_SUPABASE_URL)
    const endpoint = `${projectUrl.origin.replace('.supabase.co', '.storage.supabase.co')}/storage/v1/upload/resumable`
    await new Promise((resolve, reject) => {
      const upload = new tus.Upload(file, {
        endpoint,
        headers: { authorization: `Bearer ${session.access_token}` },
        metadata: { bucketName: MEDIA_BUCKET, objectName: path, contentType: file.type || 'application/octet-stream', cacheControl: '3600' },
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true,
        chunkSize: RESUMABLE_THRESHOLD,
        retryDelays: [0, 3000, 5000, 10000],
        onProgress: (sent, total) => onProgress(Math.round(sent / total * 100)),
        onError: reject,
        onSuccess: resolve,
      })
      upload.start()
    })
  } else {
    const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: file.type || undefined })
    if (error) throw error
    onProgress(100)
  }
  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path)
  return { path, url: data.publicUrl }
}
