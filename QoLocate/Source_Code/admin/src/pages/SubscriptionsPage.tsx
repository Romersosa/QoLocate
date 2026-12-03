import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, CreditCard, Gift, Wallet } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import DataTable, { type Column } from '@/components/common/DataTable';
import PageHeader from '@/components/common/PageHeader';
import Pagination from '@/components/common/Pagination';
import ToneBadge from '@/components/common/ToneBadge';
import type { Tone } from '@/lib/tone';
import {
  listSubscriptions,
  type Subscription,
  type SubscriptionSummary,
} from '@/api/subscriptions';

const PAGE_SIZE = 20;

const STATUS_TONES: Record<Subscription['status'], Tone> = {
  paid: 'green',
  pending: 'amber',
  failed: 'red',
};

const METHOD_LABELS: Record<string, string> = {
  gcash: 'GCash',
  paymaya: 'Maya',
  card: 'Card',
  admin_grant: 'Admin grant',
};

const formatDate = (value: string | null) => (value ? new Date(value).toLocaleDateString() : '-');

function SummaryCard({
  title,
  value,
  icon: Icon,
}: {
  title: string;
  value: string | number | undefined;
  icon: React.ElementType;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 py-1">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <p className="text-2xl font-semibold tabular-nums">{value ?? '—'}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SubscriptionsPage() {
  const [rows, setRows] = useState<Subscription[]>([]);
  const [summary, setSummary] = useState<SubscriptionSummary | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    listSubscriptions(page, PAGE_SIZE)
      .then((data) => {
        setRows(data.subscriptions);
        setTotal(data.total);
        setSummary(data.summary);
      })
      .finally(() => setLoading(false));
  }, [page]);

  const columns: Column<Subscription>[] = [
    {
      key: 'created_at',
      header: 'Created',
      className: 'w-44',
      cell: (s) => new Date(s.created_at).toLocaleString(),
    },
    {
      key: 'email',
      header: 'User',
      className: 'max-w-56 truncate',
      cell: (s) => (
        <button
          className="text-left font-medium hover:underline"
          onClick={() => navigate(`/users/${s.user_id}`)}
        >
          {s.email ?? s.user_id}
        </button>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      cell: (s) => (
        <ToneBadge tone={s.source === 'admin' ? 'violet' : 'blue'}>
          {s.source === 'admin' ? 'Admin grant' : 'PayMongo'}
        </ToneBadge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (s) => <ToneBadge tone={STATUS_TONES[s.status]}>{s.status}</ToneBadge>,
    },
    {
      key: 'amount_php',
      header: 'Amount',
      className: 'tabular-nums',
      cell: (s) => (s.amount_php ? `₱${s.amount_php}` : '-'),
    },
    {
      key: 'payment_method',
      header: 'Method',
      cell: (s) => (s.payment_method ? METHOD_LABELS[s.payment_method] ?? s.payment_method : '-'),
    },
    { key: 'starts_at', header: 'Starts', cell: (s) => formatDate(s.starts_at) },
    { key: 'expires_at', header: 'Expires', cell: (s) => formatDate(s.expires_at) },
    {
      key: 'is_active',
      header: 'Premium Now',
      cell: (s) =>
        s.is_active ? (
          <ToneBadge tone="green">Active</ToneBadge>
        ) : (
          <span className="text-muted-foreground">-</span>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Subscriptions"
        description="Premium passes (₱99 for 30 days) bought through PayMongo or granted by an admin. Payments run in PayMongo test mode, so no real money is charged."
      />
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SummaryCard title="Active Premium Users" value={summary?.activePremiumUsers} icon={BadgeCheck} />
        <SummaryCard title="Paid Passes" value={summary?.paidPasses} icon={CreditCard} />
        <SummaryCard title="Admin Grants" value={summary?.adminGrants} icon={Gift} />
        <SummaryCard
          title="Revenue (test mode)"
          value={summary ? `₱${summary.revenuePhp.toLocaleString()}` : undefined}
          icon={Wallet}
        />
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(s) => s.id}
        loading={loading}
        emptyMessage="No subscriptions yet"
        minWidth={1000}
      />
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} label="subscriptions" />
    </div>
  );
}
