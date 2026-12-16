import { useSB, sb } from './_sb.js';

// Called once a day by Vercel Cron so the free Supabase project never goes idle.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (useSB()) await sb('/rest/v1/site_content?select=id&limit=1');
    res.status(200).json({ ok: true });
  } catch {
    res.status(500).json({ ok: false });
  }
}
