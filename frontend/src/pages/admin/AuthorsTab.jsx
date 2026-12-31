import { useEffect, useMemo, useState } from 'react';
import { Loading, EmptyState } from '../../components/Common';
import { api } from '../../services/api';

export default function AuthorsTab({ flash, onChanged }) {
  const [authors, setAuthors] = useState(null);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState({ author_name: '', biography: '' });
  const load = () => api.get('/admin/authors').then(setAuthors).catch((e) => flash.fail(e.message));
  useEffect(() => { load(); }, []);

  const shown = useMemo(() => (authors || []).filter((a) => a.author_name.toLowerCase().includes(query.trim().toLowerCase())), [authors, query]);

  const save = async (e) => {
    e.preventDefault();
    try {
      if (form.author_id) await api.put(`/admin/authors/${form.author_id}`, form); else await api.post('/admin/authors', form);
      flash.ok(form.author_id ? 'Author updated' : 'Author added');
      setForm({ author_name: '', biography: '' }); load(); onChanged();
    } catch (err) { flash.fail(err.message); }
  };

  if (!authors) return <Loading />;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form onSubmit={save} className="card space-y-3 p-5 lg:self-start">
        <div className="flex justify-between"><h2 className="font-semibold">{form.author_id ? 'Rename Author' : 'Add Author'}</h2>{form.author_id && <button type="button" className="text-xs text-gray-500" onClick={() => setForm({ author_name: '', biography: '' })}>Cancel</button>}</div>
        <input required minLength={2} maxLength={150} aria-label="Author name" className="input" placeholder="Author name" value={form.author_name} onChange={(e) => setForm({ ...form, author_name: e.target.value })} />
        <textarea aria-label="Biography" className="input" placeholder="Biography (optional)" value={form.biography || ''} onChange={(e) => setForm({ ...form, biography: e.target.value })} />
        <p className="text-xs text-gray-500">You can also add an author while adding a book: just type the name in the book form.</p>
        <button className="btn-primary">{form.author_id ? 'Save Author' : 'Add Author'}</button>
      </form>
      <div className="card p-4">
        <input aria-label="Search authors" className="input mb-3" placeholder="Search authors" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="divide-y">
          {shown.length === 0 && <EmptyState message="No authors match." />}
          {shown.map((a) => (
            <div className="flex items-center justify-between gap-3 py-3" key={a.author_id}>
              <div className="min-w-0"><b className="text-sm">{a.author_name}</b><p className="text-xs text-gray-500">{a.book_count} {a.book_count === 1 ? 'book' : 'books'}</p></div>
              <button type="button" className="text-xs text-brand-600" onClick={() => { setForm(a); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
