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
