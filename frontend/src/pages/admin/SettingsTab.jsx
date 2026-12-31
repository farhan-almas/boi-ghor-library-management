import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loading } from '../../components/Common';
import { IS_DEMO } from '../../config';
import { api } from '../../services/api';

export default function SettingsTab({ flash }) {
  const [s, setS] = useState(null);
  useEffect(() => { api.get('/admin/settings').then(setS).catch((e) => flash.fail(e.message)); }, []);
  if (!s) return <Loading />;
  const rows = [
    ['Student loan period', `${s.student_loan_days} days`],
    ['Teacher loan period', `${s.teacher_loan_days} days`],
    ['Fine per overdue day', `৳${s.daily_fine_rate}`],
    ['Library timezone', s.timezone],
    ['Teacher sign-up and sign-in', s.teacher_access ? 'On (code required every time)' : 'Off (no verification code configured)'],
    ['Environment', s.mode === 'demo' ? 'Demo (sample data)' : 'Live library'],
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="card p-5">
        <h2 className="mb-1 font-semibold">System settings</h2>
        <p className="mb-4 text-xs text-gray-500">These are set on the server. Changing them takes a configuration change and a restart, so they are read-only here. The teacher code itself is never shown.</p>
        <dl className="divide-y text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-gray-500">{k}</dt><dd className="text-right font-medium text-gray-800">{v}</dd></div>)}</dl>
      </section>
      <section className="card self-start p-5">
        <h2 className="mb-1 font-semibold">Your account</h2>
        <p className="mb-4 text-xs text-gray-500">{IS_DEMO ? 'The shared demo logins keep their passwords. ' : ''}Change your password and profile from the Settings page.</p>
        <Link to="/settings" className="btn-secondary">Open account settings</Link>
      </section>
    </div>
  );
}
