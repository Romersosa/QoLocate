import client from './client';

export interface ActivityLog {
  id: string;
  admin_id: string;
  admin_email: string;
  action: string;
  target_type: string;
  target_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface PaginatedLogs {
  logs: ActivityLog[];
  total: number;
  page: number;
  per_page: number;
}

export async function getActivityLogs(page = 1, perPage = 30): Promise<PaginatedLogs> {
  const { data } = await client.get('/admin/activity-logs', {
    params: { page, per_page: perPage },
  });
  return data;
}
