import type { Review } from '../types/review';

export const TOPICS = [
  'Cleanliness',
  'Check-in experience',
  'Staff or receptionist behaviour',
  'Noise',
  'Facilities',
  'Location',
  'Room condition',
  'Value for money',
] as const;

export type Topic = (typeof TOPICS)[number];
export type Sentiment = 'positive' | 'mixed' | 'negative';

const KEYWORDS: Record<Topic, string[]> = {
  Cleanliness: ['dirty', 'clean', 'smell', 'drain', 'dust', 'stained', 'messy', 'wet'],
  'Check-in experience': ['check-in', 'door code', 'key code', 'waited', 'instructions'],
  'Staff or receptionist behaviour': ['staff', 'reception', 'receptionist', 'rude', 'helpful', 'kind'],
  Noise: ['noise', 'noisy', 'loud', 'rattled', 'slamming', 'thin walls'],
  Facilities: ['wifi', 'lift', 'elevator', 'stairs', 'shower', 'aircon', 'kitchen', 'locker', 'socket', 'fridge'],
  Location: ['location', 'walk', 'station', 'stadium', 'bus', 'tram', 'central', 'cafes', 'area'],
  'Room condition': ['dated', 'carpet', 'curtain', 'mattress', 'paint', 'worn'],
  'Value for money': ['value', 'price', 'cheap', 'budget', 'towel fee', 'padlock', 'paid extra'],
};

export function getSentiment(rating: number): Sentiment {
  if (rating >= 8) return 'positive';
  if (rating < 6) return 'negative';
  return 'mixed';
}

export function classifyTopics(review: Review, negativeOnly = false): Topic[] {
  const text = (negativeOnly ? review.disliked : `${review.liked} ${review.disliked}`).toLowerCase();
  return TOPICS.filter((topic) => KEYWORDS[topic].some((word) => text.includes(word)));
}

export function avgRating(reviews: Review[]): number | null {
  if (!reviews.length) return null;
  const total = reviews.reduce((sum, r) => sum + r.rating, 0);
  return Number((total / reviews.length).toFixed(2));
}

export function splitWeeks(reviews: Review[]) {
  if (!reviews.length) return { current: [] as Review[], previous: [] as Review[], anchor: '' };
  const sortedDates = reviews.map((r) => r.date).sort();
  const anchor = sortedDates[sortedDates.length - 1];
  const endMs = new Date(`${anchor}T00:00:00Z`).getTime();
  const day = 86_400_000;

  const current = reviews.filter((r) => {
    const diff = (endMs - new Date(`${r.date}T00:00:00Z`).getTime()) / day;
    return diff >= 0 && diff < 7;
  });
  const previous = reviews.filter((r) => {
    const diff = (endMs - new Date(`${r.date}T00:00:00Z`).getTime()) / day;
    return diff >= 7 && diff < 14;
  });

  return { current, previous, anchor };
}
