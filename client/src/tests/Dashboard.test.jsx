import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useAuth } from '../hooks/useAuth';
import Dashboard from '../pages/Dashboard';
import * as doctorService from '../services/doctor.service';
import * as reportService from '../services/report.service';

vi.mock('../hooks/useAuth');
vi.mock('../services/doctor.service');
vi.mock('../services/report.service');
vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => (
      <div style={{ width: 600, height: 260 }}>{children}</div>
    ),
  };
});

describe('Dashboard Integration & Date/Month Selection', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    doctorService.fetchPatientDoctorRequests.mockResolvedValue([]);
    useAuth.mockReturnValue({
      user: {
        id: 'u1',
        name: 'Demo Patient',
        email: 'demo@sweety.app',
        role: 'PATIENT',
      },
    });
  });

  test('loads daily summary and monthly trend and updates when date or month changes', async () => {
    reportService.fetchDailyReport
      .mockResolvedValueOnce({
        date: '2026-12-12',
        totalReadings: 2,
        highest: 140,
        lowest: 95,
        average: 117.5,
        readings: [
          {
            id: 'r1',
            date: '2026-12-12',
            timeSlot: 'MORNING_FASTING',
            value: 95,
          },
          {
            id: 'r2',
            date: '2026-12-12',
            timeSlot: 'AFTER_LUNCH',
            value: 140,
          },
        ],
      })
      .mockResolvedValueOnce({
        date: '2026-12-05',
        totalReadings: 0,
        highest: null,
        lowest: null,
        average: null,
        readings: [],
      });

    reportService.fetchMonthlyTrend
      .mockResolvedValueOnce({
        month: '2026-12',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        points: [{ date: '2026-12-12', average: 117.5, readingCount: 2 }],
      })
      .mockResolvedValueOnce({
        month: '2026-11',
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        points: [{ date: '2026-11-15', average: 110, readingCount: 1 }],
      });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/welcome, demo patient/i)
    ).toBeInTheDocument();
    expect(await screen.findByText('117.5 mg/dL')).toBeInTheDocument();
    expect(screen.getByText(/daily glucose trend/i)).toBeInTheDocument();
    expect(screen.getByText(/monthly glucose trend/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/select date/i), {
      target: { value: '2026-12-05' },
    });

    await waitFor(() => {
      expect(reportService.fetchDailyReport).toHaveBeenCalledWith('2026-12-05');
    });
    expect(
      await screen.findByText(/no readings recorded for 2026-12-05/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/month:/i), {
      target: { value: '2026-11' },
    });

    await waitFor(() => {
      expect(reportService.fetchMonthlyTrend).toHaveBeenCalledWith('2026-11');
    });
  });

  test('displays error states when daily or monthly trend API calls fail', async () => {
    reportService.fetchDailyReport.mockRejectedValueOnce(
      new Error('Daily API error')
    );
    reportService.fetchMonthlyTrend.mockRejectedValueOnce(
      new Error('Monthly API error')
    );

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    const alerts = await screen.findAllByRole('alert');
    expect(alerts.map((el) => el.textContent).join(' ')).toMatch(
      /daily api error/i
    );
    expect(alerts.map((el) => el.textContent).join(' ')).toMatch(
      /monthly api error/i
    );
  });
});
