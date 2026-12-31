import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil } from 'lucide-react';
import { EmptyState, Loading, StatusBadge } from '../../components/Common';
import { useConfirm } from '../../components/ConfirmDialog';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';
import { IssueMiniTable } from './shared';

// Students and teachers share one screen, filtered by role.
export default function PeopleTab({ role, flash, onChanged }) {
  const confirm = useConfirm();
  const label = role === 'teacher' ? 'Teachers' : 'Students';
  const [people, setPeople] = useState(null);
  const [issues, setIssues] = useState([]);
  const [requests, setRequests] = useState([]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const [edit, setEdit] = useState(null);

  const load = () => Promise.all([
    api.get('/admin/users'), api.get('/issues?all=true'), role === 'teacher' ? api.get('/admin/book-requests') : Promise.resolve([]),
  ]).then(([u, i, r]) => { setPeople(u.filter((x) => x.role === role)); setIssues(i); setRequests(r); }).catch((e) => flash.fail(e.message));
  useEffect(() => { setPeople(null); setOpen(null); setEdit(null); load(); }, [role]);

  const byUser = useMemo(() => issues.reduce((acc, i) => { (acc[i.user_id] ||= []).push(i); return acc; }, {}), [issues]);
  const shown = (people || []).filter((p) => [p.name, p.email, p.phone].some((v) => String(v || '').toLowerCase().includes(query.trim().toLowerCase())));

  const saveEdit = async (e) => {
    e.preventDefault();
    try { await api.put(`/admin/users/${edit.user_id}`, { name: edit.name, phone: edit.phone }); flash.ok('Account updated'); setEdit(null); load(); }
    catch (err) { flash.fail(err.message); }
  };
  const setActive = async (person, active) => {
    const ok = await confirm(active
      ? { title: 'Reactivate this account?', message: `${person.name} will be able to sign in again.`, confirmLabel: 'Reactivate' }
      : { title: 'Deactivate this account?', message: `${person.name} will be signed out and unable to sign in. Their history is kept, and their reservations are cancelled.`, confirmLabel: 'Deactivate', danger: true });
    if (!ok) return;
    try { await api.put(`/admin/users/${person.user_id}/status`, { is_active: active }); flash.ok(active ? 'Account reactivated' : 'Account deactivated'); load(); onChanged(); }
    catch (err) { flash.fail(err.message); }
  };

  if (!people) return <Loading />;
  return (
    <div className="card overflow-x-auto">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-semibold">{label} and their issued books</h2>
          <p className="mt-1 text-xs text-gray-500">{role === 'teacher' ? 'Teachers borrow for 30 days and can request new books. ' : 'Students borrow for 14 days. '}Accounts are deactivated rather than deleted so their history is never lost.</p>
        </div>
        <input aria-label={`Search ${label.toLowerCase()}`} className="input md:max-w-xs" placeholder={`Search ${label.toLowerCase()}`} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {shown.length === 0 ? <EmptyState message={`No ${label.toLowerCase()} found.`} /> : (
        <table className="w-full min-w-[880px] text-sm">
          <thead><tr className="border-b text-left text-gray-400"><th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Phone</th><th className="p-4">Joined</th><th className="p-4">Active books</th><th className="p-4">Status</th><th className="p-4">Action</th></tr></thead>
          <tbody>
            {shown.map((p) => {
              const list = byUser[p.user_id] || [];
              const mine = requests.filter((r) => r.teacher_id === p.user_id);
              return (
                <tr className="border-b align-top" key={p.user_id}>
                  <td className="p-4 font-medium">{p.name}{p.extra_admin_row && <span className="mt-1 block text-[11px] font-normal text-amber-700">Had an admin role; it has no effect</span>}</td>
                  <td className="p-4">{p.email}</td>
                  <td className="p-4 text-gray-500">{p.phone || '—'}</td>
                  <td className="p-4 text-gray-500">{formatDate(p.created_at)}</td>
                  <td className="p-4 font-semibold text-brand-700">{p.active_loans}</td>
                  <td className="p-4"><StatusBadge status={p.is_active ? 'Active' : 'Inactive'} /></td>
                  <td className="p-4">
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setOpen(open === p.user_id ? null : p.user_id)} className="btn-secondary flex items-center gap-1 text-xs"><Eye size={12} />{open === p.user_id ? 'Hide' : 'History'}</button>
                      <button type="button" onClick={() => setEdit({ ...p, phone: p.phone || '' })} className="btn-secondary flex items-center gap-1 text-xs"><Pencil size={12} />Edit</button>
                      {p.locked ? <span className="self-center text-[11px] text-gray-400">Shared demo login</span>
                        : <button type="button" onClick={() => setActive(p, !p.is_active)} className={`text-xs ${p.is_active ? 'text-red-500' : 'text-brand-600'}`}>{p.is_active ? 'Deactivate' : 'Reactivate'}</button>}
                    </div>
                    {open === p.user_id && (
                      <div className="mt-3 min-w-[650px] space-y-3">
                        <IssueMiniTable issues={list} empty="This account has not issued any books." />
                        {role === 'teacher' && (
                          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                            <p className="mb-2 font-semibold text-gray-500">Book requests ({mine.length})</p>
                            {mine.length === 0 ? <p className="text-gray-500">No requests.</p> : mine.map((r) => (
                              <div key={r.request_id} className="flex items-center justify-between gap-3 border-t border-slate-100 py-1.5 first:border-0"><span className="truncate">{r.title}</span><StatusBadge status={r.status} /></div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {edit && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => setEdit(null)}>
          <form onSubmit={saveEdit} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Edit account" className="card w-full max-w-sm space-y-3 p-6">
            <h2 className="page-title text-lg font-bold">Edit account</h2>
            <p className="text-xs text-gray-500">{edit.email}</p>
            <input required minLength={2} maxLength={100} aria-label="Full name" className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            <input maxLength={20} aria-label="Phone" className="input" placeholder="Phone" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
            <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary">Save</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
