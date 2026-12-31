import { useEffect, useState } from 'react';
import { Loading, EmptyState } from '../../components/Common';
import { useConfirm } from '../../components/ConfirmDialog';
import { api } from '../../services/api';

const blank = { department_name: '', description: '' };

export default function DepartmentsTab({ flash, onChanged }) {
  const confirm = useConfirm();
  const [deps, setDeps] = useState(null);
  const [form, setForm] = useState(blank);
  const load = () => api.get('/departments').then(setDeps).catch((e) => flash.fail(e.message));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      if (form.department_id) await api.put(`/departments/${form.department_id}`, form); else await api.post('/departments', form);
      flash.ok(form.department_id ? 'Department updated' : 'Department created');
      setForm(blank); load(); onChanged();
    } catch (err) { flash.fail(err.message); }
  };
  const remove = async (d) => {
    if (!await confirm({ title: 'Delete this department?', message: `"${d.department_name}" will be removed. This only works when it holds no books.`, confirmLabel: 'Delete', danger: true })) return;
    try { await api.del(`/departments/${d.department_id}`); flash.ok('Department deleted'); load(); } catch (err) { flash.fail(err.message); }
  };

  if (!deps) return <Loading />;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form onSubmit={save} className="card space-y-3 p-5 lg:self-start">
        <div className="flex justify-between"><h2 className="font-semibold">{form.department_id ? 'Edit Department' : 'Add Department'}</h2>{form.department_id && <button type="button" className="text-xs text-gray-500" onClick={() => setForm(blank)}>Cancel</button>}</div>
        <input required maxLength={100} aria-label="Department name" className="input" placeholder="Department name" value={form.department_name} onChange={(e) => setForm({ ...form, department_name: e.target.value })} />
        <textarea aria-label="Description" className="input" placeholder="Description" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button className="btn-primary">Save Department</button>
      </form>
      <div className="card divide-y">
        {deps.length === 0 && <EmptyState message="No departments yet." />}
        {deps.map((d) => (
          <div className="flex items-center justify-between gap-3 p-4" key={d.department_id}>
            <div className="min-w-0"><b className="text-sm">{d.department_name}</b><p className="text-xs text-gray-500">{d.book_count} books</p></div>
            <div className="flex shrink-0 gap-3 text-xs"><button type="button" onClick={() => setForm(d)} className="text-brand-600">Edit</button><button type="button" onClick={() => remove(d)} className="text-red-500">Delete</button></div>
          </div>
        ))}
      </div>
    </div>
  );
}
