import { list } from '@vercel/blob';

export default async function handler(req, res) {
  try {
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
