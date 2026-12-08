import crypto from 'node:crypto';
import fs from 'node:fs/promises';

const DATA_PATH = 'public/data/reviews.json';
const DRY_RUN = process.argv.includes('--dry-run');

const PROPERTIES = [
  { id: 'olympic-paddington', name: 'Olympic Hotel Paddington', url: 'https://booking.com' },
  { id: 'potts-point', name: 'Potts Point', url: 'https://booking.com' },
  { id: 'central-sydney', name: 'Central Sydney', url: 'https://booking.com' },
  { id: 'darling-harbour', name: 'Darling Harbour', url: 'https://booking.com' },
];

export function dedupeKey(r) {
  const norm = `${r.liked} ${r.disliked}`.toLowerCase().replace(/\s+/g, ' ').trim();
  return crypto.createHash('sha256').update(`${r.propertyId}|${r.date}|${r.rating}|${norm}`).digest('hex').slice(0, 16);
}

async function fetchWithRetry(url, tries = 3) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0', 'accept-language': 'en-US,en;q=0.9' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (i === tries) throw err;
      await new Promise((r) => setTimeout(r, 500 * i));
    }
  }
}

function parseJsonLdReviews(html, propertyId) {
  const blocks = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  const out = [];
  for (const m of blocks) {
    try {
      const parsed = JSON.parse(m[1]);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        const list = Array.isArray(item.review) ? item.review : [];
        for (const rev of list) {
          const rating = Number(rev.reviewRating?.ratingValue);
          const date = String(rev.datePublished || '').slice(0, 10);
          if (!Number.isFinite(rating) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
          out.push({
            id: '',
            propertyId,
            rating,
            date,
            reviewer: rev.author?.name || 'Guest',
            roomType: 'Room',
            liked: rev.reviewBody || '',
            disliked: '',
          });
        }
      }
    } catch {
      // skip invalid JSON-LD block
    }
  }
  return out;
}

const existing = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
const incoming = [];
const failures = [];

for (const prop of PROPERTIES) {
  try {
    const html = await fetchWithRetry(prop.url);
    incoming.push(...parseJsonLdReviews(html, prop.id));
  } catch (err) {
    failures.push(`${prop.id}: ${err.message}`);
  }
}

const map = new Map();
for (const r of [...existing.reviews, ...incoming]) {
  const key = dedupeKey(r);
  if (!map.has(key)) map.set(key, { ...r, id: r.id || key });
}

const status = incoming.length > 0 && failures.length === 0 ? 'ok' : incoming.length > 0 ? 'partial' : 'blocked';
const next = {
  ...existing,
  source: incoming.length > 0 ? 'collected' : existing.source,
  status,
  fetchedAt: new Date().toISOString(),
  warning:
    incoming.length > 0
      ? `Merged ${incoming.length} fetched reviews. Failures: ${failures.length ? failures.join('; ') : 'none'}.`
      : `No individual reviews exposed in raw HTML (${failures.length} fetch errors). Keeping existing dataset instead of wiping it.`,
  reviews: [...map.values()],
};

console.log({ status, incoming: incoming.length, total: next.reviews.length, failures });
if (!DRY_RUN) {
  await fs.writeFile(DATA_PATH, JSON.stringify(next, null, 2) + '\n');
}
