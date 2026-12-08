import { describe, test, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthContext } from '../AuthContext.jsx';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import Pagination from '../components/Pagination.jsx';
import Login from '../pages/Login.jsx';

afterEach(cleanup);

function renderGuarded(user, roles) {
  return render(
    <AuthContext.Provider value={{ user, loading: false }}>
      <MemoryRouter initialEntries={['/secret']}>
        <Routes>
          <Route path="/login" element={<p>login page</p>} />
          <Route element={<ProtectedRoute roles={roles} />}>
            <Route path="/secret" element={<p>secret content</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('ProtectedRoute', () => {
  test('redirects anonymous visitors to /login', () => {
    renderGuarded(null);
    expect(screen.getByText('login page')).toBeTruthy();
    expect(screen.queryByText('secret content')).toBeNull();
  });

  test('shows the page to an allowed role', () => {
    renderGuarded({ id: '1', role: 'admin' }, ['admin']);
    expect(screen.getByText('secret content')).toBeTruthy();
  });

  test('blocks a role that is not allowed', () => {
    renderGuarded({ id: '1', role: 'student' }, ['admin']);
    expect(screen.getByText('Access denied')).toBeTruthy();
    expect(screen.queryByText('secret content')).toBeNull();
  });
});

describe('Pagination', () => {
  test('disables Previous on the first page and calls onChange for Next', () => {
    const onChange = vi.fn();
    render(<Pagination meta={{ page: 1, totalPages: 3, total: 25 }} onChange={onChange} />);
    expect(screen.getByText('Previous').disabled).toBe(true);
    fireEvent.click(screen.getByText('Next'));
    expect(onChange).toHaveBeenCalledWith(2);
  });
});

describe('Login form', () => {
  test('shows live validation errors and does not submit invalid data', () => {
    const login = vi.fn();
    render(
      <AuthContext.Provider value={{ user: null, loading: false, login }}>
        <MemoryRouter><Login /></MemoryRouter>
      </AuthContext.Provider>
    );
    const emailInput = screen.getByLabelText('Email');
    fireEvent.change(emailInput, { target: { value: 'nope' } });
    fireEvent.blur(emailInput);
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByText('Password is required.')).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });
});
