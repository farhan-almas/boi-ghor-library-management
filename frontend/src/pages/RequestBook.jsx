import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, ClipboardList } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import TopNav from '../components/TopNav';
import Notice from '../components/Notice';
import { EmptyState, Loading, StatusBadge } from '../components/Common';
import { api } from '../services/api';
import { formatDate } from '../utils/format';

const blank = { title: '', author_name: '', publisher: '', isbn: '', subject: '', reason: '', notes: '' };

export default function RequestBook() {
  const [form, setForm] = useState(blank);
  const [requests, setRequests] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [state, setState] = useState({ busy: false, error: '', message: '' });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const load = () => api.get('/book-requests/mine').then(setRequests).catch((e) => setState((s) => ({ ...s, error: e.message })));
  useEffect(() => {
    load();
    api.get('/departments').then(setDepartments).catch(() => {});
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', message: '' });
    try {
      const { message } = await api.post('/book-requests', form);
      setForm(blank);
      setState({ busy: false, error: '', message });
      load();
    } catch (err) { setState({ busy: false, error: err.message, message: '' }); }
  };

  return (
    <DashboardLayout>
      <TopNav title="Request a New Book" />
      <div className="grid gap-6 lg:grid-cols-5">
        <form onSubmit={submit} className="card p-6 lg:col-span-2 lg:self-start">
          <h2 className="mb-1 flex items-center gap-2 font-semibold text-gray-800"><Send size={17} className="text-brand-600" />New request</h2>
          <p className="mb-4 text-xs text-gray-500">Tell the library which book it should add, and why it is needed. The administrator will approve or decline it.</p>
          <Notice error={state.error} message={state.message} onClose={() => setState({ ...state, error: '', message: '' })} />
          <div className="space-y-3">
            <div><label htmlFor="r-title" className="text-xs font-medium text-gray-600">Book title *</label><input id="r-title" required maxLength={255} className="input mt-1" value={form.title} onChange={set('title')} /></div>
            <div><label htmlFor="r-author" className="text-xs font-medium text-gray-600">Author name *</label><input id="r-author" required maxLength={150} className="input mt-1" value={form.author_name} onChange={set('author_name')} /></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div><label htmlFor="r-publisher" className="text-xs font-medium text-gray-600">Publisher (optional)</label><input id="r-publisher" maxLength={150} className="input mt-1" value={form.publisher} onChange={set('publisher')} /></div>
              <div><label htmlFor="r-isbn" className="text-xs font-medium text-gray-600">ISBN (optional)</label><input id="r-isbn" maxLength={20} className="input mt-1" value={form.isbn} onChange={set('isbn')} /></div>
            </div>
            <div>
              <label htmlFor="r-subject" className="text-xs font-medium text-gray-600">Department or subject *</label>
              <input id="r-subject" required maxLength={100} list="departments" className="input mt-1" value={form.subject} onChange={set('subject')} />
              <datalist id="departments">{departments.map((d) => <option key={d.department_id} value={d.department_name} />)}</datalist>
            </div>
            <div>
              <label htmlFor="r-reason" className="text-xs font-medium text-gray-600">Why does the library need this book? *</label>
              <textarea id="r-reason" required minLength={10} maxLength={2000} rows={4} className="input mt-1" placeholder="For example: required reading for a course, research, student demand, or a gap in reference materials." value={form.reason} onChange={set('reason')} />
            </div>
            <div><label htmlFor="r-notes" className="text-xs font-medium text-gray-600">Additional notes (optional)</label><textarea id="r-notes" maxLength={2000} rows={2} className="input mt-1" value={form.notes} onChange={set('notes')} /></div>
          </div>
          <button disabled={state.busy} className="btn-primary mt-5 w-full">{state.busy ? 'Sending…' : 'Submit request'}</button>
        </form>

        <section className="lg:col-span-3">
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-gray-800"><ClipboardList size={17} className="text-brand-600" />My requests</h2>
          {!requests ? <Loading /> : requests.length === 0 ? (
            <div className="card"><EmptyState message="You have not requested any books yet." /></div>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <article key={r.request_id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-gray-800">{r.title}</h3>
                      <p className="text-xs text-gray-500">{r.author_name} · {r.subject}</p>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-2 text-sm text-gray-600"><span className="font-medium text-gray-700">Your reason: </span>{r.reason}</p>
                  {r.admin_response && (
                    <p className={`mt-2 rounded-lg p-2.5 text-sm ${r.status === 'rejected' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
                      <span className="font-medium">{r.status === 'rejected' ? 'Reason for rejection: ' : 'Administrator: '}</span>{r.admin_response}
                    </p>
                  )}
                  <p className="mt-2 text-[11px] text-gray-400">
                    Sent {formatDate(r.created_at)}{r.reviewed_at && ` · Reviewed ${formatDate(r.reviewed_at)}`}
                    {r.added_book_id && <> · <Link to={`/books/${r.added_book_id}`} className="font-semibold text-brand-700 hover:underline">Now in the catalogue →</Link></>}
                    {r.status === 'approved' && !r.added_book_id && ' · Approved, waiting to be added to the catalogue'}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
