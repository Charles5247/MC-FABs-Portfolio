# Deploying the Admin Content Studio (`mcfabs-admin`)

This guide covers deploying the private content management studio for Faith Abah (MC FABS) to **Vercel**, **Netlify**, or **Render**.

> **Important:** This is a **separate project/site**, not a subroute inside the public portfolio site. Import the repository a second time and set the root directory to `mcfabs-admin`.
>
> Hosting providers do not use the Vite development port. The configured local port is `5174`, with preview port `4174`; deployed static files are served by the hosting provider over HTTP/HTTPS.

---

## Required Environment Variables

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | Dedicated content project's Supabase URL |
| `VITE_SUPABASE_ANON_KEY` | Public / anon API key (never use service-role key) |
| `VITE_PUBLIC_SITE_URL` | Main public site's production origin (e.g. `https://mcfabs.ng`) |

---

## Supabase Auth Configuration

Create a **public** Supabase Storage bucket named exactly `media` in the dedicated content project. Keep the storage policies from the root `supabase/migration.sql`. The Gallery and Videos editors support multi-file selection; video uploads over 6 MB use resumable transfer. Set the bucket and global file size limits to accommodate your videos (the Supabase Free plan has a 50 MB per-file ceiling). Verify one photo and one video on the public site after uploading.

Run the root [`supabase/media-content.sql`](../supabase/media-content.sql) in the dedicated Supabase content project after the original migration to enable the **Videos** and **Home content** editors. Then run [`supabase/gallery-seed.sql`](../supabase/gallery-seed.sql) once if the gallery table is empty. Both Vercel projects must point to this same project. Gallery supports uploads and public image URLs; video reels accept public Google Drive file links. Share Drive files with anyone with the link as Viewer, then check they display on the public site. If a Drive photo fails to load, upload it to the `media` bucket using Gallery instead.

Before deploying:
1. Under **Authentication â†’ URL Configuration**:
   - **Site URL**: Enter the admin production origin (e.g., `https://admin.mcfabs.ng`).
   - **Redirect URLs**: Add both `https://admin.mcfabs.ng/**` and `http://localhost:5174/**`.
2. Under **Authentication â†’ Providers â†’ Email**:
   - Disable **Enable Signup** (public registration must be disabled).
   - Disable anonymous sign-ins.
3. Under **Authentication â†’ Users**:
   - Manually provision only trusted admin accounts. RLS grants full editing privileges to authenticated users in this dedicated project.

---

## 1. Deploying to Vercel

1. Push your repository to Git.
2. In [Vercel](https://vercel.com/dashboard), click **Add New... â†’ Project**.
3. Select the repository (imported as a separate project).
4. Configure settings:
   - **Project Name**: `mcfabs-admin`
   - **Framework Preset**: `Vite`
   - **Root Directory**: `mcfabs-admin`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm ci`
   - **Node.js Version**: `20.x` or `24.x`
5. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_PUBLIC_SITE_URL`
6. Click **Deploy**.
   - SPA route rewrites and search engine blocking (`X-Robots-Tag: noindex, nofollow`) are pre-configured in [`vercel.json`](./vercel.json).
7. Under **Settings â†’ Domains**, assign your admin domain or subdomain (e.g., `admin.mcfabs.com`).

---

## 2. Deploying to Netlify

1. In [Netlify](https://app.netlify.com/), click **Add new site â†’ Import an existing project**.
2. Select your repository.
3. Configure build settings:
   - **Base directory**: `mcfabs-admin`
   - **Build command**: `npm run build`
   - **Publish directory**: `mcfabs-admin/dist` (or `dist`)
4. In **Site configuration â†’ Environment variables**, add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_PUBLIC_SITE_URL`.
5. Click **Deploy site**.
   - SPA rewrites are provided by [`public/_redirects`](./public/_redirects).
   - Search indexing prevention (`X-Robots-Tag: noindex, nofollow`) is configured via [`public/_headers`](./public/_headers).
6. Configure custom domain in **Domain management** and update Supabase Site URL.

---

## 3. Deploying to Render

1. In [Render](https://dashboard.render.com/), click **New + â†’ Static Site**.
2. Connect the Git repository.
3. Configure site settings:
   - **Name**: `mcfabs-admin`
   - **Root Directory**: `mcfabs-admin`
   - **Build Command**: `npm run build`
   - **Publish Directory**: `dist`
4. In the **Environment** tab:
   - Add `NODE_VERSION`: `22` (or `24`)
   - Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_PUBLIC_SITE_URL`.
5. In the **Redirects/Rewrites** tab, add the SPA rewrite rule:
   - **Type**: `Rewrite`
   - **Source**: `/*`
   - **Destination**: `/index.html`
6. In the **Headers** tab, prevent search engine indexing:
   - **Path**: `/*`
   - **Name**: `X-Robots-Tag`
   - **Value**: `noindex, nofollow`
7. Click **Create Static Site**.

---

## Post-Deployment Verification

- Unauthenticated route check: Navigate to `/dashboard` directly while signed out; ensure redirect to `/login`.
- Login: Authenticate with the manually created Supabase credentials.
- Deep links & refreshes: Refresh the browser on `/dashboard/blog` to verify SPA rewrites work.
- Content updates: Test creating and updating gallery items, journal posts, announcements, and masterclass details.
- Header check: Confirm response headers include `X-Robots-Tag: noindex, nofollow`.
