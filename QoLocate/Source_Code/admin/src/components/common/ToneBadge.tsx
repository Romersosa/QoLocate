import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { TONES, type Tone } from '@/lib/tone';

interface ToneBadgeProps {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}

export default function ToneBadge({ tone = 'gray', className, children }: ToneBadgeProps) {
  return (
    <Badge variant="outline" className={cn('border font-medium', TONES[tone], className)}>
      {children}
    </Badge>
  );
}
