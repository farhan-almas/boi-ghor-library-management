import { useEffect, useState } from 'react';
import { API_BASE, IS_DEMO } from '../config';

// Published demo logins, read from the demo server (never bundled into the page).
export default function DemoAccounts({ roles, onPick }) {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    if (!IS_DEMO) return;
    fetch(`${API_BASE}/demo/accounts`).then((r) => r.json()).then(setInfo).catch(() => setInfo(null));
  }, []);

  if (!IS_DEMO || !info) return null;
  const shown = info.accounts.filter((a) => roles.includes(a.role));
  return (
    <div className="mb-5 rounded-xl border border-amber-700/25 bg-amber-50 p-3 text-xs text-amber-900">
      <p className="mb-2 font-bold">Demo logins</p>
      {shown.map((account) => (
        <div key={account.role} className="mb-1.5 flex items-center justify-between gap-2 last:mb-0">
          <span className="min-w-0">
            <span className="font-semibold capitalize">{account.role}</span>
            <span className="block truncate text-amber-800">{account.email}</span>
          </span>
          <button type="button" className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
            onClick={() => onPick({ email: account.email, password: account.password, teacher_code: account.role === 'teacher' ? info.teacher_code : '', role: account.role })}>
            Fill in
          </button>
        </div>
      ))}
      {roles.includes('teacher') && <p className="mt-2 text-amber-800">Teachers also need the verification code, which is filled in for you.</p>}
    </div>
  );
}
