import { allBookings } from './_store.js';

// Public: only the list of taken slots (confirmed bookings). No names or phones.
export default async function handler(req, res) {
  try {
    const t = (await allBookings()).filter((b) => b.status === 'confirmed' && b.date && b.time).map((b) => b.cat + '_' + b.date + '_' + b.time);
    res.setHeader('Cache-Control', 'public, s-maxage=10, stale-while-revalidate=30');
    res.status(200).json({ taken: t });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ taken: [] });
  }
}
