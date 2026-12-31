import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Loading } from '../../components/Common';
import { api } from '../../services/api';
import { downloadCsv, formatDate } from '../../utils/format';

const Bars = ({ rows, label, value }) => {
  const max = Math.max(1, ...rows.map((r) => Number(r[value])));
  return rows.length === 0 ? <p className="py-4 text-sm text-gray-500">Nothing to show yet.</p> : (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r[label]} className="text-sm">
          <div className="mb-1 flex justify-between gap-3"><span className="truncate text-gray-700">{r[label]}</span><span className="font-semibold text-gray-800">{r[value]}</span></div>
          <div className="h-2 rounded-full bg-brand-100"><div className="h-2 rounded-full bg-brand-600" style={{ width: `${(Number(r[value]) / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
};

export default function ReportsTab({ flash }) {
  const [data, setData] = useState(null);
  useEffect(() => { api.get('/analytics/admin').then(setData).catch((e) => flash.fail(e.message)); }, []);

  const exports = {
    'Issue records': async () => downloadCsv('issues.csv', [['Book', 'Borrower', 'Role', 'Issued', 'Due', 'Returned', 'Status', 'Fine'],
      ...(await api.get('/issues?all=true')).map((i) => [i.title, i.user_name, i.user_role, i.issue_date, i.due_date, i.return_date, i.status, i.fine_amount])]),
    Fines: async () => downloadCsv('fines.csv', [['Member', 'Email', 'Book', 'Amount', 'Status', 'Billed', 'Paid on'],
      ...(await api.get('/admin/fines')).map((f) => [f.user_name, f.email, f.book_title, f.amount, f.payment_status, formatDate(f.created_at), formatDate(f.payment_date)])]),
    Books: async () => downloadCsv('books.csv', [['Title', 'Author', 'ISBN', 'Department', 'Total', 'Available', 'Shelf'],
      ...(await api.get('/books')).map((b) => [b.title, b.author_name, b.isbn, b.department_name, b.total_copies, b.available_copies, b.location_code])]),
    Members: async () => downloadCsv('members.csv', [['Name', 'Email', 'Role', 'Active', 'Active loans', 'Joined'],
      ...(await api.get('/admin/users')).map((u) => [u.name, u.email, u.role, u.is_active ? 'yes' : 'no', u.active_loans, formatDate(u.created_at)])]),
  };

  if (!data) return <Loading />;
  const t = data.totals;
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-5"><h2 className="mb-3 font-semibold text-gray-800">Books issued per month</h2><Bars rows={data.monthly_issues} label="month" value="count" /></section>
        <section className="card p-5"><h2 className="mb-3 font-semibold text-gray-800">Most borrowed departments</h2><Bars rows={data.most_borrowed_categories} label="department_name" value="count" /></section>
        <section className="card p-5"><h2 className="mb-3 font-semibold text-gray-800">Most popular books</h2><Bars rows={data.popular_books} label="title" value="issue_count" /></section>
        <section className="card p-5">
          <h2 className="mb-3 font-semibold text-gray-800">At a glance</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {[['Books in catalogue', t.total_books], ['Students', t.total_users], ['Teachers', t.total_teachers], ['On loan now', t.currently_issued], ['Held by teachers', t.teacher_loans], ['Overdue', t.overdue_books], ['Pending requests', t.pending_requests], ['Unpaid fines', `৳${Number(t.total_fines).toFixed(2)}`]].map(([k, v]) => <div key={k} className="rounded-xl bg-brand-50 p-3"><dt className="text-xs text-gray-500">{k}</dt><dd className="text-lg font-bold text-gray-800">{v}</dd></div>)}
          </dl>
        </section>
      </div>
      <section className="card p-5">
        <h2 className="mb-1 font-semibold text-gray-800">Download as CSV</h2><p className="mb-3 text-xs text-gray-500">Opens in Excel or Google Sheets.</p>
        <div className="flex flex-wrap gap-2">{Object.entries(exports).map(([name, run]) => <button key={name} type="button" className="btn-secondary gap-1.5" onClick={() => run().catch((e) => flash.fail(e.message))}><Download size={14} />{name}</button>)}</div>
      </section>
    </div>
  );
}
