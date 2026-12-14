import { CURATED_EVENT_IMAGES, CURATED_MASTERCLASS_IMAGES } from '../src/lib/curatedGallery.js'
import { writeFileSync } from 'node:fs'

const quote = (value) => `'${String(value).replaceAll("'", "''")}'`
const rows = [...CURATED_EVENT_IMAGES, ...CURATED_MASTERCLASS_IMAGES]
const values = rows.map((item) => `  (${[item.image_url, item.caption, item.alt_text].map(quote).join(', ')}, array[${item.tags.map(quote).join(', ')}]::text[], ${item.sort_order})`).join(',\n')
const sql = `-- Run after media-content.sql. Imports current curated photos only if gallery_images is empty.
insert into public.gallery_images (image_url, caption, alt_text, tags, sort_order)
select seed.image_url, seed.caption, seed.alt_text, seed.tags, seed.sort_order
from (values
${values}
) as seed(image_url, caption, alt_text, tags, sort_order)
where not exists (select 1 from public.gallery_images);
`
writeFileSync('supabase/gallery-seed.sql', sql)
