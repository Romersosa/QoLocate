import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useInView } from '@/hooks/useInView';

type Variant = 'up' | 'left' | 'right' | 'scale' | 'blur';

interface RevealProps {
  children: ReactNode;
  variant?: Variant;
  /** ms — use multiples of ~80-120 to stagger siblings. */
  delay?: number;
  className?: string;
  style?: CSSProperties;
}

export function Reveal({ children, variant = 'up', delay = 0, className, style }: RevealProps) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={cn('reveal', `reveal-${variant}`, inView && 'is-visible', className)}
      style={{ transitionDelay: `${delay}ms`, ...style }}
    >
      {children}
    </div>
  );
}

/** Counts up from 0 once visible. */
export function CountUp({
  to,
  decimals = 0,
  duration = 1400,
  suffix = '',
}: {
  to: number;
  decimals?: number;
  duration?: number;
  suffix?: string;
}) {
  const [ref, inView] = useInView<HTMLSpanElement>(0.5);
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const id = requestAnimationFrame(() => setValue(to));
      return () => cancelAnimationFrame(id);
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(to * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, to, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {value.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}
