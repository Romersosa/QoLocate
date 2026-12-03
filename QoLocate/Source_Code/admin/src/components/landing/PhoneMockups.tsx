import type { ReactNode } from 'react';
import { BarChart3, Check, ChevronRight, Home, Map as MapIcon, MapPin, Sparkles, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DOMAINS, type CityScores } from './data';

/**
 * CSS-drawn phone. Pass `src` to show a real screenshot instead of the
 * illustrated screen (e.g. src="/screens/recommendations.png").
 */
export function PhoneFrame({
  children,
  src,
  alt = '',
  className,
}: {
  children?: ReactNode;
  src?: string;
  alt?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative mx-auto aspect-[9/19] w-[250px] rounded-[2.75rem] bg-ink p-[9px] shadow-[0_40px_80px_-24px_rgba(15,42,32,0.55)] ring-1 ring-white/10',
        className
      )}
    >
      <div className="absolute top-[18px] left-1/2 z-10 h-[18px] w-[72px] -translate-x-1/2 rounded-full bg-ink" />
      <div className="relative h-full w-full overflow-hidden rounded-[2.2rem] bg-[#fafbfc]">
        {src ? <img src={src} alt={alt} className="h-full w-full object-cover" /> : children}
      </div>
    </div>
  );
}

function StatusBar() {
  return (
    <div className="flex items-center justify-between px-6 pt-3 pb-4 text-[10px] font-semibold text-ink">
      <span>9:41</span>
      <span className="flex gap-1">
        <span className="h-2 w-3 rounded-sm bg-ink/80" />
        <span className="h-2 w-2 rounded-full bg-ink/80" />
      </span>
    </div>
  );
}

function TabBar() {
  const tabs = [
    { icon: Home, label: 'Home', active: true },
    { icon: MapIcon, label: 'Explore' },
    { icon: BarChart3, label: 'Compare' },
    { icon: User, label: 'Profile' },
  ];
  return (
    <div className="-mx-4 mt-auto flex justify-around border-t border-black/5 bg-white px-2 pt-2 pb-4">
      {tabs.map((t) => (
        <span
          key={t.label}
          className={cn('flex flex-col items-center gap-0.5 text-[8.5px] font-semibold', t.active ? 'text-ink' : 'text-sage/70')}
        >
          <t.icon className="size-3.5" />
          {t.label}
        </span>
      ))}
    </div>
  );
}

export function RecommendationsScreen({ cities }: { cities: CityScores[] }) {
  const [top, ...rest] = cities.slice(0, 3);
  const [best, second] = [...DOMAINS].sort((a, b) => top.scores[b.key] - top.scores[a.key]);
  return (
    <div className="flex h-full flex-col px-4 text-ink">
      <StatusBar />
      <p className="text-[10px] font-semibold tracking-wider text-sage uppercase">For you</p>
      <h4 className="mt-0.5 text-[17px] leading-tight font-extrabold">Your top matches</h4>

      <div className="mt-3 rounded-2xl bg-ink p-3.5 text-white">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-mint px-2 py-0.5 text-[9px] font-bold text-ink">#1 MATCH</span>
          <MapPin className="size-3.5 text-mint" />
        </div>
        <p className="mt-2 text-[16px] font-extrabold">{top.name}</p>
        <div className="mt-1 flex items-end gap-1">
          <span className="text-[28px] leading-none font-extrabold text-mint">{top.overall.toFixed(1)}</span>
          <span className="pb-0.5 text-[9px] text-white/60">QoL score / 100</span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-mint" style={{ width: `${top.overall}%` }} />
        </div>
      </div>

      <div className="mt-2.5 space-y-2">
        {rest.map((c, i) => (
          <div key={c.name} className="flex items-center gap-2.5 rounded-xl bg-white p-2.5 shadow-sm ring-1 ring-black/5">
            <span className="grid size-6 place-items-center rounded-full bg-mint/60 text-[10px] font-bold">{i + 2}</span>
            <span className="flex-1 text-[12px] font-bold">{c.name}</span>
            <span className="text-[12px] font-extrabold">{c.overall.toFixed(1)}</span>
            <ChevronRight className="size-3.5 text-sage" />
          </div>
        ))}
      </div>

      <div className="mt-2.5 rounded-xl bg-mint/40 p-2.5">
        <p className="flex items-center gap-1 text-[9px] font-bold tracking-wide text-leaf uppercase">
          <Sparkles className="size-3" /> Why it fits
        </p>
        <p className="mt-1 text-[10px] leading-snug text-ink/80">
          {top.name} scores {top.scores[best.key]} in {best.label.toLowerCase()} and{' '}
          {top.scores[second.key]} in {second.label.toLowerCase()}, its two strongest domains.
        </p>
      </div>
      <TabBar />
    </div>
  );
}

