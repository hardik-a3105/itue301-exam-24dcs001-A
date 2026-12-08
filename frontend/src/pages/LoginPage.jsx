import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { roleHome } from '../utils/roleHome';

export default function LoginPage() {
  const { token, role, login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (token) return <Navigate to={roleHome(role)} replace />;

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const isRegister = mode === 'register';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isRegister) {
        await api('/auth/register', {
          method: 'POST',
          body: { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), password: form.password },
        });
      }
      const data = await api('/auth/login', {
        method: 'POST',
        body: { email: form.email.trim(), password: form.password },
      });
      const user = data?.customer || data?.user || data?.data?.customer || null;
      login(user, data?.token || data?.data?.token);
      navigate(roleHome(user?.role || data?.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth">
      <section className="auth-brand">
        <div className="brand brand-lg">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
              <path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Z" />
              <path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" />
            </svg>
          </span>
          SwiftParcel
        </div>
        <h1>Book it once. Watch it all the way there.</h1>
        <p className="auth-lede">
          Book a parcel online and follow it from the hub to the doorstep. No phone calls, no waiting for an update.
        </p>
        <ol className="route" aria-hidden="true">
          <li><span>Booked</span></li>
          <li><span>In transit</span></li>
          <li className="live"><span>Out for delivery</span></li>
          <li><span>Delivered</span></li>
        </ol>
      </section>

      <section className="auth-form-wrap">
        <form className="auth-form" onSubmit={handleSubmit}>
          <h2>{isRegister ? 'Create your account' : 'Log in'}</h2>
          <p className="muted">
            {isRegister ? 'Takes under a minute.' : 'Use the email and password you registered with.'}
          </p>

          {isRegister && (
            <>
              <label className="field">
                <span>Full name</span>
                <input value={form.name} onChange={set('name')} required autoComplete="name" />
              </label>
              <label className="field">
                <span>Phone</span>
                <input value={form.phone} onChange={set('phone')} type="tel" autoComplete="tel" />
              </label>
            </>
          )}

          <label className="field">
            <span>Email</span>
            <input value={form.email} onChange={set('email')} type="email" required autoComplete="email" />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              value={form.password}
              onChange={set('password')}
              type="password"
              required
              minLength={6}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
            />
          </label>

          {error && <p className="alert" role="alert">{error}</p>}

          <button className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
          </button>

          <p className="switch">
            {isRegister ? 'Already have an account?' : 'New to SwiftParcel?'}{' '}
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setMode(isRegister ? 'login' : 'register');
                setError('');
              }}
            >
              {isRegister ? 'Log in' : 'Create an account'}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}
