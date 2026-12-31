import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import RoleTabs from '../components/RoleTabs';
import DemoBanner from '../components/DemoBanner';

const field = 'mt-1 w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400';
const BASE = [
  { key: 'name', label: 'Full Name', type: 'text', auto: 'name' },
  { key: 'email', label: 'Email', type: 'email', auto: 'username' },
  { key: 'phone', label: 'Phone', type: 'text', auto: 'tel' },
  { key: 'password', label: 'Password', type: 'password', auto: 'new-password' },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('student');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', teacher_code: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { teacher_code: code, ...rest } = form;
      await register(role === 'teacher' ? { ...rest, teacher_code: code } : rest, role === 'teacher');
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fields = role === 'teacher' ? [...BASE, { key: 'teacher_code', label: 'Teacher verification code', type: 'password', auto: 'one-time-code' }] : BASE;

  return (
    <div className="min-h-screen bg-brand-50">
      <DemoBanner />
      <div className="flex items-center justify-center px-4 py-10">
        <div className="card w-full max-w-md p-8">
          <div className="flex flex-col items-center mb-6">
            <img src="/boi-ghor-logo.png" alt="BOI GHOR" className="w-16 h-16 rounded-2xl object-cover mb-3 shadow-md ring-1 ring-slate-200" />
            <h1 className="text-xl font-bold text-gray-800">Create your account</h1>
            <p className="text-sm text-gray-500">Join BOI GHOR digital library</p>
          </div>

          <RoleTabs value={role} onChange={setRole} />
          {error && <p role="alert" className="notice-error">{error}</p>}

          <form onSubmit={handleSubmit} className="space-y-4">
            {fields.map(({ key, label, type, auto }) => (
              <div key={key}>
                <label htmlFor={key} className="text-sm font-medium text-gray-600">{label}</label>
                <input id={key} type={type} autoComplete={auto} required={key !== 'phone'} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={field} />
                {key === 'password' && <p className="mt-1 text-xs text-gray-500">At least 8 characters, with a letter and a number.</p>}
                {key === 'teacher_code' && <p className="mt-1 text-xs text-gray-500">Ask the library for this code. You will also need it every time you sign in.</p>}
              </div>
            ))}
            <button disabled={loading} className="btn-primary w-full py-2.5">{loading ? 'Creating account...' : `Register as ${role}`}</button>
          </form>

          <p className="text-sm text-center text-gray-500 mt-6">
            Already have an account? <Link to="/login" className="text-brand-600 font-medium hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
