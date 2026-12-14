-- Run in the dedicated MC FABS Supabase project SQL Editor after migration.sql.
-- Keeps video links editable without rebuilding either Vercel app.
create table if not exists public.video_reels (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('events', 'masterclass')),
  title text not null,
  subtitle text not null default '',
  category text not null default '',
  duration text not null default '',
  thumbnail text not null default '',
  video_url text not null default '',
  highlight text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists video_reels_type_order_idx on public.video_reels (type, sort_order);
alter table public.video_reels enable row level security;

drop policy if exists video_reels_public_read on public.video_reels;
create policy video_reels_public_read on public.video_reels
  for select to anon using (true);

drop policy if exists video_reels_admin_all on public.video_reels;
create policy video_reels_admin_all on public.video_reels
  for all to authenticated using (true) with check (true);

drop trigger if exists set_updated_at on public.video_reels;
create trigger set_updated_at before update on public.video_reels
  for each row execute function public.set_updated_at();

grant select on public.video_reels to anon;
grant select, insert, update, delete on public.video_reels to authenticated;

-- Starting cards match the currently displayed reels. Add Drive video URLs in Admin.
insert into public.video_reels (type, title, subtitle, category, duration, thumbnail, highlight, sort_order)
select seed.type, seed.title, seed.subtitle, seed.category, seed.duration, seed.thumbnail, seed.highlight, seed.sort_order
from (values
  ('events', 'Grand Entrance & Room Energy', 'Luxury Wedding Reception', 'Wedding MC', '0:45', 'https://lh3.googleusercontent.com/d/1tVSdQov3Y8T71mAT5S5_mX3iXTWUpKux', 'Opening welcome & hyping the grand entrance', 0),
  ('events', 'Commanding the Room & Protocol Flow', 'Annual Corporate Excellence Gala', 'Corporate Host', '1:10', 'https://lh3.googleusercontent.com/d/1KWOhyDdNrD4MVpOCoh05LePdcjJOUhYA', 'Award presentation & executive transitions', 1),
  ('events', 'Crowd Hype & High-Energy Celebration', 'Reception After-Party', 'Stage Energy', '0:55', 'https://lh3.googleusercontent.com/d/1hL8L3tP7Rc2Oro4ShO-ApzYCMXzxVtTG', 'Dance floor engagement & bridal hype', 2),
  ('events', 'Brand Storytelling & Live Activation', 'Product Launch & Media Night', 'Brand Activation', '1:05', 'https://lh3.googleusercontent.com/d/1jUZuspRFSVI120-Av1oikyMHN5LsNcB-', 'Audience connection & on-stage dialogue', 3),
  ('masterclass', 'Owning the Stage: Presence & Poise', 'Masterclass 1.0 Keynote Breakdown', 'Stage Presence', '0:50', 'https://lh3.googleusercontent.com/d/1Tfv5kN9rioFwSvC023hFe6TNudlzZqwc', 'Posture, entrance, and holding the spotlight', 0),
  ('masterclass', 'Voice Projection & Microphone Technique', 'Hands-on Vocal Coaching', 'Voice Training', '1:15', 'https://lh3.googleusercontent.com/d/1JwX_UU-7sE9yTdGqS5UcDf8VhgYLtHGT', 'Tonal control, pacing, and room resonance', 1),
  ('masterclass', 'Student Live Stage Drill & Breakthrough', 'Interactive Student Simulation', 'Live Practice', '1:00', 'https://lh3.googleusercontent.com/d/1-NS9aipP0DAP-HTyXkMSEWNxFdITI53C', 'Overcoming stage fright in real-time', 2),
  ('masterclass', 'The Art of the Event Flow', 'Programme Scripting & Transition Secrets', 'Event Mastery', '0:45', 'https://lh3.googleusercontent.com/d/1aLO8sHxQ4BmvOAMTcS3xMxX-MKbRC2vl', 'Handling unexpected timeline shifts with grace', 3)
) as seed(type, title, subtitle, category, duration, thumbnail, highlight, sort_order)
where not exists (select 1 from public.video_reels);

-- Editable home-page copy and hero/about portraits. An empty value hides that field.
create table if not exists public.site_content (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
drop policy if exists site_content_public_read on public.site_content;
create policy site_content_public_read on public.site_content for select to anon using (true);
drop policy if exists site_content_admin_all on public.site_content;
create policy site_content_admin_all on public.site_content for all to authenticated using (true) with check (true);
drop trigger if exists set_updated_at on public.site_content;
create trigger set_updated_at before update on public.site_content for each row execute function public.set_updated_at();
grant select on public.site_content to anon;
grant select, insert, update, delete on public.site_content to authenticated;

insert into public.site_content (key, value) values
  ('hero_title', 'A remarkable event starts with'),
  ('hero_emphasis', 'the right voice.'),
  ('hero_intro', 'From the first welcome to the final applause. Hosting, brand storytelling, and stage presence that put your audience at the heart of the moment.'),
  ('hero_image_url', ''),
  ('about_title', 'The Voice Behind the Stage'),
  ('about_body', 'Meet Faith Abah, known as MC FABS: a Kano-based master of ceremonies, brand host, and media personality.' || E'\n\n' || 'A great event is about more than a microphone. It is about making people feel welcome, giving every moment its place, and bringing your vision into the room.' || E'\n\n' || 'From event hosting to the MC FABS masterclass, the invitation is simple: find your voice, own the stage, and create impact.'),
  ('about_image_url', '')
on conflict (key) do nothing;
