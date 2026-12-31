import { useEffect, useState } from 'react';
import { Check, X, PackagePlus } from 'lucide-react';
import { EmptyState, Loading, StatusBadge } from '../../components/Common';
import { useConfirm } from '../../components/ConfirmDialog';
import { api } from '../../services/api';
import { formatDate } from '../../utils/format';

const FILTERS = [['', 'All'], ['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected']];

export default function RequestsTab({ flash, onChanged, onAddToCatalogue }) {
  const confirm = useConfirm();
  const [status, setStatus] = useState('pending');
  const [requests, setRequests] = useState(null);
  const [replies, setReplies] = useState({});
  const [busy, setBusy] = useState(null);

  const load = () => api.get(`/admin/book-requests${status ? `?status=${status}` : ''}`).then(setRequests).catch((e) => flash.fail(e.message));
  useEffect(() => { setRequests(null); load(); }, [status]);

  const review = async (request, decision) => {
    const response = (replies[request.request_id] || '').trim();
    if (decision === 'rejected' && !response) return flash.fail('Write a reason for rejecting, so the teacher understands.');
    const ok = await confirm(decision === 'approved'
      ? { title: 'Approve this request?', message: `${request.teacher_name} will be notified. Nothing is added to the catalogue until you add the book yourself.`, confirmLabel: 'Approve' }
      : { title: 'Reject this request?', message: `${request.teacher_name} will see your reason.`, confirmLabel: 'Reject', danger: true });
    if (!ok) return;
    setBusy(request.request_id);
    try {
      await api.put(`/admin/book-requests/${request.request_id}`, { status: decision, admin_response: response });
      flash.ok(decision === 'approved' ? 'Request approved. You can now add the book to the catalogue.' : 'Request rejected');
      load(); onChanged();
    } catch (err) { flash.fail(err.message); load(); } finally { setBusy(null); }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter requests by status">
        {FILTERS.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(key)} className={`rounded-full px-4 py-1.5 text-sm font-medium ${status === key ? 'bg-brand-700 text-white' : 'bg-white text-slate-600 hover:bg-brand-50'}`}>{label}</button>
        ))}
      </div>
      {!requests ? <Loading /> : requests.length === 0 ? (
        <div className="card"><EmptyState message={status ? `No ${status} requests.` : 'No book requests yet.'} /></div>
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <article key={r.request_id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold text-gray-800">{r.title}</h3>
                  <p className="text-sm text-gray-600">{r.author_name}{r.publisher && ` · ${r.publisher}`}{r.isbn && ` · ISBN ${r.isbn}`}</p>
                  <p className="text-xs text-gray-500">Subject: {r.subject}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div className="rounded-xl bg-brand-50 p-3 text-sm"><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Requested by</p><p className="font-medium text-gray-800">{r.teacher_name}</p><p className="text-xs text-gray-600">{r.teacher_email}{r.teacher_phone && ` · ${r.teacher_phone}`}</p><p className="mt-1 text-[11px] text-gray-400">{formatDate(r.created_at)}</p></div>
                <div className="rounded-xl bg-brand-50 p-3 text-sm"><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Why the library needs it</p><p className="text-gray-700">{r.reason}</p>{r.notes && <p className="mt-1 text-xs text-gray-500">Notes: {r.notes}</p>}</div>
              </div>
              {r.status === 'pending' ? (
                <div className="mt-4">
                  <label htmlFor={`reply-${r.request_id}`} className="text-xs font-medium text-gray-600">Response to the teacher (required when rejecting)</label>
                  <textarea id={`reply-${r.request_id}`} rows={2} maxLength={2000} className="input mt-1" value={replies[r.request_id] || ''} onChange={(e) => setReplies({ ...replies, [r.request_id]: e.target.value })} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={busy === r.request_id} onClick={() => review(r, 'approved')} className="btn-primary gap-1.5"><Check size={15} />Approve</button>
                    <button type="button" disabled={busy === r.request_id} onClick={() => review(r, 'rejected')} className="btn-secondary gap-1.5 !border-red-300 !bg-red-50 !text-red-700"><X size={15} />Reject</button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-gray-600">{r.admin_response && <><span className="font-medium">Your response: </span>{r.admin_response}</>}<span className="ml-2 text-[11px] text-gray-400">Reviewed {formatDate(r.reviewed_at)}</span></p>
                  {r.status === 'approved' && (r.added_book_id
                    ? <span className="text-xs font-semibold text-emerald-700">Added to the catalogue</span>
                    : <button type="button" onClick={() => onAddToCatalogue(r)} className="btn-secondary gap-1.5"><PackagePlus size={15} />Add to catalogue</button>)}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
