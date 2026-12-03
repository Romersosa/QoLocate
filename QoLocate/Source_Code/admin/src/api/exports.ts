import client from './client';

async function downloadCsv(url: string, filename: string) {
  const response = await client.get(url, { responseType: 'blob' });
  const blob = new Blob([response.data], { type: 'text/csv' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function exportUsers() {
  await downloadCsv('/admin/export/users', 'qolocate_users.csv');
}

export async function exportCities() {
  await downloadCsv('/admin/export/cities', 'qolocate_cities_scores.csv');
}
