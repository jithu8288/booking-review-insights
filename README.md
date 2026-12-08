# Azzurro Hotels — Booking.com Review Insights

Operations dashboard and review collector for four Azzurro Hotels properties in Sydney:
Olympic Hotel Paddington, Potts Point, Central Sydney, and Darling Harbour.

## Setup & Run

```bash
npm install
npm run dev
```

Build check:

```bash
npm run build
```

Run the collector (dry run first, then write):

```bash
node scripts/collect-reviews.mjs --dry-run
node scripts/collect-reviews.mjs
```

## Architecture

- `public/data/reviews.json`: dataset with collection status, property baselines, and reviews.
- `scripts/collect-reviews.mjs`: fetches property pages with retries, parses JSON-LD reviews when present, deduplicates by SHA-256 hash (`propertyId + date + rating + normalized text`), and refuses to wipe existing data when blocked.
- `src/lib/topics.ts`: sentiment thresholds (`>= 8` positive, `6-7.9` mixed, `< 6` negative), 7-day week comparison anchored to the latest review date, and keyword topic rules.
- `src/App.tsx`: filters (property, date range, sentiment, topic, text), weekly delta, property breakdown, stacked trend chart, and review feed.

## Limitations & Assumptions

- Booking.com has no public review API and gates full review feeds behind JS checks. Raw HTML exposes listing scores, not full guest review lists, so the included dataset is realistic sample data and marked `sample` in the UI.
- Keyword topic matching misses sarcasm, typos, and negation (e.g. "not dirty" still hits `dirty`).
- Current vs previous week uses the latest review date in the filtered set so sample data does not render empty weeks.
