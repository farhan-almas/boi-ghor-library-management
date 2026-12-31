import { useEffect, useMemo, useState } from 'react';
import { BookMarked } from 'lucide-react';
import { Loading } from '../../components/Common';
import { useConfirm } from '../../components/ConfirmDialog';
import { api } from '../../services/api';
import { money } from '../../utils/format';
import { IssueMiniTable } from './shared';

export default function IssuesTab({ flash, onChanged }) {
  const confirm = useConfirm();
  const [issues, setIssues] = useState(null);
  const [books, setBooks] = useState([]);
  const [query, setQuery] = useState('');
  const [openBook, setOpenBook] = useState(null);

  const load = () => Promise.all([api.get('/issues?all=true'), api.get('/books')])
    .then(([i, b]) => { setIssues(i); setBooks(b); }).catch((e) => flash.fail(e.message));
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return issues || [];
    return (issues || []).filter((i) => [i.title, i.user_name, i.author_name, i.status, i.user_role].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [issues, query]);
  const byBook = useMemo(() => (issues || []).reduce((acc, i) => { (acc[i.book_id] ||= []).push(i); return acc; }, {}), [issues]);

  const markReturned = async (issue) => {
    if (!await confirm({ title: 'Mark as returned?', message: `"${issue.title}" borrowed by ${issue.user_name} will be returned today. Any late fine is billed to them.`, confirmLabel: 'Mark returned' })) return;
    try {
      const { fine_amount: fine } = await api.put(`/issues/${issue.issue_id}/return`);
      flash.ok(fine > 0 ? `Returned. A fine of ${money(fine)} was billed.` : 'Returned on time.');
      load();
      onChanged();
    } catch (err) { flash.fail(err.message); }
  };

  if (!issues) return <Loading />;
  return (
    <div className="space-y-5">
      <div className="card p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div><h2 className="font-semibold text-gray-800">All issue records</h2><p className="mt-1 text-xs text-gray-500">Students borrow for 14 days and teachers for 30. Return a book on someone's behalf with “Mark returned”.</p></div>
          <input aria-label="Filter issue records" className="input md:max-w-sm" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by book, borrower, role or status" />
        </div>
        <div className="mt-4"><IssueMiniTable issues={filtered} onReturn={markReturned} empty="No issue records match your filter." /></div>
      </div>
      <div className="card p-5">
        <h3 className="mb-3 flex items-center gap-2 font-semibold"><BookMarked size={17} className="text-brand-600" />Issues by book</h3>
        <div className="grid gap-2 lg:grid-cols-2">
          {books.map((book) => {
            const list = byBook[book.book_id] || [];
            const open = openBook === book.book_id;
            return (
              <div key={book.book_id} className="rounded-xl border border-slate-100">
                <button type="button" onClick={() => setOpenBook(open ? null : book.book_id)} className="flex w-full items-center justify-between gap-2 p-3 text-left hover:bg-brand-50">
                  <span className="truncate text-sm font-medium">{book.title}</span>
                  <span className="shrink-0 text-xs text-gray-500">{list.filter((i) => i.status !== 'returned').length} active</span>
                </button>
                {open && <div className="border-t border-slate-100 p-3"><IssueMiniTable issues={list} empty="No one has issued this book yet." /></div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
