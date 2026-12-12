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

  test('creates, updates, and deletes a reading through Readings page', async () => {
    const user = userEvent.setup();

    readingService.fetchReadings
      .mockResolvedValueOnce({
        readings: [
          {
            id: 'r-10',
            date: '2026-12-10',
            timeSlot: 'MORNING_FASTING',
            value: 95,
          },
        ],
        pagination: {
          currentPage: 1,
          limit: 20,
          totalItems: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      })
      .mockResolvedValueOnce({
        readings: [
          {
            id: 'r-10',
            date: '2026-12-10',
            timeSlot: 'MORNING_FASTING',
            value: 95,
          },
          {
            id: 'r-11',
            date: '2026-12-10',
            timeSlot: 'AFTER_LUNCH',
            value: 138,
          },
        ],
        pagination: {
          currentPage: 1,
          limit: 20,
          totalItems: 2,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      })
      .mockResolvedValueOnce({
        readings: [
          {
            id: 'r-10',
            date: '2026-12-10',
            timeSlot: 'MORNING_FASTING',
            value: 102,
          },
          {
            id: 'r-11',
            date: '2026-12-10',
            timeSlot: 'AFTER_LUNCH',
            value: 138,
          },
        ],
        pagination: {
          currentPage: 1,
          limit: 20,
          totalItems: 2,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      })
      .mockResolvedValueOnce({
        readings: [
          {
            id: 'r-11',
            date: '2026-12-10',
            timeSlot: 'AFTER_LUNCH',
            value: 138,
          },
        ],
        pagination: {
          currentPage: 1,
          limit: 20,
          totalItems: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      });

    readingService.createReading.mockResolvedValueOnce({
      id: 'r-11',
      date: '2026-12-10',
      timeSlot: 'AFTER_LUNCH',
      value: 138,
    });
    readingService.fetchReadingById.mockResolvedValueOnce({
      id: 'r-10',
      date: '2026-12-10',
      timeSlot: 'MORNING_FASTING',
      value: 95,
    });
    readingService.updateReading.mockResolvedValueOnce({
      id: 'r-10',
      date: '2026-12-10',
      timeSlot: 'MORNING_FASTING',
      value: 102,
    });
    readingService.deleteReading.mockResolvedValueOnce({ success: true });

    render(<Readings />);

    expect((await screen.findAllByText('95 mg/dL')).length).toBeGreaterThan(0);

    // Create reading
    const dateInput = screen.getByLabelText(/^date$/i);
    fireEvent.change(dateInput, { target: { value: '2026-12-10' } });
    await user.selectOptions(
      screen.getByLabelText(/time slot/i),
      'AFTER_LUNCH'
    );
    await user.type(screen.getByLabelText(/glucose value/i), '138');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    await waitFor(() => {
      expect(readingService.createReading).toHaveBeenCalledWith({
        date: '2026-12-10',
        timeSlot: 'AFTER_LUNCH',
        value: 138,
      });
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /reading added successfully/i
    );

    // Update first reading
    const editButtons = await screen.findAllByRole('button', { name: /^edit$/i });
    await user.click(editButtons[0]);

    await waitFor(() => {
      expect(readingService.fetchReadingById).toHaveBeenCalledWith('r-10');
    });
    const updateButton = await screen.findByRole('button', {
      name: /update reading/i,
    });
    const valueInput = screen.getByLabelText(/glucose value/i);
    await user.clear(valueInput);
    await user.type(valueInput, '102');
    await user.click(updateButton);

    await waitFor(() => {
      expect(readingService.updateReading).toHaveBeenCalledWith('r-10', {
        date: '2026-12-10',
        timeSlot: 'MORNING_FASTING',
        value: 102,
      });
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /reading updated successfully/i
    );

    // Delete first reading
    const deleteButtons = await screen.findAllByRole('button', {
      name: /^delete$/i,
    });
    await user.click(deleteButtons[0]);
    await user.click(screen.getByRole('button', { name: /^confirm$/i }));

    await waitFor(() => {
      expect(readingService.deleteReading).toHaveBeenCalledWith('r-10');
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /reading deleted successfully/i
    );
  });
});
