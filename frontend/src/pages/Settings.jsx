import { useEffect, useState } from 'react';
import { Lock, UserRound, KeyRound } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import TopNav from '../components/TopNav';
import Notice from '../components/Notice';
import { Loading } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { formatDate } from '../utils/format';

const blankPassword = { current_password: '', new_password: '', confirm_password: '' };

function ProfileCard({ profile, onSaved }) {
  const [form, setForm] = useState({ name: profile.name, phone: profile.phone || '' });
  const [state, setState] = useState({ busy: false, error: '', message: '' });

  const save = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', message: '' });
    try {
      const { user, message } = await api.put('/account/profile', form);
      onSaved(user);
      setState({ busy: false, error: '', message });
    } catch (err) { setState({ busy: false, error: err.message, message: '' }); }
  };

  return (
    <form onSubmit={save} className="card p-6">
      <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-800"><UserRound size={17} className="text-brand-600" />Profile</h2>
      <Notice error={state.error} message={state.message} />
      <div className="space-y-3 text-sm">
        <div><label htmlFor="p-email" className="text-xs font-medium text-gray-600">Email</label><input id="p-email" className="input mt-1 opacity-70" value={profile.email} disabled /><p className="mt-1 text-[11px] text-gray-500">Your email is your sign-in name and cannot be changed here.</p></div>
        <div><label htmlFor="p-name" className="text-xs font-medium text-gray-600">Full name</label><input id="p-name" required minLength={2} maxLength={100} className="input mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label htmlFor="p-phone" className="text-xs font-medium text-gray-600">Phone</label><input id="p-phone" maxLength={20} className="input mt-1" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
        <div className="flex justify-between border-t border-gray-100 pt-3 text-xs text-gray-500"><span>Role</span><span className="font-medium capitalize text-gray-700">{profile.role}</span></div>
        <div className="flex justify-between text-xs text-gray-500"><span>Member since</span><span className="font-medium text-gray-700">{formatDate(profile.created_at)}</span></div>
      </div>
      <button disabled={state.busy} className="btn-primary mt-5">{state.busy ? 'Saving…' : 'Save profile'}</button>
    </form>
  );
}

function PasswordCard({ locked }) {
  const { applySession } = useAuth();
  const [form, setForm] = useState(blankPassword);
  const [state, setState] = useState({ busy: false, error: '', message: '' });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    if (form.new_password !== form.confirm_password) return setState({ busy: false, error: 'New password and confirmation do not match', message: '' });
    setState({ busy: true, error: '', message: '' });
    try {
      const data = await api.put('/account/password', form);
      applySession(data); // other devices are signed out; this one gets a fresh token
      setForm(blankPassword);
      setState({ busy: false, error: '', message: data.message });
    } catch (err) { setState({ busy: false, error: err.message, message: '' }); }
  };

  return (
    <form onSubmit={save} className="card p-6">
      <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-800"><KeyRound size={17} className="text-brand-600" />Change password</h2>
      {locked && <p className="notice-error !mb-4 !border-amber-700/20 !bg-amber-50 !text-amber-900"><Lock size={14} className="mr-1 inline" />This shared demo login keeps its password so the next visitor can use it. Create your own demo account to try this form.</p>}
      <Notice error={state.error} message={state.message} />
      <div className="space-y-3 text-sm">
        <div><label htmlFor="cp-current" className="text-xs font-medium text-gray-600">Current password</label><input id="cp-current" type="password" autoComplete="current-password" required className="input mt-1" value={form.current_password} onChange={set('current_password')} /></div>
        <div><label htmlFor="cp-new" className="text-xs font-medium text-gray-600">New password</label><input id="cp-new" type="password" autoComplete="new-password" required minLength={8} className="input mt-1" value={form.new_password} onChange={set('new_password')} /><p className="mt-1 text-[11px] text-gray-500">At least 8 characters, with a letter and a number.</p></div>
        <div><label htmlFor="cp-confirm" className="text-xs font-medium text-gray-600">Confirm new password</label><input id="cp-confirm" type="password" autoComplete="new-password" required className="input mt-1" value={form.confirm_password} onChange={set('confirm_password')} /></div>
      </div>
      <button disabled={state.busy} className="btn-primary mt-5">{state.busy ? 'Changing…' : 'Change password'}</button>
    </form>
  );
}

export default function Settings() {
  const { updateUser } = useAuth();
  const [account, setAccount] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api.get('/account/me').then(setAccount).catch((e) => setError(e.message)); }, []);

  return (
    <DashboardLayout>
      <TopNav title="Settings" />
      {error && <Notice error={error} />}
      {!account && !error && <Loading />}
      {account && (
        <div className="grid max-w-4xl gap-5 lg:grid-cols-2">
          <ProfileCard profile={account.user} onSaved={(user) => { setAccount((a) => ({ ...a, user })); updateUser({ name: user.name }); }} />
          <PasswordCard locked={account.password_locked} />
        </div>
      )}
    </DashboardLayout>
  );
}
