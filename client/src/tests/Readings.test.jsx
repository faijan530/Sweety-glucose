import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import Readings from '../pages/Readings';
import * as readingService from '../services/reading.service';

vi.mock('../services/reading.service');

describe('Readings Page Pagination & States', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test('loads page 1, navigates to page 2, and resets to page 1 when date filter changes', async () => {
    const user = userEvent.setup();

    readingService.fetchReadings
      .mockResolvedValueOnce({
        readings: [
          {
            id: '1',
            date: '2026-12-10',
            timeSlot: 'MORNING_FASTING',
            value: 98,
          },
        ],
        pagination: {
          currentPage: 1,
          limit: 20,
          totalItems: 25,
          totalPages: 2,
          hasNextPage: true,
          hasPreviousPage: false,
        },
      })
      .mockResolvedValueOnce({
        readings: [
          {
            id: '2',
            date: '2026-12-01',
            timeSlot: 'AFTER_DINNER',
            value: 144,
          },
        ],
        pagination: {
          currentPage: 2,
          limit: 20,
          totalItems: 25,
          totalPages: 2,
          hasNextPage: false,
          hasPreviousPage: true,
        },
      })
      .mockResolvedValueOnce({
        readings: [],
        pagination: {
          currentPage: 1,
          limit: 20,
          totalItems: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });

    render(<Readings />);

    const nextButton = await screen.findByRole('button', { name: /next/i });
    expect(readingService.fetchReadings).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
    });

    await user.click(nextButton);

    await waitFor(() => {
      expect(readingService.fetchReadings).toHaveBeenCalledWith({
        page: 2,
        limit: 20,
      });
    });
    const matches = await screen.findAllByText('2026-12-01');
    expect(matches.length).toBeGreaterThan(0);

    const filterInput = screen.getByLabelText(/filter:/i);
    fireEvent.change(filterInput, { target: { value: '2026-12-05' } });

    await waitFor(() => {
      expect(readingService.fetchReadings).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        date: '2026-12-05',
      });
    });

    expect(
      await screen.findByText(/no glucose readings found/i)
    ).toBeInTheDocument();
  });

  test('renders error banner when loading readings fails', async () => {
    readingService.fetchReadings.mockRejectedValueOnce(
      new Error('Network unavailable')
    );

    render(<Readings />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/network unavailable/i);
  });
});
