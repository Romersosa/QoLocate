import client from './client';

export async function login(email: string, password: string) {
  const { data } = await client.post('/auth/login', { email, password });
  // Response is wrapped in ApiResponse: { data: { user, token }, success, message }
  return data.data;
}

export async function getMe() {
  const { data } = await client.get('/auth/me');
  // Response is wrapped in ApiResponse: { data: { id, email, role, ... }, success }
  return data.data;
}
