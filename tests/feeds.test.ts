import { describe, expect, it } from 'vitest';
import { generateBrief } from '../src/lib/ai/brief';
import { clientKey } from '../src/lib/rate-limit';
import { matchesQuery } from '../src/lib/search';
import { newsToEvents } from '../src/lib/sources/news-events';
import { latestTime } from '../src/lib/sources/time';
import type { NewsItem, SitrepEvent } from '../src/lib/types';

const now = new Date().toISOString();

describe('matchesQuery', () => {
  it('matches either side of a|b, in any field', () => {
    expect(matchesQuery('cuba|iran', 'Talks in Tehran', 'Iran says...')).toBe(true);
    expect(matchesQuery('cuba|iran', 'Floods in Peru')).toBe(false);
    expect(matchesQuery(undefined, 'anything')).toBe(true);
  });
});

describe('newsToEvents', () => {
  const item: NewsItem = {
    id: '1', source: 'bbc-world', sourceLabel: 'BBC World', link: 'https://example.com',
    title: 'US launches strike on Cuba', published: now, topics: ['conflict'],
  };
  it('places a conflict headline and skips unmapped topics and GDELT', () => {
    const [event] = newsToEvents([item]);
    expect(event.location?.name).toBe('Cuba');
    expect(event.category).toBe('conflict');
    expect(newsToEvents([{ ...item, topics: ['economic'] }, { ...item, source: 'gdelt' }])).toEqual([]);
  });
  it('does not pin government shorthand to Washington', () => {
    const [event] = newsToEvents([{ ...item, title: 'Washington defends strikes on Cuba' }]);
    expect(event.location?.name).toBe('Cuba');
  });
});

describe('brief ranking', () => {
  const ev = (p: Partial<SitrepEvent>): SitrepEvent => ({
    id: 'x', source: 'nws', sourceLabel: 'NWS', category: 'disaster', severity: 'high',
    title: 'Flood Warning — Kent, VA', time: now, tags: [], location: { lat: 0, lon: 0, name: 'Kent, VA' }, ...p,
  });
  it('leads with conflict, caps one source and does not repeat place names', async () => {
    const conflict = ev({ source: 'bbc-world', sourceLabel: 'BBC World', category: 'conflict', title: 'Strike on Cuba', location: undefined });
    const brief = await generateBrief([ev({}), ev({}), ev({}), ev({}), conflict], []);
    expect(brief.headline.startsWith('Strike on Cuba')).toBe(true);
    const priority = brief.sections.find((s) => s.title === 'Priority developments')!;
    expect(priority.points.filter((p) => p.includes('NWS'))).toHaveLength(2);
    expect(priority.points[1]).not.toContain('Kent, VA — Kent, VA');
  });
});

describe('helpers', () => {
  it('latestTime takes the newest date and never the future', () => {
    const at = Date.parse('2026-01-10T00:00:00Z');
    expect(latestTime(['2026-01-01T00:00:00Z', '2026-01-05T00:00:00Z'], at)).toBe('2026-01-05T00:00:00.000Z');
    expect(latestTime(['2027-01-01T00:00:00Z'], at)).toBe('2026-01-10T00:00:00.000Z');
  });
  it('rate limit key ignores a client-supplied forwarded prefix', () => {
    const req = new Request('http://x', { headers: { 'x-forwarded-for': 'spoofed, 10.0.0.1' } });
    expect(clientKey(req)).toBe('10.0.0.1');
  });
});
