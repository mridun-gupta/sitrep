'use client';

import { useMemo, useState } from 'react';
import { timeAgo } from '@/lib/format';
import { useUrlState } from '@/lib/hooks';
import type { EventCategory, NewsItem } from '@/lib/types';
import { Chip, Empty, Panel, RowSkeleton } from './ui';

const TOPICS: (EventCategory | 'all')[] = [
  'all', 'conflict', 'disaster', 'political', 'humanitarian', 'economic', 'cyber',
  'military', 'health',
];

export interface WatchEntry {
  label: string;
  query: string;
}

export function NewsPanel({
  items,
  loading,
  watchlists,
  onAddWatch,
}: {
  items: NewsItem[];
  loading: boolean;
  watchlists: WatchEntry[];
  onAddWatch: (label: string, query: string) => void;
}) {
  const [topic, setTopic] = useUrlState('topic', 'all');
  const [q, setQ] = useUrlState('q');
  // null while the save form is closed
  const [watchName, setWatchName] = useState<string | null>(null);
  const [hint, setHint] = useState('');

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const terms = needle.split('|').map((t) => t.trim()).filter(Boolean);
    return items.filter(
      (n) =>
        (topic === 'all' || n.topics.includes(topic as EventCategory)) &&
        (!needle ||
          terms.some((t) =>
            n.title.toLowerCase().includes(t) ||
            n.summary?.toLowerCase().includes(t),
          )),
    );
  }, [items, topic, q]);

  return (
    <Panel
      title="Wire"
      count={filtered.length}
      className="h-full"
      right={
        <input
          type="search"
          name="wire-filter"
          aria-label="Filter headlines"
          autoComplete="off"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="iran|cuba…"
          className="h-6 w-32 border border-edge bg-transparent px-1.5 font-mono text-xs text-ink placeholder:text-ink-3 focus:border-accent/60"
        />
      }
      bodyClassName="panel-in"
    >
      <div className="flex flex-wrap gap-1 border-b border-edge p-2">
        {TOPICS.map((t) => (
          <Chip key={t} active={topic === t} onClick={() => setTopic(t)}>
            {t}
          </Chip>
        ))}
      </div>
      {watchlists.length > 0 && (
        <div className="flex flex-wrap gap-1 border-b border-edge p-2">
          {watchlists.map((w) => (
            <Chip
              key={w.query}
              active={q === w.query}
              onClick={() => setQ(q === w.query ? '' : w.query)}
            >
              ◇ {w.label}
            </Chip>
          ))}
        </div>
      )}
      {loading && items.length === 0 ? (
        <RowSkeleton rows={8} />
      ) : filtered.length === 0 ? (
        <Empty>No items match — widen the filter or time window.</Empty>
      ) : (
        <ul className="divide-y divide-edge/60">
          {filtered.map((n) => (
            <li key={n.id} className="px-3 py-2 hover:bg-panel-2">
              <a
                href={n.link}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-[12px] leading-snug text-ink hover:text-accent"
              >
                {n.title}
              </a>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 font-mono text-xs text-ink-3">
                <span className="text-ink-2">{n.sourceLabel}</span>
                <span>{timeAgo(n.published)}</span>
                {n.topics.slice(0, 2).map((t) => (
                  <span key={t} className="text-ink-3">#{t}</span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="sticky bottom-0 border-t border-edge bg-panel px-2 py-1">
        {watchName === null ? (
          <button
            onClick={() => {
              if (!q.trim()) setHint('Type a filter above first.');
              else setWatchName(q.trim().slice(0, 40));
            }}
            className="w-full font-mono text-xs text-ink-3 hover:text-accent"
          >
            + save filter as watch
          </button>
        ) : (
          <form
            className="flex gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (!q.trim()) setHint('Type a filter above first.');
              else if (watchName.trim()) {
                onAddWatch(watchName.trim(), q.trim());
                setWatchName(null);
              }
            }}
          >
            <input
              autoFocus
              aria-label="Watch name"
              name="watch-name"
              autoComplete="off"
              value={watchName}
              onChange={(e) => setWatchName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setWatchName(null)}
              className="min-w-0 flex-1 border border-edge bg-transparent px-1.5 font-mono text-xs text-ink"
            />
            <button type="submit" className="px-2 font-mono text-xs text-accent">
              Save
            </button>
            <button
              type="button"
              onClick={() => setWatchName(null)}
              className="px-2 font-mono text-xs text-ink-3"
            >
              Cancel
            </button>
          </form>
        )}
        <p role="status" className="font-mono text-xs text-sev-high empty:hidden">
          {q.trim() ? '' : hint}
        </p>
      </div>
    </Panel>
  );
}
