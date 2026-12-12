import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import DailyGlucoseChart from '../components/reports/DailyGlucoseChart';
import MonthlyGlucoseChart from '../components/reports/MonthlyGlucoseChart';
import {
  transformDailyChartData,
  transformMonthlyChartData,
} from '../utils/charts';

vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => (
      <div style={{ width: 600, height: 260 }}>{children}</div>
    ),
  };
});

describe('Chart Data Transformations', () => {
  test('transformDailyChartData includes only available readings without inventing missing slots', () => {
    const transformed = transformDailyChartData([
      { date: '2026-12-10', timeSlot: 'MORNING_FASTING', value: 96 },
      { date: '2026-12-10', timeSlot: 'AFTER_DINNER', value: 142 },
    ]);

    expect(transformed).toEqual([
      {
        date: '2026-12-10',
        timeSlot: 'MORNING_FASTING',
        slotLabel: 'Morning Fasting',
        value: 96,
      },
      {
        date: '2026-12-10',
        timeSlot: 'AFTER_DINNER',
        slotLabel: 'After Dinner',
        value: 142,
      },
    ]);
    expect(transformDailyChartData([])).toEqual([]);
  });

  test('transformMonthlyChartData maps only existing date points without fake gap entries', () => {
    const transformed = transformMonthlyChartData([
      { date: '2026-12-01', average: 102.5, readingCount: 2 },
      { date: '2026-12-10', average: 128, readingCount: 3 },
    ]);

    expect(transformed).toEqual([
      { date: '2026-12-01', shortDate: '12-01', average: 102.5, readingCount: 2 },
      { date: '2026-12-10', shortDate: '12-10', average: 128, readingCount: 3 },
    ]);
    expect(transformMonthlyChartData([])).toEqual([]);
  });
});

describe('DailyGlucoseChart', () => {
  test('renders loading, error, and empty states', () => {
    const { rerender } = render(
      <DailyGlucoseChart selectedDate="2026-12-10" loading={true} />
    );
    expect(screen.getByText(/loading daily chart/i)).toBeInTheDocument();

    rerender(
      <DailyGlucoseChart
        selectedDate="2026-12-10"
        error="Failed to fetch daily chart"
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      /failed to fetch daily chart/i
    );

    rerender(
      <DailyGlucoseChart selectedDate="2026-12-10" readings={[]} />
    );
    expect(
      screen.getByText(/no readings recorded for 2026-12-10/i)
    ).toBeInTheDocument();
  });

  test('renders chart when available readings exist (with missing slots)', () => {
    const { container } = render(
      <DailyGlucoseChart
        selectedDate="2026-12-10"
        readings={[
          { date: '2026-12-10', timeSlot: 'MORNING_FASTING', value: 98 },
          { date: '2026-12-10', timeSlot: 'AFTER_LUNCH', value: 134 },
        ]}
      />
    );

    expect(screen.getByText(/daily glucose trend/i)).toBeInTheDocument();
    expect(container.querySelector('.recharts-wrapper')).toBeInTheDocument();
  });
});

describe('MonthlyGlucoseChart', () => {
  test('renders loading, error, empty states, and month selection change', () => {
    const onMonthChange = vi.fn();
    const { rerender } = render(
      <MonthlyGlucoseChart
        selectedMonth="2026-12"
        maxMonth="2026-12"
        onMonthChange={onMonthChange}
        loading={true}
      />
    );
    expect(screen.getByText(/loading monthly chart/i)).toBeInTheDocument();

    rerender(
      <MonthlyGlucoseChart
        selectedMonth="2026-12"
        maxMonth="2026-12"
        onMonthChange={onMonthChange}
        error="Trend load failed"
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/trend load failed/i);

    rerender(
      <MonthlyGlucoseChart
        selectedMonth="2026-11"
        maxMonth="2026-12"
        onMonthChange={onMonthChange}
        points={[]}
      />
    );
    expect(
      screen.getByText(/no readings recorded for 2026-11/i)
    ).toBeInTheDocument();

    const monthInput = screen.getByLabelText(/month:/i);
    fireEvent.change(monthInput, { target: { value: '2026-10' } });
    expect(onMonthChange).toHaveBeenCalledWith('2026-10');
  });
});
