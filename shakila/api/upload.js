import { put } from '@vercel/blob';
import { randomBytes } from 'node:crypto';
import { isAdmin, readBody } from './_auth.js';
import { useSB, sb, publicBase } from './_sb.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!isAdmin(req)) return res.status(401).json({ error: 'Not allowed' });
  try {
    const body = await readBody(req, 4_000_000);
    const isJpeg = body.length > 3 && body[0] === 0xff && body[1] === 0xd8;
    if (!isJpeg) return res.status(400).json({ error: 'JPEG only' });
    const name = randomBytes(6).toString('hex') + '.jpg';
    if (useSB()) {
      await sb('/storage/v1/object/photos/' + name, { method: 'POST', raw: true, body, headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=31536000' } });
      return res.status(200).json({ url: publicBase() + name });
    }
    const blob = await put('shakila/img/' + name, body, { access: 'public', addRandomSuffix: false, contentType: 'image/jpeg' });
    res.status(200).json({ url: blob.url });
  } catch (e) {
    res.status(e.status && e.status < 500 ? e.status : 500).json({ error: 'Upload failed' });
  }
}
