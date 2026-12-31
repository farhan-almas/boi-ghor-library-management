import { useState } from 'react';
import { Navigate, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import DemoBanner from '../components/DemoBanner';
import DemoAccounts from '../components/DemoAccounts';

export default function AdminLogin() {
  const { user, login, logout } = useAuth();
  const nav = useNavigate();
  // No pre-filled credentials: the real administrator types their own.
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const signedIn = await login(form.email, form.password);
      if (signedIn.role !== 'admin') {
        logout();
        throw new Error('This account does not have administrator access.');
      }
      nav('/admin');
    } catch (err) {
      setError(err.code === 'TEACHER_CODE_REQUIRED' ? 'This is not an administrator account. Teachers sign in on the main page.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <DemoBanner admin />
      <div className="flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-md card p-7">
          <div className="flex items-center gap-3 mb-6">
            <img src="/boi-ghor-logo.png" alt="BOI GHOR" className="w-14 h-14 rounded-xl object-cover shadow-md ring-1 ring-slate-200" />
            <div><h1 className="font-bold text-gray-800">Admin Login</h1><p className="text-xs text-gray-500">BOI GHOR administration</p></div>
          </div>
          <DemoAccounts roles={['admin']} onPick={({ email, password }) => setForm({ email, password })} />
          {error && <div role="alert" className="notice-error">{error}</div>}
          <form onSubmit={submit} className="space-y-4">
            <div><label htmlFor="admin-email" className="text-xs font-medium text-gray-600">Admin email</label><input id="admin-email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} type="email" autoComplete="username" className="input mt-1" /></div>
            <div><label htmlFor="admin-password" className="text-xs font-medium text-gray-600">Password</label><input id="admin-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} type="password" autoComplete="current-password" className="input mt-1" /></div>
            <button disabled={busy} className="btn-primary w-full">{busy ? 'Signing in...' : 'Sign in as Admin'}</button>
          </form>
          <p className="text-center text-xs text-gray-500 mt-5"><Link className="text-brand-600" to="/login">← Back to student and teacher login</Link></p>
        </div>
      </div>
    </div>
  );
}
