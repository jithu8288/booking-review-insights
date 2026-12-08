import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PropertyId, ReviewDataset } from './types/review';
import { avgRating, classifyTopics, getSentiment, splitWeeks, TOPICS, type Topic } from './lib/topics';

export default function App() {
  const [data, setData] = useState<ReviewDataset | null>(null);
  const [error, setError] = useState('');
  const [prop, setProp] = useState<'all' | PropertyId>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sent, setSent] = useState<'all' | 'positive' | 'mixed' | 'negative'>('all');
  const [topic, setTopic] = useState<'all' | Topic>('all');
  const [q, setQ] = useState('');

  useEffect(() => {
    fetch('/data/reviews.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  const scoped = useMemo(() => {
    if (!data) return [];
    return data.reviews.filter(
      (r) => (prop === 'all' || r.propertyId === prop) && (!from || r.date >= from) && (!to || r.date <= to)
    );
  }, [data, prop, from, to]);

  const { current, previous, anchor } = useMemo(() => splitWeeks(scoped), [scoped]);
  const curAvg = avgRating(current);
  const prevAvg = avgRating(previous);
  const delta = curAvg !== null && prevAvg !== null ? Number((curAvg - prevAvg).toFixed(2)) : null;

  const takeaway = useMemo(() => {
    const neg = current.filter((r) => getSentiment(r.rating) === 'negative');
    if (!neg.length) return 'No negative reviews in the current 7-day window.';
    const top = TOPICS.map((t) => ({ t, c: neg.filter((r) => classifyTopics(r, true).includes(t)).length }))
      .sort((a, b) => b.c - a.c)[0];
    if (!top.c) return `${neg.length} negative reviews this week.`;
    return `${Math.round((top.c / neg.length) * 100)}% of negative reviews this week mentioned ${top.t.toLowerCase()} (${top.c}/${neg.length}).`;
  }, [current]);

  const trend = useMemo(() => {
    const map = new Map<string, { date: string; positive: number; mixed: number; negative: number }>();
    for (const r of scoped) {
      const row = map.get(r.date) ?? { date: r.date, positive: 0, mixed: 0, negative: 0 };
      row[getSentiment(r.rating)] += 1;
      map.set(r.date, row);
    }
    return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
  }, [scoped]);

  const feed = useMemo(() => {
    const s = q.trim().toLowerCase();
    return [...scoped]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter(
        (r) =>
          (sent === 'all' || getSentiment(r.rating) === sent) &&
          (topic === 'all' || classifyTopics(r).includes(topic)) &&
          (!s || `${r.liked} ${r.disliked} ${r.reviewer}`.toLowerCase().includes(s))
      );
  }, [scoped, sent, topic, q]);

  if (error) return <pre style={{ padding: 20 }}>Error: {error}</pre>;
  if (!data) return <pre style={{ padding: 20 }}>Loading...</pre>;

  const nameOf = (id: PropertyId) => data.properties.find((p) => p.id === id)?.name ?? id;

  return (
    <main style={{ maxWidth: 1040, margin: '0 auto', padding: 20, fontFamily: 'system-ui, sans-serif' }}>
      <h1>Azzurro Hotels — Review Insights</h1>
      <p>7-day window ends {anchor} · status: <b>{data.status}</b> ({data.source}) — {data.warning}</p>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <select value={prop} onChange={(e) => setProp(e.target.value as 'all' | PropertyId)}>
          <option value="all">All 4 properties</option>
          {data.properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <select value={sent} onChange={(e) => setSent(e.target.value as typeof sent)}>
          <option value="all">All sentiments</option>
          <option value="positive">Positive (&gt;= 8)</option>
          <option value="mixed">Mixed (6-7.9)</option>
          <option value="negative">Negative (&lt; 6)</option>
        </select>
        <select value={topic} onChange={(e) => setTopic(e.target.value as 'all' | Topic)}>
          <option value="all">All topics</option>
          {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input placeholder="Search..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <p><b>Current week:</b> {curAvg ?? '-'} ({current.length}) | <b>Prev week:</b> {prevAvg ?? '-'} ({previous.length}) | <b>Delta:</b> {delta ?? '-'}</p>
      <p><b>Ops takeaway:</b> {takeaway}</p>

      <h2>Properties</h2>
      <table border={1} cellPadding={6} style={{ borderCollapse: 'collapse', width: '100%', marginBottom: 16 }}>
        <thead><tr><th>Property</th><th>Sample avg</th><th>Booking.com</th><th>Negative</th></tr></thead>
        <tbody>
          {data.properties.map((p) => {
            const list = data.reviews.filter((r) => r.propertyId === p.id);
            const neg = list.filter((r) => getSentiment(r.rating) === 'negative').length;
            return (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{avgRating(list) ?? '-'} ({list.length})</td>
                <td>{p.bookingScore} ({p.bookingReviewCount})</td>
                <td>{neg}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h2>Positive vs negative trend</h2>
      <div style={{ width: '100%', height: 220, marginBottom: 16 }}>
        <ResponsiveContainer>
          <BarChart data={trend}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Legend />
            <Bar dataKey="positive" stackId="a" fill="#16a34a" />
            <Bar dataKey="mixed" stackId="a" fill="#eab308" />
            <Bar dataKey="negative" stackId="a" fill="#dc2626" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <h2>Reviews ({feed.length})</h2>
      {feed.map((r) => (
        <div key={r.id} style={{ border: '1px solid #ddd', padding: 10, marginBottom: 8 }}>
          <div><b>{nameOf(r.propertyId)}</b> · {r.reviewer} · <b>{r.rating}</b> · {r.date}</div>
          <div>+ {r.liked}</div>
          <div>- {r.disliked}</div>
          <small>{classifyTopics(r).join(', ')}</small>
        </div>
      ))}
    </main>
  );
}
