import api from './api';

export async function fetchDailyReport(date) {
  const response = await api.get('/reports/daily', { params: { date } });
  return response.data.data.report;
}

export async function fetchMonthToDateReport(date) {
  const response = await api.get('/reports/month-to-date', { params: { date } });
  return response.data.data.report;
}

export async function fetchMonthlyReport(date) {
  const response = await api.get('/reports/monthly', { params: { date } });
  return response.data.data.report;
}

export async function fetchMonthlyTrend(month) {
  const response = await api.get('/reports/monthly-trend', {
    params: { month },
  });
  return response.data.data.report;
}

export async function requestMonthlyExport(month) {
  const response = await api.post('/exports/monthly', { month });
  return response.data.data;
}

export async function fetchExportStatus(jobId) {
  const response = await api.get(`/exports/${jobId}/status`);
  return response.data.data;
}

export async function downloadExportCsv(jobId, month) {
  const response = await api.get(`/exports/${jobId}/download`, {
    responseType: 'blob',
  });
  const blobUrl = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `sweety-glucose-${month}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
}
