import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import DataTable, { type Column } from '@/components/common/DataTable';
import PageHeader from '@/components/common/PageHeader';
import Pagination from '@/components/common/Pagination';
import ToneBadge from '@/components/common/ToneBadge';
import {
  listPendingComments,
  approveComment,
  rejectComment,
  type PendingComment,
} from '@/api/feedback';

const PAGE_SIZE = 20;

export default function CityCommentsPage() {
  const [rows, setRows] = useState<PendingComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      setRows(await listPendingComments(200));
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data
        ?.detail;
      toast.error('Failed to load pending comments', { description: detail });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const pageRows = useMemo(
    () => rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [rows, page]
  );

  const handleAction = async (id: string, action: 'approve' | 'reject') => {
    setActingId(id);
    try {
      if (action === 'approve') {
        await approveComment(id);
        toast.success('Approved — this comment will now shape AI explanations for this city.');
      } else {
        await rejectComment(id);
        toast.success('Rejected.');
      }
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch {
      toast.error('Action failed');
    } finally {
      setActingId(null);
    }
  };

  const columns: Column<PendingComment>[] = [
    {
      key: 'created_at',
      header: 'Submitted',
      className: 'w-40',
      cell: (row) => new Date(row.created_at).toLocaleString(),
    },
    {
      key: 'city_name',
      header: 'City',
      className: 'w-36',
      cell: (row) => row.city_name || <ToneBadge tone="gray">unknown</ToneBadge>,
    },
    {
      key: 'user',
      header: 'User',
      className: 'w-56',
      cell: (row) => (
        <div className="min-w-0">
          {row.user_full_name && <div className="font-medium">{row.user_full_name}</div>}
          {row.user_email && (
            <div className="truncate text-xs text-muted-foreground">{row.user_email}</div>
          )}
        </div>
      ),
    },
    {
      key: 'comment',
      header: 'Comment',
      className: 'min-w-72 whitespace-pre-wrap',
      cell: (row) => row.comment,
    },
    {
      key: 'actions',
      header: '',
      className: 'w-52 text-right',
      cell: (row) => (
        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            disabled={actingId === row.id}
            onClick={() => handleAction(row.id, 'approve')}
          >
            {actingId === row.id ? <Loader2 className="animate-spin" /> : <Check />}
            Approve
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={actingId === row.id}
            onClick={() => handleAction(row.id, 'reject')}
          >
            <X />
            Reject
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Resident Comments"
        description={
          <>
            Review free-form comments residents have submitted about specific cities. Approved
            comments are injected into AI explanation prompts (newest 20 per city) so the model can
            surface recurring themes like “several residents mention…”.
          </>
        }
      />
      <DataTable
        columns={columns}
        rows={pageRows}
        rowKey={(row) => row.id}
        loading={loading}
        emptyMessage="No pending comments"
        minWidth={1000}
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={rows.length}
        onChange={setPage}
        label="comments"
      />
    </div>
  );
}
