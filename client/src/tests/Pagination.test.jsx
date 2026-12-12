import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import Pagination from '../components/common/Pagination';

describe('Pagination', () => {
  test('renders nothing when totalItems is 0 or pagination is null', () => {
    const { container, rerender } = render(
      <Pagination pagination={null} onPageChange={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();

    rerender(
      <Pagination
        pagination={{
          currentPage: 1,
          limit: 20,
          totalItems: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        }}
        onPageChange={vi.fn()}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });

  test('displays page info and triggers Previous/Next callbacks', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();

    render(
      <Pagination
        pagination={{
          currentPage: 2,
          limit: 20,
          totalItems: 45,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: true,
        }}
        onPageChange={onPageChange}
      />
    );

    expect(screen.getByText(/45 readings/i)).toBeInTheDocument();
    const prevBtn = screen.getByRole('button', { name: /previous/i });
    const nextBtn = screen.getByRole('button', { name: /next/i });

    expect(prevBtn).toBeEnabled();
    expect(nextBtn).toBeEnabled();

    await user.click(prevBtn);
    expect(onPageChange).toHaveBeenCalledWith(1);

    await user.click(nextBtn);
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  test('disables navigation buttons according to page bounds and disabled prop', () => {
    const { rerender } = render(
      <Pagination
        pagination={{
          currentPage: 1,
          limit: 20,
          totalItems: 25,
          totalPages: 2,
          hasNextPage: true,
          hasPreviousPage: false,
        }}
        onPageChange={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /next/i })).toBeEnabled();

    rerender(
      <Pagination
        pagination={{
          currentPage: 2,
          limit: 20,
          totalItems: 25,
          totalPages: 2,
          hasNextPage: false,
          hasPreviousPage: true,
        }}
        onPageChange={vi.fn()}
        disabled={true}
      />
    );

    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled();
  });
});
