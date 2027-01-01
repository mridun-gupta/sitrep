'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import {
  api,
  type Capabilities,
  type HotspotSlim,
  type SourceInfo,
} from '@/lib/client-api';
import { useLocalStorage, usePolling, useUrlState } from '@/lib/hooks';
import type {
  MarketQuote,
  NewsItem,
  SignalPoint,
  SitrepBrief,
  SitrepEvent,
} from '@/lib/types';
import { BriefPanel } from './BriefPanel';
import { Header } from './Header';
import { IntelPanel, MarketsPanel } from './IntelPanel';
import { NewsPanel, type WatchEntry } from './NewsPanel';
import { StatusDrawer } from './StatusDrawer';
import { Ticker } from './Ticker';

// MapLibre is browser-only — no SSR.
const GlobalMap = dynamic(() => import('./GlobalMap'), { ssr: false });

const VIEWS = ['map', 'brief', 'wire', 'hotspots'] as const;
type View = (typeof VIEWS)[number];

export interface InitialData {
  events: SitrepEvent[];
  hotspots: HotspotSlim[];
  news: NewsItem[];
  signals: SignalPoint[];
  markets: MarketQuote[];
  brief: SitrepBrief | null;
  sources: SourceInfo[];
  capabilities: Capabilities;
}

export function Dashboard({ initial }: { initial: InitialData }) {
  const [statusOpen, setStatusOpen] = useState(false);
  const [view, setView] = useUrlState('view', 'map'); // narrow screens only
  const show = (v: View) => (view === v ? 'block' : 'hidden');
  const [flyTo, setFlyTo] = useState<{ lat: number; lon: number; zoom?: number } | null>(null);

  // ── Live polling (initial data already rendered by the server) ──
  const events = usePolling(() => api.events(48, 500), 90_000, initial.events);
  const hotspots = usePolling(() => api.hotspots(40), 90_000, initial.hotspots);
  const news = usePolling(() => api.news(48, 150), 60_000, initial.news);
  const signals = usePolling(() => api.signals(60), 5 * 60_000, initial.signals);
  const markets = usePolling(() => api.markets(), 60_000, initial.markets);
  const brief = usePolling(() => api.brief(), 10 * 60_000, initial.brief);
  const sources = usePolling(() => api.sources(), 60_000, {
    sources: initial.sources,
    capabilities: initial.capabilities,
  });

  // ── Watchlist: local-first, cloud-synced when Supabase is on ────
  const [watchKey] = useLocalStorage<string>('sitrep.watchKey', '');
  const [watchlists, setWatchlists] = useLocalStorage<WatchEntry[]>(
    'sitrep.watchlists',
    [],
  );
  const [watchSynced, setWatchSynced] = useState(false);

  useEffect(() => {
    if (!watchKey && typeof crypto !== 'undefined') {
      const id = crypto.randomUUID();
      localStorage.setItem('sitrep.watchKey', JSON.stringify(id));
      window.dispatchEvent(new Event('storage'));
    }
  }, [watchKey]);

  const addWatch = useCallback(
    (label: string, query: string) => {
      setWatchlists((w) => (w.some((x) => x.query === query) ? w : [...w, { label, query }]));
      if (sources.data.capabilities.supabase && watchKey) {
        fetch('/api/v1/watchlist', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-watch-key': watchKey },
          body: JSON.stringify({ label, query }),
        })
          .then((r) => setWatchSynced(r.ok))
          .catch(() => setWatchSynced(false));
      }
    },
    [setWatchlists, sources.data.capabilities.supabase, watchKey],
  );

  const removeWatch = useCallback(
    (query: string) => {
      setWatchlists((w) => w.filter((x) => x.query !== query));
      if (sources.data.capabilities.supabase && watchKey) {
        fetch(`/api/v1/watchlist?query=${encodeURIComponent(query)}`, {
          method: 'DELETE',
          headers: { 'x-watch-key': watchKey },
        }).catch(() => undefined);
      }
    },
    [setWatchlists, sources.data.capabilities.supabase, watchKey],
  );

  const degraded = sources.data.sources.filter(
    (s) => s.health && s.health.status !== 'ok',
  ).length;

  const fly = useCallback((lat: number, lon: number, zoom = 4) => {
    setFlyTo({ lat, lon, zoom });
    setView('map');
  }, [setView]);

  return (
    <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[40px_minmax(0,1fr)_28px] bg-bg">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header
        eventCount={events.data.length}
        degradedCount={degraded}
        onOpenStatus={() => setStatusOpen(true)}
      />

      {/* One set of panels: a three-column console on wide screens, tabs below. */}
      <main id="main" tabIndex={-1} className="flex min-h-0 flex-col lg:grid lg:grid-cols-[300px_minmax(0,1fr)_320px]">
        <div className={`min-h-0 flex-1 border-edge lg:block lg:border-r ${show('wire')}`}>
          <NewsPanel
            items={news.data}
            loading={news.refreshedAt === null}
            watchlists={watchlists}
            onAddWatch={addWatch}
          />
        </div>

        <div className={`min-h-0 min-w-0 flex-1 lg:block ${show('map')}`}>
          <GlobalMap
            events={events.data}
            signals={signals.data}
            hotspots={hotspots.data}
            flyTo={flyTo}
          />
        </div>

        <div
          className={`min-h-0 flex-1 flex-col border-edge lg:grid lg:grid-rows-[1.35fr_1fr_172px] lg:border-l ${
            view === 'brief' || view === 'hotspots' ? 'flex' : 'hidden'
          }`}
        >
          <div className={`min-h-0 flex-1 border-b border-edge lg:block ${show('brief')}`}>
            <BriefPanel
              brief={brief.data}
              loading={brief.refreshedAt === null}
              error={brief.error}
              onRefresh={brief.refresh}
            />
          </div>
          <div className={`min-h-0 flex-1 border-edge lg:block lg:border-b ${show('hotspots')}`}>
            <IntelPanel
              hotspots={hotspots.data}
              signals={signals.data}
              loading={hotspots.refreshedAt === null}
              onFlyTo={fly}
            />
          </div>
          <div className={`h-[172px] shrink-0 lg:block lg:h-auto lg:min-h-0 ${show('brief')}`}>
            <MarketsPanel quotes={markets.data} loading={markets.refreshedAt === null} />
          </div>
        </div>

        <nav aria-label="Panels" className="grid shrink-0 grid-cols-4 border-t border-edge bg-panel lg:hidden">
          {VIEWS.map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={`h-11 font-mono text-xs tracking-wide capitalize ${
                view === v ? 'bg-accent/10 text-accent' : 'text-ink-3'
              }`}
            >
              {v}
            </button>
          ))}
        </nav>
      </main>

      <Ticker items={news.data} />

      <StatusDrawer
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        sources={sources.data.sources}
        capabilities={sources.data.capabilities}
        watchlists={watchlists}
        onRemoveWatch={removeWatch}
        onRestoreWatch={addWatch}
        synced={watchSynced}
      />
    </div>
  );
}
