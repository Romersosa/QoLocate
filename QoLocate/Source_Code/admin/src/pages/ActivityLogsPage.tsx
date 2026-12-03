import { useEffect, useState } from 'react';
import DataTable, { type Column } from '@/components/common/DataTable';
import PageHeader from '@/components/common/PageHeader';
import Pagination from '@/components/common/Pagination';
import ToneBadge from '@/components/common/ToneBadge';
import type { Tone } from '@/lib/tone';
import { getActivityLogs, type ActivityLog } from '@/api/activityLogs';

const PAGE_SIZE = 30;

const ACTION_LABELS: Record<string, { label: string; tone: Tone }> = {
  update_user: { label: 'Updated User', tone: 'blue' },
  delete_user: { label: 'Deleted User', tone: 'red' },
  update_city: { label: 'Updated City', tone: 'cyan' },
  update_scores: { label: 'Updated Scores', tone: 'purple' },
  run_pipeline: { label: 'Ran Pipeline', tone: 'orange' },
  grant_premium: { label: 'Granted Premium', tone: 'green' },
  revoke_premium: { label: 'Revoked Premium', tone: 'red' },
};

const TARGET_TONES: Record<string, Tone> = {
  user: 'indigo',
  city: 'green',
  pipeline: 'violet',
};

function Details({ details }: { details: Record<string, unknown> | null }) {
  if (!details) return <span className="text-muted-foreground">-</span>;

  const parts: string[] = [];

  // Show target name (email or city)
  if (details.email) parts.push(`${details.email}`);
  if (details.city) parts.push(`${details.city}`);

  // Show changes in "field: old → new" format
  const changes = details.changes as Record<string, { from: unknown; to: unknown }> | undefined;
  if (changes && typeof changes === 'object') {
    Object.entries(changes).forEach(([field, { from: oldVal, to: newVal }]) => {
      const label = field.replace(/_/g, ' ').replace(/score$/, '').trim();
      parts.push(`${label}: ${oldVal} → ${newVal}`);
    });
  }

  if (parts.length === 0) {
    return (
      <span className="text-xs text-muted-foreground">
        {Object.entries(details)
          .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
          .join(', ')}
      </span>
    );
  }

  return (
    <div className="space-y-0.5 text-xs text-muted-foreground">
      {parts.map((p, i) => (
        <div key={i}>{p}</div>
      ))}
    </div>
  );
}

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async (p = page) => {
    setLoading(true);
    try {
      const data = await getActivityLogs(p, PAGE_SIZE);
      setLogs(data.logs);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page]);

  const columns: Column<ActivityLog>[] = [
    {
      key: 'created_at',
      header: 'Time',
      className: 'w-44',
      cell: (log) => new Date(log.created_at).toLocaleString(),
    },
    {
      key: 'admin_email',
      header: 'Admin',
      className: 'w-56 max-w-56 truncate',
      cell: (log) => log.admin_email,
    },
    {
      key: 'action',
      header: 'Action',
      className: 'w-40',
      cell: (log) => {
        const info = ACTION_LABELS[log.action] ?? { label: log.action, tone: 'gray' as Tone };
        return <ToneBadge tone={info.tone}>{info.label}</ToneBadge>;
      },
    },
    {
      key: 'target_type',
      header: 'Target',
      className: 'w-28',
      cell: (log) => (
        <ToneBadge tone={TARGET_TONES[log.target_type] ?? 'gray'}>{log.target_type}</ToneBadge>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      className: 'whitespace-normal',
      cell: (log) => <Details details={log.details} />,
    },
  ];

  return (
    <div>
      <PageHeader title="Activity Logs" />
      <DataTable
        columns={columns}
        rows={logs}
        rowKey={(log) => log.id}
        loading={loading}
        emptyMessage="No activity yet"
        minWidth={900}
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        onChange={setPage}
        label="entries"
      />
    </div>
  );
}
