import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useAuth } from '../hooks/useAuth';
import Login from '../pages/Login';
import Register from '../pages/Register';
import ProtectedRoute from '../routes/ProtectedRoute';

vi.mock('../hooks/useAuth');

describe('Authentication UI & ProtectedRoute', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test('renders registration form and validates required, email, and password length fields', async () => {
    const user = userEvent.setup();
    const registerMock = vi.fn();
    useAuth.mockReturnValue({
      isAuthenticated: false,
      register: registerMock,
    });

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Register />
      </MemoryRouter>
    );

    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /create account/i })
    ).toBeInTheDocument();

    // Empty submit triggers required errors
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(
      screen.getByText(/name must be at least 2 characters/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/please provide a valid email address/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/password must be at least 8 characters/i)
    ).toBeInTheDocument();

    // Invalid email + short password validation
    await user.type(screen.getByLabelText(/full name/i), 'Test Patient');
    await user.type(screen.getByLabelText(/email address/i), 'invalid-email');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      screen.getByText(/please provide a valid email address/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/password must be at least 8 characters/i)
    ).toBeInTheDocument();
    expect(registerMock).not.toHaveBeenCalled();
  });

  test('submits valid registration and redirects to dashboard', async () => {
    const user = userEvent.setup();
    const registerMock = vi.fn().mockResolvedValueOnce({
      id: 'u-1',
      name: 'Test Patient',
      email: 'patient@example.test',
    });
    useAuth.mockReturnValue({
      isAuthenticated: false,
      register: registerMock,
    });

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<div>Dashboard View</div>} />
        </Routes>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), '  Test Patient  ');
    await user.type(
      screen.getByLabelText(/email address/i),
      'patient@example.test'
    );
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(registerMock).toHaveBeenCalledWith({
        name: 'Test Patient',
        email: 'patient@example.test',
        password: 'StrongPass123',
      });
    });
    expect(await screen.findByText('Dashboard View')).toBeInTheDocument();
  });

  test('renders login form, shows API error on invalid login, and logs in successfully', async () => {
    const user = userEvent.setup();
    const loginMock = vi
      .fn()
      .mockRejectedValueOnce({
        response: { data: { message: 'Invalid email or password' } },
      })
      .mockResolvedValueOnce({
        id: 'u-1',
        name: 'Test Patient',
        email: 'patient@example.test',
      });

    useAuth.mockReturnValue({
      isAuthenticated: false,
      login: loginMock,
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<div>Dashboard View</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /sign in/i })
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/email address/i),
      'patient@example.test'
    );
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /invalid email or password/i
    );

    const passwordInput = screen.getByLabelText(/^password$/i);
    await user.clear(passwordInput);
    await user.type(passwordInput, 'CorrectPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenLastCalledWith({
        email: 'patient@example.test',
        password: 'CorrectPass123',
      });
    });
    expect(await screen.findByText('Dashboard View')).toBeInTheDocument();
  });

  test('redirects unauthenticated users on ProtectedRoute and allows authenticated users', () => {
    useAuth.mockReturnValue({
      isAuthenticated: false,
      loading: true,
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/readings']}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/readings" element={<div>Private Readings</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText(/checking session/i)).toBeInTheDocument();
    unmount();

    useAuth.mockReturnValue({
      isAuthenticated: false,
      loading: false,
    });

    const unauthRender = render(
      <MemoryRouter initialEntries={['/readings']}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/readings" element={<div>Private Readings</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Private Readings')).not.toBeInTheDocument();
    unauthRender.unmount();

    useAuth.mockReturnValue({
      isAuthenticated: true,
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={['/readings']}>
        <Routes>
          <Route path="/login" element={<div>Login Page</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/readings" element={<div>Private Readings</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Private Readings')).toBeInTheDocument();
  });
});
