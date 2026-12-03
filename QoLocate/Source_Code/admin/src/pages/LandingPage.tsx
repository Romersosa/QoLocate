import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Brain,
  ChevronDown,
  Download,
  Layers,
  Lock,
  Map as MapIcon,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useInView } from '@/hooks/useInView';
import { CountUp, Reveal } from '@/components/landing/Reveal';
import { FilmSection } from '@/components/landing/FilmSection';
import {
  CompareScreen,
  PhoneFrame,
  PrioritiesScreen,
  RecommendationsScreen,
} from '@/components/landing/PhoneMockups';
import {
  APK_URL,
  CITY_SNAPSHOT,
  DOMAINS,
  PROFILE_QUESTIONS,
  TEAM,
  parseRankings,
  type CityScores,
  type DomainKey,
} from '@/components/landing/data';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

const NAV_LINKS = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#try-it', label: 'Try it' },
  { href: '#rankings', label: 'Rankings' },
  { href: '#team', label: 'Team' },
  { href: '#faq', label: 'FAQ' },
];

/** Starts from the bundled snapshot and swaps in live scores when the API answers. */
function useCityRankings() {
  const [cities, setCities] = useState<CityScores[]>(CITY_SNAPSHOT);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/cities/rankings`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((body) => {
        const parsed = parseRankings(body);
        if (parsed.length) {
          setCities(parsed);
          setLive(true);
        }
      })
      .catch(() => {
        /* keep the snapshot */
      });
    return () => controller.abort();
  }, []);

  return { cities, live };
}

function DownloadButton({ className, label = 'Download APK' }: { className?: string; label?: string }) {
  return (
    <a
      href={APK_URL}
      className={cn(
        'group inline-flex items-center justify-center gap-2 rounded-full bg-mint px-6 py-3.5 text-sm font-bold text-ink shadow-[0_10px_30px_-10px_rgba(197,239,203,0.8)] transition-all hover:-translate-y-0.5 hover:bg-white',
        className
      )}
    >
      <Download className="size-4 transition-transform group-hover:translate-y-0.5" />
      {label}
    </a>
  );
}

function SectionHeading({
  eyebrow,
  title,
  body,
  dark,
  center = true,
}: {
  eyebrow: string;
  title: string;
  body?: string;
  dark?: boolean;
  center?: boolean;
}) {
  return (
    <div className={cn('max-w-2xl', center && 'mx-auto text-center')}>
      <Reveal>
        <p className={cn('text-xs font-bold tracking-[0.2em] uppercase', dark ? 'text-mint' : 'text-leaf')}>
          {eyebrow}
        </p>
      </Reveal>
      <Reveal delay={80}>
        <h2
          className={cn(
            'mt-3 text-3xl leading-[1.1] font-extrabold tracking-tight text-balance sm:text-[2.75rem]',
            dark ? 'text-white' : 'text-ink'
          )}
        >
          {title}
        </h2>
      </Reveal>
      {body && (
        <Reveal delay={160}>
          <p className={cn('mt-4 text-base leading-relaxed sm:text-lg', dark ? 'text-white/65' : 'text-sage')}>
            {body}
          </p>
        </Reveal>
      )}
    </div>
  );
}

/* ── Nav ─────────────────────────────────────────────────────────────── */

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const solid = scrolled || open;

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        solid ? 'bg-white/90 shadow-[0_1px_0_rgba(22,25,37,0.06)] backdrop-blur-xl' : 'bg-transparent'
      )}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-2.5">
          <img src="/qolocate-logo.png" alt="" className="size-9" />
          <span className={cn('text-lg font-extrabold tracking-tight', solid ? 'text-ink' : 'text-white')}>
            QoLocate
          </span>
        </a>

        <div className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={cn(
                'text-sm font-semibold transition-colors',
                solid ? 'text-ink/70 hover:text-ink' : 'text-white/70 hover:text-white'
              )}
            >
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/login"
            className={cn(
              'hidden rounded-full px-4 py-2 text-sm font-semibold transition-colors sm:inline-flex',
              solid ? 'text-ink/70 hover:bg-ink/5 hover:text-ink' : 'text-white/70 hover:bg-white/10 hover:text-white'
            )}
          >
            Admin
          </Link>
          <a
            href="#download"
            className={cn(
              'hidden rounded-full px-5 py-2.5 text-sm font-bold transition-all hover:-translate-y-0.5 sm:inline-flex',
              solid ? 'bg-ink text-white' : 'bg-mint text-ink'
            )}
          >
            Get the app
          </a>
          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
            className={cn('grid size-10 place-items-center rounded-full lg:hidden', solid ? 'text-ink' : 'text-white')}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </nav>

      <div
        className={cn(
          'grid transition-[grid-template-rows] duration-300 lg:hidden',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        )}
      >
        <div className="overflow-hidden">
          <div className="flex flex-col gap-1 px-4 pb-5">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-3 text-base font-semibold text-ink/80 hover:bg-ink/5"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link to="/login" className="rounded-full border border-ink/15 py-3 text-center text-sm font-semibold text-ink">
                Admin login
              </Link>
              <a
                href="#download"
                onClick={() => setOpen(false)}
                className="rounded-full bg-ink py-3 text-center text-sm font-bold text-white"
              >
                Get the app
              </a>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

/* ── Hero ────────────────────────────────────────────────────────────── */

function Hero({ cities }: { cities: CityScores[] }) {
  const top = cities[0];
  return (
    <section id="top" className="relative overflow-hidden bg-forest pt-28 pb-20 sm:pt-36 sm:pb-28">
      {/* soft glows */}
      <div className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-mint/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 -left-32 size-[440px] rounded-full bg-leaf/25 blur-3xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
        }}
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-16 px-4 sm:px-6 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <Reveal variant="blur">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-mint">
              <span className="size-1.5 rounded-full bg-mint" />
              Metro Manila, made personal
            </span>
          </Reveal>
          <Reveal variant="blur" delay={100}>
            <h1 className="mt-6 text-[2.6rem] leading-[1.04] font-extrabold tracking-tight text-white sm:text-6xl lg:text-[4.25rem]">
              Find the city that fits <span className="text-mint">your life.</span>
            </h1>
          </Reveal>
          <Reveal variant="blur" delay={200}>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/70">
              QoLocate scores all 17 cities of Metro Manila on seven quality-of-life domains, then
              recommends the ones that match your income, household, workplace and commute — and
              explains why in plain language.
            </p>
          </Reveal>
          <Reveal delay={300}>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <DownloadButton />
              <a
                href="#how-it-works"
                className="group inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-white/10"
              >
                See how it works
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </a>
            </div>
            <p className="mt-4 text-xs font-medium text-white/45">Free · Android 8.0+</p>
          </Reveal>

          <Reveal delay={420}>
            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-white/10 pt-8">
              {[
                { n: 17, label: 'Cities scored' },
                { n: 7, label: 'QoL domains' },
                { n: 5, label: 'Cities side by side' },
              ].map((s) => (
                <div key={s.label}>
                  <dt className="text-3xl font-extrabold text-white sm:text-4xl">
                    <CountUp to={s.n} />
                  </dt>
                  <dd className="mt-1 text-xs font-medium text-white/50">{s.label}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        <Reveal variant="right" delay={250} className="relative mx-auto">
          <div className="animate-float-slow">
            <PhoneFrame>
              <RecommendationsScreen cities={cities} />
            </PhoneFrame>
          </div>
          <div className="animate-float absolute top-[46%] -left-28 hidden rounded-2xl bg-white p-3.5 shadow-2xl sm:block">
            <p className="text-[10px] font-bold tracking-wider text-sage uppercase">Highest overall</p>
            <p className="mt-1 text-sm font-extrabold text-ink">{top.name}</p>
            <p className="text-2xl font-extrabold text-leaf">{top.overall.toFixed(1)}</p>
          </div>
          <div
            className="animate-float absolute top-24 -right-44 hidden items-center gap-2.5 rounded-2xl bg-ink p-3.5 text-white shadow-2xl ring-1 ring-white/10 sm:flex"
            style={{ animationDelay: '-3s' }}
          >
            <span className="grid size-9 place-items-center rounded-xl bg-mint text-ink">
              <Sparkles className="size-4" />
            </span>
            <div>
              <p className="text-xs font-bold">AI explanations</p>
              <p className="text-[10px] text-white/55">Grounded in each city's data</p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function CityMarquee({ cities }: { cities: CityScores[] }) {
  const items = [...cities, ...cities];
  return (
    <div className="overflow-hidden border-y border-ink/5 bg-white py-5">
      <div className="animate-marquee flex w-max gap-10 hover:[animation-play-state:paused]">
        {items.map((c, i) => (
          <span key={i} className="flex items-center gap-3 text-sm font-semibold whitespace-nowrap text-ink/60">
            <span className="size-1.5 rounded-full bg-mint-strong" />
            {c.name}
            <span className="rounded-full bg-cream px-2 py-0.5 text-xs font-bold text-ink">{c.overall.toFixed(1)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── Why ─────────────────────────────────────────────────────────────── */

function Why() {
  const pains = [
    {
      title: '"Best city" lists are generic',
      body: 'A ranking built for everyone fits no one. A family of five and a fresh graduate need different things.',
    },
    {
      title: 'The data is scattered',
      body: 'Poverty rates, city revenue, air quality, hospitals and schools sit in separate government reports.',
    },
    {
      title: 'Numbers without context',
      body: 'A score of 62 means little until someone tells you what it says about daily life in that city.',
    },
  ];
  return (
    <section className="bg-cream py-24 sm:py-32">
      <div className="mx-auto grid max-w-6xl gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:gap-20">
        <div>
          <SectionHeading
            center={false}
            eyebrow="Why we built it"
            title="Choosing where to live shouldn't be guesswork."
            body="Moving within Metro Manila is one of the biggest decisions a household makes, yet most people decide from word of mouth and a few listings. We wanted a tool that puts official data and your own situation side by side."
          />
        </div>
        <div className="space-y-4">
          {pains.map((p, i) => (
            <Reveal key={p.title} variant="left" delay={i * 120}>
              <div className="flex gap-5 rounded-3xl bg-white p-6 shadow-[0_1px_2px_rgba(22,25,37,0.04)] ring-1 ring-ink/5">
                <span className="text-sm font-extrabold text-leaf">0{i + 1}</span>
                <div>
                  <h3 className="font-bold text-ink">{p.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-sage">{p.body}</p>
                </div>
              </div>
            </Reveal>
          ))}
          <Reveal delay={400}>
            <p className="pl-2 text-sm font-semibold text-ink">
              QoLocate brings all three together in one app. <ArrowRight className="inline size-4" />
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ── Features ────────────────────────────────────────────────────────── */

const FEATURES = [
  {
    icon: SlidersHorizontal,
    title: 'Built around your profile',
    body: 'Seven short questions about income, household, workplace and commute reshape the rankings for you.',
  },
  {
    icon: Layers,
    title: 'Seven domains, one score',
    body: 'Housing, income, health, urban development, education, environment and cost of living, combined into one weighted score.',
  },
  {
    icon: Sparkles,
    title: 'Explanations in plain language',
    body: 'LLaMA 3.1 8B Instruct writes a short summary of each city, grounded only in that city’s retrieved data.',
  },
  {
    icon: Brain,
    title: 'See what drives a score',
    body: 'SHAP explainability shows which domains pushed a city’s score up or pulled it down.',
  },
  {
    icon: BarChart3,
    title: 'Compare up to 5 cities',
    body: 'Put your shortlist side by side and see where each city wins, domain by domain.',
  },
  {
    icon: MapIcon,
    title: 'Explore the map',
    body: 'A color-coded map of Metro Manila, nearby places barangay by barangay, and resident comments.',
  },
];

function Features() {
  return (
    <section id="features" className="scroll-mt-16 bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Features"
          title="A clearer way to choose."
          body="Less second-guessing, more local clarity. Everything you need to shortlist a city is in one place."
        />
        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 110}>
              <div className="group h-full rounded-3xl border border-ink/5 bg-cream/60 p-7 transition-all duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-[0_24px_48px_-24px_rgba(15,42,32,0.25)]">
                <span className="grid size-12 place-items-center rounded-2xl bg-ink text-mint transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-6 text-lg font-bold text-ink">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-sage">{f.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── How it works ────────────────────────────────────────────────────── */

function HowItWorks() {
  const steps = [
    {
      title: 'Answer 7 questions',
      body: 'Tell QoLocate about your income, household, workplace, commute and what matters most to you.',
    },
    {
      title: 'Meet your top matches',
      body: 'Get a ranked shortlist of cities shaped around your answers, each with an explanation.',
    },
    {
      title: 'Compare and explore',
      body: 'Line up to five cities side by side, open each domain, and browse barangays on the map.',
    },
  ];
  return (
    <section id="how-it-works" className="scroll-mt-16 bg-cream py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="How it works"
          title="From questions to a shortlist."
          body="Your city match in three simple steps."
        />

        <div className="relative mt-16 grid gap-10 md:grid-cols-3 md:gap-8">
          <div className="pointer-events-none absolute top-7 right-[16%] left-[16%] hidden h-px bg-gradient-to-r from-transparent via-ink/20 to-transparent md:block" />
          {steps.map((s, i) => (
            <Reveal key={s.title} delay={i * 150} className="relative text-center">
              <span className="relative mx-auto grid size-14 place-items-center rounded-full bg-ink text-lg font-extrabold text-mint ring-8 ring-cream">
                {i + 1}
              </span>
              <h3 className="mt-6 text-xl font-bold text-ink">{s.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-sage">{s.body}</p>
            </Reveal>
          ))}
        </div>

        <Reveal delay={200}>
          <div className="mx-auto mt-16 max-w-3xl rounded-3xl bg-white p-6 ring-1 ring-ink/5 sm:p-8">
            <p className="text-center text-xs font-bold tracking-[0.2em] text-sage uppercase">The seven questions</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {PROFILE_QUESTIONS.map((q, i) => (
                <span
                  key={q}
                  className="inline-flex items-center gap-2 rounded-full bg-cream px-4 py-2 text-sm font-semibold text-ink"
                >
                  <span className="text-xs font-bold text-leaf">{i + 1}</span>
                  {q}
                </span>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Try it ──────────────────────────────────────────────────────────── */

function TryIt({ cities }: { cities: CityScores[] }) {
  const [picked, setPicked] = useState<Set<DomainKey>>(new Set(['health', 'education', 'environment']));

  const ranked = useMemo(() => {
    const keys = [...picked];
    return cities
      .map((c) => ({
        city: c,
        score: keys.length ? keys.reduce((sum, k) => sum + c.scores[k], 0) / keys.length : c.overall,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [cities, picked]);

  const toggle = (k: DomainKey) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const selectionKey = [...picked].sort().join('-');

  return (
    <section id="try-it" className="relative scroll-mt-16 overflow-hidden bg-forest py-24 sm:py-32">
      <div className="pointer-events-none absolute top-1/3 -right-40 size-[480px] rounded-full bg-mint/10 blur-3xl" />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          dark
          eyebrow="Try a little taste"
          title="What matters most in your next city?"
          body="Pick the domains you care about. The ranking below updates from QoLocate's real city scores."
        />

        <div className="mt-14 grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
          <Reveal variant="left">
            <div className="flex flex-wrap gap-2.5">
              {DOMAINS.map((d) => {
                const on = picked.has(d.key);
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => toggle(d.key)}
                    aria-pressed={on}
                    className={cn(
                      'rounded-full px-5 py-3 text-sm font-bold transition-all duration-200 active:scale-95',
                      on
                        ? 'bg-mint text-ink shadow-[0_8px_24px_-8px_rgba(197,239,203,0.7)]'
                        : 'border border-white/15 text-white/75 hover:border-white/40 hover:text-white'
                    )}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-6 text-sm leading-relaxed text-white/50">
              This preview averages the domains you pick. The app goes further: it also weighs your
              income, household size, workplace and commute tolerance.
            </p>
          </Reveal>

          <Reveal variant="right" delay={120}>
            <div className="rounded-3xl bg-white/[0.04] p-5 ring-1 ring-white/10 backdrop-blur sm:p-7">
              <p className="text-xs font-bold tracking-[0.2em] text-mint uppercase">
                {picked.size ? 'Your current matches' : 'Overall ranking'}
              </p>
              <div key={selectionKey} className="mt-5 space-y-3">
                {ranked.map(({ city, score }, i) => (
                  <div
                    key={city.name}
                    className={cn(
                      'animate-swap flex items-center gap-4 rounded-2xl p-4',
                      i === 0 ? 'bg-mint text-ink' : 'bg-white/[0.06] text-white'
                    )}
                    style={{ animationDelay: `${i * 70}ms` }}
                  >
                    <span
                      className={cn(
                        'grid size-9 shrink-0 place-items-center rounded-full text-sm font-extrabold',
                        i === 0 ? 'bg-ink text-mint' : 'bg-white/10'
                      )}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{city.name}</p>
                      <div className={cn('mt-1.5 h-1.5 overflow-hidden rounded-full', i === 0 ? 'bg-ink/10' : 'bg-white/10')}>
                        <div
                          className={cn('h-full rounded-full transition-[width] duration-700', i === 0 ? 'bg-ink' : 'bg-mint')}
                          style={{ width: `${score}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-xl font-extrabold tabular-nums">{score.toFixed(1)}</span>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ── Inside the app ──────────────────────────────────────────────────── */

function InsideTheApp({ cities }: { cities: CityScores[] }) {
  const screens = [
    { label: 'Tell us your priorities', node: <PrioritiesScreen /> },
    { label: 'See your top matches', node: <RecommendationsScreen cities={cities} /> },
    { label: 'Compare side by side', node: <CompareScreen cities={cities} /> },
  ];
  return (
    <section id="inside" className="scroll-mt-16 overflow-hidden bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Inside QoLocate"
          title="From your answers to a useful comparison."
          body="A quick look at the screens you'll use most."
        />
        <div className="mt-16 grid gap-14 md:grid-cols-3 md:gap-6">
          {screens.map((s, i) => (
            <Reveal key={s.label} variant="up" delay={i * 160} className={cn(i === 1 && 'md:-mt-8')}>
              <PhoneFrame className="w-[240px] transition-transform duration-500 hover:-translate-y-2">
                {s.node}
              </PhoneFrame>
              <p className="mt-6 text-center text-sm font-bold text-ink">
                <span className="mr-2 text-leaf">0{i + 1}</span>
                {s.label}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Rankings + methodology ──────────────────────────────────────────── */

function RankingBars({ cities }: { cities: CityScores[] }) {
  const [ref, inView] = useInView<HTMLOListElement>(0.1);
  return (
    <ol ref={ref} className="space-y-2.5">
      {cities.map((c, i) => (
        <li key={c.name} className="flex items-center gap-3 text-sm">
          <span className="w-5 text-right text-xs font-bold text-sage tabular-nums">{i + 1}</span>
          <span className="w-28 shrink-0 truncate font-semibold text-ink">{c.name}</span>
          <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink/5">
            <span
              className={cn('block h-full rounded-full', i < 3 ? 'bg-leaf' : 'bg-mint-strong')}
              style={{
                width: inView ? `${c.overall}%` : '0%',
                transition: 'width 1.1s cubic-bezier(0.16, 1, 0.3, 1)',
                transitionDelay: `${i * 45}ms`,
              }}
            />
          </span>
          <span className="w-10 text-right font-bold text-ink tabular-nums">{c.overall.toFixed(1)}</span>
        </li>
      ))}
    </ol>
  );
}

function Rankings({ cities, live }: { cities: CityScores[]; live: boolean }) {
  return (
    <section id="rankings" className="scroll-mt-16 bg-cream py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Methodology"
          title="Real data, weighted with care."
          body="Each domain is scored 0 to 100 from official sources, then combined with fixed weights following the OECD & JRC (2008) Handbook on Constructing Composite Indicators."
        />

        <div className="mt-16 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <Reveal variant="left">
            <div className="h-full rounded-3xl bg-white p-6 ring-1 ring-ink/5 sm:p-8">
              <h3 className="font-bold text-ink">The seven domains</h3>
              <ul className="mt-5 divide-y divide-ink/5">
                {DOMAINS.map((d) => (
                  <li key={d.key} className="flex items-center gap-4 py-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cream text-sm font-extrabold text-ink">
                      {d.weight}%
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{d.label}</p>
                      <p className="truncate text-xs text-sage">{d.source}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          <Reveal variant="right" delay={120}>
            <div className="h-full rounded-3xl bg-white p-6 ring-1 ring-ink/5 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-ink">Overall QoL score, all 17 cities</h3>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold',
                    live ? 'bg-mint/60 text-leaf' : 'bg-ink/5 text-sage'
                  )}
                >
                  <span className={cn('size-1.5 rounded-full', live ? 'animate-pulse bg-leaf' : 'bg-sage')} />
                  {live ? 'Live from the QoLocate API' : 'Snapshot'}
                </span>
              </div>
              <div className="mt-6">
                <RankingBars cities={cities} />
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ── Download ────────────────────────────────────────────────────────── */

function Install() {
  const steps = [
    'Tap Download APK to save the official QoLocate file.',
    'Open the downloaded file from your browser or Downloads folder.',
    'When Android asks, allow installation from this source.',
    'Finish installing, open QoLocate, and create your account.',
  ];
  return (
    <section id="download" className="scroll-mt-16 bg-white py-24 sm:py-32">
      <div className="mx-auto grid max-w-6xl items-start gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-20">
        <div>
          <SectionHeading
            center={false}
            eyebrow="Get the app"
            title="A straightforward install."
            body="QoLocate is distributed as an Android APK. Android may ask for permission to install an app from outside the Play Store. That is normal for an APK."
          />
          <Reveal delay={240}>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <DownloadButton className="bg-ink text-white shadow-none hover:bg-forest-2" />
              <span className="text-xs font-medium text-sage">Free · Android 8.0+</span>
            </div>
          </Reveal>
        </div>

        <div className="space-y-3">
          {steps.map((s, i) => (
            <Reveal key={s} variant="right" delay={i * 110}>
              <div className="flex items-start gap-4 rounded-2xl bg-cream p-5">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-sm font-extrabold text-mint">
                  {i + 1}
                </span>
                <p className="pt-1 text-sm leading-relaxed font-medium text-ink">{s}</p>
              </div>
            </Reveal>
          ))}
          <Reveal delay={480}>
            <div className="flex items-start gap-3 rounded-2xl border border-leaf/25 bg-mint/25 p-5">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-leaf" />
              <p className="text-sm leading-relaxed text-ink/80">
                <span className="font-bold text-ink">Only download from this page.</span> That way you
                know you're installing the official QoLocate build.
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ── Team ────────────────────────────────────────────────────────────── */

function Team() {
  return (
    <section id="team" className="scroll-mt-16 bg-cream py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal>
          <h2 className="text-4xl font-extrabold tracking-tight text-forest sm:text-5xl">Who made this</h2>
        </Reveal>
        <Reveal delay={80}>
          <p className="mt-3 text-base text-sage">
            Four CS students at STI College Novaliches, class of 2026.
          </p>
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM.map((m, i) => {
            // First name + surname, where the surname follows the middle initial ("Del Fonso" -> D).
            const words = m.name.split(' ');
            const surname = words[words.findIndex((w) => w.endsWith('.')) + 1];
            const initials = words[0][0] + surname[0];
            return (
              <Reveal key={m.name} delay={i * 100} className="h-full">
                <div className="group h-full rounded-2xl border border-ink/10 bg-white/70 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-forest hover:bg-white hover:shadow-[0_20px_40px_-24px_rgba(15,42,32,0.35)]">
                  <span className="grid size-10 place-items-center rounded-xl bg-forest text-sm font-extrabold text-mint transition-transform duration-300 group-hover:scale-110">
                    {initials}
                  </span>
                  <p className="mt-5 font-bold text-ink">{m.name}</p>
                  <p className="mt-1 text-sm text-sage">{m.role}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ── FAQ ─────────────────────────────────────────────────────────────── */

const FAQS = [
  {
    q: 'Is QoLocate free?',
    a: 'Yes. QoLocate is a free app built as an undergraduate thesis project. There are no ads or in-app purchases.',
  },
  {
    q: 'Why does Android warn me when I install it?',
    a: 'QoLocate is installed from an APK file rather than the Play Store, so Android asks you to allow installs from that source. Only download the APK from this page.',
  },
  {
    q: 'Does it need an internet connection?',
    a: 'Yes. City scores, recommendations and AI explanations are served from the QoLocate backend, so the app needs a connection to load them.',
  },
  {
    q: 'Where does the data come from?',
    a: 'From official and published sources: the Philippine Statistics Authority (PSA), the Bureau of Local Government Finance (BLGF), the Department of Health (DOH), MMDA, DPWH, DENR-EMB and Open-Meteo, among others. The app lists every source and year on its Data Sources screen, under Profile.',
  },
  {
    q: 'How are the AI explanations written?',
    a: 'QoLocate retrieves the relevant city data using all-MiniLM-L6-v2 embeddings, then LLaMA 3.1 8B Instruct writes a short plain-language summary that may only use the numbers it was given.',
  },
  {
    q: 'Is it available on iPhone?',
    a: 'Not yet. QoLocate is currently released as an Android APK only.',
  },
];

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="scroll-mt-16 bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <SectionHeading eyebrow="Good to know" title="Frequently asked questions." />
        <div className="mt-12 space-y-3">
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <Reveal key={f.q} delay={i * 70}>
                <div className={cn('rounded-2xl transition-colors', isOpen ? 'bg-cream' : 'bg-cream/50 hover:bg-cream')}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                  >
                    <span className="font-bold text-ink">{f.q}</span>
                    <ChevronDown
                      className={cn('size-5 shrink-0 text-sage transition-transform duration-300', isOpen && 'rotate-180')}
                    />
                  </button>
                  <div
                    className={cn(
                      'grid transition-[grid-template-rows] duration-300 ease-out',
                      isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                    )}
                  >
                    <div className="overflow-hidden">
                      <p className="px-6 pb-5 text-sm leading-relaxed text-sage">{f.a}</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ── Final CTA + footer ──────────────────────────────────────────────── */

function FinalCta() {
  return (
    <section className="bg-white px-4 pb-24 sm:px-6 sm:pb-32">
      <Reveal variant="scale">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-forest px-6 py-20 text-center sm:px-12">
          <div className="pointer-events-none absolute -top-24 left-1/2 size-[420px] -translate-x-1/2 rounded-full bg-mint/15 blur-3xl" />
          <div className="relative">
            <img src="/qolocate-logo.png" alt="" className="mx-auto size-16" />
            <h2 className="mx-auto mt-6 max-w-2xl text-3xl leading-tight font-extrabold tracking-tight text-balance text-white sm:text-5xl">
              Your next city decision can start with a better match.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-white/65">
              Download QoLocate and turn Metro Manila's 17 cities into a shortlist that makes sense for you.
            </p>
            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <DownloadButton />
              <a
                href="#download"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-white/10"
              >
                Review the install guide
              </a>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-ink text-white/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-14 sm:px-6 md:flex-row md:justify-between">
        <div className="max-w-xs">
          <div className="flex items-center gap-2.5">
            <img src="/qolocate-logo.png" alt="" className="size-9" />
            <span className="text-lg font-extrabold text-white">QoLocate</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed">
            Personal city matching for Metro Manila, built on official quality-of-life data.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
          <div className="space-y-3">
            <p className="font-bold text-white">Product</p>
            <a href="#features" className="block hover:text-white">Features</a>
            <a href="#how-it-works" className="block hover:text-white">How it works</a>
            <a href="#rankings" className="block hover:text-white">Methodology</a>
          </div>
          <div className="space-y-3">
            <p className="font-bold text-white">Get started</p>
            <a href={APK_URL} className="block hover:text-white">Download APK</a>
            <a href="#faq" className="block hover:text-white">FAQ</a>
            <a href="#team" className="block hover:text-white">Team</a>
          </div>
          <div className="space-y-3">
            <p className="font-bold text-white">Staff</p>
            <Link to="/login" className="flex items-center gap-1.5 hover:text-white">
              <Lock className="size-3.5" /> Admin portal
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs sm:px-6 md:flex-row md:justify-between">
          <p>© 2026 QoLocate · STI College Novaliches</p>
          <p className="max-w-xl md:text-right">
            Scores are indicators for comparison, not guarantees. Always visit an area before you decide to move.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  const { cities, live } = useCityRankings();

  useEffect(() => {
    document.title = 'QoLocate · Find the Metro Manila city that fits your life';
    const html = document.documentElement;
    html.style.scrollBehavior = 'smooth';
    return () => {
      html.style.scrollBehavior = '';
      document.title = 'QoLocate Admin';
    };
  }, []);

  return (
    <div className="landing min-h-svh overflow-x-clip bg-white">
      <Nav />
      <main>
        <Hero cities={cities} />
        <CityMarquee cities={cities} />
        <FilmSection />
        <Why />
        <Features />
        <HowItWorks />
        <TryIt cities={cities} />
        <InsideTheApp cities={cities} />
        <Rankings cities={cities} live={live} />
        <Install />
        <Team />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
