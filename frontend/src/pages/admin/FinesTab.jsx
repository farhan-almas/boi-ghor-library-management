import { useEffect, useMemo, useState } from 'react';
import { EmptyState, Loading, StatusBadge } from '../../components/Common';
import { useConfirm } from '../../components/ConfirmDialog';
import { api } from '../../services/api';
import { formatDate, money } from '../../utils/format';

export default function FinesTab({ flash, onChanged }) {
  const confirm = useConfirm();
  const [fines, setFines] = useState(null);
  const [filter, setFilter] = useState('unpaid');
  const load = () => api.get('/admin/fines').then(setFines).catch((e) => flash.fail(e.message));
  useEffect(() => { load(); }, []);

  const totals = useMemo(() => (fines || []).reduce((t, f) => {
    t[f.payment_status === 'paid' ? 'paid' : 'unpaid'] += Number(f.amount);
    return t;
  }, { paid: 0, unpaid: 0 }), [fines]);
  const shown = (fines || []).filter((f) => filter === 'all' || (filter === 'paid') === (f.payment_status === 'paid'));

  const markPaid = async (fine) => {
    if (!await confirm({ title: 'Record this payment?', message: `${fine.user_name} paid ${money(fine.amount)} in cash at the library. This cannot be undone.`, confirmLabel: 'Mark as paid' })) return;
    try { await api.put(`/admin/fines/${fine.billing_id}/pay`); flash.ok('Fine marked as paid'); load(); onChanged(); } catch (err) { flash.fail(err.message); }
  };

  if (!fines) return <Loading />;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4"><div className="card p-4"><p className="text-xl font-bold text-red-700">{money(totals.unpaid)}</p><p className="text-xs text-gray-500">Outstanding</p></div><div className="card p-4"><p className="text-xl font-bold text-emerald-700">{money(totals.paid)}</p><p className="text-xs text-gray-500">Collected</p></div></div>
      <div className="card overflow-x-auto p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-gray-800">Fines</h2><p className="mt-1 text-xs text-gray-500">A fine is billed when a late book is returned.</p></div>
          <div className="flex gap-2" role="group" aria-label="Filter fines">{[['unpaid', 'Unpaid'], ['paid', 'Paid'], ['all', 'All']].map(([key, label]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={`rounded-full px-3 py-1 text-xs font-medium ${filter === key ? 'bg-brand-700 text-white' : 'bg-white text-slate-600'}`}>{label}</button>)}</div>
        </div>
        {shown.length === 0 ? <EmptyState message="No fines here." /> : (
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b text-left text-xs text-gray-400"><th className="p-3">Member</th><th className="p-3">Book</th><th className="p-3">Amount</th><th className="p-3">Billed</th><th className="p-3">Status</th><th className="p-3" /></tr></thead>
            <tbody>
              {shown.map((f) => (
                <tr key={f.billing_id} className="border-b border-slate-100">
                  <td className="p-3"><p className="font-medium text-gray-800">{f.user_name}</p><p className="text-xs text-gray-400">{f.email}</p></td>
                  <td className="p-3">{f.book_title}</td>
                  <td className="p-3 font-semibold">{money(f.amount)}</td>
                  <td className="p-3 text-gray-500">{formatDate(f.created_at)}</td>
                  <td className="p-3"><StatusBadge status={f.payment_status === 'paid' ? 'Paid' : 'Unpaid'} />{f.payment_date && <p className="mt-1 text-[11px] text-gray-400">{formatDate(f.payment_date)}</p>}</td>
                  <td className="p-3 text-right">{f.payment_status !== 'paid' && <button type="button" onClick={() => markPaid(f)} className="btn-secondary px-3 py-1.5 text-xs">Mark paid</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
