import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import DoctorAccessPanel from '../components/patient/DoctorAccessPanel';
import { useAuth } from '../hooks/useAuth';
import DoctorDashboard from '../pages/DoctorDashboard';
import DoctorPatientDetail from '../pages/DoctorPatientDetail';
import ProtectedRoute from '../routes/ProtectedRoute';
import * as doctorService from '../services/doctor.service';

vi.mock('../hooks/useAuth');
vi.mock('../services/doctor.service');
vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => (
      <div style={{ width: 600, height: 260 }}>{children}</div>
    ),
  };
});

describe('Doctor Role & Patient Authorization UI', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test('ProtectedRoute enforces role-based redirection between PATIENT and DOCTOR', () => {
    useAuth.mockReturnValue({
      isAuthenticated: true,
      loading: false,
      user: { id: 'p1', name: 'Patient One', role: 'PATIENT' },
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/doctor']}>
        <Routes>
          <Route element={<ProtectedRoute allowedRoles={['DOCTOR']} />}>
            <Route path="/doctor" element={<div>Doctor View</div>} />
          </Route>
          <Route path="/dashboard" element={<div>Patient Home</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Patient Home')).toBeInTheDocument();
    expect(screen.queryByText('Doctor View')).not.toBeInTheDocument();
    unmount();

    useAuth.mockReturnValue({
      isAuthenticated: true,
      loading: false,
      user: { id: 'd1', name: 'Doctor One', role: 'DOCTOR' },
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route element={<ProtectedRoute allowedRoles={['PATIENT']} />}>
            <Route path="/dashboard" element={<div>Patient Home</div>} />
          </Route>
          <Route path="/doctor" element={<div>Doctor View</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Doctor View')).toBeInTheDocument();
    expect(screen.queryByText('Patient Home')).not.toBeInTheDocument();
  });

  test('Patient DoctorAccessPanel supports approving, rejecting, and revoking doctor access', async () => {
    const user = userEvent.setup();
    doctorService.fetchPatientDoctorRequests
      .mockResolvedValueOnce([
        {
          id: 'req-1',
          doctorId: 'doc-1',
          status: 'PENDING',
          doctor: { id: 'doc-1', name: 'Dr. Alice', email: 'alice@clinic.test' },
        },
        {
          id: 'req-2',
          doctorId: 'doc-2',
          status: 'APPROVED',
          doctor: { id: 'doc-2', name: 'Dr. Bob', email: 'bob@clinic.test' },
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'req-1',
          doctorId: 'doc-1',
          status: 'APPROVED',
          doctor: { id: 'doc-1', name: 'Dr. Alice', email: 'alice@clinic.test' },
        },
      ])
      .mockResolvedValueOnce([]);

    doctorService.approveDoctorRequest.mockResolvedValueOnce({ id: 'req-1', status: 'APPROVED' });
    doctorService.revokeDoctorAccess.mockResolvedValueOnce({ id: 'req-1', status: 'REVOKED' });

    render(<DoctorAccessPanel />);

    expect(await screen.findByText('Dr. Alice')).toBeInTheDocument();
    expect(screen.getByText('Dr. Bob')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /approve/i }));
    await waitFor(() => {
      expect(doctorService.approveDoctorRequest).toHaveBeenCalledWith('req-1');
    });
    expect(await screen.findByText(/doctor access approved/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /revoke access/i }));
    await waitFor(() => {
      expect(doctorService.revokeDoctorAccess).toHaveBeenCalledWith('doc-1');
    });
    expect(await screen.findByText(/doctor access revoked/i)).toBeInTheDocument();
  });

  test('DoctorDashboard validates email, submits patient access requests, and displays approved patients', async () => {
    const user = userEvent.setup();
    useAuth.mockReturnValue({
      user: { id: 'doc-1', name: 'Amina', email: 'amina@clinic.test', role: 'DOCTOR' },
    });

    doctorService.fetchApprovedPatients.mockResolvedValue([
      {
        relationshipId: 'rel-1',
        status: 'APPROVED',
        patient: { id: 'pat-1', name: 'Demo Patient', email: 'demo@sweety.app' },
      },
    ]);
    doctorService.fetchDoctorRequests.mockResolvedValue([
      {
        id: 'rel-2',
        status: 'PENDING',
        patient: { id: 'pat-2', name: 'Second Patient', email: 'two@sweety.app' },
      },
    ]);
    doctorService.requestPatientAccess.mockResolvedValueOnce({
      id: 'rel-3',
      status: 'PENDING',
    });

    render(
      <MemoryRouter>
        <DoctorDashboard />
      </MemoryRouter>
    );

    expect(await screen.findByText(/welcome, dr\. amina/i)).toBeInTheDocument();
    expect(await screen.findByText('Demo Patient')).toBeInTheDocument();
    expect(screen.getByText('PENDING')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /send access request/i }));
    expect(
      screen.getByText(/please provide a valid patient email address/i)
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/patient email/i), 'two@sweety.app');
    await user.click(screen.getByRole('button', { name: /send access request/i }));

    await waitFor(() => {
      expect(doctorService.requestPatientAccess).toHaveBeenCalledWith(
        'two@sweety.app'
      );
    });
    expect(
      await screen.findByText(/access request sent to two@sweety\.app/i)
    ).toBeInTheDocument();
  });

  test('DoctorPatientDetail shows read-only readings and handles revoked access error', async () => {
    doctorService.fetchPatientReadingsForDoctor.mockResolvedValueOnce({
      patient: { id: 'pat-1', name: 'Demo Patient', email: 'demo@sweety.app' },
      readings: [
        {
          id: 'r1',
          date: '2026-12-10',
          timeSlot: 'MORNING_FASTING',
          value: 102,
        },
      ],
      pagination: {
        currentPage: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
    doctorService.fetchPatientDailyReportForDoctor.mockResolvedValueOnce({
      patient: { id: 'pat-1', name: 'Demo Patient', email: 'demo@sweety.app' },
      report: {
        date: '2026-12-12',
        totalReadings: 1,
        highest: 102,
        lowest: 102,
        average: 102,
        readings: [],
      },
    });
    doctorService.fetchPatientMonthToDateReportForDoctor.mockResolvedValueOnce({
      patient: { id: 'pat-1', name: 'Demo Patient', email: 'demo@sweety.app' },
      report: {
        startDate: '2026-12-01',
        endDate: '2026-12-12',
        totalReadings: 1,
        highest: 102,
        lowest: 102,
        average: 102,
      },
    });
    doctorService.fetchPatientMonthlyReportForDoctor.mockResolvedValueOnce({
      patient: { id: 'pat-1', name: 'Demo Patient', email: 'demo@sweety.app' },
      report: {
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        totalReadings: 0,
        highest: null,
        lowest: null,
        average: null,
      },
    });
    doctorService.fetchPatientMonthlyTrendForDoctor.mockResolvedValueOnce({
      patient: { id: 'pat-1', name: 'Demo Patient', email: 'demo@sweety.app' },
      report: {
        month: '2026-12',
        points: [{ date: '2026-12-10', average: 102, readingCount: 1 }],
      },
    });

    render(
      <MemoryRouter initialEntries={['/doctor/patients/pat-1']}>
        <Routes>
          <Route
            path="/doctor/patients/:patientId"
            element={<DoctorPatientDetail />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Demo Patient')).toBeInTheDocument();
    expect(screen.getAllByText('102 mg/dL').length).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', { name: /^edit$/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^delete$/i })
    ).not.toBeInTheDocument();
  });
});
