# Deploy MC FABS to Vercel

Deploy this repository twice: the public site from the repository root and the admin studio from `mcfabs-admin`. They are separate Vercel projects sharing one Supabase content project. The intended production addresses are `https://mcfabs.ng` and `https://admin.mcfabs.ng`.

## Before deployment

1. Push the repository to GitHub, GitLab, or Bitbucket. Keep `.env` files out of Git.
2. Have the dedicated Supabase project URL and its public/anon key ready. Never put a secret or service-role key in a `VITE_*` variable; Vite exposes those values to browsers.
3. Confirm the ticketing URL, booking email or WhatsApp number, and any social profile URLs. At least one booking contact method is needed for working enquiries.

## 1. Public site project

In [Vercel](https://vercel.com/dashboard), select **Add New → Project**, import this repository, and use:

| Setting | Value |
| --- | --- |
| Project name | `mcfabs-site` (suggested) |
| Framework preset | Vite |
| Root directory | Repository root (`.`) |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |

Set these **Production** environment variables before the first deploy:

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | Dedicated content project's URL |
| `VITE_SUPABASE_ANON_KEY` | That project's public/publishable or legacy anon key |
| `VITE_SITE_URL` | `https://mcfabs.ng` |
| `VITE_TICKETING_URL` | Verified external masterclass ticket URL |
| `VITE_BOOKING_EMAIL` | Verified booking inbox, if used |
| `VITE_WHATSAPP_NUMBER` | International number, country code and digits only, if used |
| `VITE_INSTAGRAM_URL`, `VITE_X_URL`, `VITE_TIKTOK_URL`, `VITE_YOUTUBE_URL` | Optional verified profile URLs |

Deploy. The root [`vercel.json`](./vercel.json) provides SPA rewrites for direct visits and refreshes. If you change a `VITE_*` value later, redeploy because Vite embeds it at build time.

## 2. Admin project

Import the **same repository again** as a second Vercel project. Set **Root Directory** to `mcfabs-admin`; use Vite, `npm ci`, `npm run build`, and output directory `dist` (relative to that root). Suggested project name: `mcfabs-admin`.

Set its **Production** environment variables to the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as the public project, plus `VITE_PUBLIC_SITE_URL=https://mcfabs.ng`. Deploy. The admin [`vercel.json`](./mcfabs-admin/vercel.json) supplies SPA rewrites and a `noindex, nofollow` response header. See the [admin deployment guide](./mcfabs-admin/DEPLOYMENT.md) for Supabase Auth setup and admin checks.

## 3. Connect `mcfabs.ng` after purchase

1. In the **public** Vercel project, open **Settings → Domains** and add `mcfabs.ng`. Add `www.mcfabs.ng` too and set it to redirect to `mcfabs.ng` so there is one canonical address.
2. In the **admin** Vercel project, add `admin.mcfabs.ng` under **Settings → Domains**.
3. At the domain registrar or DNS provider, create the exact DNS records Vercel shows for each domain: normally an **A** record for the apex (`@`) and **CNAME** records for `www` and `admin`. Vercel may give project-specific targets or require a TXT verification record, so copy its displayed values instead of assuming a fixed IP or CNAME. If delegating nameservers to Vercel, preserve any existing mail and other DNS records there.
4. Wait until Vercel marks all domains configured and HTTPS certificates are active. Set `mcfabs.ng` as the public project's primary domain and confirm `www` redirects to it.
5. Confirm `VITE_SITE_URL` and `VITE_PUBLIC_SITE_URL` use `https://mcfabs.ng`, then redeploy both projects if either value changed.

Vercel's [custom-domain guide](https://vercel.com/docs/domains/working-with-domains/add-a-domain) explains the dashboard DNS checks.

## 4. Supabase Auth and search files

### Create the shared media bucket

In the dedicated Supabase content project, open **Storage → New bucket**, name it exactly `media`, and enable **Public bucket** so public site images and videos have usable URLs. Allow both image and video MIME types if you configure a type restriction. Set the bucket file size limit high enough for your largest video, within your project's global limit under **Storage Settings**. Run the storage policies in [`supabase/migration.sql`](./supabase/migration.sql); they allow public viewing and authenticated admin uploads. The admin's **Gallery** and **Videos** pages now accept multiple files in a single selection, show per-file progress/errors, and continue past failed files. Video files over 6 MB use resumable uploads. Supabase documents [bucket creation](https://supabase.com/docs/guides/storage/buckets/creating-buckets), [resumable uploads](https://supabase.com/docs/guides/storage/uploads/resumable-uploads), and [file size limits](https://supabase.com/docs/guides/storage/uploads/file-limits).

Before deploying the updated admin and public apps, run [`supabase/media-content.sql`](./supabase/media-content.sql) in the **dedicated content project's** Supabase SQL Editor, after the original [`supabase/migration.sql`](./supabase/migration.sql). Then run [`supabase/gallery-seed.sql`](./supabase/gallery-seed.sql) once to preserve the current curated photos if the gallery table is empty. This adds admin-managed video reels and home copy. Confirm both Vercel projects use that same Supabase project. The admin can then add, edit, and delete gallery photos and reels, and edit home hero/about text and portraits. Journal posts, announcements, and masterclass editions remain editable in their existing admin sections. For Google Drive video, use a shareable file link with **Anyone with the link → Viewer**. For photos, upload the file through Gallery when a Drive image URL does not display reliably.

In Supabase **Authentication → URL Configuration**, set **Site URL** to `https://admin.mcfabs.ng` and add `https://admin.mcfabs.ng/**` plus `http://localhost:5174/**` to **Redirect URLs**. Use the exact production origin for any production callback path. Disable public signups and anonymous sign-ins, and provision only trusted admin users. See [Supabase redirect URL guidance](https://supabase.com/docs/guides/auth/redirect-urls).

Before the final public deploy, replace the old Render address in [`public/robots.txt`](./public/robots.txt) with `https://mcfabs.ng/sitemap.xml`. Generate [`public/sitemap.xml`](./public/sitemap.xml) with the production `VITE_SITE_URL` and the Supabase public credentials by running `npm run build:sitemap` locally. Commit those generated files and redeploy the public project. Re-run the sitemap command when published blog posts change.

## Launch checks

- Open `https://mcfabs.ng`, `/masterclass`, `/blog`, and a published `/blog/<slug>` directly; refresh each route.
- Open `https://admin.mcfabs.ng/dashboard` while signed out, then sign in with a provisioned admin account and refresh a deep route.
- Confirm public content loads, admin edits appear on the public site, and booking and ticket links reach their intended destinations.
- Check `https://mcfabs.ng/robots.txt` and `/sitemap.xml` for the new domain; confirm the admin response includes `X-Robots-Tag: noindex, nofollow`.
