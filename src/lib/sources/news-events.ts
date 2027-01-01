import { severityFromText } from '../scoring';
import type { EventCategory, NewsItem, SitrepEvent } from '../types';
import { extractPlaces } from './gazetteer';

/**
 * Put wire headlines on the map, so conflict and political news still shows
 * when GDELT (the main geolocated news source) is rate-limited or down.
 * The position is the place named in the headline, so it is approximate.
 */
const MAPPED: EventCategory[] = ['conflict', 'humanitarian', 'health', 'political', 'cyber'];
const MAX_NEWS_EVENTS = 80;

export function newsToEvents(news: NewsItem[]): SitrepEvent[] {
  const out: SitrepEvent[] = [];
  for (const n of news) {
    if (n.source === 'gdelt') continue; // GDELT already emits its own events
    const category = MAPPED.find((c) => n.topics.includes(c));
    if (!category) continue;
    // "Washington says…" means the US government, not an event in the city.
    const place = extractPlaces(n.title, 3).find((p) => p.name !== 'Washington');
    if (!place) continue;
    out.push({
      id: `news-${n.id}`,
      source: n.source,
      sourceLabel: n.sourceLabel,
      category,
      severity: severityFromText(n.title),
      title: n.title,
      summary: n.summary,
      url: n.link,
      location: { lat: place.lat, lon: place.lon, name: place.name, country: place.country },
      time: n.published,
      tags: ['headline'],
    });
    if (out.length >= MAX_NEWS_EVENTS) break;
  }
  return out;
}
