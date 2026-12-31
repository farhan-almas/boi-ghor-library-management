import { useEffect, useState } from 'react';
import { Loading, EmptyState } from '../../components/Common';
import { useConfirm } from '../../components/ConfirmDialog';
import { api } from '../../services/api';

const blank = { title: '', description: '', category: 'general' };

export default function NoticesTab({ flash }) {
  const confirm = useConfirm();
  const [notices, setNotices] = useState(null);
  const [form, setForm] = useState(blank);
  const load = () => api.get('/notices').then(setNotices).catch((e) => flash.fail(e.message));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try { await api.post('/notices', form); flash.ok('Notice published'); setForm(blank); load(); } catch (err) { flash.fail(err.message); }
  };
  const archive = async (n) => {
    if (!await confirm({ title: 'Archive this notice?', message: `"${n.title}" will no longer be shown to members.`, confirmLabel: 'Archive', danger: true })) return;
    try { await api.del(`/notices/${n.notice_id}`); flash.ok('Notice archived'); load(); } catch (err) { flash.fail(err.message); }
  };

  if (!notices) return <Loading />;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form onSubmit={save} className="card space-y-3 p-5 lg:self-start">
        <h2 className="font-semibold">Publish Notice</h2>
        <input required maxLength={255} aria-label="Title" className="input" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea aria-label="Description" className="input" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <select aria-label="Category" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option>general</option><option>important</option><option>events</option></select>
        <button className="btn-primary">Publish</button>
      </form>
      <div className="card divide-y">
        {notices.length === 0 && <EmptyState message="No notices published." />}
        {notices.map((n) => (
          <div className="flex items-start justify-between gap-3 p-4" key={n.notice_id}>
            <div className="min-w-0"><b className="text-sm">{n.title}</b><p className="mt-1 text-xs text-gray-500">{n.description}</p></div>
            <button type="button" onClick={() => archive(n)} className="shrink-0 text-xs text-red-500">Archive</button>
          </div>
        ))}
      </div>
    </div>
  );
}
