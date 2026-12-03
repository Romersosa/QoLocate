/**
 * Badge tones.
 *
 * shadcn's Badge only ships default/secondary/destructive/outline, but the admin
 * panel leans on colour to read a table at a glance (score bands, log actions,
 * pipeline states). These are plain Tailwind classes layered onto <Badge> via
 * className, so the component stays stock shadcn.
 */
export const TONES = {
  gray: 'bg-slate-100 text-slate-700 border-slate-200',
  red: 'bg-red-100 text-red-700 border-red-200',
  orange: 'bg-orange-100 text-orange-700 border-orange-200',
  amber: 'bg-amber-100 text-amber-800 border-amber-200',
  green: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  blue: 'bg-blue-100 text-blue-700 border-blue-200',
  cyan: 'bg-cyan-100 text-cyan-700 border-cyan-200',
  indigo: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  purple: 'bg-purple-100 text-purple-700 border-purple-200',
  violet: 'bg-violet-100 text-violet-700 border-violet-200',
} as const;

export type Tone = keyof typeof TONES;

/** Score bands mirror the colour scale used elsewhere in the admin panel. */
export function scoreTone(score: number | null | undefined): Tone {
  if (score == null) return 'gray';
  if (score >= 80) return 'green';
  if (score >= 70) return 'blue';
  if (score >= 60) return 'amber';
  if (score >= 50) return 'orange';
  return 'red';
}
