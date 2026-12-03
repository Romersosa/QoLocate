import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Download, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import DataTable, { type Column } from '@/components/common/DataTable';
import PageHeader from '@/components/common/PageHeader';
import Pagination from '@/components/common/Pagination';
import ToneBadge from '@/components/common/ToneBadge';
import { listUsers, updateUser } from '@/api/users';
import { exportUsers } from '@/api/exports';
import type { User } from '@/types';

const PAGE_SIZE = 20;

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchUsers = async (p = page, s = search) => {
    setLoading(true);
    try {
      const data = await listUsers(p, PAGE_SIZE, s);
      setUsers(data.users);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [page]);

  const handleSearch = () => {
    setPage(1);
    fetchUsers(1, search);
  };

  const toggleActive = async (userId: string, currentlyActive: boolean) => {
    await updateUser(userId, { is_active: !currentlyActive });
    toast.success(`User ${currentlyActive ? 'deactivated' : 'activated'}`);
    fetchUsers();
  };

  // Admins never delete accounts: users delete their own from the app.
  const toggleRestricted = async (userId: string, currentlyRestricted: boolean) => {
    await updateUser(userId, { is_restricted: !currentlyRestricted });
    toast.success(`User ${currentlyRestricted ? 'unrestricted' : 'restricted from posting comments'}`);
    fetchUsers();
  };

  const columns: Column<User>[] = [
    {
      key: 'email',
      header: 'Email',
      cell: (user) => (
        <button
          type="button"
          className="font-medium text-primary hover:underline"
          onClick={() => navigate(`/users/${user.id}`)}
        >
          {user.email}
        </button>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      className: 'w-24',
      cell: (user) => (
        <ToneBadge tone={user.role === 'admin' ? 'red' : 'blue'}>{user.role}</ToneBadge>
      ),
    },
    {
      key: 'is_verified',
      header: 'Verified',
      className: 'w-24',
      cell: (user) => (
        <ToneBadge tone={user.is_verified ? 'green' : 'orange'}>
          {user.is_verified ? 'Yes' : 'No'}
        </ToneBadge>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      className: 'w-32',
      cell: (user) => (
        <div className="flex flex-wrap gap-1">
          <ToneBadge tone={user.is_active ? 'green' : 'gray'}>
            {user.is_active ? 'Active' : 'Deactivated'}
          </ToneBadge>
          {user.is_restricted && <ToneBadge tone="amber">Restricted</ToneBadge>}
        </div>
      ),
    },
    {
      key: 'created_at',
      header: 'Created',
      className: 'w-32',
      cell: (user) => new Date(user.created_at).toLocaleDateString(),
    },
    {
      key: 'actions',
      header: '',
      className: 'w-48 text-right',
      cell: (user) => (
        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            variant={user.is_active ? 'outline' : 'secondary'}
            className={user.is_active ? 'text-destructive hover:text-destructive' : undefined}
            onClick={() => toggleActive(user.id, user.is_active)}
          >
            {user.is_active ? 'Deactivate' : 'Activate'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => toggleRestricted(user.id, !!user.is_restricted)}
          >
            {user.is_restricted ? 'Unrestrict' : 'Restrict'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="User Management"
        actions={
          <Button
            variant="outline"
            onClick={() => exportUsers().then(() => toast.success('Users exported'))}
          >
            <Download />
            Export CSV
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSearch();
            }}
            className="pl-9"
          />
        </div>
        <Button onClick={handleSearch}>Search</Button>
      </div>

      <DataTable
        columns={columns}
        rows={users}
        rowKey={(user) => user.id}
        loading={loading}
        emptyMessage="No users found"
        minWidth={900}
      />
      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        onChange={setPage}
        label="users"
      />
    </div>
  );
}
