import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { useForm } from '../hooks.js';
import { required, email } from '../validators.js';
import Field from '../components/Field.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useForm({ email: '', password: '' }, { email: [required('Email'), email], password: required('Password') });

  if (user) return <Navigate to="/" replace />;

  async function submit(e) {
    e.preventDefault();
    form.touchAll();
    if (!form.valid) return;
    setBusy(true); setServerError('');
    try { await login(form.values.email.trim(), form.values.password); navigate(location.state?.from || '/', { replace: true }); }
    catch (err) { setServerError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="auth-page">
      <main className="auth-card">
        <span className="brand">STUDY<span>FLOW</span></span>
        <p className="eyebrow">WELCOME BACK</p>
        <h1>Log in</h1>
        <form onSubmit={submit} noValidate>
          <Field label="Email" type="email" autoComplete="email" {...form.bind('email')} />
          <Field label="Password" type="password" autoComplete="current-password" {...form.bind('password')} />
          <button className="btn primary full" type="submit" disabled={busy}>{busy ? 'Please wait...' : 'Log in'}</button>
        </form>
        <p className="message" role="alert">{serverError}</p>
        <p className="auth-switch">No account yet? <Link to="/register">Register</Link></p>
      </main>
    </div>
  );
}
