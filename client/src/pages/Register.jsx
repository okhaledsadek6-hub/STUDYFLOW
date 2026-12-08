import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { useForm } from '../hooks.js';
import { required, minLength, email, password } from '../validators.js';
import Field from '../components/Field.jsx';

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useForm({ name: '', email: '', password: '' }, {
    name: [required('Name'), minLength('Name', 2)], email: [required('Email'), email], password: password
  });

  if (user) return <Navigate to="/" replace />;

  async function submit(e) {
    e.preventDefault();
    form.touchAll();
    if (!form.valid) return;
    setBusy(true); setServerError('');
    try { await register(form.values.name.trim(), form.values.email.trim(), form.values.password); navigate('/', { replace: true }); }
    catch (err) { setServerError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="auth-page">
      <main className="auth-card">
        <span className="brand">STUDY<span>FLOW</span></span>
        <p className="eyebrow">START LEARNING TOGETHER</p>
        <h1>Create a student account</h1>
        <form onSubmit={submit} noValidate>
          <Field label="Full name" autoComplete="name" {...form.bind('name')} />
          <Field label="Email" type="email" autoComplete="email" {...form.bind('email')} />
          <Field label="Password" type="password" autoComplete="new-password" hint="At least 8 characters with a letter and a number." {...form.bind('password')} />
          <button className="btn primary full" type="submit" disabled={busy}>{busy ? 'Please wait...' : 'Create account'}</button>
        </form>
        <p className="message" role="alert">{serverError}</p>
        <p className="auth-switch">Already registered? <Link to="/login">Log in</Link></p>
      </main>
    </div>
  );
}
