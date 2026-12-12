import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import ReadingForm from '../components/readings/ReadingForm';

describe('ReadingForm', () => {
  test('shows validation error when glucose value is missing', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<ReadingForm defaultDate="2026-12-10" onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /add reading/i }));

    expect(screen.getByText(/glucose value is required/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('rejects out-of-range and decimal glucose values', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<ReadingForm defaultDate="2026-12-10" onSubmit={onSubmit} />);

    const valueInput = screen.getByLabelText(/glucose value/i);
    const submitBtn = screen.getByRole('button', { name: /add reading/i });

    await user.type(valueInput, '39');
    await user.click(submitBtn);
    expect(
      screen.getByText(/must be between 40 and 600 mg\/dL/i)
    ).toBeInTheDocument();

    await user.clear(valueInput);
    await user.type(valueInput, '601');
    await user.click(submitBtn);
    expect(
      screen.getByText(/must be between 40 and 600 mg\/dL/i)
    ).toBeInTheDocument();

    await user.clear(valueInput);
    await user.type(valueInput, '120.5');
    await user.click(submitBtn);
    expect(screen.getByText(/must be a whole number/i)).toBeInTheDocument();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('rejects future dates', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<ReadingForm defaultDate="2026-12-10" onSubmit={onSubmit} />);

    const dateInput = screen.getByLabelText(/^date$/i);
    await user.clear(dateInput);
    await user.type(dateInput, '2099-01-01');
    await user.type(screen.getByLabelText(/glucose value/i), '110');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    expect(
      screen.getByText(/future dates are not allowed/i)
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('submits valid reading and clears value field on success', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(true);

    render(<ReadingForm defaultDate="2026-12-10" onSubmit={onSubmit} />);

    await user.selectOptions(
      screen.getByLabelText(/time slot/i),
      'AFTER_LUNCH'
    );
    const valueInput = screen.getByLabelText(/glucose value/i);
    await user.type(valueInput, '132');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      date: '2026-12-10',
      timeSlot: 'AFTER_LUNCH',
      value: 132,
    });
    expect(valueInput).toHaveValue(null);
  });

  test('supports edit mode prefill, update submit, and cancel', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(true);
    const onCancel = vi.fn();

    render(
      <ReadingForm
        initialData={{
          id: 'r-1',
          date: '2026-12-09',
          timeSlot: 'AFTER_DINNER',
          value: 145,
        }}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
    );

    expect(screen.getByText(/edit glucose reading/i)).toBeInTheDocument();
    const valueInput = screen.getByLabelText(/glucose value/i);
    expect(valueInput).toHaveValue(145);

    await user.clear(valueInput);
    await user.type(valueInput, '128');
    await user.click(screen.getByRole('button', { name: /update reading/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      date: '2026-12-09',
      timeSlot: 'AFTER_DINNER',
      value: 128,
    });

    await user.click(screen.getByRole('button', { name: /cancel edit/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('displays API error and disables submit while submitting', () => {
    render(
      <ReadingForm
        defaultDate="2026-12-10"
        onSubmit={vi.fn()}
        submitting={true}
        apiError="A reading for this date and time slot already exists"
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      /already exists/i
    );
    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled();
  });
});
