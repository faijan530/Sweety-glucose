import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import Reports from '../pages/Reports';
import * as reportService from '../services/report.service';

vi.mock('../services/report.service');

describe('Reports Page', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test('renders loading state and displays daily, month-to-date, and previous-month reports', async () => {
    reportService.fetchDailyReport.mockResolvedValueOnce({
      date: '2026-12-12',
      totalReadings: 2,
      highest: 148,
      lowest: 96,
      average: 122,
      readings: [
        {
          id: 'r1',
          date: '2026-12-12',
          timeSlot: 'MORNING_FASTING',
          value: 96,
        },
        {
          id: 'r2',
          date: '2026-12-12',
          timeSlot: 'AFTER_LUNCH',
          value: 148,
        },
      ],
    });
    reportService.fetchMonthToDateReport.mockResolvedValueOnce({
      startDate: '2026-12-01',
      endDate: '2026-12-12',
      totalReadings: 6,
      highest: 165,
      lowest: 90,
      average: 126.5,
    });
    reportService.fetchMonthlyReport.mockResolvedValueOnce({
      year: 2026,
      month: 11,
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      totalReadings: 14,
      highest: 180,
      lowest: 88,
      average: 131.2,
    });

    render(<Reports />);

    expect(screen.getByText(/loading reports/i)).toBeInTheDocument();

    expect(await screen.findByText('Daily Report')).toBeInTheDocument();
    expect(screen.getByText('Month-to-Date Report')).toBeInTheDocument();
    expect(screen.getByText('Previous Month Report')).toBeInTheDocument();
    expect(screen.getByText('122 mg/dL')).toBeInTheDocument();
    expect(screen.getByText('126.5 mg/dL')).toBeInTheDocument();
    expect(screen.getByText('131.2 mg/dL')).toBeInTheDocument();
    expect(screen.getByText(/november 2026/i)).toBeInTheDocument();
    expect(screen.getByText('Morning Fasting')).toBeInTheDocument();
    expect(screen.getByText('After Lunch')).toBeInTheDocument();
  });

  test('renders empty report states when no readings exist', async () => {
    reportService.fetchDailyReport.mockResolvedValueOnce({
      date: '2026-12-12',
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
      readings: [],
    });
    reportService.fetchMonthToDateReport.mockResolvedValueOnce({
      startDate: '2026-12-01',
      endDate: '2026-12-12',
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
    });
    reportService.fetchMonthlyReport.mockResolvedValueOnce({
      year: 2026,
      month: 11,
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
    });

    render(<Reports />);

    const emptyNotices = await screen.findAllByText(
      /no readings recorded for this period/i
    );
    expect(emptyNotices).toHaveLength(3);
    expect(
      screen.getByText(/no individual readings recorded for this date/i)
    ).toBeInTheDocument();
  });

  test('reloads reports on date change and displays error state when API fails', async () => {
    reportService.fetchDailyReport
      .mockResolvedValueOnce({
        date: '2026-12-12',
        totalReadings: 0,
        highest: null,
        lowest: null,
        average: null,
        readings: [],
      })
      .mockRejectedValueOnce(new Error('Reports service error'));
    reportService.fetchMonthToDateReport
      .mockResolvedValueOnce({
        startDate: '2026-12-01',
        endDate: '2026-12-12',
        totalReadings: 0,
        highest: null,
        lowest: null,
        average: null,
      })
      .mockRejectedValueOnce(new Error('Reports service error'));
    reportService.fetchMonthlyReport
      .mockResolvedValueOnce({
        year: 2026,
        month: 11,
        startDate: '2026-11-01',
        endDate: '2026-11-30',
        totalReadings: 0,
        highest: null,
        lowest: null,
        average: null,
      })
      .mockRejectedValueOnce(new Error('Reports service error'));

    render(<Reports />);
    await screen.findByText('Daily Report');

    fireEvent.change(screen.getByLabelText(/reference date:/i), {
      target: { value: '2026-11-20' },
    });

    await waitFor(() => {
      expect(reportService.fetchDailyReport).toHaveBeenCalledWith('2026-11-20');
      expect(reportService.fetchMonthToDateReport).toHaveBeenCalledWith(
        '2026-11-20'
      );
      expect(reportService.fetchMonthlyReport).toHaveBeenCalledWith(
        '2026-11-20'
      );
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /reports service error/i
    );
  });

  test('triggers monthly CSV export, polls status to completed, and downloads CSV', async () => {
    const user = userEvent.setup();

    reportService.fetchDailyReport.mockResolvedValueOnce({
      date: '2026-12-12',
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
      readings: [],
    });
    reportService.fetchMonthToDateReport.mockResolvedValueOnce({
      startDate: '2026-12-01',
      endDate: '2026-12-12',
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
    });
    reportService.fetchMonthlyReport.mockResolvedValueOnce({
      year: 2026,
      month: 11,
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      totalReadings: 0,
      highest: null,
      lowest: null,
      average: null,
    });

    reportService.requestMonthlyExport.mockResolvedValueOnce({
      jobId: 'job-99',
      status: 'queued',
      month: '2026-12',
    });
    reportService.fetchExportStatus.mockResolvedValueOnce({
      jobId: 'job-99',
      status: 'completed',
      month: '2026-12',
      rowCount: 4,
    });
    reportService.downloadExportCsv.mockResolvedValueOnce();

    render(<Reports />);
    await screen.findByText('Daily Report');

    await user.click(
      screen.getByRole('button', { name: /export monthly csv/i })
    );

    expect(reportService.requestMonthlyExport).toHaveBeenCalledWith('2026-12');
    expect(await screen.findByText(/queued/i)).toBeInTheDocument();

    const downloadBtn = await screen.findByRole(
      'button',
      { name: /download csv/i },
      { timeout: 3000 }
    );
    expect(screen.getByText(/completed/i)).toBeInTheDocument();
    expect(screen.getByText(/4 readings/i)).toBeInTheDocument();

    await user.click(downloadBtn);
    expect(reportService.downloadExportCsv).toHaveBeenCalledWith(
      'job-99',
      '2026-12'
    );
  });
});
