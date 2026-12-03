import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Compass,
  Database,
  Home,
  Loader2,
  RefreshCw,
  Waypoints,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import PageHeader from '@/components/common/PageHeader';
import ToneBadge from '@/components/common/ToneBadge';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import {
  seedCities,
  generateEmbeddings,
  prewarmInsights,
  seedBarangays,
  refreshPoiCache,
  getPipelineStatus,
} from '@/api/pipeline';
import type { PipelineStatus } from '@/types';

interface PipelineAction {
  key: string;
  title: string;
  description: string;
  icon: React.ElementType;
  action: () => Promise<unknown>;
  /** Present on pipelines that cost real money — gates Run behind a confirm. */
  confirm?: { title: string; description: string };
}

const PIPELINES: PipelineAction[] = [
  // "Process Indicators" and "Fetch Real Data" used to sit here. Both rewrote
  // every QoL score under a methodology that disagreed with the one the app
  // displays and SHAP explains, and running either silently replaced the whole
  // table. Seed Cities is now the only pipeline that writes scores.
  {
    key: 'seed-cities',
    title: 'Seed Cities',
    description:
      'Insert or update the 17 Metro Manila cities and their QoL scores. This is the only pipeline that writes scores — run Pre-warm AI Insights afterwards so cached insights match the new numbers.',
    icon: Database,
    action: seedCities,
  },
  {
    key: 'generate-embeddings',
    title: 'Generate Embeddings',
    description: 'Regenerate all-MiniLM-L6-v2 vector embeddings for city similarity search.',
    icon: Waypoints,
    action: generateEmbeddings,
  },
  {
    key: 'prewarm-insights',
    title: 'Pre-warm AI Insights',
    description:
      'Generate and cache every city and domain insight ahead of time so the app serves them instantly instead of waiting on the model. Run this after any pipeline that changes scores. Takes several minutes.',
    icon: Zap,
    action: prewarmInsights,
  },
  {
    key: 'seed-barangays',
    title: 'Seed Barangays',
    description:
      "Insert or update the pilot city's barangays (Explore Areas feature). Rent must still be entered manually per barangay.",
    icon: Home,
    action: seedBarangays,
  },
  {
    key: 'refresh-poi-cache',
    title: 'Refresh POI Cache',
    description:
      'Fetch nearby points of interest for EVERY seeded barangay via Google Places. Almost always the wrong button: refresh a single barangay from its edit page instead.',
    icon: Compass,
    action: () => refreshPoiCache(),
    confirm: {
      title: 'Refresh POIs for all 1,710 barangays?',
      description:
        'Each barangay costs 6 metered Google Places requests, so all 1,710 would need about 10,000. The run stops itself at the server safety limit (3,000 requests by default) after about 500 barangays, taken in database order rather than by city, and Manila barangays still sit on their city centroid, so Places would return city-centre results for them. To refresh specific cities, use scripts/refresh_wave_pois.py; to refresh one barangay, open it under Barangays and use the refresh there.',
    },
  },
];

function StatusBadge({ status }: { status?: string }) {
  if (!status) return <ToneBadge tone="gray">Not run</ToneBadge>;
  if (status === 'running') return <ToneBadge tone="blue">Running…</ToneBadge>;
  if (status === 'completed') return <ToneBadge tone="green">Completed</ToneBadge>;
  if (status === 'failed') return <ToneBadge tone="red">Failed</ToneBadge>;
  return <ToneBadge tone="gray">{status}</ToneBadge>;
}

export default function PipelinePage() {
  const [status, setStatus] = useState<PipelineStatus>({});
  const [runningKeys, setRunningKeys] = useState<Set<string>>(new Set());

  const fetchStatus = () => {
    getPipelineStatus().then(setStatus).catch(() => {});
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleRun = async (pipeline: PipelineAction) => {
    setRunningKeys((prev) => new Set(prev).add(pipeline.key));
    try {
      await pipeline.action();
      toast.success(`${pipeline.title} started`);
      fetchStatus();
    } catch {
      toast.error(`Failed to start ${pipeline.title}`);
    } finally {
      setRunningKeys((prev) => {
        const next = new Set(prev);
        next.delete(pipeline.key);
        return next;
      });
    }
  };

  return (
    <div>
      <PageHeader
        title="Data Pipeline"
        actions={
          <Button variant="outline" onClick={fetchStatus}>
            <RefreshCw />
            Refresh Status
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {PIPELINES.map((p) => {
          const pStatus = status[p.key];
          const isRunning = runningKeys.has(p.key) || pStatus?.status === 'running';
          const Icon = p.icon;

          return (
            <Card key={p.key} className="flex flex-col">
              <CardContent className="flex flex-1 flex-col gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </div>
                  <h2 className="text-base font-semibold">{p.title}</h2>
                </div>

                <p className="flex-1 text-sm text-muted-foreground">{p.description}</p>

                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={pStatus?.status} />
                  {pStatus?.completed_at && (
                    <span className="text-xs text-muted-foreground">
                      Last: {new Date(pStatus.completed_at).toLocaleString()}
                    </span>
                  )}
                  {pStatus?.error && (
                    <span className="text-xs text-destructive">{pStatus.error}</span>
                  )}
                </div>

                {p.confirm ? (
                  <ConfirmDialog
                    trigger={
                      <Button className="w-full" variant="outline" disabled={isRunning}>
                        {isRunning && <Loader2 className="animate-spin" />}
                        {isRunning ? 'Running…' : 'Run'}
                      </Button>
                    }
                    title={p.confirm.title}
                    description={p.confirm.description}
                    confirmLabel="Run anyway"
                    destructive
                    onConfirm={() => handleRun(p)}
                  />
                ) : (
                  <Button className="w-full" disabled={isRunning} onClick={() => handleRun(p)}>
                    {isRunning && <Loader2 className="animate-spin" />}
                    {isRunning ? 'Running…' : 'Run'}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
