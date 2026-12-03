import client from './client';

export interface PendingComment {
  id: string;
  user_id: string;
  city_id: string;
  city_name: string | null;
  user_email: string | null;
  user_full_name: string | null;
  comment: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export async function listPendingComments(limit = 100): Promise<PendingComment[]> {
  const { data } = await client.get('/admin/comments/pending', { params: { limit } });
  return data.data;
}

export async function approveComment(id: string): Promise<PendingComment> {
  const { data } = await client.patch(`/admin/comments/${id}/approve`);
  return data.data;
}

export async function rejectComment(id: string): Promise<PendingComment> {
  const { data } = await client.patch(`/admin/comments/${id}/reject`);
  return data.data;
}
