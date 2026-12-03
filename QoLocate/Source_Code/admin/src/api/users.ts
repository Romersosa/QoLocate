import client from './client';
import type { PaginatedUsers, UserDetail } from '../types';

export async function listUsers(page = 1, perPage = 20, search = ''): Promise<PaginatedUsers> {
  const { data } = await client.get('/admin/users', {
    params: { page, per_page: perPage, search: search || undefined },
  });
  return data;
}

export async function getUser(userId: string): Promise<UserDetail> {
  const { data } = await client.get(`/admin/users/${userId}`);
  return data;
}

export async function updateUser(userId: string, updates: Record<string, unknown>) {
  const { data } = await client.patch(`/admin/users/${userId}`, updates);
  return data;
}