const PRIORITY_OPTIONS = ['Housing', 'Income', 'Health', 'Urban Dev.', 'Education', 'Environment', 'Cost of Living'];
const PICKED = new Set(['Health', 'Education', 'Environment']);

export function PrioritiesScreen() {
  return (
    <div className="flex h-full flex-col px-4 text-ink">
      <StatusBar />
      <div className="flex gap-1">
        {Array.from({ length: 7 }).map((_, i) => (
          <span key={i} className="h-1 flex-1 rounded-full bg-ink" />
        ))}
      </div>
      <p className="mt-3 text-[10px] font-semibold text-sage">Question 7 of 7</p>
      <h4 className="mt-0.5 text-[16px] leading-tight font-extrabold">QoL Priorities</h4>
      <p className="mt-1 text-[10px] leading-snug text-sage">
        Select the quality of life domains that matter most to you.
      </p>
      <div className="mt-3 space-y-1.5">
        {PRIORITY_OPTIONS.map((o) => {
          const on = PICKED.has(o);
          return (
            <div
              key={o}
              className={cn(
                'flex items-center justify-between rounded-xl px-3 py-2 text-[11px] font-semibold ring-1',
                on ? 'bg-mint/50 ring-leaf/40' : 'bg-white ring-black/5'
              )}
            >
              {o}
              <span
                className={cn(
                  'grid size-4 place-items-center rounded-full',
                  on ? 'bg-ink text-mint' : 'ring-1 ring-ink/20'
                )}
              >
                {on && <Check className="size-2.5" strokeWidth={3} />}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-auto mb-5 rounded-full bg-ink py-2.5 text-center text-[11px] font-bold text-white">
        See my matches
      </div>
    </div>
  );
}

export function CompareScreen({ cities }: { cities: CityScores[] }) {
  const picks = cities.slice(0, 3);
  const shades = ['bg-ink', 'bg-leaf', 'bg-mint-strong'];
  return (
    <div className="flex h-full flex-col px-4 text-ink">
      <StatusBar />
      <p className="text-[10px] font-semibold tracking-wider text-sage uppercase">Compare</p>
      <h4 className="mt-0.5 text-[16px] leading-tight font-extrabold">Side by side</h4>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {picks.map((c, i) => (
          <span key={c.name} className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[9px] font-bold ring-1 ring-black/5">
            <span className={cn('size-1.5 rounded-full', shades[i])} />
            {c.name}
          </span>
        ))}
      </div>
      <div className="mt-3 space-y-2">
        {DOMAINS.map((d) => (
          <div key={d.key}>
            <p className="text-[9.5px] font-semibold text-ink/70">{d.label}</p>
            <div className="mt-1 space-y-[3px]">
              {picks.map((c, i) => (
                <div key={c.name} className="h-[5px] overflow-hidden rounded-full bg-ink/5">
                  <div className={cn('h-full rounded-full', shades[i])} style={{ width: `${c.scores[d.key]}%` }} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-auto mb-5 flex items-center justify-center gap-1 text-[9.5px] font-semibold text-sage">
        <BarChart3 className="size-3" /> Up to 5 cities
      </div>
    </div>
  );
}
