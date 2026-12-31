import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Library, Users, GraduationCap, BookMarked, AlertTriangle, Wallet, Inbox } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import TopNav from '../components/TopNav';
import Notice from '../components/Notice';
import { Loading } from '../components/Common';
import { api } from '../services/api';

const BooksTab = lazy(() => import('./admin/BooksTab'));
const IssuesTab = lazy(() => import('./admin/IssuesTab'));
const QueuesTab = lazy(() => import('./admin/QueuesTab'));
const DepartmentsTab = lazy(() => import('./admin/DepartmentsTab'));
const AuthorsTab = lazy(() => import('./admin/AuthorsTab'));
const PeopleTab = lazy(() => import('./admin/PeopleTab'));
const RequestsTab = lazy(() => import('./admin/RequestsTab'));
const FinesTab = lazy(() => import('./admin/FinesTab'));
const ReportsTab = lazy(() => import('./admin/ReportsTab'));
const NoticesTab = lazy(() => import('./admin/NoticesTab'));
const SettingsTab = lazy(() => import('./admin/SettingsTab'));

const TABS = [
  ['books', 'Books'], ['authors', 'Authors'], ['departments', 'Departments'], ['issues', 'Issue Tracking'], ['queues', 'Waiting Lines'],
  ['students', 'Students'], ['teachers', 'Teachers'], ['requests', 'Book Requests'], ['fines', 'Fines'], ['reports', 'Reports'],
  ['notices', 'Notices'], ['settings', 'Settings'],
];

export default function AdminDashboard() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([key]) => key === params.get('tab')) ? params.get('tab') : 'books';
  const [stats, setStats] = useState(null);
  const [draft, setDraft] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const flash = { ok: (text) => { setErr(''); setMsg(text); }, fail: (text) => { setMsg(''); setErr(text); } };
  const refresh = useCallback(() => api.get('/analytics/admin').then((a) => setStats(a.totals)).catch((e) => setErr(e.message)), []);
  useEffect(() => { refresh(); }, [refresh]);

  const go = (key) => { setErr(''); setMsg(''); setParams({ tab: key }); };
  const addToCatalogue = (request) => { setDraft(request); go('books'); };

  if (!stats) return <DashboardLayout><TopNav title="Admin Dashboard" />{err ? <Notice error={err} /> : <Loading />}</DashboardLayout>;

  const cards = [['Total Books', stats.total_books, Library], ['Students', stats.total_users, Users], ['Teachers', stats.total_teachers, GraduationCap],
    ['Issued', stats.currently_issued, BookMarked], ['Overdue', stats.overdue_books, AlertTriangle], ['Unpaid Fines', `৳${stats.total_fines}`, Wallet], ['Pending Requests', stats.pending_requests, Inbox]];
  const common = { flash, onChanged: refresh };

  return (
    <DashboardLayout>
      <TopNav title="Admin Dashboard" />
      <Notice error={err} message={msg} onClose={() => { setErr(''); setMsg(''); }} />
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
        {cards.map(([label, value, Icon]) => <div className="card p-4" key={label}><Icon size={18} className="mb-2 text-brand-600" /><b className="text-xl">{value}</b><p className="text-xs text-gray-500">{label}</p></div>)}
      </div>
      <div role="tablist" aria-label="Admin sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-gray-200">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => go(key)} className={`whitespace-nowrap px-4 py-2 text-sm font-medium ${tab === key ? 'border-b-2 border-brand-600 text-brand-600' : 'text-gray-500'}`}>
            {label}
            {key === 'requests' && stats.pending_requests > 0 && <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">{stats.pending_requests}</span>}
            {key === 'issues' && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{stats.currently_issued}</span>}
          </button>
        ))}
      </div>
      <Suspense fallback={<Loading />}>
        {tab === 'books' && <BooksTab {...common} draft={draft} onDraftUsed={() => setDraft(null)} />}
        {tab === 'authors' && <AuthorsTab {...common} />}
        {tab === 'departments' && <DepartmentsTab {...common} />}
        {tab === 'issues' && <IssuesTab {...common} />}
        {tab === 'queues' && <QueuesTab flash={flash} />}
        {tab === 'students' && <PeopleTab role="student" {...common} />}
        {tab === 'teachers' && <PeopleTab role="teacher" {...common} />}
        {tab === 'requests' && <RequestsTab {...common} onAddToCatalogue={addToCatalogue} />}
        {tab === 'fines' && <FinesTab {...common} />}
        {tab === 'reports' && <ReportsTab flash={flash} />}
        {tab === 'notices' && <NoticesTab flash={flash} />}
        {tab === 'settings' && <SettingsTab flash={flash} />}
      </Suspense>
    </DashboardLayout>
  );
}
