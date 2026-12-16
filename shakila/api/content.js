import { list } from '@vercel/blob';
import { useSB, sb } from './_sb.js';

export default async function handler(req, res) {
  try {
    if (useSB()) {
      const rows = await sb('/rest/v1/site_content?id=eq.main&select=data');
      if (rows && rows[0]) {
        res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=30');
        return res.status(200).json(rows[0].data);
      }
    }
    const { blobs } = await list({ prefix: 'shakila/content.json', limit: 1 });
    if (!blobs.length) { res.setHeader('Cache-Control', 'no-store'); return res.status(200).json({}); }
    const r = await fetch(blobs[0].url + '?t=' + Date.now());
    const text = await r.text();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=30');
    res.status(200).send(text);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({});
  }
}
