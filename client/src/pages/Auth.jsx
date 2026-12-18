import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks/useTitle';
import WormMascot from '../components/WormMascot';
import * as audio from '../game/audio';

export default function Auth({ mode }) {
  const isReg = mode === 'register';
  useTitle(isReg ? 'Create account' : 'Log in');
  const { login, register } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    audio.unlockAudio();
    try {
      isReg ? await register(form.name, form.email, form.password) : await login(form.email, form.password);
      nav(loc.state?.from || '/dashboard', { replace: true });
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-full">
      <WormMascot className="auth-worm" />
      <form className="card auth-card" onSubmit={submit}>
        <div className="auth-switch"><Link to="/login" className={isReg ? '' : 'on'}>Login</Link><Link to="/register" className={isReg ? 'on' : ''}>Register</Link></div>
        <div><h2>{isReg ? 'Create your account' : 'Welcome Back!'}</h2><p className="muted small">{isReg ? 'Start your adventure' : 'Continue your adventure'}</p></div>
        {isReg && <label>Name<input value={form.name} onChange={set('name')} required minLength={2} maxLength={40} autoComplete="name" /></label>}
        <label>Email<input type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
        <label>Password<input type="password" value={form.password} onChange={set('password')} required minLength={6} autoComplete={isReg ? 'new-password' : 'current-password'} /></label>
        {err && <p className="form-error" role="alert">{err}</p>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Please wait…' : isReg ? 'Create account' : 'Login'}</button>
        <Link to="/" className="small">← Back</Link>
      </form>
    </div>
  );
}
