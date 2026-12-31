import { useEffect, useMemo, useState } from 'react';
import { Plus, Edit, Archive, MapPin, Eye } from 'lucide-react';
import { BookCover, EmptyState, Loading } from '../../components/Common';
import { useConfirm } from '../../components/ConfirmDialog';
import { IS_DEMO } from '../../config';
import { api } from '../../services/api';
import { IssueMiniTable } from './shared';

const blank = { title: '', isbn: '', author_name: '', department_id: '', publisher: '', publication_year: '', description: '', total_copies: 1, available_copies: 1, cover_color: '#6366f1', cover_image: '', location_code: '' };

export default function BooksTab({ flash, draft, onDraftUsed, onChanged }) {
  const confirm = useConfirm();
  const [books, setBooks] = useState(null);
  const [deps, setDeps] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [issues, setIssues] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [requestId, setRequestId] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => Promise.all([api.get('/books'), api.get('/departments'), api.get('/admin/authors'), api.get('/issues?all=true')])
    .then(([b, d, a, i]) => { setBooks(b); setDeps(d); setAuthors(a); setIssues(i); })
    .catch((e) => flash.fail(e.message));
  useEffect(() => { load(); }, []);

  // "Add to catalogue" from an approved request arrives here as a pre-filled form.
  useEffect(() => {
    if (!draft || !deps.length) return;
    const dept = deps.find((d) => d.department_name.toLowerCase() === String(draft.subject).toLowerCase());
    setEditing(null);
    setRequestId(draft.request_id);
    setForm({ ...blank, title: draft.title, author_name: draft.author_name, publisher: draft.publisher || '', isbn: draft.isbn || '', department_id: dept?.department_id || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    onDraftUsed();
  }, [draft, deps]);

  const issuesByBook = useMemo(() => (issues || []).reduce((acc, issue) => { (acc[issue.book_id] ||= []).push(issue); return acc; }, {}), [issues]);

  const handleCoverFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return flash.fail('Please choose an image file.');
    if (file.size > 2 * 1024 * 1024) return flash.fail('Cover image must be 2MB or smaller.');
    const reader = new FileReader();
    reader.onload = () => setForm((f) => ({ ...f, cover_image: reader.result }));
    reader.readAsDataURL(file);
  };

  const reset = () => { setForm(blank); setEditing(null); setRequestId(null); };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: form.title, isbn: form.isbn, author_name: form.author_name, department_id: Number(form.department_id),
        publisher: form.publisher, publication_year: form.publication_year ? Number(form.publication_year) : null,
        description: form.description, total_copies: Number(form.total_copies), location_code: form.location_code,
        cover_color: form.cover_color, cover_image: form.cover_image || null,
        ...(editing ? { available_copies: Number(form.available_copies) } : { request_id: requestId || undefined }),
      };
      if (IS_DEMO) delete payload.cover_image;
      if (editing) await api.put(`/books/${editing}`, payload); else await api.post('/books', payload);
      flash.ok(editing ? 'Book updated' : 'Book added to the catalogue');
      reset();
      load();
      onChanged();
    } catch (err) { flash.fail(err.message); } finally { setSaving(false); }
  };

  const edit = (book) => {
    setEditing(book.book_id);
    setRequestId(null);
    setForm({ ...blank, ...book, publisher: book.publisher || '', publication_year: book.publication_year || '', location_code: book.location_code || '', cover_image: book.cover_image || '', description: book.description || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const archive = async (book) => {
    if (!await confirm({ title: 'Archive this book?', message: `"${book.title}" will no longer appear to students and teachers. Its history is kept.`, confirmLabel: 'Archive', danger: true })) return;
    try { await api.del(`/books/${book.book_id}`); flash.ok('Book archived'); load(); onChanged(); } catch (err) { flash.fail(err.message); }
  };

  const text = (key, label, extra = {}) => (
    <div key={key}>
      <label htmlFor={`b-${key}`} className="sr-only">{label}</label>
      <input id={`b-${key}`} value={form[key] ?? ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} placeholder={label} className="input" {...extra} />
    </div>
  );

  if (!books) return <Loading />;
  return (
    <>
      <form onSubmit={save} className="card mb-6 p-5">
        <div className="flex justify-between">
          <h2 className="font-semibold">{editing ? 'Edit Book' : requestId ? 'Add Requested Book' : 'Add Book'}</h2>
          {(editing || requestId) && <button type="button" onClick={reset} className="text-xs text-gray-500">Cancel</button>}
        </div>
        {requestId && <p className="mt-2 text-xs text-gray-500">Pre-filled from a teacher's request. Check the details, add the ISBN if it is missing, then save.</p>}
        <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {text('title', 'Title', { required: true, maxLength: 255 })}
          {text('isbn', 'ISBN', { required: true, maxLength: 20 })}
          <div>
            <label htmlFor="b-author" className="sr-only">Author name</label>
            <input id="b-author" required minLength={2} maxLength={150} list="author-names" className="input" placeholder="Author name" value={form.author_name} onChange={(e) => setForm({ ...form, author_name: e.target.value })} />
            <datalist id="author-names">{authors.map((a) => <option key={a.author_id} value={a.author_name} />)}</datalist>
          </div>
          <div>
            <label htmlFor="b-dept" className="sr-only">Department</label>
            <select id="b-dept" required className="input" value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
              <option value="">Department</option>{deps.map((d) => <option value={d.department_id} key={d.department_id}>{d.department_name}</option>)}
            </select>
          </div>
          {text('publisher', 'Publisher', { maxLength: 150 })}
          {text('publication_year', 'Publication Year', { inputMode: 'numeric' })}
          {text('total_copies', 'Total Copies', { type: 'number', min: 1, required: true })}
          {editing && text('available_copies', 'Available Copies', { type: 'number', min: 0 })}
          {text('location_code', 'Shelf Location (e.g. 3-B-15)', { maxLength: 20 })}
          {!IS_DEMO && <>
            <input className="input" type="url" value={form.cover_image.startsWith('data:') ? '' : form.cover_image} onChange={(e) => setForm({ ...form, cover_image: e.target.value })} placeholder="Cover image URL (optional)" aria-label="Cover image URL" />
            <label className="cursor-pointer rounded-xl border border-dashed border-brand-300 bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100">Upload book cover<input className="hidden" type="file" accept="image/*" onChange={handleCoverFile} /></label>
          </>}
          <textarea className="input md:col-span-2 lg:col-span-3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" aria-label="Description" />
        </div>
        <p className="mt-3 text-xs text-gray-500">Type the author's name. If that author already exists the book is linked to them; if not, a new author is created automatically.{IS_DEMO && ' Cover images are switched off in the demo.'}</p>
        <button disabled={saving} className="btn-primary mt-4 flex items-center gap-2"><Plus size={15} />{saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Book'}</button>
      </form>

      {books.length === 0 ? <div className="card"><EmptyState message="No books in the catalogue yet." /></div> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => {
            const bookIssues = issuesByBook[book.book_id] || [];
            return (
              <div className="card p-4" key={book.book_id}>
                <div className="flex gap-3">
                  <BookCover title={book.title} color={book.cover_color} image={book.cover_image} />
                  <div className="min-w-0 flex-1">
                    <b className="text-sm">{book.title}</b>
                    <p className="text-xs text-gray-500">{book.author_name}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-brand-700"><MapPin size={12} />{book.location_code || 'Location pending'}</p>
                    <p className="mt-1 text-xs">{book.available_copies}/{book.total_copies} available</p>
                    <p className="mt-1 text-xs text-slate-500">{bookIssues.filter((i) => i.status !== 'returned').length} currently issued</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => edit(book)} className="btn-secondary flex items-center gap-1 text-xs"><Edit size={12} />Edit</button>
                      <button type="button" onClick={() => setExpanded(expanded === book.book_id ? null : book.book_id)} className="btn-secondary flex items-center gap-1 text-xs"><Eye size={12} />{expanded === book.book_id ? 'Hide' : 'Issue details'}</button>
                      <button type="button" onClick={() => archive(book)} className="flex items-center gap-1 text-xs text-red-500"><Archive size={12} />Archive</button>
                    </div>
                  </div>
                </div>
                {expanded === book.book_id && <div className="mt-4 border-t border-slate-100 pt-3"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Borrow history</p><IssueMiniTable issues={bookIssues} empty="No one has issued this book yet." /></div>}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
