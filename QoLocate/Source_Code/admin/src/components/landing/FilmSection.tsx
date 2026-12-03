import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Reveal } from './Reveal';

// Two cuts of the same 63s loop: portrait for phones, landscape for everything wider.
// Only the matching one is ever requested (src is set in JS, preload="none").
const CUTS = {
  portrait: { src: '/film/qolocate-film-portrait.mp4', poster: '/film/qolocate-film-portrait-poster.jpg' },
  landscape: { src: '/film/qolocate-film-landscape.mp4', poster: '/film/qolocate-film-landscape-poster.jpg' },
};
const PORTRAIT_QUERY = '(max-width: 767px)';

function useIsPortrait() {
  const [portrait, setPortrait] = useState(() => window.matchMedia(PORTRAIT_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(PORTRAIT_QUERY);
    const onChange = () => setPortrait(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return portrait;
}

const controlButton =
  'grid size-11 place-items-center rounded-full bg-ink/80 text-white backdrop-blur transition-colors hover:bg-ink focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none';

export function FilmSection() {
  const portrait = useIsPortrait();
  const cut = portrait ? CUTS.portrait : CUTS.landscape;
  const videoRef = useRef<HTMLVideoElement>(null);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  // A manual pause wins over scroll-driven autoplay until the viewer presses play again.
  const userPaused = useRef(reducedMotion);

  // Autoplay (muted) only while on screen.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!userPaused.current) video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [cut.src]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      userPaused.current = false;
      video.play().catch(() => {});
    } else {
      userPaused.current = true;
      video.pause();
    }
  };

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  const seek = (e: React.PointerEvent<HTMLDivElement>) => {
    const video = videoRef.current;
    if (!video || !video.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    video.currentTime = ratio * video.duration;
    setProgress(ratio);
  };

  return (
    <section id="film" className="scroll-mt-16 bg-cream py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <Reveal>
            <p className="text-xs font-bold tracking-[0.2em] text-leaf uppercase">See it in action</p>
          </Reveal>
          <Reveal delay={80}>
            <h2 className="mt-3 text-3xl leading-[1.1] font-extrabold tracking-tight text-balance text-ink sm:text-[2.75rem]">
              From your answers to your best-fit city.
            </h2>
          </Reveal>
        </div>

        <Reveal delay={160}>
          <div
            className={cn(
              'group relative mx-auto mt-12 overflow-hidden rounded-3xl bg-white shadow-[0_40px_80px_-24px_rgba(15,42,32,0.35)] ring-1 ring-black/5',
              portrait ? 'aspect-[9/16] max-w-sm' : 'aspect-video max-w-5xl'
            )}
          >
            <video
              key={cut.src}
              ref={videoRef}
              src={cut.src}
              poster={cut.poster}
              muted
              loop
              playsInline
              preload="none"
              aria-label="A one-minute tour of the QoLocate app"
              onClick={togglePlay}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (v.duration) setProgress(v.currentTime / v.duration);
              }}
              className="h-full w-full cursor-pointer object-cover"
            />

            <div className="absolute right-4 bottom-6 flex gap-2">
              <button type="button" onClick={togglePlay} aria-label={playing ? 'Pause video' : 'Play video'} className={controlButton}>
                {playing ? <Pause className="size-5" /> : <Play className="size-5 translate-x-px" />}
              </button>
              <button type="button" onClick={toggleSound} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} className={controlButton}>
                {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
              </button>
            </div>

            {/* Seek bar: click or drag anywhere along the bottom edge. */}
            <div
              role="slider"
              aria-label="Seek"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              tabIndex={0}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                seek(e);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e);
              }}
              onKeyDown={(e) => {
                const video = videoRef.current;
                if (!video || !video.duration) return;
                if (e.key === 'ArrowRight') video.currentTime = Math.min(video.duration, video.currentTime + 5);
                if (e.key === 'ArrowLeft') video.currentTime = Math.max(0, video.currentTime - 5);
              }}
              className="absolute inset-x-0 bottom-0 h-4 cursor-pointer touch-none"
            >
              <div className="absolute inset-x-0 bottom-0 h-1.5 bg-ink/15 transition-[height] group-hover:h-2">
                <div className="h-full bg-leaf" style={{ width: `${progress * 100}%` }} />
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
