import api from './api';

export async function requestPatientAccess(patientEmail) {
  const response = await api.post('/doctor/patient-requests', { patientEmail });
  return response.data.data.request;
}

export async function fetchDoctorRequests(status) {
  const response = await api.get('/doctor/patient-requests', {
    params: status ? { status } : undefined,
  });
  return response.data.data.requests;
}

export async function fetchApprovedPatients() {
  const response = await api.get('/doctor/patients');
  return response.data.data.patients;
}

export async function fetchPatientReadingsForDoctor(patientId, params = {}) {
  const response = await api.get(`/doctor/patients/${patientId}/readings`, {
    params,
  });
  return response.data.data;
}

export async function fetchPatientDailyReportForDoctor(patientId, date) {
  const response = await api.get(`/doctor/patients/${patientId}/reports/daily`, {
    params: { date },
  });
  return response.data.data;
}

export async function fetchPatientMonthToDateReportForDoctor(patientId, date) {
  const response = await api.get(
    `/doctor/patients/${patientId}/reports/month-to-date`,
    { params: { date } }
  );
  return response.data.data;
}

export async function fetchPatientMonthlyReportForDoctor(patientId, date) {
  const response = await api.get(
    `/doctor/patients/${patientId}/reports/monthly`,
    { params: { date } }
  );
  return response.data.data;
}

export async function fetchPatientMonthlyTrendForDoctor(patientId, month) {
  const response = await api.get(
    `/doctor/patients/${patientId}/reports/monthly-trend`,
    { params: { month } }
  );
  return response.data.data;
}

export async function fetchPatientDoctorRequests(status) {
  const response = await api.get('/patient/doctor-requests', {
    params: status ? { status } : undefined,
  });
  return response.data.data.requests;
}

export async function approveDoctorRequest(requestId) {
  const response = await api.patch(`/patient/doctor-requests/${requestId}/approve`);
  return response.data.data.request;
}

export async function rejectDoctorRequest(requestId) {
  const response = await api.patch(`/patient/doctor-requests/${requestId}/reject`);
  return response.data.data.request;
}

export async function revokeDoctorAccess(doctorId) {
  const response = await api.patch(`/patient/doctors/${doctorId}/revoke`);
  return response.data.data.request;
}
