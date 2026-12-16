import { put } from '@vercel/blob';
import { isAdmin, readBody } from './_auth.js';
import { useSB, sb } from './_sb.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!isAdmin(req)) return res.status(401).json({ error: 'Not allowed' });
  try {
    const body = await readBody(req, 3_000_000);
    const data = JSON.parse(body.toString());
    if (!data || typeof data !== 'object' || !data.text || !data.images) return res.status(400).json({ error: 'Bad content' });
    if (useSB()) {
      await sb('/rest/v1/site_content?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { id: 'main', data, updated: new Date().toISOString() } });
    } else {
      await put('shakila/content.json', JSON.stringify(data), {
        access: 'public', addRandomSuffix: false, allowOverwrite: true,
        contentType: 'application/json', cacheControlMaxAge: 0,
      });
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(e.status && e.status < 500 ? e.status : 500).json({ error: 'Save failed' });
  }
}
