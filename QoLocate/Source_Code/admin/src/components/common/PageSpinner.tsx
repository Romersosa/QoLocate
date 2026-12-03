import { Loader2 } from 'lucide-react';

export default function PageSpinner() {
  return (
    <div className="flex min-h-[240px] items-center justify-center">
      <Loader2 className="size-8 animate-spin text-muted-foreground" />
    </div>
  );
}
