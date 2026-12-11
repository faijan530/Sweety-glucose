import api from './api';

export async function fetchReadings(params = {}) {
  const response = await api.get('/readings', { params });
  return response.data.data.readings;
}

export async function fetchReadingById(id) {
  const response = await api.get(`/readings/${id}`);
  return response.data.data.reading;
}

export async function createReading(payload) {
  const response = await api.post('/readings', payload);
  return response.data.data.reading;
}

export async function updateReading(id, payload) {
  const response = await api.put(`/readings/${id}`, payload);
  return response.data.data.reading;
}

export async function deleteReading(id) {
  const response = await api.delete(`/readings/${id}`);
  return response.data;
}
